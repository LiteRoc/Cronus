import { billingVariance } from '../billingVariance.js';
import { reconcileBilling } from '../billingReconciliation.js';
import { reportPeriod } from '../sigmaReportService.js';

const key = n => String(n).padStart(24, '0');
const scope = { facilityId: key(1), contractId: key(2) };
const contract = { facilityId: scope.facilityId, _id: scope.contractId, type: 'customer',
  startDate: new Date('2024-01-01'), endDate: new Date('2025-01-01') };
const period = reportPeriod('2024-01-01', '2024-01-31');
const generatedAt = new Date('2024-04-01');
const schedule = { ...scope, revisions: [{ approvedBy: key(3), approvedAt: contract.startDate,
  evidence: 'Opening schedule', confirmedMonths: ['2024-01', '2024-02'], items: [
    { assetId: key(4), decidedAt: contract.startDate, decidedBy: key(3), reason: 'Opening',
      evidence: 'Equipment list', from: '2024-01', until: null, state: 'billable', annualCents: 120000 },
  ] }] };
const proof = { ...scope, month: '2024-01', evidence: 'Independent register', status: 'complete' };
const charge = { _id: 'a', category: 'recurring', amountCents: 10000 };
const parts = { _id: 'p', category: 'parts', amountCents: 3000 };
const invoice = (lines = [charge], fields = {}) => ({ kind: 'invoice', status: 'verified',
  data: { documentNumber: 'A', documentDate: '2024-01-31', periodStart: '2024-01-01',
    periodEnd: '2024-01-31', lines, ...fields } });
const credit = (originalLineId, amountCents) => ({ kind: 'credit', status: 'verified',
  data: { documentNumber: 'C' + originalLineId + amountCents, documentDate: '2024-03-01',
    lines: [{ category: 'credit', originalLineId, amountCents }] } });
const run = (documents, overrides = {}) => billingVariance({ contract, schedule, generatedAt,
  groups: [{ ...scope, documents }], period, confirmations: [proof],
  rate: { possibleDuplicate: false }, ...overrides });

test.each([[10000, 'matched'], [9999, 'below'], [10001, 'above']])(
  'compares %i cents against the schedule', (amountCents, status) => {
    const result = run([invoice([{ ...charge, amountCents }])]);
    expect(result.months[0]).toMatchObject({ status, expectedCents: 10000, actualCents: amountCents });
    expect(result.varianceCents).toBe(amountCents - 10000);
    expect(JSON.stringify(result)).not.toContain(proof.evidence);
  });

test('later recurring credits and signed adjustments count once, parts credits stay separate', () => {
  const result = run([invoice([charge, parts, { _id: 's', category: 'adjustment', amountCents: -50 }]),
    credit('a', -500), credit('p', -800), credit('a', -1000)]);
  expect(result.issued.net).toBe(12950);
  expect(result.allocated.net).toBe(10650);
  expect(result.months[0]).toMatchObject({ actualCents: 8450, varianceCents: -1550, status: 'below' });
});

test('fully credited zero differs from missing, parts-only and confirmed no billing', () => {
  expect(run([invoice(), credit('a', -10000)]).varianceCents).toBe(-10000);
  expect(run([]).months[0].actualCents).toBeNull();
  expect(run([invoice([parts])]).varianceCents).toBeNull();
  const noBilling = { confirmations: [{ ...proof, status: 'no-recurring' }] };
  expect(run([invoice([parts])], noBilling).varianceCents).toBe(-10000);
  expect(run([invoice()], noBilling).varianceCents).toBeNull();
  expect(run([], { groups: null })).toEqual({ available: false });
});

test.each([
  { confirmations: [] }, { confirmations: [proof, proof] }, { schedule: null },
  { rate: { possibleDuplicate: true } }, { generatedAt: new Date('2024-01-15') },
])('unconfirmed months retain observed amounts and withhold totals %#', overrides => {
  const result = run([invoice()], overrides);
  expect(result.months[0]).toMatchObject({ status: 'pending', actualCents: 10000 });
  expect(result.comparableTotals).toBeNull();
  expect(result.varianceCents).toBeNull();
});

test.each([
  invoice([{ ...charge, _id: 'b' }], { documentNumber: 'B' }),
  invoice([charge], { periodStart: undefined, periodEnd: undefined }),
  invoice([charge], { periodStart: '2024-01-15' }),
  credit('missing', -1), { ...invoice(), status: 'draft' },
  { ...credit('a', -50), status: 'draft' },
])('unresolved charges and credits block comparison %#', doc => {
  expect(run([invoice(), doc]).varianceCents).toBeNull();
});

test('an undated parts line does not block recurring comparison', () => {
  expect(run([invoice(), invoice([parts], { periodStart: undefined, periodEnd: undefined })])
    .varianceCents).toBe(0);
});

test('partial comparison excludes a leap-month gap from both sides', () => {
  const result = run([invoice()], { period: reportPeriod('2024-01-01', '2024-02-29') });
  expect(result).toMatchObject({ comparableCount: 1, excludedMonths: ['2024-02'], varianceCents: null,
    comparableTotals: { expectedCents: 10000, actualCents: 10000, varianceCents: 0 } });
});

test('rejects foreign billing groups and confirmations', () => {
  expect(() => run([], { groups: [{ ...scope, facilityId: key(8), documents: [] }] })).toThrow(/scope/);
  expect(() => run([], { confirmations: [{ ...proof, contractId: key(9) }] })).toThrow(/scope/);
});

test('two confirmed months sum signed differences and preserve observed report fields', () => {
  const documents = [invoice(), invoice([{ ...charge, _id: 'b', amountCents: 10250 }], {
    documentNumber: 'B', documentDate: '2024-02-29', periodStart: '2024-02-01', periodEnd: '2024-02-29',
  }), credit('a', -100)];
  const range = reportPeriod('2024-01-01', '2024-02-29');
  const result = run(documents, { period: range, confirmations: [proof, { ...proof, month: '2024-02' }] });
  expect(result).toMatchObject({ comparableCount: 2, excludedMonths: [], varianceCents: 150,
    comparableTotals: { expectedCents: 20000, actualCents: 20150, varianceCents: 150 } });
  const observed = reconcileBilling({ groups: [{ documents }], contract, generatedAt, period: range });
  expect(result).toMatchObject(observed);
  for (const row of observed.months) expect(Object.keys(row)).toEqual(['month', 'totals', 'documents', 'flags']);
  expect(result.months[0]).not.toHaveProperty('comparisonFacts');
});

test('conflicting credit dates prevent a confirmed variance', () => {
  const memo = credit('a', -100);
  memo.data.periodStart = '2024-02-01';
  memo.data.periodEnd = '2024-02-29';
  expect(run([invoice(), memo]).months[0].blockers).toContain('Recurring allocation unresolved');
});
