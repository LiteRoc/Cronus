import { applies, digest, servicePeriod } from './equipmentBilling.js';
import { monthly, validDecision } from './expectedBilling.js';

const index = month => Number(month.slice(0,4))*12 + Number(month.slice(5));
const comparable = row => Number.isSafeInteger(row?.varianceCents) &&
  row.actualCents > 0 && row.totals?.recurringCredits === 0 && !row.blockers?.length;
const money = cents => (cents/100).toLocaleString('en-US',{style:'currency',currency:'USD'});

// Bundled invoices support pattern detection, never a posted equipment allocation.
// Keep one issue per service month so changing the date filter cannot close other months.
export function customerChargeExceptions({ revision, assets, months, context = months, emit }) {
  if (!revision) return;
  const items = new Map();
  for (const item of revision.items) {
    const id = String(item.assetId);
    if (!assets.has(id)) continue;
    if (!items.has(id)) items.set(id, []);
    items.get(id).push(item);
  }
  const byMonth = new Map(context.map(m => [index(m.month),m]));
  for (const row of months) {
    if (!comparable(row) || row.varianceCents <= 0) continue;
    const n = index(row.month);
    const candidates = [];
    for (const [id, history] of items) {
      if (!history.every(validDecision)) continue;
      const active = history.filter(i => applies(i,row.month));
      if (active.length > 1) continue;
      const bill = history.filter(i => i.state === 'billable' && (!i.until || i.until > row.month))
        .sort((a,b) => a.from.localeCompare(b.from))[0];
      if (!bill || !bill.annualCents || history.filter(i => applies(i,bill.from)).length !== 1) continue;
      const rate = monthly(bill.annualCents);
      if (!rate || rate > row.varianceCents) continue;
      const start = index(bill.from);
      const add = (kind, amount, proof) => candidates.push({id,kind,amount,proof,bill,rate,active});
      if (start > n) {
        // A separate persistent variance may remain when the asset starts.
        // Require an unchanged charge through the transition in that case.
        if (history.some(i => i.state==='billable' && i.until && i.until <= row.month)) continue;
        if (row.varianceCents === rate) add('earlyBilling', rate, [row]);
        else {
          const anchor = byMonth.get(start);
          if (!comparable(anchor) || anchor.varianceCents !== row.varianceCents-rate) continue;
          const proof = context.filter(m => m.month >= row.month && m.month <= bill.from);
          if (proof.length === start-n+1 && proof.every(m => comparable(m) &&
              m.actualCents === row.actualCents && (m === anchor || m.expectedCents === row.expectedCents)))
            add('earlyBilling',rate,proof);
        }
        continue;
      }
      // A new increment, consistent with catch-up at the scheduled rate,
      // persists for a second month. Do not flag a single isolated increase.
      for (const first of [n-1,n]) {
        const before = byMonth.get(first-1), spike = byMonth.get(first), repeat = byMonth.get(first+1);
        if (![before,spike,repeat].every(comparable) || first < start ||
            !applies(bill,repeat.month) || before.expectedCents !== spike.expectedCents ||
            spike.expectedCents !== repeat.expectedCents || spike.actualCents !== repeat.actualCents) continue;
        const jump = spike.actualCents - before.actualCents;
        if (jump < rate || jump > row.varianceCents || jump % rate !== 0) continue;
        const cycles = jump/rate;
        if (cycles === first-start+1 || (cycles === first-start && cycles > 0) ||
            spike.adjustmentCents === jump) add('repeatCatchup',jump,[before,spike,repeat]);
      }
    }
    for (const {id,kind,amount,proof,bill,rate,active} of candidates) {
      const asset = assets.get(id);
      const ambiguous = candidates.length > 1;
      const state = (kind === 'earlyBilling' ? 'Billing starts ' + bill.from : 'Repeated increase') +
        ' · ' + money(amount) + ' possible in ' + row.month + ' · ' + money(rate) + '/month';
      emit({assetId:id, equipment:[asset.tag,asset.model].filter(Boolean).join(' ') || id,
        kind,from:row.month+'-01',through:servicePeriod(row.month).endDate,state,agreements:[],
        serial:asset.serial, issue:digest([id,kind,row.month]),group:digest(['customerCharges',id]),
        material:digest([bill,active,asset.serial,proof]),ambiguous,
        charge:{ amountCents:amount, start:bill.from, documents:row.documents }});
    }
  }
}
