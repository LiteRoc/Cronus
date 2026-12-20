import { buildAppliedTimeline } from './contractValueService.js';
import { BillingError, validId } from './customerBilling.js';
import { digest } from './equipmentBilling.js';

function cents(value) {
  const amount = Math.round(value * 100);
  if (typeof value !== 'number' || !Number.isSafeInteger(amount) || Math.abs(value * 100 - amount) > 0.00001) {
    throw new BillingError('Verify missing or fractional-cent amounts in the contract.', 409);
  }
  return amount;
}

// Only a unique, itemized opening addition can replace a duplicated legacy base.
// No amount, effective date or amendment selection is accepted from the browser.
export function openingReview(contract, assets) {
  const baseCents = cents(contract.totalValue);
  const { events } = buildAppliedTimeline(contract);
  const rows = events.map(e => ({
    id: e.amendmentId, number: e.amendmentNumber, date: e.effectiveDate.slice(0,10),
    amount: cents(e.annualDelta),
  }));
  const ledgerCents = rows.reduce((n,r) => n + r.amount, 0);
  const currentCents = baseCents + ledgerCents;
  if (![currentCents, ledgerCents].every(Number.isSafeInteger)) throw new BillingError('Check the contract totals.',409);
  const difference = baseCents - ledgerCents;
  const duplicate = baseCents > 0 && ledgerCents > 0 && Math.abs(difference) <= 1;
  const openingDay = contract.startDate.toISOString().slice(0,10);
  const first = rows[0];
  const matches = (contract.amendments ?? []).filter(a => String(a._id) === first?.id);
  const candidate = matches[0];
  let blocked = '';
  if (!duplicate) blocked = 'The full applied ledger does not match the stored base within one cent. Review separately.';
  else if (first.date !== openingDay || rows[1]?.date === openingDay || matches.length !== 1 ||
    contract.amendments.some(a => a.status === 'applied' && a.excludeFromFinancials &&
      a.date.toISOString().slice(0,10) === openingDay) ||
    !validId(first.id) || !first.number || candidate.changeType !== 'add' || first.amount <= 0 ||
    !candidate.items?.length || rows.some(r => r.date > contract.endDate.toISOString().slice(0,10))) {
    blocked = 'A unique opening addition on the contract start date could not be established.';
  }
  const byId = new Map(assets.map(a => [a.id, a]));
  const lines = blocked ? [] : candidate.items.map(item => {
    const asset = byId.get(String(item.assetId));
    if (!asset) throw new BillingError('Verify the opening equipment references.',409);
    return { id: asset.id, tag: asset.tag, model: asset.model, serial: asset.serial, amount: cents(item.deltaValue) };
  });
  if (!blocked && (new Set(lines.map(l => l.id)).size !== lines.length ||
      lines.some(l => l.amount < 0) || lines.reduce((n,l) => n + l.amount,0) !== first.amount)) {
    blocked = 'Opening equipment must be unique and the item prices must sum to the opening amendment.';
  }
  if (!blocked && Math.abs(first.amount - (ledgerCents - first.amount)) <= 1 && ledgerCents > first.amount) {
    blocked = 'The proposed base would still trigger duplicate review. Verify the ledger manually.';
  }
  return { baseCents, ledgerCents, currentCents, difference, duplicate, rows, lines, blocked,
    token: digest([contract._id, contract.facilityId, contract.status, contract.startDate, contract.endDate,
      baseCents, contract.amendments, contract.coveredAssets, contract.__v, lines]) };
}

export function approvalFor(review, body, actor) {
  if (review.blocked || !review.token || body?.token !== review.token) {
    throw new BillingError('Review unavailable or stale. Reload the opening inventory.',409);
  }
  if (body.confirmed !== true || Object.keys(body).some(k => !['token','confirmed','evidence','rationale'].includes(k)) ||
    [body.evidence, body.rationale].some(s => typeof s !== 'string' || !s.trim() || s.length > 300)) {
    throw new BillingError('Confirm the original prices and provide evidence and a reason.');
  }
  return { actor, at: new Date(), evidence: body.evidence.trim(), rationale: body.rationale.trim(),
    previousBaseCents: review.baseCents, ledgerCents: review.ledgerCents,
    number: review.rows[0].number, openingCents: review.rows[0].amount, token: review.token };
}
