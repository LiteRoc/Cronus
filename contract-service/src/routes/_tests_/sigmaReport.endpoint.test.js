// Synthetic grant from core for this suite's administrative business fixtures.
jest.unstable_mockModule('../../middleware/currentGrant.js', () => ({
  currentGrant: async req => req.user.role === 'admin' ? 'editor' : 'none',
}));
import { createRequire } from 'node:module';
import axios from 'axios';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { jest } from '@jest/globals';
import Schedule from '../../models/EquipmentBillingSchedule.js';
import Ledger from '../../models/CoverageLedger.js';
import Billing from '../../models/CustomerBillingDocument.js';
import Contract from '../../models/Contract.js';
import { createIsolatedMongoHarness } from '../../security/_tests_/securityTestHarness.js';

// Real routers, JWT verification, database queries and Core cost serialization.
// Only Axios transport is bridged to the synthetic Core app via Supertest;
// no application entry point, environment file, external API or scheduler runs.
const requireCore = createRequire(new URL('../../../../core-service/package.json', import.meta.url));
const coreMongoose = requireCore('mongoose');
const express = requireCore('express');
const secret = 'synthetic-sigma-http-suite-only-secret';
const id = () => new mongoose.Types.ObjectId();
let harness, app, core, WorkOrder, contract, facility, otherFacility, actor, asset;
let forwarded, transport, coreResponse, inventoryLookup;
jest.setTimeout(120000);

function headers(role = 'admin', selected = facility) {
  return {
    Authorization: `Bearer ${jwt.sign({ sub: String(actor), role, facilityId: String(facility), facilities: [String(facility)] }, secret,
      { issuer: 'cronus.api', audience: 'cronus.app', expiresIn: '10m' })}`,
    ...(selected === null ? {} : { 'x-facility-id': String(selected) }),
  };
}
const period = { startDate: '2026-02-01', endDate: '2026-02-28' };
const unlinkedPath = '/workorders/reports/unlinked-work';
function report(query = period, auth = headers(), contractId = contract._id) {
  return request(app).get(`/contracts/${contractId}/sigma-report`).set(auth).query(query);
}
function nativeWorkOrder(overrides = {}) {
  return {
    _id: id(), contractId: contract._id, facilityId: facility, assetId: asset,
    workOrderNumber: 900001, requestDate: new Date('2026-02-15T12:00:00Z'),
    status: 'Completed', workOrderType: 'Preventive Maintenance',
    economics: { schemaVersion: 1, revision: 1, origin: 'native' },
    timeLogs: [{ _id: id(), timeSpent: 120, laborRate: 50, laborCost: 100,
      // This documented test snapshot is not an approved operational labor rate.
      pricing: { version: 1, basis: 'documented', sourceKind: 'synthetic_fixture', sourceId: 'sigma-http-only',
        capturedBy: String(actor), capturedAt: new Date('2026-02-15') } }],
    travelLogs: [], partsUsed: [], ...overrides,
  };
}

beforeAll(async () => {
  // Contract auth bypasses JWT in NODE_ENV=test. Use the established security
  // suite mode instead, so every request exercises real token verification.
  process.env.NODE_ENV = 'security-test';
  process.env.CRON_ENABLED = 'false';
  process.env.LIFECYCLE_CACHE_CRON_ENABLED = 'false';
  process.env.JWT_SECRET = secret;
  process.env.JWT_ISS = 'cronus.api';
  process.env.JWT_AUD = 'cronus.app';
  harness = await createIsolatedMongoHarness({ coreMongoose, contractMongoose: mongoose });
  WorkOrder = requireCore('./src/models/WorkOrder');
  core = express();
  core.use(express.json());
  core.use('/workorders', requireCore('./src/routers/workOrderRouter'));
  app = (await import('../../../app.js')).createApp();
});

beforeEach(async () => {
  for (const level of ['log', 'warn', 'error']) jest.spyOn(console, level).mockImplementation(() => {});
  facility = id(); otherFacility = id(); actor = id(); asset = id();
  forwarded = []; coreResponse = null; inventoryLookup = jest.fn();
  contract = await Contract.create({
    contractNumber: `SYNTHETIC-SIGMA-${id()}`, name: 'Synthetic Sigma HTTP Contract', type: 'customer',
    facilityId: facility, startDate: new Date('2026-01-01'), endDate: new Date('2027-01-01'),
    totalValue: 3650, status: 'active', coveredAssets: [], amendments: [], vendorLinks: [],
  });
  transport = jest.spyOn(axios, 'create').mockImplementation(config => ({
    async post(path, body) {
      return inventoryLookup(path, body, config.headers);
    },
    async get(path, options = {}) {
      if (path !== `/workorders/by-contract/${contract._id}` && path !== unlinkedPath) throw new Error('Unapproved synthetic Core target');
      forwarded.push({ path, headers: { ...config.headers }, params: options.params });
      if (coreResponse) return coreResponse();
      const result = await request(core).get(path).set(config.headers).query(options.params);
      if (result.status !== 200) throw new Error('Synthetic Core request rejected');
      return { data: result.body };
    },
  }));
});

afterEach(async () => {
  // Cleanup is confined to collections connected by the isolated harness.
  try {
    if (harness) await Promise.all([Schedule.deleteMany({}), Billing.deleteMany({}), Contract.deleteMany({}), WorkOrder?.deleteMany({}), coreMongoose.model('Asset').deleteMany({})]);
  } finally { jest.restoreAllMocks(); }
});
afterAll(async () => { if (harness) await harness.stop(); });

test('only a scoped admin can retrieve reconciliation exceptions and the report does not update the contract', async () => {
  await Contract.collection.updateOne({ _id: contract._id }, { $set: { coveredAssets: [asset] } });
  const before = await Contract.collection.findOne({ _id: contract._id });
  inventoryLookup.mockResolvedValue({ data: { assets: [{
    _id: String(asset), facilityId: String(facility), status: 'Inactive', serialNumber: 'S1',
    ctrlNumber: 'SYNTHETIC-TAG', notes: 'private test metadata',
  }] } });
  await report(period, headers('technician')).expect(403);
  await report(period, headers('admin', otherFacility)).expect(404);
  expect(inventoryLookup).not.toHaveBeenCalled();
  const auth = headers();
  const { body } = await report(period, auth).expect(200);
  expect(inventoryLookup).toHaveBeenCalledWith('/assets/batch', { assetIds: [String(asset)] }, expect.objectContaining(auth));
  expect(body.data.reconciliation.assets.rows).toEqual([{
    tag: 'SYNTHETIC-TAG', model: '', serial: 'S1', status: 'Inactive', issues: ['Still listed on contract'],
  }]);
  expect(await Contract.collection.findOne({ _id: contract._id })).toEqual(before);
});

describe('post-amendment review', () => {
  let addition, order, path, decisionPath;
  const list = (auth = headers()) => request(core).get(path).set(auth);
  const decide = (body, auth = headers()) => request(core).post(decisionPath).set(auth).send(body);
  const saved = () => WorkOrder.collection.findOne({ _id: order._id });
  const review = async () => {
    const { body } = await list().expect(200);
    expect(body.rows).toHaveLength(1);
    return { decision: 'link', reason: 'Service verified', revision: body.rows[0].revision, amendmentId: String(addition._id) };
  };
  beforeEach(async () => {
    await coreMongoose.model('Facility').collection.insertMany([{ _id: facility }, { _id: otherFacility }]);
    path = '/workorders/amendment-review/' + contract._id;
    addition = await seedPending();
    order = nativeWorkOrder({ completionDate: new Date('2026-02-14T15:00Z') });
    order.timeLogs[0].workDate = '2026-02-14';
    delete order.contractId;
    decisionPath = path + '/' + order._id;
    await WorkOrder.collection.insertOne(order);
    await Contract.collection.updateOne({ _id: contract._id }, { $set: {
      coveredAssets: [asset], 'amendments.0.status': 'applied', 'amendments.0.appliedAt': new Date('2026-03-03'),
    } });
    jest.spyOn(requireCore('axios'), 'create').mockImplementation(config => ({
      async get(url) {
        if (url !== '/contracts/' + contract._id + '/amendment-review-scope') throw new Error('Unexpected route');
        const result = await request(app).get(url).set(config.headers);
        if (result.status !== 200) throw Object.assign(new Error('Scope rejected'), { response: result });
        return { data: result.body };
      },
    }));
  });
  afterEach(async () => { await coreMongoose.model('Facility').deleteMany({}); });

  test('review is read-only and a confirmed link changes the requested month exactly once', async () => {
    const before = (await report().expect(200)).body.data;
    expect(before.pendingExposure).toBeNull();
    const { body } = await list().expect(200);
    expect(body.rows[0]).toMatchObject({ serviceDates: ['2026-02-14'], requested: order.requestDate.toISOString(),
      directCost: 100, blockers: [], laborMinutes: 120 });
    const payload = await review();
    expect(await saved()).toEqual(order);
    const attempts = await Promise.all([decide(payload), decide(payload)]);
    expect(attempts.map(result => result.status).sort()).toEqual([200, 409]);
    const record = await saved();
    expect(String(record.contractId)).toBe(String(contract._id));
    expect(record.amendmentReviews).toHaveLength(1);
    expect(String(record.amendmentReviews[0].actor)).toBe(String(actor));
    expect(record.amendmentReviews[0]).toMatchObject({ reason: payload.reason, decision: 'link', directCost: 100 });
    for (const key of ['economics','costs','timeLogs','partsUsed','travelLogs','requestDate','completionDate']) {
      expect(record[key]).toEqual(order[key]);
    }
    const after = (await report().expect(200)).body.data;
    expect(after.operatingEstimate.contribution).toBeCloseTo(before.operatingEstimate.contribution - 100);
    expect(after.contractValue).toBe(before.contractValue);
    expect(after.workOrders).toHaveLength(1);
    expect((await list()).body).toMatchObject({ rows: [], history: [{ decision: 'link' }] });
  });
  test('exclusion removes only this match and never assigns costs', async () => {
    const payload = await review();
    await decide({ ...payload, decision: 'exclude' }).expect(200);
    await decide(payload).expect(409);
    expect((await saved()).contractId).toBeUndefined();
    expect((await list()).body).toMatchObject({ rows: [], history: [{ decision: 'exclude' }] });
    expect((await report()).body.data.activity.total).toBe(0);
  });
  test('rejects cross-facility, unauthenticated, unauthorized and malformed requests', async () => {
    const payload = await review();
    await list({}).expect(401);
    await list(headers('admin', null)).expect(400);
    await list(headers('admin', otherFacility)).expect(404);
    for (const role of ['technician', 'customer', 'qa']) {
      await list(headers(role)).expect(403);
      await decide(payload, headers(role)).expect(403);
    }
    await decide(payload, headers('admin', otherFacility)).expect(409);
    await decide({ ...payload, actor: String(id()) }).expect(400);
    await decide({ ...payload, reason: ' ' }).expect(400);
    expect(await saved()).toEqual(order);
  });
  test('a changed order or withdrawn coverage invalidates a review', async () => {
    const payload = await review();
    await WorkOrder.collection.updateOne({ _id: order._id }, { $set: { updatedAt: new Date() } });
    await decide(payload).expect(409);
    const fresh = await review();
    await Contract.collection.updateOne({ _id: contract._id }, { $set: { coveredAssets: [] } });
    await decide(fresh).expect(409);
    expect((await saved()).amendmentReviews).toBeUndefined();
  });
  test('only requests in the retrospective window qualify', async () => {
    await WorkOrder.collection.insertMany([
      nativeWorkOrder({ contractId: null, requestDate: new Date('2026-02-09T23:59Z') }),
      nativeWorkOrder({ contractId: null, requestDate: new Date('2026-03-04') }),
      nativeWorkOrder({ contractId: id() }), nativeWorkOrder({ contractId: null, deletedAt: new Date() }),
      nativeWorkOrder({ contractId: null, status: 'Archived' }), nativeWorkOrder({ contractId: null, facilityId: otherFacility }),
    ]);
    await review();
    await Contract.collection.updateOne({ _id: contract._id }, { $set: { 'amendments.0.status': 'approved' } });
    expect((await list()).body.rows).toEqual([]);
  });
  test('blocks competing contract coverage and out-of-range work dates', async () => {
    await WorkOrder.collection.updateOne({ _id: order._id }, { $unset: { 'timeLogs.0.workDate': '' } });
    await decide(await review()).expect(409);
    await WorkOrder.collection.updateOne({ _id: order._id }, { $set: { 'timeLogs.0.workDate': '2026-02-08' } });
    await decide(await review()).expect(409);
    await WorkOrder.collection.updateOne({ _id: order._id }, { $set: { 'timeLogs.0.workDate': '2026-02-14' } });
    await Contract.collection.insertOne({ facilityId: facility, status: 'active', type: 'customer',
      startDate: contract.startDate, endDate: contract.endDate, coveredAssets: [asset] });
    await decide(await review()).expect(409);
    expect((await saved()).contractId).toBeUndefined();
  });
});

async function seedPending() {
  await coreMongoose.model('Asset').collection.insertOne({ _id: asset, facilityId: facility, ctrlNumber: 'TEST-42', model: 'Test model' });
  const amendment = { _id: id(), amendmentNumber: 'A1', date: new Date('2026-02-10'), submittedAt: new Date('2026-03-01'),
    status: 'submitted', changeType: 'add', items: [{ assetId: asset }], totalDelta: 1200 };
  await Contract.collection.updateOne({ _id: contract._id }, { $set: { amendments: [amendment] } });
  return amendment;
}
test('pending additions expose only eligible unlinked costs once, without changing contract reporting or records', async () => {
  const baseline = (await report().expect(200)).body.data;
  const amendment = await seedPending();
  const second = { ...amendment, _id: id(), amendmentNumber: 'A2', status: 'approved' };
  await Contract.collection.updateOne({ _id: contract._id }, { $push: { amendments: second } });
  const candidate = nativeWorkOrder({ requestDate: new Date('2026-02-10') });
  delete candidate.contractId;
  const unlinked = fields => nativeWorkOrder({ contractId: null, ...fields });
  await WorkOrder.collection.insertMany([candidate, unlinked({ status: 'Archived' }), unlinked({ deletedAt: new Date() }),
    unlinked({ assetId: id() }), unlinked({ facilityId: otherFacility }), unlinked({ facilityId: null }),
    unlinked({ requestDate: new Date('2026-02-09T23:59:59.999Z') }), unlinked({ requestDate: new Date('2026-03-01') }),
    nativeWorkOrder({ contractId: id() })]);
  const before = await Contract.findById(contract._id).lean();
  const data = (await report().expect(200)).body.data;
  expect(data.operatingEstimate).toEqual(baseline.operatingEstimate);
  expect(data.contractValue).toBe(baseline.contractValue);
  expect(data.activity.total).toBe(0);
  expect(data.pendingExposure).toMatchObject({ available: true, total: 100, knownSubtotal: 100,
    workOrders: [{ id: String(candidate._id), laborMinutes: 120, equipment: 'TEST-42 Test model', amendments: ['A1', 'A2'] }] });
  expect(data.pendingExposure.warnings.join(' ')).toMatch(/counted once/);
  expect(await Contract.findById(contract._id).lean()).toEqual(before);
  expect(await WorkOrder.collection.findOne({ _id: candidate._id })).toEqual(candidate);
});
test('partially priced pending work retains known cost without reporting a complete total', async () => {
  await seedPending();
  await WorkOrder.collection.insertOne(nativeWorkOrder({ contractId: null, travelLogs: [{ _id: id(), travelTime: 20 }] }));
  const data = (await report().expect(200)).body.data;
  expect(data.pendingExposure).toMatchObject({ available: true, total: null, knownSubtotal: 100 });
});
test('Core requires an admin and exact asset ownership for exposure lookups', async () => {
  await seedPending();
  const lookup = auth => request(core).get(unlinkedPath).set(auth).query({
    assetIds: String(asset), start: '2026-02-01T00:00:00.000Z', endExclusive: '2026-03-01T00:00:00.000Z'
  });
  await lookup({}).expect(401);
  await lookup(headers('technician')).expect(403);
  await lookup(headers('customer')).expect(403);
  await lookup(headers('admin', null)).expect(400);
  await lookup(headers('admin', otherFacility)).expect(404);
  await lookup(headers()).expect('Cache-Control', 'no-store').expect(200);
});
test('anonymous request is rejected before any Core request', async () => {
  await report(period, {}).expect(401);
  expect(forwarded).toHaveLength(0);
});
test.each(['technician', 'customer', 'viewer'])('%s cannot read the internal financial report', async role => {
  await report(period, headers(role)).expect(403);
  expect(forwarded).toHaveLength(0);
});
test('invalid signature is rejected rather than using test auth bypass', async () => {
  await report(period, { ...headers(), Authorization: 'Bearer not-a-valid-token' }).expect(403);
  expect(forwarded).toHaveLength(0);
});
test.each([null, 'invalid-facility'])('missing or invalid selected Facility (%s) is rejected', async selected => {
  await report(period, headers('admin', selected)).expect(400);
  expect(forwarded).toHaveLength(0);
});
test('Contract cannot be read under a different selected Facility', async () => {
  await report(period, headers('admin', otherFacility)).expect(404);
  expect(forwarded).toHaveLength(0);
});
test('global Contract cannot enter a Facility report', async () => {
  await Contract.collection.updateOne({ _id: contract._id }, { $unset: { facilityId: '' } });
  await report().expect(404);
  expect(forwarded).toHaveLength(0);
});
test('invalid Contract ID is rejected', async () => {
  await report(period, headers(), 'invalid-id').expect(400);
  expect(forwarded).toHaveLength(0);
});
test.each([
  { startDate: '2026-02-30', endDate: '2026-03-01' },
  { startDate: '2026-03-01', endDate: '2026-02-28' },
  { startDate: '2020-01-01', endDate: '2026-02-28' },
  { startDate: '2026-02-01' },
])('invalid reporting period %j fails before Core lookup', async query => {
  await report(query).expect(400);
  expect(forwarded).toHaveLength(0);
});
test('real Core projection and canonical serializer produce a traceable read-only report', async () => {
  const row = nativeWorkOrder();
  await WorkOrder.collection.insertOne(row);
  const before = { contract: await Contract.findById(contract._id).lean(), workOrder: await WorkOrder.collection.findOne({ _id: row._id }) };
  const auth = headers();
  const result = await report(period, auth).expect(200);
  expect(result.headers['cache-control']).toBe('no-store');
  const data = result.body.data;
  expect(data.contract).toMatchObject({ id: String(contract._id), facilityId: String(facility) });
  expect(data.contractValue).toBe(280);
  expect(data.operatingEstimate).toMatchObject({ contribution: 180, marginPercent: 64.29, blockers: [] });
  expect(data.activity).toMatchObject({ total: 1, closed: 1, open: 0, preventive: 1, laborHours: 2 });
  expect(data.costs.scopes.directMaintenance).toMatchObject({ total: 100, knownSubtotal: 100, isComplete: true });
  expect(data.workOrders).toHaveLength(1);
  expect(data.workOrders[0]).toMatchObject({ id: String(row._id), number: row.workOrderNumber, assetId: String(asset), cost: { total: 100 } });
  expect(data.contribution).toBeNull();
  expect(data.marginPercent).toBeNull();
  expect(forwarded).toEqual([{
    path: `/workorders/by-contract/${contract._id}`,
    headers: expect.objectContaining(auth),
    params: { start: '2026-02-01T00:00:00.000Z', end: '2026-02-28T23:59:59.999Z', dateField: 'reportingDate' },
  }]);
  expect(await Contract.findById(contract._id).lean()).toEqual(before.contract);
  expect(await WorkOrder.collection.findOne({ _id: row._id })).toEqual(before.workOrder);
});
test('request-date boundaries exclude archived, unlinked, other-Contract and foreign-Facility work', async () => {
  const first = nativeWorkOrder({ requestDate: new Date('2026-02-01T00:00:00.000Z') });
  const last = nativeWorkOrder({ requestDate: new Date('2026-02-28T23:59:59.999Z'), workOrderNumber: 900002 });
  await WorkOrder.collection.insertMany([first, last,
    nativeWorkOrder({ requestDate: new Date('2026-01-31T23:59:59.999Z') }),
    nativeWorkOrder({ requestDate: new Date('2026-03-01T00:00:00.000Z') }),
    nativeWorkOrder({ status: 'Archived' }), nativeWorkOrder({ contractId: id() }),
    nativeWorkOrder({ contractId: null }), nativeWorkOrder({ facilityId: otherFacility }),
  ]);
  const { body } = await report().expect(200);
  expect(body.data.workOrders.map(row => row.id).sort()).toEqual([String(first._id), String(last._id)].sort());
  expect(body.data.activity.total).toBe(2);
  expect(body.data.costs.scopes.directMaintenance.total).toBe(200);
});
test('Contract term clips the Core query and prorated value consistently', async () => {
  await Contract.collection.updateOne({ _id: contract._id }, { $set: { startDate: new Date('2026-02-10'), endDate: new Date('2026-02-20') } });
  const included = ['2026-02-19T23:59:59.999Z','2026-02-20T00:00:00.000Z','2026-02-20T23:59:59.999Z']
    .map(instant => nativeWorkOrder({requestDate:new Date(instant)}));
  await WorkOrder.collection.insertMany([...included,
    nativeWorkOrder({ requestDate: new Date('2026-02-09T23:59:59.999Z') }),
    nativeWorkOrder({ requestDate: new Date('2026-02-21T00:00:00.000Z') }),
  ]);
  const { body } = await report().expect(200);
  expect(body.data.contractValue).toBe(110);
  expect(body.data.workOrders.map(row => row.id).sort()).toEqual(included.map(row=>String(row._id)).sort());
  expect(forwarded[0].params).toMatchObject({ start: '2026-02-10T00:00:00.000Z', end: '2026-02-20T23:59:59.999Z' });
});
test('empty population reports no work without certifying period margin', async () => {
  const { body } = await report().expect(200);
  expect(body.data.activity.total).toBe(0);
  expect(body.data.workOrders).toEqual([]);
  expect(body.data.contribution).toBeNull();
});
test('legacy costs remain unknown through the real Core serializer', async () => {
  const legacy = nativeWorkOrder(); delete legacy.economics;
  await WorkOrder.collection.insertOne(legacy);
  const { body } = await report().expect(200);
  // No versioned economics envelope: Contract's established adapter rejects
  // the entire cost scope, even if Core can derive individual legacy amounts.
  expect(body.data.costs.scopes.directMaintenance).toMatchObject({ knownSubtotal: 0, total: null, isComplete: false });
  expect(body.data.workOrders[0].cost.missingComponents).toEqual([{ reason: 'canonical_cost_unavailable' }]);
  expect(body.data.workOrders[0].cost.total).toBeNull();
  expect(body.data.contribution).toBeNull();
});
test('versioned partial costs preserve priced labor while travel and the total remain unknown', async () => {
  await WorkOrder.collection.insertOne(nativeWorkOrder({ travelLogs: [{ _id: id(), travelTime: 30 }] }));
  const { body } = await report().expect(200);
  expect(body.data.costs.scopes.directMaintenance).toMatchObject({ knownSubtotal: 100, total: null, isComplete: false });
  expect(body.data.costs.components.internalLabor).toMatchObject({ knownSubtotal: 100, total: 100, isComplete: true });
  expect(body.data.workOrders[0].cost.missingComponents).toEqual(expect.arrayContaining([
    expect.objectContaining({ reason: 'travel_policy_unapproved' }),
  ]));
  expect(body.data.activity.travelHours).toBe(0.5);
  expect(body.data.contribution).toBeNull();
});
test('upstream outage returns unavailable rather than a complete empty report', async () => {
  coreResponse = () => { throw new Error('Synthetic private upstream diagnostic'); };
  const { body } = await report().expect(503);
  expect(body.data).toBeUndefined();
  expect(JSON.stringify(body)).not.toContain('private upstream diagnostic');
});
test('upstream response missing scope identifiers fails closed (older Core compatibility)', async () => {
  coreResponse = () => ({ data: { workOrders: [{ _id: String(id()), requestDate: '2026-02-15', timeLogs: [], partsUsed: [] }] } });
  await report().expect(503);
});
test('upstream foreign-Facility row fails closed even if Core returns it', async () => {
  coreResponse = () => ({ data: { workOrders: [nativeWorkOrder({ facilityId: otherFacility })] } });
  await report().expect(503);
});
test('successive requests carry their own JWT and selected Facility', async () => {
  const first = headers();
  actor = id();
  const second = headers('admin', otherFacility);
  expect(first.Authorization).not.toBe(second.Authorization);
  await report(period, first).expect(200);
  await Contract.collection.updateOne({ _id: contract._id }, { $set: { facilityId: otherFacility } });
  await report(period, second).expect(200);
  expect(forwarded.map(call => call.headers.Authorization)).toEqual([first.Authorization, second.Authorization]);
  expect(forwarded.map(call => call.headers['x-facility-id'])).toEqual([String(facility), String(otherFacility)]);
  expect(transport).toHaveBeenCalledTimes(2);
});

test('reads verified billing for the selected contract and facility only, without history or mutations', async () => {
  const scope = { contractId: contract._id, facilityId: facility };
  const fixture = (documentNumber, overrides = {}) => ({
    ...scope, ...overrides, keys: [documentNumber],
    documents: [{ kind: 'invoice', status: 'verified', history: [{ actor: 'private-actor' }],
      data: { documentNumber, documentDate: '2026-02-28', notes: 'private-note', evidence: 'private-source',
        periodStart: '2026-02-01', periodEnd: '2026-02-28',
        lines: [{ _id: id(), category: 'recurring', amountCents: 10001 }] } }],
  });
  const baseline = (await report().expect(200)).body.data;
  expect(baseline.billingReconciliation).toMatchObject({ available: true, issued: null, allocated: null });
  await Billing.collection.insertMany([fixture('A'), fixture('wrong-site', { facilityId: otherFacility }),
    fixture('wrong-contract', { contractId: id() })]);
  const before = await Billing.collection.findOne(scope);
  const { body: { data } } = await report().expect(200);
  expect(data.billingReconciliation.months).toEqual([expect.objectContaining({
    month: '2026-02', documents: ['A'], totals: expect.objectContaining({ net: 10001 }),
  })]);
  expect(JSON.stringify(data.billingReconciliation)).not.toMatch(/private-|wrong-/);
  expect(await Billing.collection.findOne(scope)).toEqual(before);
  expect(data.operatingEstimate).toEqual(baseline.operatingEstimate);
  expect(data.contractValue).toEqual(baseline.contractValue);
});

test('billing failure leaves the rest of the report available and does not reveal internal errors', async () => {
  jest.spyOn(Billing, 'find').mockImplementation(() => { throw new Error('private-database-error'); });
  const { body } = await report().expect(200);
  expect(body.data.billingReconciliation).toEqual({ available: false });
  expect(body.data.reconciliation).toBeDefined();
  expect(JSON.stringify(body)).not.toContain('private-database-error');
});

test('Wayne CT pattern: a scoped cancellation decision survives date filters and leaves finances intact', async () => {
  const linkId = id(), revisionId = id(), other = id();
  const path = '/contracts/'+contract._id;
  const range = { startDate:'2026-10-01',endDate:'2026-11-30',decisions:'1' };
  const link = { _id:linkId,vendorId:id(),nameSnapshot:'Block',coverageType:'full',
    startDate:new Date('2026-01-01'),endDate:new Date('2027-01-01'),annualCost:179832,
    coveredAssetIds:[asset,other],termChanges:[{_id:revisionId,effectiveDate:'2026-05-04',
      coveredAssetIds:[other],annualCost:80832}] };
  await Contract.collection.updateOne({_id:contract._id},{$set:{coveredAssets:[asset],vendorLinks:[link],
    vendorChangeLog:[{linkId,revisionId,reason:'CT cancelled',evidence:'May and June credit 16500'}]}});
  inventoryLookup.mockResolvedValue({data:{assets:[{_id:asset,facilityId:facility,status:'Active',ctrlNumber:'CT'}]}});
  const month = { month:'2026-10' };
  const schedule = request(app).get(path+'/equipment-billing').set(headers()).query(month);
  const {body:{token}} = await schedule.expect(200);
  await request(app).post(path+'/equipment-billing').set(headers()).query(month).send({
    token,action:'decision',assetId:String(asset),reason:'Replaced',state:'excluded',evidence:'Schedule'
  }).expect(201);
  const read = async (query=range) => (await report(query).expect(200)).body.data.coverageReview;
  const before = await Contract.collection.findOne({_id:contract._id});
  const queue = await read();
  const ct = queue.rows.find(r=>r.kind==='history');
  expect(ct.source).toMatchObject([{date:'2026-05-04',evidence:'May and June credit 16500'}]);
  const decision = {requestId:'review-test-0001',keys:[ct.key],status:'resolved',verified:true,
    version:0,reason:'Cancellation and issuance only',evidence:'Credit memo'};
  const save = (body,auth=headers()) => request(app).post(path+'/coverage-decisions').query(range).set(auth).send(body);
  await save(decision,headers('tech')).expect(403);
  await save(decision,headers('admin',otherFacility)).expect(404);
  await report(range,headers('admin',otherFacility)).expect(404);
  const portfolio = {...headers(),Authorization:`Bearer ${jwt.sign({sub:String(actor),role:'admin',
    facilities:[String(otherFacility)]},secret,{issuer:'cronus.api',audience:'cronus.app',expiresIn:'10m'})}`};
  await report(range,portfolio).expect(200);
  await save({...decision,verified:false}).expect(400);
  await save({...decision,keys:[ct.key,'unknown']}).expect(409);
  await save(decision).expect(201);
  await save(decision).expect(201);
  await save({...decision,requestId:'review-test-0002'}).expect(409);
  const next = await read({...range,endDate:'2026-10-31'});
  expect(next.rows.find(r=>r.kind==='history').status).toBe('resolved');
  expect(next.events).toHaveLength(1);
  expect(next.events[0].actor).toBe(String(actor));
  expect(await Contract.collection.findOne({_id:contract._id})).toEqual(before);
  expect((await read()).warnings).toEqual(queue.warnings);
  await save({...decision,version:1,requestId:'review-test-0003',status:'open',
    owner:'Reviewer',due:'2027-01-15'}).expect(201);
  await save({...decision,version:2,requestId:'review-test-0004'}).expect(201);
  await Contract.collection.updateOne({_id:contract._id},{$set:{'vendorChangeLog.0.reason':'Corrected terms'}});
  expect((await read()).rows.find(r=>r.kind==='history')).toMatchObject({status:'open',changed:true});
  expect((await Ledger.findById(contract._id)).events).toHaveLength(3);
});

test('grouped renewals append atomically and competing decisions cannot overwrite the winner',async()=>{
  const other=id(), ids=[asset,other];
  const range={startDate:'2025-02-01',endDate:'2025-02-28',decisions:'1'};
  await Contract.collection.updateOne({_id:contract._id},{$set:{startDate:new Date('2025-01-01'),
    coveredAssets:ids,vendorLinks:[{_id:id(),vendorId:id(),coverageType:'full',annualCost:7750,
      startDate:new Date('2025-01-01'),endDate:new Date('2025-02-15'),coveredAssetIds:ids}]}});
  inventoryLookup.mockResolvedValue({data:{assets:ids.map(_id=>({_id,facilityId:facility,status:'Active'}))}});
  const read=async()=> (await report(range).expect(200)).body.data.coverageReview;
  const rows=(await read()).rows.filter(r=>r.kind==='expiry');
  expect(rows).toHaveLength(2);
  const save=body=>request(app).post('/contracts/'+contract._id+'/coverage-decisions').query(range)
    .set(headers()).send({version:0,keys:rows.map(r=>r.key),status:'waiting',reason:'Verify renewal',
      evidence:'Email inquiry',owner:'Reviewer',due:'2027-01-05',requestId:'renewal-test-01',...body});
  await save({owner:''}).expect(400);
  await save({status:'pendingCredit'}).expect(400);
  await save({verified:true,status:'accepted',duties:'Team'}).expect(400);
  expect((await read()).events).toHaveLength(0);
  const results=await Promise.all([save({}),save({requestId:'renewal-test-02'})]);
  expect(results.map(r=>r.status).sort()).toEqual([201,409]);
  const queue=await read();
  expect(queue.events).toHaveLength(1);
  expect(queue.events[0].items).toHaveLength(2);
  expect(queue.rows.filter(r=>r.status==='waiting')).toHaveLength(2);
});

test('customer review groups early billing and repeated catch-up without posting a credit', async () => {
  const scope={facilityId:facility,contractId:contract._id};
  const path='/contracts/'+contract._id;
  await Contract.collection.updateOne({_id:contract._id},{$set:{coveredAssets:[asset]}});
  inventoryLookup.mockResolvedValue({data:{assets:[{_id:asset,facilityId:facility,status:'Active'}]}});
  const months=['2026-01','2026-02','2026-03','2026-04'];
  for (const [i,month] of months.entries()) {
    const end=month+'-'+[31,28,31,30][i];
    await Billing.collection.insertOne({...scope,__v:0,documents:[{kind:'invoice',status:'verified',
      data:{documentNumber:'test-'+i,documentDate:end,periodStart:month+'-01',periodEnd:end,
        lines:[{_id:id(),category:'recurring',amountCents:i<2?10000:30000}]}}]});
  }
  async function save(month,body) {
    const url=path+'/equipment-billing';
    const {token}=(await request(app).get(url).set(headers()).query({month}).expect(200)).body;
    await request(app).post(url).set(headers()).query({month}).send({token,evidence:'test',...body}).expect(201);
  }
  const decision={action:'decision',assetId:String(asset),reason:'synthetic'};
  await save(months[0],{...decision,state:'excluded'});
  await save(months[1],{...decision,state:'billable',annualCents:120000});
  for (const month of months) await save(month,{action:'confirm',invoiceStatus:'complete'});
  const range={startDate:'2026-01-01',endDate:'2026-04-30',decisions:'1',charges:'1'};
  const read=async q=>(await report(q).expect(200)).body.data;
  const before=await read(range);
  const rows=before.coverageReview.rows.filter(r=>r.charge);
  expect(rows.map(r=>r.kind)).toEqual(['earlyBilling','repeatCatchup','repeatCatchup']);
  await request(app).post(path+'/coverage-decisions').query(range).set(headers()).send({
    version:0,keys:rows.map(r=>r.key),status:'pendingCredit',reason:'Check credit',evidence:'test',
    owner:'Reviewer',due:'2026-05-10',requestId:'charge-review-01'}).expect(201);
  const after=await read({...range,startDate:'2026-04-01'});
  expect(after.coverageReview.rows.filter(r=>r.charge)).toMatchObject([{status:'pendingCredit',charge:{amountCents:20000}}]);
  expect(after.coverageReview.events[0].items).toHaveLength(3);
  expect((await read(range)).billingReconciliation.summary).toEqual(before.billingReconciliation.summary);
});

test('monthly dashboard matches equipment billing, detects stale evidence and preserves invoice detail', async () => {
  const scope = {facilityId:facility,contractId:contract._id};
  await Contract.collection.updateOne({_id:contract._id},{$set:{coveredAssets:[asset]}});
  inventoryLookup.mockResolvedValue({data:{assets:[{_id:asset,facilityId:facility,status:'Active'}]}});
  await Billing.collection.insertOne({...scope,__v:0,documents:[{kind:'invoice',status:'verified',
    data:{documentNumber:'D-1',documentDate:period.endDate,periodStart:period.startDate,periodEnd:period.endDate,
      lines:[{_id:id(),category:'recurring',amountCents:11500}]}}]});
  const path = '/contracts/'+contract._id+'/equipment-billing';
  const read = async () => (await request(app).get(path).set(headers()).query({month:'2026-02'}).expect(200)).body;
  const save = async body => request(app).post(path).set(headers()).query({month:'2026-02'})
    .send({token:(await read()).token,evidence:'private-test',...body}).expect(201);
  const dashboard = async () => (await report().expect(200)).body.data.billingReconciliation;
  await save({action:'decision',assetId:String(asset),reason:'private-test',state:'billable',annualCents:120000});
  const preview = await dashboard();
  expect(preview.months[0]).toMatchObject({subtotalCents:10000,preliminaryCents:1500,varianceCents:null});
  await save({action:'confirm',invoiceStatus:'complete'});
  const before = await Schedule.collection.findOne(scope);
  const result = await dashboard();
  expect(result.months[0]).toMatchObject((await read()).comparison);
  const queue = (await report().expect(200)).body.data.coverageReview;
  expect(queue.rows).toMatchObject([{kind:'responsibility', assetId:String(asset), from:'2026-02-01', through:'2026-02-28'}]);
  expect(JSON.stringify(queue)).not.toMatch(/private-test|inventoryKey|fingerprint|approvedBy/);
  expect(result.summary).toEqual({aboveCents:1500,belowCents:0,netCents:1500});
  expect(JSON.stringify(result)).not.toMatch(/private-test|inventoryKey|fingerprint|approvedBy/);
  expect(await Schedule.collection.findOne(scope)).toEqual(before);
  await Billing.collection.updateOne(scope,{$inc:{__v:1}});
  expect((await dashboard()).months[0]).toMatchObject({preliminaryCents:null,varianceCents:null,
    blockers:expect.arrayContaining(['Invoice evidence needs review'])});
  jest.spyOn(Schedule,'findOne').mockImplementation(()=>{throw new Error('private-test');});
  expect(await dashboard()).toMatchObject({comparisonUnavailable:true,issued:{net:11500}});
});

test('amendment scope includes the final day and distinguishes adjoining from overlapping terms',async()=>{
  const addition = await seedPending();
  await Contract.collection.updateOne({_id:contract._id},{$set:{
    startDate:new Date('2026-02-10'),endDate:new Date('2026-02-10'),coveredAssets:[asset],
    amendments:[{...addition,status:'applied',appliedAt:new Date('2026-02-12')}]
  }});
  const path='/contracts/'+contract._id+'/amendment-review-scope';
  const other = {_id:id(),type:'customer',status:'active',contractNumber:'TEST-ADJOINING',facilityId:facility,
    startDate:new Date('2026-02-11'),endDate:new Date('2026-02-28'),coveredAssets:[asset]};
  await Contract.collection.insertOne(other);
  const result=await request(app).get(path).set(headers()).expect(200);
  expect(result.body.end).toBe('2026-02-11T00:00:00.000Z');
  expect(result.body.ambiguous).toEqual([]);
  await Contract.collection.updateOne({_id:other._id},{$set:{
    startDate:new Date('2026-02-01'),endDate:new Date('2026-02-10')
  }});
  const shared=await request(app).get(path).set(headers()).expect(200);
  expect(shared.body.ambiguous).toEqual([String(asset)]);
});
test('completion fills only absent or null request dates within the reporting window', async () => {
  const completionDate = new Date('2026-02-01T00:00:00Z');
  const missing = nativeWorkOrder({ completionDate });
  delete missing.requestDate;
  await WorkOrder.collection.insertMany([missing,
    nativeWorkOrder({ requestDate: null, completionDate, workOrderNumber: 900002 }),
    nativeWorkOrder({ requestDate: new Date('2026-01-31'), completionDate }),
    nativeWorkOrder({ requestDate: null, completionDate: new Date('2026-03-01') }),
    nativeWorkOrder({ requestDate: null, completionDate: null }),
    nativeWorkOrder({ requestDate: null, completionDate, facilityId: otherFacility }),
    nativeWorkOrder({ requestDate: null, completionDate, status: 'Archived' }),
    nativeWorkOrder({ completionDate: new Date('2026-03-01'), workOrderNumber: 900003 }),
  ]);
  const { body: { data } } = await report().expect(200);
  expect(data.activity.total).toBe(3);
  expect(data.costs.scopes.directMaintenance.total).toBe(300);
  const fallback = data.workOrders.filter(r => r.dateSource === 'completion');
  expect(fallback).toHaveLength(2);
  for (const r of fallback) expect(r).toMatchObject({ requestDate: null, reportingDate: completionDate.toISOString() });
  expect(data.workOrders.find(r => r.dateSource === 'request').reportingDate).toBe('2026-02-15T12:00:00.000Z');
});
test('profitability and reconciliation agree across coverage, linkage and date boundaries', async () => {
  await Contract.collection.updateOne({ _id: contract._id }, { $set: { coveredAssets: [asset] } });
  const completionDate = new Date('2026-02-28T23:59:59.999Z');
  await WorkOrder.collection.insertMany([
    nativeWorkOrder({ assetId: id(), requestDate: null, completionDate }),
    nativeWorkOrder({ workOrderNumber: 900002 }),
    nativeWorkOrder({ contractId: null }), nativeWorkOrder({ contractId: id() }),
    nativeWorkOrder({ facilityId: otherFacility }), nativeWorkOrder({ status: 'Archived' }),
    nativeWorkOrder({ requestDate: new Date('2026-03-01'), completionDate }),
  ]);
  const result = await request(app).get('/contracts/' + contract._id + '/profitability')
    .set(headers()).query({ asOf: '2026-02-28' }).expect(200);
  const sigma = await report({ startDate: '2026-01-01', endDate: '2026-02-28' }).expect(200);
  expect(result.body.data.economicScopes).toEqual(sigma.body.data.costs.scopes);
  expect(result.body.data.economicScopes.directMaintenance).toMatchObject({ total: 200, workOrderCount: 2 });
});
