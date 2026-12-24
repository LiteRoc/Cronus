import { billingVariance } from './billingVariance.js';
import { approvedRevision } from './expectedBilling.js';
import { decisionsComplete, monthlyInventory, servicePeriod } from './equipmentBilling.js';
import { checkRate } from './contractReconciliation.js';

function safe(cents) {
  if (!Number.isSafeInteger(cents)) throw new RangeError('Unsafe comparison amount');
  return cents;
}

const pendingProof = new Set(['Schedule incomplete', 'Invoice history unconfirmed']);

// This is a read-only projection. A missing confirmation can allow a preview,
// but contradictory or outdated evidence requires a fresh review first.
export function monthlyReconciliation({ contract, groups, generatedAt, period, snapshot }) {
  const { schedule, confirmations, inventory, inventoryKey, fingerprint } = snapshot;
  const revision = approvedRevision(schedule);
  const items = revision?.items ?? [];
  const result = billingVariance({ contract, groups, generatedAt, period, schedule, confirmations,
    monthContext(month) {
      const window = servicePeriod(month);
      const rate = checkRate(contract, window.start, window.endExclusive);
      const blockers = [];
      if (!revision) blockers.push('No valid schedule');
      else if (revision.inventoryKey !== inventoryKey) blockers.push('Equipment history changed');
      else if (!decisionsComplete(monthlyInventory(contract, inventory, items, month), items, month)) {
        blockers.push('Equipment decisions incomplete');
      }
      const checks = (revision?.invoiceChecks ?? []).filter(check => check.month === month);
      const staleInvoice = checks.length > 1 || checks.some(check => check.fingerprint !== fingerprint ||
        !check.evidence?.trim() || !['complete','no-recurring'].includes(check.status));
      return { rate, blockers, staleInvoice };
    } });
  let above = 0, below = 0;
  for (const row of result.months) {
    row.preliminaryCents = row.varianceCents === null && row.actualCents !== null &&
      row.subtotalCents !== null && row.blockers.every(reason => pendingProof.has(reason))
      ? safe(row.actualCents - row.subtotalCents) : null;
    row.recurringChargeCents = row.totals ? safe(row.totals.recurring - row.adjustmentCents) : null;
    if (row.varianceCents > 0) above = safe(above + row.varianceCents);
    if (row.varianceCents < 0) below = safe(below - row.varianceCents);
  }
  result.summary = result.comparableCount ? {
    aboveCents: above, belowCents: below, netCents: result.comparableTotals.varianceCents,
  } : null;
  return result;
}

// Only expose counts and service months to the amendment preview.
export function previewReconciliation({ contract, groups, snapshot, confirmedMonths, generatedAt }) {
  const review = [];
  for (const month of confirmedMonths) {
    const result = monthlyReconciliation({ contract, groups, snapshot, generatedAt, period: servicePeriod(month) });
    if (result.varianceCents === null) review.push(month);
  }
  return { total: confirmedMonths.length, comparable: confirmedMonths.length - review.length, review };
}
