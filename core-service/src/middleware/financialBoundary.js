const { resolveAccess } = require('./financialAccess');

// Restricted resources include binary files which cannot be projected safely.
const restricted = /(?:^\/internal-cost-rates|\/pricing|\/expense|\/cost-review|\/vendor-service\/report|\/amendment-review|\/lifecycle\/replacement-forecast|^\/reports\/.*\/(?:excel|pdf))(?:\/|$)/i;
// Shared response families: work-order economics, asset and template valuation,
// pricing evidence, supplier offers and report aggregates.
const { protectedText, privateField } = require('../services/financialPrivacy');
const monetary = [
  privateField,
  /cost|pric|economic|expense|depreciat|salvage|financial|capital|invoice|cents/i,
  /monetary|revenue|profit|budget|purchase(?!Date)|currency|valuation|amount/i,
  /bookValue|contractValue|replacementValue|highMaintenance|annualMaintenance/i,
  /lifetimeMaintenance|maintenanceVariance|maintenanceSampleCount|marketInterest|ccrVariance|ccrAboveBenchmark/i,
  /laborRate|travelRate|blendedRate|vendorReport|internalRate|acquisitionBasis|directMaintenance/i,
  /maintenanceSpend|maintenanceTotals|maintenanceScopes|knownSubtotal|vendorDirect/i,
  /observedInternalLaborParts|maintenanceFingerprint|shipping|unitRate|sourceDocument/i,
  /^(scopes|components|lifetime|last365Days|last12Months|internalLabor|internalTravel|internalParts)$/i,
  /^(poNumber|vendorFees|serviceFees|charge|offers|rate|tax|annualFee|rates|spend|margin|importProvenance)$/i,
];
function financialField(key) {
  return monetary.some(pattern => pattern.test(key));
}
function containsFinancialInput(data) {
  return data && typeof data === 'object' && Object.entries(data).some(([key, value]) =>
    financialField(key) || protectedText(key, value) || key.startsWith('$') || containsFinancialInput(value) ||
    (/^(sort|sortBy|orderBy|fields|filter|groupBy)$/i.test(key) && financialField(String(value))));
}

// Serialize first so projections see the same nested objects as the browser,
// including populated documents, model transforms and array elements.
function operationalResponse(data) {
  if (data == null) return data;
  return JSON.parse(JSON.stringify(data, (key, value) => financialField(key) ? undefined : protectedText(key, value) ? '' : value));
}
async function financialBoundary(req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  const path = (req.baseUrl + req.path).replace(/\/{2,}/g, '/');
  const read = ['GET','HEAD'].includes(req.method) ||
    (req.method === 'POST' && /^\/assets\/lifecycle\/batch\/?$/i.test(path));
  let access;
  try {
    access = (await resolveAccess(req))?.access;
  } catch {
    return res.sendStatus(503);
  }
  req.financialAccess = access || 'none';
  const allowed = access === 'editor' || (read && access === 'viewer');
  if (!allowed && (restricted.test(path) || containsFinancialInput(req.query) ||
      (!read && containsFinancialInput(req.body)))) return res.sendStatus(403);
  if (!allowed && !read && /^\/assets\/[^/]+\/?$/i.test(path) &&
      Object.hasOwn(req.body || {}, 'attributes')) return res.sendStatus(403);
  // Nested template updates replace the whole subdocument. A restricted
  // client cannot erase hidden pricing by submitting a partial replacement.
  if (!allowed && !read && /^\/templates\//i.test(path) &&
      ['benchmark','lifecycleDefaults'].some(k => Object.hasOwn(req.body || {}, k))) {
    return res.sendStatus(403);
  }
  if (!access || access === 'none') {
    const json = res.json.bind(res);
    res.json = data => json(operationalResponse(data));
  }
  next();
}
module.exports = financialBoundary;
