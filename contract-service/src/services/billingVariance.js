import { reconcileBilling } from './billingReconciliation.js';
import { expectedBilling, monthly } from './expectedBilling.js';

function safe(value) {
  if (!Number.isSafeInteger(value)) throw new RangeError('Unsafe billing comparison');
  return value;
}

function checkScope(record, contract) {
  if (String(record.contractId) !== String(contract._id) ||
      String(record.facilityId) !== String(contract.facilityId)) {
    throw new Error('Invalid billing comparison scope');
  }
}

// Confirmations are independent evidence for this snapshot, supplied by a
// trusted caller. Never derive completeness from the presence of invoices.
function compare(row, basis, confirmations, rate) {
  const { comparisonFacts: facts, ...observed } = row;
  const blockers = [...basis.flags];
  const proof = confirmations.length === 1 ? confirmations[0] : null;
  const confirmed = typeof proof?.evidence === 'string' && proof.evidence.trim() &&
    ['complete', 'no-recurring'].includes(proof.status);
  if (!confirmed) blockers.push('Invoice history unconfirmed');
  if (rate?.possibleDuplicate !== false) blockers.push('Opening baseline unresolved');
  if (!facts.closed) blockers.push('Month not closed');
  if (facts.pending) blockers.push('Recurring draft pending');
  if (facts.unresolved) {
    blockers.push('Recurring allocation unresolved');
  }
  if (facts.recurringInvoices > 1) blockers.push('Possible duplicate');

  let actual = facts.hasRecurring ? row.totals.netRecurring : null;
  if (confirmed && proof.status === 'no-recurring') {
    if (facts.hasRecurring) blockers.push('Conflicting no-billing evidence');
    else if (!facts.pending && !facts.unresolved && facts.closed && facts.fullMonth) actual = 0;
  } else if (!facts.recurringInvoices) blockers.push('Missing recurring invoice');

  const variance = blockers.length || actual === null || basis.expectedCents === null
    ? null : safe(actual - basis.expectedCents);
  const status = variance === null ? 'pending' : variance === 0 ? 'matched'
    : variance > 0 ? 'above' : 'below';
  return { ...observed, supportedAnnualCents: basis.supportedAnnualCents,
    expectedCents: basis.expectedCents, actualCents: actual, varianceCents: variance,
    status, blockers };
}

// Pure backend calculation. The caller must supply the same scoped report
// inputs for both views. Null groups represent a failed read, [] a successful one.
export function billingVariance({ contract, schedule, period, groups, generatedAt,
  confirmations = [], rate, monthContext }) {
  if (groups == null) return { available: false };
  if (!(generatedAt instanceof Date) || !Number.isFinite(+generatedAt)) {
    throw new Error('Invalid generation time');
  }
  const expected = expectedBilling({ contract, schedule, period });
  for (const group of groups) checkScope(group, contract);
  for (const proof of confirmations) checkScope(proof, contract);
  const observed = reconcileBilling({ contract, groups, period, generatedAt, includeComparisonFacts: true });
  const totals = { expectedCents: 0, actualCents: 0, varianceCents: 0 };
  const excludedMonths = [];
  const months = observed.months.map((row, index) => {
    const basis = expected.months[index];
    if (basis?.month !== row.month) throw new Error('Inconsistent service months');
    const context = monthContext?.(row.month);
    if (context?.blockers.length) {
      basis.flags.push(...context.blockers);
      basis.expectedCents = null;
    }
    const proofs = context?.staleInvoice ? [] : confirmations.filter(p => p.month === row.month);
    const result = compare(row, basis, proofs,
      context ? context.rate : rate);
    if (context) {
      if (context.staleInvoice) result.blockers.push('Invoice evidence needs review');
      result.adjustmentCents = row.comparisonFacts.adjustments;
      result.subtotalCents = basis.flags.every(flag => flag === 'Schedule incomplete')
        ? monthly(basis.supportedAnnualCents) : null;
    }
    if (result.varianceCents === null) excludedMonths.push(row.month);
    else for (const key of Object.keys(totals)) totals[key] = safe(totals[key] + result[key]);
    return result;
  });
  const comparableCount = months.length - excludedMonths.length;
  return { ...observed, generatedAt: generatedAt.toISOString(), months, comparableCount,
    excludedMonths, comparableTotals: comparableCount ? totals : null,
    varianceCents: comparableCount && !excludedMonths.length ? totals.varianceCents : null };
}
