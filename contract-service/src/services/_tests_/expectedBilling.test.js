import Schedule from '../../models/EquipmentBillingSchedule.js';
import { expectedBilling } from '../expectedBilling.js';

const key = n => String(n).padStart(24, '0');
const day = value => new Date(value + 'T00:00:00Z');
const contract = { type: 'customer', _id: key(1), facilityId: key(2),
  startDate: day('2024-01-01'), endDate: day('2025-01-01'), totalValue: 999999 };
const period = { start: day('2024-01-01'), endExclusive: day('2024-04-01') };
const item = (n, fields = {}) => ({ assetId: key(n), from: '2024-01', until: null,
  state: 'billable', annualCents: 120000, evidence: 'Schedule A', reason: 'Opening',
  decidedBy: key(8), decidedAt: day('2023-12-01'), ...fields });
const revision = items => ({ items, approvedBy: key(9), approvedAt: day('2023-12-02'),
  evidence: 'Approved inventory', confirmedMonths: ['2024-01', '2024-02', '2024-03'] });
const schedule = items => ({ facilityId: contract.facilityId, contractId: contract._id,
  revisions: [revision(items)] });
const run = (items, overrides = {}) =>
  expectedBilling({ contract, schedule: schedule(items), period, ...overrides });
const amounts = result => result.months.map(row => row.expectedCents);

test('a new complete revision replaces the previous snapshot without adding the base', () => {
  const data = schedule([item(3)]);
  data.revisions.push(revision([item(3, { until: '2024-02' }),
    item(3, { from: '2024-02', annualCents: 240000 })]));
  const model = new Schedule(data);
  expect(model.validateSync()).toBeUndefined();
  expect(amounts(run([], { schedule: model.toObject() }))).toEqual([10000, 20000, 20000]);
  expect(model.revisions[0].items[0].until).toBeNull();
});

test('round once per month then sum the monthly amounts', () => {
  const result = run([3, 4].map(n => item(n, { annualCents: 10000 })));
  expect(amounts(result)).toEqual([1667, 1667, 1667]);
  expect(result.expectedCents).toBe(5001);
  expect(amounts(run([item(3, { annualCents: 6 })]))[0]).toBe(1);
});

test('retirement cutoff, warranty and replacement each have independent dates', () => {
  const result = run([item(3, { until: '2024-02' }),
    item(4, { from: '2024-02', until: '2024-03', state: 'warranty', annualCents: undefined }),
    item(4, { from: '2024-03', annualCents: 60000 })]);
  expect(amounts(result)).toEqual([10000, 0, 5000]);
});

test('overlapping decisions exclude both prices from the supported subtotal only while overlapping', () => {
  const result = run([item(3), item(4), item(4, { from: '2024-02', until: '2024-03' })]);
  expect(amounts(result)).toEqual([20000, null, 20000]);
  expect(result.months[1].supportedAnnualCents).toBe(120000);
  expect(result.expectedCents).toBeNull();
});

test('only explicit confirmations allow a zero or an empty schedule', () => {
  expect(run([item(3, { annualCents: 0 })]).expectedCents).toBe(0);
  expect(run([item(3, { state: 'excluded', annualCents: undefined })]).expectedCents).toBe(0);
  expect(run([], { schedule: null }).expectedCents).toBeNull();
  const data = schedule([]);
  data.revisions[0].confirmedMonths.pop();
  expect(amounts(run([], { schedule: data }))).toEqual([0, 0, null]);
});

test('unresolved identities or mid-month decisions block the affected month', () => {
  expect(amounts(run([item(3), item(4, { state: 'review', annualCents: undefined,
    from: '2024-02', until: '2024-03' })]))).toEqual([10000, null, 10000]);
});

test.each([{ annualCents: undefined }, { annualCents: -1 }, { annualCents: 1.25 },
  { evidence: ' ' }, { until: undefined }, { until: '2024-01' }, { from: '2024-13' },
  { state: 'warranty' }])('reject invalid decisions %j', fields => {
  const items = [item(3, fields)];
  expect(new Schedule(schedule(items)).validateSync()).toBeDefined();
  expect(run(items).expectedCents).toBeNull();
});

test('partial windows, leap February and inclusive contract end', () => {
  expect(amounts(run([item(3)], { contract: { ...contract, endDate: day('2024-03-01') },
    period: { ...period, start: day('2024-01-02') } }))).toEqual([null, 10000, null]);
  expect(amounts(run([item(3)], { contract: { ...contract, startDate: day('2024-01-15') },
    period: { ...period, endExclusive: day('2024-03-30') } }))).toEqual([null, 10000, null]);
});

test.each([{ facilityId: key(7) }, { _id: key(7) }, { type: 'vendor' }])(
  'reject wrong scope %j', changes => {
    expect(() => run([], { contract: { ...contract, ...changes } })).toThrow(/scope/);
  });

test('unsafe annual totals are rejected', () => {
  expect(() => run([item(3, { annualCents: Number.MAX_SAFE_INTEGER }), item(4)])).toThrow(/Unsafe/);
});

test('missing approval never falls back to a prior confirmed amount', () => {
  const data = schedule([item(3)]);
  data.revisions.push({ ...revision([item(4)]), approvedBy: null });
  expect(run([], { schedule: data }).expectedCents).toBeNull();
});

test('three annual charges of 10,000 dollars yield exactly 2,500 dollars monthly', () => {
  const result = run([3, 4, 5].map(n => item(n, { annualCents: 1000000 })));
  expect(amounts(result)).toEqual([250000, 250000, 250000]);
});
