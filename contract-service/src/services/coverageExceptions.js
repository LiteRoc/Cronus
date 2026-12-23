import { approvedRevision, validDecision } from './expectedBilling.js';
import { customerChargeExceptions } from './customerChargeExceptions.js';
import { applies, servicePeriod } from './equipmentBilling.js';
import { dayString, priorDay, vendorPeriods } from './vendorPeriods.js';

const nextDay = day => dayString(Date.parse(day) + 86400000);
const title = link => [link.nameSnapshot || 'Vendor', link.agreementNumber, link.coverageType].filter(Boolean).join(' · ');
const duties = new Set(['full', 'pm-only', 'parts-only', 'labor-only']);
const overlaps = (a, b) => duties.has(a) && duties.has(b) &&
  (a === b || a === 'full' || b === 'full');

// Scope already checked by the report. Only use identities verified by the
// billing snapshot. Neither today's inventory nor a shared serial proves history.
export function coverageExceptions({ contract, snapshot, months, generatedAt, period, describe, chargeContext }) {
  const revision = approvedRevision(snapshot.schedule);
  const assets = new Map(snapshot.inventory.map(a => [a.id, a]));
  const byAsset = new Map();
  const associations = new Map();
  const warnings = new Set();
  const rows = [];
  const last = new Map();
  const start = months[0].month + '-01';
  const end = servicePeriod(months.at(-1).month).endDate;
  if (period.startDate !== start || period.endDate !== end) return null;
  const today = dayString(generatedAt);
  const add = (id, kind, from, through, state, terms = []) => {
    const facts = describe?.(id, kind, from, terms, associations.get(id) ?? [], revision, assets.get(id));
    const key = JSON.stringify([id, kind, state, terms.map(t => t.key), facts?.issue, facts?.material]);
    const previous = last.get(key);
    if (previous && nextDay(previous.through) === from) {
      previous.through = through;
      return;
    }
    if (rows.length >= 1000) {
      warnings.add('Showing the first 1,000 findings. Narrow the service period.');
      return;
    }
    const asset = assets.get(id);
    const row = { assetId: id, equipment: [asset.tag, asset.model].filter(Boolean).join(' ') || id,
      kind, from, through, state, agreements: terms.map(t => t.label), ...facts };
    rows.push(row);
    last.set(key, row);
  };

  for (const [index, link] of (contract.vendorLinks ?? []).entries()) {
    const label = title(link);
    // Keep even out-of-period links for the one-time removal prompt.
    // An association alone never establishes a continuing fee.
    const snapshots = [link, ...(link.termChanges ?? [])];
    const before = (link.responsibilityHistory ?? []).flatMap(h => h.beforeAssetIds ?? []);
    const linked = new Set([...before, ...snapshots.flatMap(s => s.coveredAssetIds ?? [])].map(String));
    for (const id of linked) {
      if (!assets.has(id)) continue;
      if (!associations.has(id)) associations.set(id, []);
      associations.get(id).push({link, label, key: index});
    }
    if (link.datesUnverified || !link.startDate || !link.endDate ||
        !Number.isFinite(+new Date(link.startDate)) || !Number.isFinite(+new Date(link.endDate)) ||
        dayString(link.startDate) > dayString(link.endDate)) {
      warnings.add(label + ' — verify agreement dates before comparing coverage.');
      continue;
    }
    const periods = vendorPeriods(link);
    for (const [i, p] of periods.entries()) {
      const from = dayString(p.startDate), through = dayString(p.endDate);
      if (through < from) {
        warnings.add(label + ' — verify term history.');
        continue;
      }
      if (from > nextDay(end) || through < priorDay(start)) continue;
      if (!p.coveredAssetIds?.length) warnings.add(label + ' — verify equipment scope.');
      const edited = !i && link.responsibilityHistory?.length;
      if (edited) warnings.add(label + ' — verify historical responsibility against dated terms.');
      for (const id of new Set((p.coveredAssetIds ?? []).map(String))) {
        if (!assets.has(id)) {
          warnings.add(label + ' — equipment outside verified billing inventory. Check historical scope.');
          continue;
        }
        if (!byAsset.has(id)) byAsset.set(id, []);
        byAsset.get(id).push({ key: index + '/' + i, label, from, through,
          type: p.coverageType, paid: p.annualCost > 0, bundled: p.coveredAssetIds.length > 1,
          link, uncertain: !!edited, final: i === periods.length - 1 && through === dayString(link.endDate) });
      }
    }
  }

  // An explicit renewal must cover this unit on the next day. A partial
  // successor cannot clear the rest of the predecessor's equipment.
  for (const [id, terms] of byAsset) {
    for (const t of terms) {
      if (!t.final || t.through >= today || t.through < start || t.through > end) continue;
      const renewed = terms.some(s => s.link.renewedFrom && String(s.link.renewedFrom) === String(t.link._id) &&
        String(s.link.vendorId) === String(t.link.vendorId) && s.type === t.type &&
        !s.uncertain && s.from === nextDay(t.through));
      if (!renewed) add(id, 'expiry', t.through, t.through, 'Review separately', [t]);
    }
  }

  for (const month of months) {
    const first = month.month + '-01';
    const after = dayString(servicePeriod(month.month).endExclusive);
    const confirmed = revision && revision.inventoryKey === snapshot.inventoryKey &&
      revision.confirmedMonths.includes(month.month) && month.expectedCents != null && month.subtotalCents != null;
    if (!confirmed) warnings.add(month.month + ' — billing schedule unverified. Review equipment decisions.');
    const decisions = new Map();
    const ending = new Set();
    for (const item of revision?.items ?? []) {
      const id = String(item.assetId);
      if (item.state === 'billable' && item.until === month.month) ending.add(id);
      if (!applies(item, month.month)) continue;
      // Never choose a winner between contradictory schedule entries.
      decisions.set(id, decisions.has(id) || !validDecision(item) ? null : item);
    }
    for (const id of new Set([...decisions.keys(), ...byAsset.keys(), ...ending])) {
      if (!assets.has(id)) continue;
      const item = decisions.get(id);
      const state = !item ? 'Unverified' : confirmed ? item.state : 'Unverified · ' + item.state;
      const terms = byAsset.get(id) ?? [];
      const active = terms.filter(t => t.from < after && t.through >= first);
      if (item === null || (ending.has(id) && (!item || item.state === 'review'))) {
        warnings.add(month.month + ' — missing, invalid or conflicting billing decision. Check the cutoff.');
        add(id, 'verify', first, priorDay(after), 'Unverified', associations.get(id) ?? []);
      }
      // Even an aligned removal or a zero-cost bundle deserves one review.
      if (item && item.from === month.month && ['excluded','warranty'].includes(item.state)) {
        for (const t of associations.get(id) ?? []) {
          if (active.some(a => a.link === t.link)) continue;
          const aligned = terms.some(a => a.link === t.link && !a.uncertain && a.through === priorDay(first));
          add(id, aligned ? 'boundary' : 'history', first, first, state, [t]);
        }
      }
      const cuts = new Set([first, after]);
      for (const t of active) {
        if (t.from > first) cuts.add(t.from);
        if (t.through < priorDay(after)) cuts.add(nextDay(t.through));
      }
      const days = [...cuts].sort();
      for (let i = 1; i < days.length; i++) {
        const from = days[i-1], through = priorDay(days[i]);
        const current = active.filter(t => t.from <= from && t.through >= from);
        if (item?.state === 'billable' && !current.some(t => t.type === 'full' && !t.uncertain)) {
          add(id, 'responsibility', from, through, state, current);
        }
        if (['excluded','warranty'].includes(item?.state)) {
          for (const t of current) {
            const kind = !confirmed || t.uncertain ? 'verify' : t.bundled ? 'bundle' : t.paid ? 'expense' : 'scope';
            add(id, kind, from, through, state, [t]);
          }
        }
        const shared = current.filter(t => current.some(s => s !== t && overlaps(t.type, s.type)));
        if (shared.length) add(id, 'overlap', from, through, state, shared);
      }
    }
  }
  if (describe && chargeContext && revision?.inventoryKey === snapshot.inventoryKey) {
    customerChargeExceptions({revision, assets, months, context:chargeContext, emit(row) {
      if (rows.length >= 1000) warnings.add('Showing the first 1,000 findings. Narrow the service period.');
      else rows.push(row);
    }});
  }
  return { rows, warnings: [...warnings], revisionAt: revision?.approvedAt.toISOString() };
}
