import { contractEndExclusive } from './contractDates.js';
// Inputs are approved customer schedules, never vendor prices, invoice amounts
// or the contract's cumulative base. Month intervals are [from, until).
export const monthPattern = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/;
export const decisions = ['billable', 'excluded', 'warranty', 'review'];
const validMonth = value => typeof value === 'string' && monthPattern.test(value);
const id = value => (typeof value === 'string' || value?._bsontype === 'ObjectId') &&
  /^[a-f\d]{24}$/i.test(String(value));
const text = value => typeof value === 'string' && !!value.trim();
const date = value => value instanceof Date && Number.isFinite(+value);

export function validDecision(item) {
  return id(item.assetId) && validMonth(item.from) &&
    (item.until === null || (validMonth(item.until) && item.until > item.from)) &&
    decisions.includes(item.state) && text(item.reason) && text(item.evidence) &&
    date(item.decidedAt) && id(item.decidedBy) &&
    (item.state === 'billable'
      ? Number.isSafeInteger(item.annualCents) && item.annualCents >= 0
      : item.annualCents == null);
}

// Round only the aggregate. Integer arithmetic avoids losing a cent near
// the safe-integer limit. A positive half cent rounds up.
export const monthly = annual => Number((BigInt(annual) + 6n) / 12n);

function calculateMonth(month, revision, items, flags) {
  const active = new Map();
  for (const item of items) {
    if (!item || !validDecision(item)) {
      flags.add('Invalid decision');
      continue;
    }
    if (month < item.from || (item.until !== null && month >= item.until)) continue;
    const key = String(item.assetId).toLowerCase();
    if (active.has(key)) {
      flags.add('Overlapping decisions');
      active.set(key, null);
    } else active.set(key, item);
  }

  if (!revision?.confirmedMonths?.includes(month)) flags.add('Schedule incomplete');
  let annual = 0;
  for (const item of active.values()) {
    if (!item) continue;
    if (item.state === 'review') flags.add('Equipment requires review');
    if (item.state !== 'billable') continue;
    annual += item.annualCents;
    if (!Number.isSafeInteger(annual)) throw new RangeError('Unsafe annual total');
  }
  return { month, supportedAnnualCents: annual,
    expectedCents: flags.size ? null : monthly(annual), flags: [...flags] };
}

export function approvedRevision(schedule) {
  const latest = Array.isArray(schedule?.revisions) ? schedule.revisions.at(-1) : null;
  return latest && id(latest.approvedBy) && date(latest.approvedAt) &&
    text(latest.evidence) && Array.isArray(latest.confirmedMonths) &&
    Array.isArray(latest.items) ? latest : null;
}

// A revision replaces the whole previous schedule, including the set of
// months confirmed complete. A new revision must retain historical periods.
export function expectedBilling({ contract, schedule, period }) {
  if (contract.type !== 'customer' || !id(contract._id) || !id(contract.facilityId) ||
      (schedule && (!id(schedule.contractId) || !id(schedule.facilityId) ||
        String(schedule.contractId) !== String(contract._id) ||
        String(schedule.facilityId) !== String(contract.facilityId)))) {
    throw new Error('Invalid customer schedule scope');
  }
  const start = contract.startDate, end = contractEndExclusive(contract);
  if (!date(contract.endDate)) throw new Error('Invalid billing period');
  if (![start, end, period.start, period.endExclusive].every(date) ||
      start >= end || period.start >= period.endExclusive) throw new Error('Invalid billing period');

  const revision = approvedRevision(schedule);
  const months = [];
  const cursor = new Date(period.start);
  cursor.setUTCDate(1);
  cursor.setUTCHours(0, 0, 0, 0);
  while (cursor < period.endExclusive) {
    const first = new Date(cursor);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    const month = first.toISOString().slice(0, 7);
    const flags = new Set();
    const outside = cursor <= start || first >= end;
    if (outside) flags.add('Outside contract');
    else if (first < start || cursor > end) flags.add('Partial contract month');
    if (first < period.start || cursor > period.endExclusive) flags.add('Partial report month');
    months.push(calculateMonth(month, revision, outside ? [] : revision?.items ?? [], flags));
  }
  let total = 0;
  for (const row of months) {
    if (row.expectedCents === null) return { months, expectedCents: null };
    total += row.expectedCents;
    if (!Number.isSafeInteger(total)) throw new RangeError('Unsafe period total');
  }
  return { months, expectedCents: total };
}
