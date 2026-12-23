import { reconcileBilling } from '../billingReconciliation.js';
import { reportPeriod } from '../sigmaReportService.js';

const jan = { periodStart: '2024-01-01', periodEnd: '2024-01-31' };
const feb = { periodStart: '2024-02-01', periodEnd: '2024-02-29' };
const contract = { startDate: '2024-01-01', endDate: '2025-01-01' };
const charge = { _id: 'base', category: 'recurring', amountCents: 10000 };
const extra = { _id: 'repair', category: 'parts', amountCents: 2500 };
function invoice(lines = [charge], dates = jan, status = 'verified', documentNumber = 'A') {
  return { kind: 'invoice', status, data: { documentNumber, documentDate: '2024-01-31', ...dates, lines } };
}
function memo(originalLineId = 'base', amountCents = -1000, dates = {}) {
  return { kind: 'credit', status: 'verified', data: { documentNumber: 'C', documentDate: '2024-02-20',
    ...dates, lines: [{ category: 'credit', amountCents, originalLineId }] } };
}
const run = (documents, overrides = {}) => reconcileBilling({
  groups: [{ documents }], contract, generatedAt: new Date('2024-04-01'),
  period: reportPeriod('2024-01-01', '2024-02-29'), ...overrides,
});

test('original service month receives later credits while issue view uses document dates', () => {
  const docs = [memo(), invoice([charge, extra]), memo('repair', -250)];
  const result = run(docs, { period: reportPeriod('2024-01-01', '2024-01-31') });
  expect(result.issued.net).toBe(12500);
  expect(result.allocated).toMatchObject({ recurring: 10000, additional: 2500, credits: -1250,
    recurringCredits: -1000, netRecurring: 9000, net: 11250 });
  expect(result.months[0].flags).toEqual(['Issued outside range', 'Later credit']);
  const later = run(docs, { period: reportPeriod('2024-02-01', '2024-02-29') });
  expect(later.issued.net).toBe(-1250);
  expect(later.allocated).toBeNull();
  expect(later.months[0].flags).toContain('No verified recurring charge');
});

test('leap month line override, signed adjustment and duplicate candidates count exactly once', () => {
  const result = run([invoice([charge, { ...extra, ...feb }, { category: 'adjustment', amountCents: -51 }]),
    invoice([charge], jan, 'verified', 'B')]);
  expect(result.months[0].flags).toContain('Possible duplicate');
  expect(result.months[0].documents).toEqual(['A', 'B']);
  expect(result.months[0].totals.net).toBe(19949);
  expect(result.months[1].totals.additional).toBe(2500);
  expect(result.allocated.net).toBe(22449);
  expect(result.issued.net).toBe(22449);
});

test('count an itemized invoice once per service month across line overrides and later credits', () => {
  const itemized = invoice([charge, { ...charge, _id: 'feb', ...feb },
    { ...charge, _id: 'addition', amountCents: 500 }]);
  const result = run([], { groups: [
    { documents: [itemized, memo('addition', -200)] },
    { documents: [invoice([charge], feb, 'verified', 'B')] },
  ] });
  expect(result.months[0].flags).toEqual(['Later credit']);
  expect(result.months[0].totals.netRecurring).toBe(10300);
  expect(result.months[1].flags).toContain('Possible duplicate');
  expect(result.months[1].totals.netRecurring).toBe(20000);
});

test('draft-only gap, retired revisions, current month and verified zero remain distinct', () => {
  const result = run(['draft', 'superseded', 'voided'].map(status => invoice([charge], jan, status)),
    { generatedAt: new Date('2024-02-05') });
  expect(result.issued).toBeNull();
  expect(result.months[0].flags).toContain('Recurring draft excluded');
  expect(result.months[1].flags).toEqual(['Month not closed']);
  expect(run([invoice(), memo('base', -10000)]).months[0].totals.net).toBe(0);
});

test('unresolved lines are reported once without guessing allocations or crossing groups', () => {
  const docs = [invoice(), invoice([extra], {}), invoice([extra], { ...jan, periodEnd: feb.periodEnd }),
    invoice([extra], { ...jan, periodStart: '2024-01-10' }), memo('base', -50, feb)];
  const result = run([], { groups: [{ documents: docs }, { documents: [memo()] }] });
  expect(result.unallocated.map(l => l.reason)).toEqual(['Missing service dates', 'Multiple service months',
    'Partial service month', 'Conflicting credit dates', 'Original charge unavailable']);
  expect(result.allocated.net).toBe(10000);
  expect(result.issued.net).toBe(16450);
});

test('partial periods and out-of-term charges stay separate from service totals', () => {
  expect(run([invoice()], { period: reportPeriod('2024-01-02', '2024-01-31') }).unallocated[0].reason)
    .toBe('Partial report month');
  const result = run([invoice(), invoice([extra], feb)], {
    contract: { startDate: '2024-01-03', endDate: '2024-01-31' },
  });
  expect(result.allocated).toBeNull();
  expect(result.unallocated.map(l => l.reason)).toEqual(['Partial contract month', 'Outside contract']);
});

test('invalid or unsafe cent totals cannot produce a misleading report', () => {
  expect(() => run([invoice([{ ...charge, amountCents: 0.1 }])])).toThrow();
  expect(() => run([invoice([{ ...charge, amountCents: Number.MAX_SAFE_INTEGER }, extra])])).toThrow();
});
