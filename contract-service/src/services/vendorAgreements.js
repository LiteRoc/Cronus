import { CoverageError, termsOverlap } from './currentContractCoverage.js';

const DAY = 86400000;
const day = value => Math.floor(new Date(value).getTime() / DAY) * DAY;
const invalid = message => { throw new CoverageError('invalid_agreement', message, 400); };

export function commercialFields(body) {
  const result = {};
  for (const [key, limit] of [['agreementNumber', 100], ['description', 500]]) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'string' || body[key].trim().length > limit) invalid('Invalid ' + key);
    result[key] = body[key].trim();
  }
  for (const key of ['startDate', 'endDate']) {
    if (body[key] === undefined) continue;
    const value = body[key];
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d(?:T00:00:00(?:\.000)?Z)?$/.test(value) ||
        !Number.isFinite(day(value)) || new Date(value).toISOString().slice(0, 10) !== value.slice(0, 10)) {
      invalid('Enter a valid agreement date');
    }
    result[key] = new Date(value);
  }
  if (body.annualCost !== undefined) {
    const amount = body.annualCost;
    if ((typeof amount !== 'number' && typeof amount !== 'string') ||
        !/^\d+(?:\.\d{1,2})?$/.test(String(amount)) || !Number.isSafeInteger(Math.round(Number(amount) * 100))) {
      invalid('Annual cost must be a nonnegative amount in dollars and cents');
    }
    result.annualCost = Number(amount);
  }
  return result;
}

export function validateAgreement(contract, link) {
  const { startDate, endDate, renewedFrom } = link;
  if (startDate && endDate && day(endDate) < day(startDate)) invalid('End date precedes start date');
  const others = contract.vendorLinks.filter(x => String(x._id) !== String(link._id) &&
    String(x.vendorId) === String(link.vendorId));
  const assets = new Set(link.coveredAssetIds.map(String));
  if (link.isNew && renewedFrom && !assets.size) invalid('Select assets for the renewal');
  if (renewedFrom) {
    const parent = others.find(x => String(x._id) === String(renewedFrom));
    if (!parent?.endDate || !startDate || !endDate || day(parent.endDate) >= day(startDate)) {
      invalid('Renewal must start after the previous agreement ends for this vendor');
    }
  }
  for (const other of others) {
    if (String(other.renewedFrom) === String(link._id) && (!endDate || day(endDate) >= day(other.startDate))) {
      invalid('This change would overlap its renewal');
    }
    if (!termsOverlap(link, other)) continue;
    const shared = other.coveredAssetIds.some(id => assets.has(String(id)));
    const complementary = [link.coverageType, other.coverageType].sort().join('/') === 'labor-only/parts-only';
    if (!startDate || !endDate || !assets.size || !other.coveredAssetIds.length || (shared && !complementary)) {
      throw new CoverageError('vendor_term_conflict', 'Overlapping terms for this vendor require distinct equipment or complementary parts and labor coverage');
    }
  }
}

// Vendor end dates are inclusive calendar days. Report boundaries are exclusive.
export function termWindow(link, from, until) {
  const start = Math.max(+from, link.startDate ? day(link.startDate) : -Infinity);
  const end = Math.min(+until, link.endDate ? day(link.endDate) + DAY : Infinity);
  return { start, end };
}

export function agreementEstimate(contract, from, until) {
  const lines = (contract.vendorLinks ?? []).map(link => {
    const {start, end} = termWindow(link, Math.max(+from, +new Date(contract.startDate)),
      Math.min(+until, +new Date(contract.endDate)));
    const days = Math.max(0, (end - start) / DAY);
    const valid = Number.isFinite(days) && Number.isFinite(link.annualCost) && link.annualCost >= 0 &&
      !(link.startDate && link.endDate && day(link.endDate) < day(link.startDate));
    return {
      vendor: link.nameSnapshot || 'Vendor', number: link.agreementNumber || '',
      coverage: link.coverageType, days, annualCost: link.annualCost,
      amount: valid ? Math.round(link.annualCost * days * 100 / 365) / 100 : null,
    };
  }).filter(line => line.days > 0 || line.amount === null);
  return { lines, total: lines.some(line => line.amount === null) ? null :
    lines.reduce((sum, line) => sum + Math.round(line.amount * 100), 0) / 100 };
}
