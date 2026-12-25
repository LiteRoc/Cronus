import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSigmaReport, reportPeriod } from '../sigmaReportService.js';

const contract = { _id: '000000000000000000000001', facilityId: '000000000000000000000002', name: 'Synthetic report', totalValue: 3650,
  startDate: '2026-01-01', endDate: '2027-01-01', amendments: [] };
const scope = amount => ({ knownSubtotal: amount, total: amount, isComplete: true, missingComponents: [] });
function row() {
  return { _id: '000000000000000000000003', contractId: contract._id, facilityId: contract.facilityId, assetId: '000000000000000000000004', requestDate: '2026-02-28T23:59:59.999Z', status: 'Completed', type: 'PM', timeLogs: [{ timeSpent: 120 }], travelLogs: [{ travelTime: 30 }],
    economics: { schemaVersion: 1, revision: 1 }, costs: { calculationVersion: 'wo-cost-v1', inputRevision: 1, cacheState: 'current',
      scopes: { internal: scope(70), vendorDirect: scope(30), directMaintenance: scope(100) },
      components: { internalLabor: scope(50), internalTravel: scope(10), internalParts: scope(10) } } };
}
const period = reportPeriod('2026-02-01', '2026-02-28');
const build = (rows, overrides = {}) => buildSigmaReport({ contract, period, generatedAt: new Date('2026-03-01'), coreClient: { get: async () => ({ data: { workOrders: rows } }) }, ...overrides });
test('reconciliation flags a one-cent duplication without altering the reported estimate', async () => {
  const change = { status: 'applied', date: '2026-01-01', totalDelta: 3000, setsBase: true };
  const sample = { ...contract, amendments: [change, { ...change, setsBase: false, totalDelta: 649.99 },
    { ...change, excludeFromFinancials: true }, { ...change, date: '2026-03-01' }] };
  const before = structuredClone(sample);
  const result = await build([], { contract: sample });
  const rate = result.reconciliation.rate;
  assert.equal(rate.possibleDuplicate, true);
  assert.equal(rate.difference, 0.01);
  assert.equal(rate.annual, 7299.99);
  assert.equal(rate.changes.length, 2);
  assert.equal(result.contractValue, 560);
  assert.equal(result.operatingEstimate.contribution, 560);
  assert.deepEqual(sample, before);
  sample.amendments[0].excludeFromFinancials = true;
  const corrected = (await build([], { contract: sample })).reconciliation.rate;
  assert.equal(corrected.possibleDuplicate, false);
  assert.equal(corrected.annual, 4299.99);
});
test('signed changes clip to the contract end, with no annual rate outside the term', async () => {
  const sample = { ...contract, endDate: '2026-02-15', amendments: [
    { status: 'applied', date: '2026-02-14', totalDelta: -150 },
    { status: 'applied', date: '2026-02-15', totalDelta: 150 },
  ] };
  const result = await build([], { contract: sample });
  assert.equal(result.reconciliation.rate.annual, 3650);
  assert.equal(result.reconciliation.rate.asOf, '2026-02-15T23:59:59.999Z');
  const outside = await build([], { contract: sample, period: reportPeriod('2026-03-01','2026-03-02') });
  assert.equal(outside.reconciliation.rate, null);
});
const firstAsset = '000000000000000000000011', secondAsset = '000000000000000000000012';
const equipmentReport = post => build([], {
  contract: { ...contract, coveredAssets: [firstAsset, secondAsset], vendorLinks: [
    { nameSnapshot: 'Selected', annualCost: 365, startDate: '2026-01-01', endDate: '2026-02-01', coveredAssetIds: [contract._id] },
    { nameSnapshot: 'Expired', annualCost: 365, endDate: '2026-01-31' },
  ] }, coreClient: { get: async () => ({ data: { workOrders: [] } }), post },
});
test('current equipment exceptions keep distinct tags, limit the returned fields and respect inclusive vendor end dates', async () => {
  const report = await equipmentReport(async (path, body) => {
    assert.equal(path, '/assets/batch');
    assert.deepEqual(body.assetIds, [firstAsset, secondAsset]);
    return { data: { assets: body.assetIds.map((_id, index) => ({
      _id, facilityId: contract.facilityId, ctrlNumber: 'TAG-' + index, status: index ? 'Active' : 'Retired',
      serialNumber: index ? 'ABC' : 'abc ', notes: 'sensitive fixture',
    })) } };
  });
  const review = report.reconciliation;
  assert.equal(review.assets.state, 'complete');
  assert.equal(review.assets.rows.length, 2);
  assert.deepEqual(review.assets.rows[0].issues, ['Still listed on contract', 'Shared serial']);
  assert.deepEqual(review.assets.rows[1].issues, ['Shared serial']);
  assert.equal(JSON.stringify(report).includes('sensitive fixture'), false);
  assert.deepEqual(review.terms.map(t => t.vendor), ['Selected']);
  assert.equal(report.vendorFees.total, 1);
});
test('inventory failure, foreign results and missing assets remain distinct from a verified empty review', async () => {
  for (const post of [async () => { throw Error('offline'); }, async () => ({ data: { assets: [
    { _id: firstAsset, facilityId: contract._id, ctrlNumber: 'wrong facility' },
  ] } })]) {
    const result = await equipmentReport(post);
    assert.equal(result.reconciliation.assets.state, 'unavailable');
    assert.equal(result.contractValue, 280);
    assert.equal(JSON.stringify(result).includes('wrong facility'), false);
  }
  const partial = await equipmentReport(async () => ({ data: { assets: [{ _id: firstAsset, facilityId: contract.facilityId }] } }));
  assert.equal(partial.reconciliation.assets.state, 'partial');
  assert.equal(partial.reconciliation.assets.missing, 1);
  assert.deepEqual(partial.reconciliation.assets.rows[0].issues, ['Missing serial']);
});
test('strict calendar dates, inclusive end day, leap years and bounded ranges', () => {
  for (const dates of [['2026-02-30', '2026-03-01'], ['2026-1-01', '2026-01-02'], ['2026-02-01', '2026-01-01'], [undefined, '2026-01-01'], ['2020-01-01', '2026-01-01']]) assert.throws(() => reportPeriod(...dates));
  assert.equal(period.endExclusive.toISOString(), '2026-03-01T00:00:00.000Z');
  assert.equal(reportPeriod('2024-02-29', '2024-02-29').endExclusive.toISOString(), '2024-03-01T00:00:00.000Z');
});
test('planned and corrective orders count as one PM without changing costs', async () => {
  const planned = { ...row(), type: undefined, workOrderType: 'Planned Maintenance' };
  const corrective = { ...row(), _id: '000000000000000000000005', workOrderType: 'Corrective Maintenance', type: undefined };
  const result = await build([planned, corrective]);
  assert.equal(result.activity.total, 2);
  assert.equal(result.activity.preventive, 1);
  assert.equal(result.costs.scopes.directMaintenance.total, 200);
});
test('PM counts use the displayed work order type, falling back to legacy type', async () => {
  for (const label of ['Planned Maintenance', 'Preventive Maintenance', 'PM']) {
    for (const fields of [{ workOrderType: label }, { type: label }, { workOrderType: label, type: label }]) {
      const result = await build([{ ...row(), type: undefined, ...fields }]);
      assert.equal(result.activity.preventive, 1, JSON.stringify(fields));
    }
  }
  for (const workOrderType of ['Corrective Maintenance', 'PM Review', 'Other']) {
    const result = await build([{ ...row(), workOrderType, type: 'PM' }]);
    assert.equal(result.activity.preventive, 0, workOrderType);
  }
  assert.equal((await build([{ ...row(), type: undefined }])).activity.preventive, 0);
});
test('month value, canonical costs, hours and activity agree with supporting records', async () => {
  const result = await build([row()]);
  assert.equal(result.contractValue, 280);
  assert.equal(result.costs.scopes.directMaintenance.total, 100);
  assert.deepEqual(result.activity, { total: 1, closed: 1, open: 0, preventive: 1, laborHours: 2, travelHours: 0.5 });
  assert.equal(result.workOrders[0].cost.total, 100);
  assert.equal(result.contribution, null);
  assert.equal(result.marginPercent, null);
});
test('request uses recorded Contract linkage and a clipped inclusive last millisecond', async () => {
  let called;
  await build([], { coreClient: { get: async (...args) => { called = args; return { data: { workOrders: [] } }; } } });
  assert.equal(called[0], `/workorders/by-contract/${contract._id}`);
  assert.deepEqual(called[1].params, { start: '2026-02-01T00:00:00.000Z', end: '2026-02-28T23:59:59.999Z', dateField: 'reportingDate' });
});
test('partial and legacy costs remain unknown, preserving known subtotal', async () => {
  const partial = row();
  partial.costs.scopes.directMaintenance = { knownSubtotal: 70, total: null, isComplete: false, missingComponents: [{ reason: 'parts_unknown' }] };
  const result = await build([partial]);
  assert.equal(result.costs.scopes.directMaintenance.total, null);
  assert.equal(result.costs.scopes.directMaintenance.knownSubtotal, 70);
  assert.equal(result.workOrders[0].cost.isComplete, false);
  const legacy = row(); delete legacy.economics;
  assert.equal((await build([legacy])).costs.scopes.directMaintenance.total, null);
});
test('cross-facility, wrong Contract, dates outside range, duplicates and archived rows fail closed', async () => {
  for (const override of [{ facilityId: '000000000000000000000009' }, { contractId: null }, { requestDate: '2026-03-01' }, { requestDate: '2026-01-31' }, { requestDate: 'invalid' }, { status: 'Archived' }, { _id: null }]) {
    await assert.rejects(build([{ ...row(), ...override }]));
  }
  await assert.rejects(build([row(), row()]));
});
test('missing, truncated-shape and failed upstream data cannot become an empty successful report', async () => {
  for (const data of [{}, { items: [] }, { workOrders: null }]) await assert.rejects(build([], { coreClient: { get: async () => ({ data }) } }));
  await assert.rejects(build([], { coreClient: { get: async () => { throw new Error('unavailable'); } } }));
});
test('outside term is empty, not a cross-period query; invalid financial inputs fail', async () => {
  const result = await build([], { period: reportPeriod('2025-01-01', '2025-01-31'), coreClient: { get: () => assert.fail('must not query') } });
  assert.equal(result.contractValue, 0);
  assert.equal(result.activity.total, 0);
  assert.equal(result.period.effectiveStart, null);
  await assert.rejects(build([], { contract: { ...contract, totalValue: null } }));
  await assert.rejects(build([], { contract: { ...contract, startDate: null } }));
});
test('applied signed amendments affect only their effective portion', async () => {
  const amended = { ...contract, amendments: [{ status: 'applied', date: '2026-02-15', totalDelta: -365 }, { status: 'draft', date: '2026-02-01', totalDelta: 9999 }] };
  assert.equal((await build([], { contract: amended })).contractValue, 266);
});
test('vendor agreements disclose exclusions and never certify contribution', async () => {
  const result = await build([row()], { contract: { ...contract, vendorLinks: [{ annualCost: 365 }] } });
  assert.ok(result.warnings.some(warning => warning.includes('Recurring vendor')));
  assert.equal(result.costs.scopes.directMaintenance.total, 100);
  assert.equal(result.contribution, null);
});

test('recurring terms include the final day, preserve gaps and split pricing, and exclude future fees', async () => {
  const vendorLinks = [
    {annualCost:365,endDate:'2026-02-10'},
    {annualCost:730,startDate:'2026-02-12',endDate:'2026-02-28'},
    {annualCost:365,startDate:'2026-02-12',endDate:'2026-02-28'},
    {annualCost:365,startDate:'2026-03-01'},
  ];
  const r=await build([], {contract:{...contract,vendorLinks}});
  assert.deepEqual(r.vendorFees.lines.map(l=>l.days),[10,17,17]);
  assert.equal(r.vendorFees.total,61);
  assert.equal(r.contribution,null);
  const missing=await build([], {contract:{...contract,vendorLinks:[{}]}});
  assert.equal(missing.vendorFees.total,null);
  assert.equal(missing.operatingEstimate.contribution, null);
  assert.match(missing.operatingEstimate.blockers.join(' '), /annual prices/);
  assert.equal(r.operatingEstimate.contribution, 219);
  assert.match(r.operatingEstimate.cautions.join(' '), /No linked work orders/);
});

const withFees = { ...contract, vendorLinks: [
  { annualCost: 365, startDate: '2026-02-01', endDate: '2026-02-28' },
  { annualCost: 730, startDate: '2026-02-15', endDate: '2026-02-28' }
] };
function internalOnly() {
  const order = row();
  order.costs.scopes.vendorDirect = scope(0);
  order.costs.scopes.directMaintenance = scope(70);
  return order;
}
test('operating estimate deducts split fees and direct maintenance once, separate from accounting', async () => {
  const result = await build([internalOnly()], { contract: withFees });
  assert.deepEqual(result.operatingEstimate, { contribution: 154, marginPercent: 55, blockers: [], cautions: [] });
  assert.equal(result.contribution, null);
  assert.equal(result.marginPercent, null);
  const direct = await build([row()]);
  assert.equal(direct.operatingEstimate.contribution, 180);
  assert.equal(direct.operatingEstimate.marginPercent, 64.29);
});
test('vendor overlap, incomplete pricing and inconsistent components withhold both estimates', async () => {
  const partial = row();
  delete partial.costs.components.internalParts;
  const mismatch = row();
  mismatch.costs.scopes.directMaintenance = scope(101);
  for (const [result, reason] of [
    [await build([row()], { contract: withFees }), /overlap/],
    [await build([partial]), /missing/],
    [await build([mismatch]), /reconcile/]
  ]) {
    assert.equal(result.operatingEstimate.contribution, null);
    assert.equal(result.operatingEstimate.marginPercent, null);
    assert.match(result.operatingEstimate.blockers.join(' '), reason);
  }
});
test('losses remain visible, zero value has no margin and open work is flagged', async () => {
  const loss = await build([{ ...internalOnly(), status: 'Open' }], { contract: { ...withFees, totalValue: 365 } });
  assert.equal(loss.operatingEstimate.contribution, -98);
  assert.equal(loss.operatingEstimate.marginPercent, -350);
  assert.match(loss.operatingEstimate.cautions.join(' '), /Open work orders/);
  const zero = await build([row()], { contract: { ...contract, totalValue: 0 } });
  assert.equal(zero.operatingEstimate.contribution, -100);
  assert.equal(zero.operatingEstimate.marginPercent, null);
});
test('future days and non-overlapping periods cannot produce an estimate', async () => {
  const future = await build([], { generatedAt: new Date('2026-02-27T12:00Z') });
  assert.equal(future.operatingEstimate.contribution, null);
  const current = await build([], { generatedAt: new Date('2026-02-28T12:00Z') });
  assert.match(current.operatingEstimate.cautions.join(' '), /in progress/);
  const outside = await build([], { period: reportPeriod('2025-01-01', '2025-01-02') });
  assert.equal(outside.operatingEstimate.contribution, null);
});

const addition = { amendmentNumber: 'A1', changeType: 'add', status: 'submitted',
  date: '2026-02-01', totalDelta: 500, items: [{ assetId: row().assetId }] };
test('only outstanding submitted or approved additions qualify, using current coverage and report dates', async () => {
  for (const overrides of [{ status: 'draft' }, { status: 'voided' }, { status: 'declined' }, { status: 'applied' },
    { appliedAt: '2026-02-02' }, { changeType: 'remove' }, { changeType: 'update' }, { date: '2026-03-01' }]) {
    const result = await build([], { contract: { ...contract, amendments: [{ ...addition, ...overrides }] } });
    assert.equal(result.pendingExposure, null);
  }
  const result = await build([], { contract: { ...contract, amendments: [addition], coveredAssets: [row().assetId] } });
  assert.equal(result.pendingExposure.workOrders.length, 0);
  assert.match(result.pendingExposure.warnings.join(' '), /already covered/);
});
test('unverified, duplicated or unavailable candidates cannot leak or change the linked estimate', async () => {
  const linked = row();
  const candidate = { ...row(), _id: '000000000000000000000099', asset: { _id: row().assetId },
    contractId: null, laborMinutes: 120 };
  for (const rows of [null, [candidate, candidate], [{ ...candidate, _id: linked._id }],
    [{ ...candidate, facilityId: 'other' }], [{ ...candidate, contractId: linked.contractId }],
    [{ ...candidate, status: 'Archived' }], [{ ...candidate, requestDate: '2026-03-01' }]]) {
    const result = await build([], { contract: { ...contract, amendments: [addition] },
      coreClient: { get: async path => {
        if (path.includes('by-contract')) return { data: { workOrders: [linked] } };
        if (!rows) throw new Error('private diagnostic');
        return { data: { rows, count: rows.length } };
      } } });
    assert.equal(result.pendingExposure.available, false);
    assert.equal(result.pendingExposure.total, undefined);
    assert.equal(result.pendingExposure.workOrders, undefined);
    assert.doesNotMatch(result.pendingExposure.message, /private diagnostic/);
    assert.equal(result.operatingEstimate.contribution, 180);
  }
});

test('dated fees honor rate changes and the first uncovered day without changing the opening rate', async () => {
  const link = {startDate:'2026-01-01', endDate:'2026-12-31', annualCost:365,
    termChanges:[
      {effectiveDate:'2026-02-11',annualCost:730},
      {effectiveDate:'2026-02-21',annualCost:0,cancelled:true}
    ]};
  const sample = {...contract,vendorLinks:[link]};
  const report = await build([], {contract:sample});
  assert.deepEqual(report.vendorFees.lines.map(l=>[l.days,l.annualCost]), [[10,365],[10,730]]);
  assert.equal(report.vendorFees.total,30);
  const jan = await build([], {contract:sample,period:reportPeriod('2026-01-01','2026-01-31')});
  assert.equal(jan.vendorFees.total,31);
  const mar = await build([], {contract:sample,period:reportPeriod('2026-03-01','2026-03-31')});
  assert.equal(mar.vendorFees.total,0);
});

test('unchanged bundle prices are rounded once across equipment changes', async () => {
  const link = {startDate:'2026-02-01',endDate:'2026-02-28',annualCost:100};
  const sample = {...contract,vendorLinks:[link]};
  const before = await build([],{contract:sample});
  link.termChanges = [{effectiveDate:'2026-02-02',annualCost:100,coveredAssetIds:[firstAsset]}];
  const after = await build([],{contract:sample});
  assert.deepEqual(after.vendorFees,before.vendorFees);
});
test('completion cannot override an invalid or out-of-period request date', async () => {
  for (const requestDate of ['invalid', '2026-01-31', '2026-03-01']) {
    await assert.rejects(build([{ ...row(), requestDate, completionDate: '2026-02-15' }]));
  }
  await assert.rejects(build([{ ...row(), requestDate: null, completionDate: null }]));
  const result = await build([{ ...row(), requestDate: null, completionDate: '2026-02-15' }]);
  assert.equal(result.workOrders[0].requestDate, null);
  assert.equal(result.workOrders[0].dateSource, 'completion');
  assert.equal(result.workOrders[0].reportingDate, '2026-02-15T00:00:00.000Z');
});
