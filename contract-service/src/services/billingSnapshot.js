import Billing from '../models/CustomerBillingDocument.js';
import { applies, billingInventory, decisionsComplete, digest, monthlyInventory } from './equipmentBilling.js';

// Both screens must hash the same ordered projection, including revision
// metadata. Never return the source groups or audit data from the report.
export function billingGroups(scope, Model = Billing) {
  return Model.find(scope).select('facilityId contractId __v documents.kind documents.status documents.history.action documents.history.at ' +
      'documents.data.documentNumber documents.data.documentDate documents.data.periodStart documents.data.periodEnd ' +
      'documents.data.lines._id documents.data.lines.originalLineId documents.data.lines.category ' +
      'documents.data.lines.amountCents documents.data.lines.periodStart documents.data.lines.periodEnd').sort({ _id: 1 }).lean();
}

function keyFor(contract, inventory, changes) {
  return digest([inventory, contract.startDate, contract.endDate, contract.totalValue,
    ...(contract.openingAmendmentId ? [contract.openingAmendmentId] : []),
    changes?.map(a => [a.status, a.date, a.totalDelta, a.excludeFromFinancials])]);
}

// Older revisions included draft and voided records. Match only exact legacy
// prefixes, never discard an applied event to explain a draft transition.
function matchesLegacy(contract, inventory, changes, key) {
  if (!changes?.length) return keyFor(contract, inventory, undefined) === key;
  for (let n = changes.length; n > 0; n--) {
    if (keyFor(contract, inventory, changes.slice(0, n)) === key) return true;
    if (changes[n - 1].status === 'applied') return false;
  }
  return keyFor(contract, inventory, undefined) === key;
}

// Recover a prior snapshot only when reversing a suffix of removals reproduces
// its exact inventory digest. Keep all asset identity, status and price evidence.
// Never infer a new confirmation or rewrite an approved revision.
function projectRevision(contract, inventory, prior, inventoryKey, applied) {
  if (!prior || prior.inventoryKey === inventoryKey) return prior;
  const stale = { ...prior, confirmedMonths: [], invoiceChecks: [] };
  if (!prior.inventoryKey) return stale;
  const before = new Map(inventory.map(asset => [asset.id, asset]));
  const removals = [];
  // Pre-upgrade revisions also included unapplied amendments.
  if (matchesLegacy(contract, inventory, contract.amendments, prior.inventoryKey)) {
    return { ...prior, inventoryKey };
  }
  for (let i = applied.length - 1; i >= 0; i--) {
    const change = applied[i];
    if (change.changeType !== 'remove' || change.excludeFromFinancials ||
        !change.items?.length || !Number.isFinite(change.date?.getTime?.()) ||
        change.date < contract.startDate || change.date > contract.endDate) return stale;
    for (const line of change.items) {
      const asset = before.get(String(line.assetId));
      const source = asset?.sources.at(-1);
      if (!asset || asset.current || !source || source.number !== change.amendmentNumber ||
          source.delta !== line.deltaValue) return stale;
      before.set(asset.id, { ...asset, current: true, sources: asset.sources.slice(0, -1),
        flags: asset.flags.filter(flag => flag !== 'Historical only') });
      removals.push({ id: asset.id, from: change.date.toISOString().slice(0, 7),
        coverageOnly: change.totalDelta === 0 && line.deltaValue === 0 });
    }
    const previous = [...before.values()];
    if (keyFor(contract, previous, applied.slice(0, i)) !== prior.inventoryKey &&
        !matchesLegacy(contract, previous, contract.amendments.slice(0, contract.amendments.indexOf(change)),
          prior.inventoryKey)) continue;
    const items = prior.items ?? [];
    const confirmedMonths = prior.confirmedMonths.filter(month =>
      decisionsComplete(monthlyInventory(contract, inventory, items, month), items, month) &&
      removals.every(({ id, from, coverageOnly }) => month < from ||
        (coverageOnly && items.some(item => String(item.assetId) === id &&
          applies(item, month) && item.state === 'excluded'))));
    return { ...prior, inventoryKey, confirmedMonths,
      invoiceChecks: (prior.invoiceChecks ?? []).filter(check => confirmedMonths.includes(check.month)) };
  }
  return stale;
}

export async function billingSnapshot({ contract, scope, prior, core, groups }) {
  const inventory = await billingInventory(contract, prior?.items ?? [], core);
  const fingerprint = digest(groups);
  const applied = (contract.amendments ?? []).filter(a => a.status === 'applied');
  const inventoryKey = keyFor(contract, inventory, applied);
  const latest = projectRevision(contract, inventory, prior, inventoryKey, applied)
    ?? { confirmedMonths: [], invoiceChecks: [] };
  const schedule = prior ? { ...scope, revisions: [latest] } : null;
  const confirmations = (latest.invoiceChecks ?? []).filter(x => x.fingerprint === fingerprint)
    .map(x => ({ ...scope, month: x.month, evidence: x.evidence, status: x.status }));
  return { inventory, inventoryKey, fingerprint, latest, schedule, confirmations };
}
