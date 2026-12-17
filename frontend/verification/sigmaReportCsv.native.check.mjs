import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sigmaReportCsv } from '../src/utils/sigmaReportCsv.ts';
import { buildSigmaReport, reportPeriod } from '../../contract-service/src/services/sigmaReportService.js';

const report = await buildSigmaReport({
  contract: { _id: '000000000000000000000001', facilityId: '000000000000000000000002', name: '=HYPERLINK("unsafe")', contractNumber: 'Synthetic, "quoted"\ncontract', totalValue: 3650, startDate: '2026-01-01', endDate: '2027-01-01' },
  period: reportPeriod('2026-01-01', '2026-01-31'), generatedAt: new Date('2026-02-01'),
  coreClient: { get: async () => ({ data: { workOrders: [] } }) },
});
test('Excel-compatible CSV contains report context, limitations and supporting column labels', () => {
  const csv = sigmaReportCsv(report);
  assert.ok(csv.startsWith('\uFEFF'));
  for (const text of ['2026-01-01', '2026-01-31', '310', 'not a period expense ledger', 'Missing cost reasons', 'Unavailable']) assert.ok(csv.includes(text));
  assert.ok(csv.includes('"Synthetic, ""quoted""\ncontract"'));
});
test('reconciliation exports unavailability, signed deltas and sanitized exceptions', () => {
  const value = structuredClone(report);
  value.reconciliation.rate.changes.push({ number: '=change', effective: '2026-01-02', delta: -100, annualAfter: 3550 });
  value.reconciliation.assets.rows.push({ tag: '@tag', serial: 'serial', issues: ['Shared serial'] });
  value.reconciliation.terms.push({ vendor: '+test', reasons: ['Incomplete dates'] });
  const csv = sigmaReportCsv(value);
  for (const text of ['Contract reconciliation', 'billing variances","Unavailable', "'=change", '"-100"', "'@tag", "'+test", 'Shared serial']) {
    assert.ok(csv.includes(text), text);
  }
});
test('untrusted formula prefixes are neutralized including whitespace', () => {
  for (const name of ['=1+1', '+1', '-1', '@SUM(A1)', '\t=1', '\r\n=1']) {
    const csv = sigmaReportCsv({ ...report, contract: { ...report.contract, name } });
    assert.ok(csv.includes(`"'${name}"`));
  }
});
test('operating estimate exports signed numbers, warnings and unavailable accounting separately', () => {
  const csv = sigmaReportCsv(report);
  assert.ok(csv.includes('"Estimated operating contribution before overhead","310"'));
  assert.ok(csv.includes('"Contribution","Unavailable"'));
  assert.ok(csv.includes('No linked work orders'));
  const estimate = { contribution: -31, marginPercent: -10, blockers: [], cautions: [] };
  const loss = sigmaReportCsv({ ...report, operatingEstimate: estimate });
  assert.ok(loss.includes('"Estimated operating margin (%)","-10"'));
  assert.ok(loss.includes('"Estimated operating contribution before overhead","-31"'));
  const blocked = sigmaReportCsv({ ...report, operatingEstimate: {
    contribution: null, marginPercent: null, blockers: ['Verify vendor overlap'], cautions: []
  } });
  assert.ok(blocked.includes('"Estimated operating margin (%)","Unavailable"'));
  assert.ok(blocked.includes('"Estimate unavailable","Verify vendor overlap"'));
});
test('partial costs export known subtotal and blank unknown total, never zero total', () => {
  const copy = structuredClone(report);
  copy.costs.scopes.directMaintenance = { knownSubtotal: 125, total: null, isComplete: false, missingComponents: [{ reason: 'labor_unknown' }], workOrderCount: 1, fullyPricedCount: 0 };
  assert.ok(sigmaReportCsv(copy).includes('"directMaintenance","125","","false","0","1"'));
});
test('pending work is separate, spreadsheet-safe and explicit about unknown totals', () => {
  const csv = sigmaReportCsv({ ...report, pendingExposure: {
    available: true, knownSubtotal: 75, total: null, warnings: ['Incomplete'],
    amendments: [{ number: 'A1', status: 'submitted', effectiveDate: '2026-01-01', annualDelta: 500 }],
    workOrders: [{ number: 42, requestDate: '2026-01-12', equipment: '=TEST()', amendments: ['A1'],
      type: 'PM', status: 'Completed', laborMinutes: 45, knownSubtotal: 75, total: null }]
  } });
  assert.ok(csv.includes('"Recorded exposure","Unavailable"'));
  assert.ok(csv.includes("'=TEST()"));
  assert.ok(csv.includes('"Estimated operating contribution before overhead","310"'));
  assert.ok(sigmaReportCsv({ ...report, pendingExposure: { available: false, message: 'Lookup failed' } })
    .includes('"Unavailable","Lookup failed"'));
});
