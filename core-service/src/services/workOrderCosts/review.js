const { createHash } = require('crypto');
const { Types } = require('mongoose');
const WorkOrder = require('../../models/WorkOrder');
const { pick } = require('../operationalOwnership');
const engine = require('./calculate');
const { revisionPredicate, error } = require('./mutate');

// Only scope uncertainty can be resolved by attestation. No unpriced time,
// inventory, travel or conflicting invoice may be written off by a checkbox.
function vendorOptions(v, direct) {
  if (!v) return { none: 0 };
  if (v.coverage === 'pending_invoice' || direct.reconciliation === 'discrepancy') return {};
  const reported = v.reportedInvoiceTotal;
  if (reported != null && (!engine.finite(reported) || engine.amount(1, reported) !== reported)) return {};
  if (direct.isComplete) {
    if (reported != null && reported !== direct.total) return {};
    if (direct.total > 0 && v.coverage === 'no_charge') return {};
    return { recorded: direct.total };
  }
  const keys = ['laborCost', 'partsCost', 'travelCost', 'shippingCost', 'totalCost'];
  const otherClaims = keys.flatMap(key => [v[key], v.pricing?.reportedAmounts?.[key],
    v.pricing?.components?.[key]?.reportedValue]).concat(v.pricing?.total?.reportedValue);
  if (otherClaims.some(value => value != null && value !== 0) || direct.knownSubtotal !== 0) return {};
  if (reported > 0) return v.coverage === 'no_charge' ? {} : { invoice: reported };
  if (v.coverage === 'time_materials') return {};
  return { covered: 0, no_charge: 0 };
}

function describe(w) {
  const costs = engine.read(w);
  if (costs.cacheState === 'unsupported') throw error(409, 'Unsupported costs. Correct the source record first.');
  const revision = w.economics?.revision ?? 0;
  const token = createHash('sha256').update(JSON.stringify([
    w._id, w.facilityId, revision, w.updatedAt, engine.fingerprint(w)
  ])).digest('hex');
  const items = [
    ['labor', w.timeLogs, costs.components.internalLabor],
    ['travel', w.travelLogs, costs.components.internalTravel],
    ['parts', w.partsUsed, costs.components.internalParts]
  ].map(([key, entries, component]) => ({
    key, count: entries?.length ?? 0, amount: component.knownSubtotal,
    blockers: [...new Set(component.missingComponents.map(m => m.reason)
      .filter(reason => reason !== 'legacy_scope_unknown'))]
  }));
  const vendor = vendorOptions(w.vendorService, costs.scopes.vendorDirect);
  return { token, revision, items, vendor, vendorName: w.vendorService?.vendorName,
    approved: !!engine.activeReview(w), history: w.costReviewHistory || [] };
}

async function load(filter) {
  const w = await WorkOrder.findOne(filter).select('+costReviewHistory').lean();
  if (!w) throw error(404, 'Completed work order not found');
  return w;
}

async function preview(filter) {
  return describe(await load(filter));
}

async function record(filter, body, actor) {
  if (actor?.role !== 'admin') throw error(403, 'Administrator required');
  const { action, token, evidence, labor, travel, parts, vendor } = pick(body,
    ['action', 'token', 'evidence', 'labor', 'travel', 'parts', 'vendor'], true);
  if (!['approve', 'revoke'].includes(action) || typeof evidence !== 'string' ||
      !evidence.trim() || evidence.length > 1000) throw error(400, 'Supply a review decision and evidence');
  const w = await load(filter);
  const info = describe(w);
  if (token !== info.token || info.approved !== (action === 'revoke'))
    throw error(409, 'Work order changed. Reload the review.');
  const now = new Date();
  const economics = {
    ...w.economics, schemaVersion: 1, origin: w.economics?.origin || 'legacy_mixed',
    revision: info.revision + 1, changedBy: actor.id, changedAt: now
  };
  delete economics.costReview;
  const next = { ...w, economics };
  if (action === 'approve') {
    if (![labor, travel, parts].every(value => value === true) ||
        typeof vendor !== 'string' || !Object.hasOwn(info.vendor, vendor))
      throw error(400, 'Confirm all cost categories and choose a valid vendor treatment');
    if (info.items.some(item => item.blockers.length))
      throw error(409, 'Resolve unpriced or conflicting entries first');
    economics.costReview = {
      revision: economics.revision, reviewedAt: now, reviewedBy: actor.id,
      source: engine.reviewSource(next), vendor, vendorAmount: info.vendor[vendor]
    };
  }
  const costs = engine.calculate(next, now);
  if (action === 'approve' && !costs.scopes.directMaintenance.isComplete)
    throw error(409, 'Direct maintenance is still incomplete');
  const event = { action, at: now, actor: actor.id, revision: economics.revision,
    evidence: evidence.trim(), items: info.items,
    confirmations: action === 'approve' ? { labor, travel, parts } : undefined,
    vendor: economics.costReview?.vendor,
    vendorAmount: economics.costReview?.vendorAmount, total: costs.scopes.directMaintenance.total,
    source: engine.reviewSource(next) };
  // Compare the exact BSON economic inputs, including missing legacy fields.
  const scoped = WorkOrder.findOne(filter).cast(WorkOrder);
  const result = await WorkOrder.collection.updateOne({
    $and: [scoped, revisionPredicate(w), { updatedAt: w.updatedAt ?? null, assetId: w.assetId }]
  }, {
    $set: { economics, costs, updatedAt: now, updatedBy: new Types.ObjectId(actor.id) },
    $push: { costReviewHistory: event }
  });
  if (!result.modifiedCount) throw error(409, 'Concurrent update. Reload the review.');
  try { await require('../lifecycleCache').markStale([w.assetId]); }
  catch (_) { /* Lifecycle readers also check the economic fingerprint. */ }
  const saved = { ...next, costs, updatedAt: now, costReviewHistory: [...info.history, event] };
  return { review: describe(saved), costs: engine.read(saved), economics, updatedAt: now };
}

module.exports = { preview, record };
