import { contractEndExclusive } from './contractDates.js';
// Current verified documents, in integer cents. Issue and service totals are
// two views of the same charges and must never be added together.
const day = 86400000;
const dateKey = date => date.toISOString().slice(0, 10);
const recurring = category => category === 'recurring' || category === 'adjustment';
const empty = () => ({ recurring: 0, additional: 0, credits: 0, recurringCredits: 0,
  netRecurring: 0, net: 0, lines: 0 });

function add(total, amount, category, credit) {
  if (!Number.isSafeInteger(amount)) throw new Error('Invalid billing amount');
  const bucket = credit ? 'credits' : recurring(category) ? 'recurring' : 'additional';
  total[bucket] += amount;
  total.net += amount;
  if (recurring(category)) {
    total.netRecurring += amount;
    if (credit) total.recurringCredits += amount;
  }
  total.lines++;
  if (!Object.values(total).every(Number.isSafeInteger)) throw new Error('Unsafe billing total');
}

function serviceDates(line, data) {
  const source = line.periodStart || line.periodEnd ? line : data;
  return source.periodStart && source.periodEnd ? [source.periodStart, source.periodEnd] : null;
}

function calendar(period, contract, generatedAt) {
  const months = new Map();
  const termEnd = contractEndExclusive(contract);
  const cursor = new Date(period.start);
  cursor.setUTCDate(1);
  while (cursor < period.endExclusive) {
    const first = new Date(cursor);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    const month = dateKey(first).slice(0, 7);
    let boundary = null;
    if (cursor <= new Date(contract.startDate) || first >= termEnd) boundary = 'Outside contract';
    else if (first < new Date(contract.startDate) || cursor > termEnd) boundary = 'Partial contract month';
    else if (first < period.start || cursor > period.endExclusive) boundary = 'Partial report month';
    months.set(month, { month, start: dateKey(first), end: dateKey(new Date(+cursor - day)),
      boundary, closed: cursor <= generatedAt, totals: empty(), documents: new Set(),
      flags: new Set(), recurringInvoices: 0, draft: false });
  }
  return months;
}

export function reconcileBilling({ groups, period, contract, generatedAt, includeComparisonFacts = false }) {
  const months = calendar(period, contract, generatedAt);
  const issued = empty(), allocated = empty(), unallocated = [];
  const inRange = date => date >= period.startDate && date <= period.endDate;
  for (const { documents } of groups) {
    const originals = new Map();
    for (const doc of documents) {
      if (doc.kind !== 'invoice' || doc.status !== 'verified') continue;
      for (const line of doc.data.lines) {
        originals.set(String(line._id), { line, data: doc.data });
      }
    }

    for (const { status, kind, data } of documents) {
      if (status !== 'verified' && status !== 'draft') continue;
      const credit = kind === 'credit';
      // One invoice can itemize many additions and cover several service months.
      // Count it once in each allocated month, independently of its display number.
      const countedMonths = new Set();
      for (const line of data.lines) {
        const original = credit ? originals.get(String(line.originalLineId)) : { line, data };
        const dates = original && serviceDates(original.line, original.data);
        const category = original?.line.category;
        const month = dates && months.get(dates[0].slice(0, 7));
        // A credit inherits its target's classification. Unknown targets and
        // undated recurring lines can affect any month in the comparison.
        const relevant = !['parts', 'service', 'project', 'pass-through', 'other'].includes(category);
        const markAffected = key => {
          if (!includeComparisonFacts || !relevant) return;
          for (const row of months.values()) {
            if (!dates || (row.end >= dates[0] && row.start <= dates[1])) row[key] = true;
          }
        };
        if (status === 'draft') {
          markAffected('pendingRecurring');
          if (month && !credit && recurring(category)) month.draft = true;
          continue;
        }
        const amount = line.amountCents;
        const issuedHere = inRange(data.documentDate);
        if (issuedHere) add(issued, amount, category, credit);

        // Include undated charges in the review queue even if issued outside
        // the window. Their service month cannot be inferred from issue date.
        if (dates && (dates[1] < period.startDate || dates[0] > period.endDate)) continue;
        const memoDates = credit && serviceDates(line, data);
        let reason;
        if (!original) reason = 'Original charge unavailable';
        else if (!dates) reason = 'Missing service dates';
        else if (memoDates && (memoDates[0] !== dates[0] || memoDates[1] !== dates[1])) reason = 'Conflicting credit dates';
        else if (dates[0].slice(0, 7) !== dates[1].slice(0, 7)) reason = 'Multiple service months';
        else if (month.boundary) reason = month.boundary;
        else if (dates[0] !== month.start || dates[1] !== month.end) reason = 'Partial service month';

        if (reason) {
          markAffected('unresolvedRecurring');
          unallocated.push({ number: data.documentNumber, issued: data.documentDate,
            category: line.category, amount, start: dates?.[0], end: dates?.[1], reason });
          if (dates) for (const row of months.values()) {
            if (row.end >= dates[0] && row.start <= dates[1]) row.flags.add('Unallocated lines');
          }
          continue;
        }
        if (includeComparisonFacts && !credit && category === 'adjustment') {
          month.adjustments = (month.adjustments ?? 0) + amount;
          if (!Number.isSafeInteger(month.adjustments)) throw new Error('Unsafe adjustment total');
        }
        add(month.totals, amount, category, credit);
        if (recurring(category)) month.hasRecurring = true;
        else if (relevant) month.unresolvedRecurring = true;
        add(allocated, amount, category, credit);
        month.documents.add(data.documentNumber);
        if (credit) month.documents.add(original.data.documentNumber);
        if (!issuedHere) month.flags.add('Issued outside range');
        if (credit && data.documentDate > month.end) month.flags.add('Later credit');
        if (category === 'unclassified') month.flags.add('Unclassified charge');
        if (!credit && category === 'recurring' && !countedMonths.has(month.month)) {
          countedMonths.add(month.month);
          month.recurringInvoices++;
          if (month.recurringInvoices > 1) month.flags.add('Possible duplicate');
        }
      }
    }
  }

  const rows = [];
  for (const row of months.values()) {
    if (row.boundary) row.flags.add(row.boundary);
    else if (!row.closed) row.flags.add('Month not closed');
    if (row.draft) row.flags.add('Recurring draft excluded');
    if (!row.boundary && row.closed && !row.recurringInvoices && !row.flags.has('Unallocated lines')) {
      row.flags.add('No verified recurring charge');
    }
    const facts = includeComparisonFacts ? { comparisonFacts: {
      adjustments: row.adjustments ?? 0, hasRecurring: !!row.hasRecurring, recurringInvoices: row.recurringInvoices,
      closed: row.closed, fullMonth: !row.boundary,
      pending: !!row.pendingRecurring, unresolved: !!row.unresolvedRecurring,
    } } : {};
    rows.push({ ...facts, month: row.month, totals: row.totals.lines ? row.totals : null,
      documents: [...row.documents].sort(), flags: [...row.flags].sort() });
  }
  return { available: true, issued: issued.lines ? issued : null,
    allocated: allocated.lines ? allocated : null, months: rows, unallocated };
}
