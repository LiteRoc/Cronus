const { createHash } = require('node:crypto');
const WorkOrder = require('../models/WorkOrder');
const Asset = require('../models/Asset');
const costs = require('./workOrderCosts/calculate');
const { fail, id, pick, selectedFacility, respond } = require('./operationalOwnership');

const day = date => new Date(date).toISOString().slice(0, 10);
const iso = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;
const validId = value => typeof value === 'string' && /^[a-f\d]{24}$/.test(value);
const stale = () => fail(409, 'The order or coverage changed. Refresh the review queue.');

async function scopeFor(req, facilityId) {
  const contractId = id(req.params.contractId);
  let scope;
  try {
    const response = await req.contract.get('/contracts/' + contractId + '/amendment-review-scope', { timeout: 10000 });
    scope = response.data;
  } catch (error) {
    if (error.response?.status === 404) fail(404, 'Active customer contract unavailable.');
    fail(503, 'Cannot verify contract coverage. Try again later.');
  }
  if (scope?.contractId !== contractId || scope.facilityId !== String(facilityId) ||
      !iso(scope.start) || !iso(scope.end) || scope.end <= scope.start ||
      !Array.isArray(scope.ambiguous) || !Array.isArray(scope.additions) ||
      !scope.additions.every(a => validId(a.id) && typeof a.number === 'string' && a.number &&
        iso(a.effective) && iso(a.applied) && a.applied >= a.effective && Date.parse(a.applied) <= Date.now() &&
        Array.isArray(a.assetIds) && a.assetIds.every(validId))) {
    fail(503, 'Cannot verify amendment scope.');
  }
  return scope;
}

function candidate(order, asset, scope, amendment) {
  const requested = order.requestDate?.toISOString();
  const from = amendment.effective > scope.start ? amendment.effective : scope.start;
  if (!requested || requested < from || requested >= scope.end || requested > amendment.applied) return null;
  const logs = [...(order.timeLogs ?? []), ...(order.travelLogs ?? [])];
  const dates = [...new Set([
    ...logs.map(log => log.workDate),
    order.vendorService?.serviceDate,
    ...(order.partsUsed ?? []).map(part => part.usedAt && day(part.usedAt)),
    order.completionDate && day(order.completionDate),
  ].filter(Boolean))].sort();
  const blockers = [];
  if (scope.ambiguous.includes(String(order.assetId))) blockers.push('Overlapping contracts or repeated coverage changes require investigation.');
  if (order.status !== 'Completed') blockers.push('Complete the work order before linking.');
  if (!dates.length || logs.some(log => !log.workDate) || dates.some(date => !iso(date + 'T00:00:00.000Z') ||
      date < day(from) || date >= day(scope.end) || date > day(Date.now()))) {
    blockers.push('Verify missing or out-of-coverage service dates before linking.');
  }
  const cost = costs.read(order);
  const directCost = cost.cacheState === 'legacy' ? null : cost.scopes.directMaintenance.total;
  if (directCost == null) blockers.push('Review incomplete work-order pricing before linking.');
  const row = {
    orderId: String(order._id), number: order.workOrderNumber ?? String(order._id),
    assetId: String(asset._id), equipment: [asset.ctrlNumber, asset.manufacturer, asset.model].filter(Boolean).join(' '),
    amendmentId: amendment.id, amendmentNumber: amendment.number, effective: amendment.effective,
    applied: amendment.applied, requested, completed: order.completionDate ?? null, serviceDates: dates,
    type: order.workOrderType ?? order.type ?? '', status: order.status, directCost, blockers,
    laborMinutes: (order.timeLogs ?? []).reduce((sum, log) => sum + log.timeSpent, 0),
  };
  row.revision = createHash('sha256').update(JSON.stringify([scope.facilityId, scope.contractId,
    scope.start, scope.end, row, order.updatedAt, order.economics?.revision, cost.inputFingerprint])).digest('hex');
  return row;
}

const undecided = (order, contractId, amendmentId) => !(order.amendmentReviews ?? []).some(
  event => String(event.contractId) === contractId && String(event.amendmentId) === amendmentId);

async function list(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const facilityId = await selectedFacility(req);
    const scope = await scopeFor(req, facilityId);
    const ids = [...new Set(scope.additions.flatMap(a => a.assetIds))];
    const assets = await Asset.find({ facilityId, _id: { $in: ids }, deletedAt: null })
      .select('ctrlNumber manufacturer model').lean();
    const byId = new Map(assets.map(asset => [String(asset._id), asset]));
    const orders = await WorkOrder.find({ facilityId, deletedAt: null, status: { $ne: 'Archived' },
      $or: [
        { assetId: { $in: ids }, contractId: null, requestDate: { $gte: new Date(scope.start), $lt: new Date(scope.end) } },
        { 'amendmentReviews.contractId': scope.contractId },
      ],
    }).select('+amendmentReviews').sort({ requestDate: -1, _id: 1 }).limit(501).lean();
    if (orders.length > 500) fail(422, 'More than 500 orders match. Review capacity exceeded.');
    const rows = [], history = [];
    for (const order of orders) {
      for (const event of order.amendmentReviews ?? []) {
        if (String(event.contractId) === scope.contractId) history.push({
          orderId: order._id, number: order.workOrderNumber ?? order._id, amendmentNumber: event.amendmentNumber,
          actor: event.actor, decidedAt: event.decidedAt, decision: event.decision, reason: event.reason, directCost: event.directCost,
        });
      }
      const asset = byId.get(String(order.assetId));
      if (!asset || order.contractId != null) continue;
      for (const amendment of scope.additions) {
        if (!amendment.assetIds.includes(String(order.assetId)) || !undecided(order, scope.contractId, amendment.id)) continue;
        const row = candidate(order, asset, scope, amendment);
        if (row) rows.push(row);
      }
    }
    return res.json({ rows, history, skipped: scope.skipped, missingAssets: ids.length - assets.length });
  } catch (error) { return respond(res, error); }
}

async function decide(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const facilityId = await selectedFacility(req);
    const actor = id(req.user.id);
    const { decision, reason, amendmentId, revision } = pick(req.body, ['decision', 'reason', 'amendmentId', 'revision'], true);
    if (!['link', 'exclude'].includes(decision) || typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500 ||
        !validId(amendmentId) || typeof revision !== 'string' || !/^[a-f0-9]{64}$/.test(revision)) {
      fail(400, 'A decision, reason and current review are required.');
    }
    const filter = { _id: id(req.params.orderId), facilityId, deletedAt: null, status: { $ne: 'Archived' }, contractId: null };
    const order = await WorkOrder.findOne(filter).select('+amendmentReviews').lean();
    if (!order || !undecided(order, req.params.contractId, amendmentId)) stale();
    const asset = await Asset.findOne({ _id: order.assetId, facilityId, deletedAt: null })
      .select('ctrlNumber manufacturer model').lean();
    if (!asset) stale();
    const scope = await scopeFor(req, facilityId);
    const amendment = scope.additions.find(a => a.id === amendmentId && a.assetIds.includes(String(order.assetId)));
    if (!amendment) stale();
    const row = candidate(order, asset, scope, amendment);
    if (!row || revision !== row.revision) stale();
    if (decision === 'link' && row.blockers.length) fail(409, row.blockers.join(' '));
    const { contractId } = scope;
    const event = {
      contractId, amendmentId, amendmentNumber: amendment.number, actor, decidedAt: new Date(),
      decision, reason: reason.trim(), revision, assetId: order.assetId, directCost: row.directCost,
      effective: row.effective, applied: row.applied, requested: order.requestDate,
      completed: order.completionDate, serviceDates: row.serviceDates,
    };
    // Audit and assignment share one conditional update. Pricing inputs are untouched.
    const result = await WorkOrder.updateOne({
      ...filter, assetId: order.assetId, status: order.status, requestDate: order.requestDate,
      updatedAt: order.updatedAt ?? null, 'economics.revision': order.economics?.revision ?? null,
      amendmentReviews: { $not: { $elemMatch: { contractId, amendmentId } } },
    }, {
      $push: { amendmentReviews: event }, $set: { updatedBy: actor, ...(decision === 'link' ? { contractId } : {}) },
    }, { runValidators: true });
    if (result.modifiedCount !== 1) stale();
    return res.json({ decision, orderId: order._id, amendmentId });
  } catch (error) { return respond(res, error); }
}

module.exports = { list, decide };
