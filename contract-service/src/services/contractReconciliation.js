import { calculateAnnualValueAsOf } from './contractValueService.js';
import { resolveCurrentContractCoverage } from './currentContractCoverage.js';
import { vendorPeriods } from './vendorPeriods.js';
import { termWindow } from './vendorAgreements.js';

const cents = value => Math.round(value * 100);
const clean = value => typeof value === 'string' ? value.trim() : '';
const key = value => String(value?._id ?? value ?? '').toLowerCase();

// Use exactly the same signed changes and exclusive cutoff as the report.
// A near match is a reason to inspect source documents, never a correction.
export function checkRate(contract, start, end) {
  if (end <= start) return null;
  const cutoff = new Date(+end - 1);
  const rate = calculateAnnualValueAsOf(contract, cutoff);
  const changes = rate.appliedEvents.map(event => ({
    number: event.amendmentNumber || 'Unnumbered',
    effective: event.effectiveDate,
    delta: cents(event.annualDelta) / 100,
    annualAfter: cents(event.annualValueAfter) / 100,
  }));
  const base = cents(rate.annualBase);
  const applied = cents(rate.annualDeltaApplied);
  const difference = base - applied;
  return {
    asOf: cutoff.toISOString(), base: base / 100, applied: applied / 100,
    annual: cents(rate.annualValueAsOf) / 100, changes,
    possibleDuplicate: changes.length > 0 && base > 0 && applied > 0 && Math.abs(difference) <= 1,
    difference: difference / 100,
  };
}

// The existing Core batch operation is a lookup. Never return its raw documents.
async function inventory(contract, coreClient, coverage) {
  const ids = coverage.assetIds;
  const found = new Map();
  const unavailable = { state: 'unavailable', rows: [], missing: ids.length };
  if (ids.length > 1000) return { ...unavailable, state: 'limit' };
  try {
    const deadline = Date.now() + 5000;
    for (let i = 0; i < ids.length; i += 100) {
      const assetIds = ids.slice(i, i + 100);
      const timeout = deadline - Date.now();
      if (timeout <= 0) return unavailable;
      const { data } = await coreClient.post('/assets/batch', { assetIds }, { timeout });
      if (!Array.isArray(data?.assets)) return unavailable;
      for (const asset of data.assets) {
        const id = key(asset);
        if (!assetIds.includes(id) || found.has(id) || !key(contract.facilityId) ||
            key(asset.facilityId) !== key(contract.facilityId)) return unavailable;
        if (!asset.deletedAt) found.set(id, asset);
      }
    }
  } catch {
    return unavailable;
  }
  const serialCounts = new Map();
  for (const asset of found.values()) {
    const serial = clean(asset.serialNumber).toUpperCase();
    if (serial) serialCounts.set(serial, (serialCounts.get(serial) ?? 0) + 1);
  }
  const rows = [];
  for (const id of ids) {
    const asset = found.get(id);
    if (!asset) continue;
    const serial = clean(asset.serialNumber);
    const status = clean(asset.status);
    const issues = [];
    if (/^(inactive|retired)$/i.test(status)) issues.push('Still listed on contract');
    if (!serial) issues.push('Missing serial');
    if (serialCounts.get(serial.toUpperCase()) > 1) issues.push('Shared serial');
    if (issues.length) rows.push({ tag: clean(asset.ctrlNumber), model: clean(asset.model), serial, status, issues });
  }
  return { state: found.size === ids.length ? 'complete' : 'partial', rows, missing: ids.length - found.size };
}

export async function reconcileContract({ contract, coreClient, start, end }) {
  const coverage = resolveCurrentContractCoverage(contract);
  const assets = await inventory(contract, coreClient, coverage);
  const rate = checkRate(contract, start, end);
  const issues = [];
  if (rate?.possibleDuplicate) issues.push('Possible duplicate baseline. The annual base and included amendments match within one cent. Verify the opening inventory before using the margin.');
  if (coverage.invalidReferenceCount) issues.push('Invalid equipment references: ' + coverage.invalidReferenceCount);
  if (assets.state === 'limit') issues.push('Equipment review unavailable above 1,000 current assets.');
  else if (assets.state === 'unavailable') issues.push('Equipment review unavailable. Current asset details could not be verified.');
  else if (assets.missing) issues.push('Unverified current assets: ' + assets.missing);
  const members = new Set(coverage.assetIds);
  const terms = [];
  for (const link of (contract.vendorLinks ?? []).flatMap(vendorPeriods)) {
    if (!rate) break;
    const window = termWindow(link, start, end);
    const invalid = !Number.isFinite(window.start) || !Number.isFinite(window.end) ||
      (link.startDate && link.endDate && new Date(link.startDate) > new Date(link.endDate));
    if (!invalid && window.end <= window.start) continue;
    const references = [...new Set(Array.isArray(link.coveredAssetIds) ? link.coveredAssetIds.map(key) : [])];
    const outside = references.filter(id => !members.has(id)).length;
    const reasons = [];
    if (invalid) reasons.push('Invalid dates');
    else if (!link.startDate || !link.endDate) reasons.push('Incomplete dates');
    if (link.datesUnverified) reasons.push('Verify agreement dates');
    if (!references.length) reasons.push('No equipment listed');
    if (outside) reasons.push('Outside current membership: ' + outside);
    if (reasons.length) terms.push({ vendor: link.nameSnapshot || 'Vendor', number: link.agreementNumber || '', reasons });
  }
  return { rate, issues, terms, assets: { ...assets, current: members.size } };
}
