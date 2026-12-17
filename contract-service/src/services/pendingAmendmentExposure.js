import { normalizeAssetIds, resolveCurrentContractCoverage } from './currentContractCoverage.js';
import { scopeOf } from './workOrderCostAdapter.js';

const validId = value => typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
const pending = amendment => amendment.changeType === 'add' &&
  ['submitted', 'approved'].includes(amendment.status) && !amendment.appliedAt;

// Current review queue, filtered by request date. Never include candidates in booked coverage.
export async function pendingAmendmentExposure({ contract, coreClient, start, end, generatedAt, linkedIds }) {
  const additions = (contract.amendments ?? []).filter(pending);
  if (!additions.length || end <= start) return null;
  try {
    const coverage = resolveCurrentContractCoverage(contract);
    if (coverage.invalidReferenceCount) throw new Error('Invalid coverage');
    const covered = new Set(coverage.assetIds);
    const through = new Date(Math.min(+end, +generatedAt + 1));
    const amendments = [];
    const matches = new Map();
    let alreadyCovered = false;
    for (const amendment of additions) {
      const date = new Date(amendment.date);
      if (!amendment.date || !Number.isFinite(+date)) throw new Error('Missing effective date');
      if (date >= through || through <= start) continue;
      const assets = normalizeAssetIds(amendment.items?.map(item => item.assetId));
      if (!assets.length) throw new Error('Missing amendment assets');
      const number = amendment.amendmentNumber || String(amendment._id ?? '');
      if (!number) throw new Error('Missing amendment number');
      amendments.push({
        number, status: amendment.status, effectiveDate: date.toISOString().slice(0, 10),
        annualDelta: amendment.excludeFromFinancials || !Number.isFinite(amendment.totalDelta) ? null : amendment.totalDelta,
      });
      for (const asset of assets) {
        if (covered.has(asset)) { alreadyCovered = true; continue; }
        if (!matches.has(asset)) matches.set(asset, []);
        matches.get(asset).push({ number, date });
      }
    }
    if (!amendments.length) return null;
    const warnings = [];
    if (alreadyCovered) warnings.push('Equipment already covered by this contract was excluded.');
    const workOrders = [];
    const seen = new Set(linkedIds);
    if (matches.size) {
      if (matches.size > 100) throw new Error('Too many assets');
      const { data } = await coreClient.get('/workorders/reports/unlinked-work', {
        params: { assetIds: [...matches.keys()].join(','), start: start.toISOString(), endExclusive: through.toISOString() },
        timeout: 15000,
      });
      if (!Array.isArray(data?.rows) || data.count !== data.rows.length) throw new Error('Incomplete response');
      for (const row of data.rows) {
        const requested = new Date(row.requestDate);
        if (!validId(row._id) || seen.has(row._id) || row.facilityId !== String(contract.facilityId) ||
            row.contractId !== null || row.status === 'Archived' || row.deletedAt || !matches.has(row.assetId) ||
            row.asset?._id !== row.assetId || !Number.isFinite(+requested) || requested < start || requested >= through ||
            !Number.isFinite(row.laborMinutes) || row.laborMinutes < 0) throw new Error('Unverified candidate');
        seen.add(row._id);
        const numbers = matches.get(row.assetId).filter(item => requested >= item.date).map(item => item.number);
        if (!numbers.length) continue;
        const cost = scopeOf(row, 'directMaintenance');
        const { ctrlNumber, manufacturer, model } = row.asset;
        workOrders.push({
          id: row._id, number: row.workOrderNumber ?? row._id, amendments: numbers,
          equipment: [ctrlNumber, manufacturer, model].filter(Boolean).join(' ') || row.assetId,
          requestDate: requested.toISOString().slice(0, 10), type: row.workOrderType ?? '', status: row.status,
          laborMinutes: row.laborMinutes, knownSubtotal: cost.knownSubtotal, total: cost.total,
        });
      }
    }
    if (workOrders.some(row => row.amendments.length > 1)) {
      warnings.push('Some orders match multiple amendments. Each order is counted once in this report.');
    }
    const complete = workOrders.every(row => row.total !== null);
    if (!complete) warnings.push('Some costs are missing. Only known costs are included in the subtotal.');
    const knownSubtotal = workOrders.reduce((sum, row) => sum + Math.round(row.knownSubtotal * 100), 0) / 100;
    return { available: true, amendments, workOrders, warnings, knownSubtotal, total: complete ? knownSubtotal : null };
  } catch {
    // Failure to verify optional evidence must never imply zero exposure.
    return { available: false, message: 'Pending exposure is unavailable. Check amendment assets, facility access and the Core service, or try a shorter date range.' };
  }
}
