const { createHash } = require('node:crypto');
const { Types } = require('mongoose');
const Asset = require('../models/Asset');
const User = require('../models/User');
const ownership = require('./operationalOwnership');

const keys = ['facilityId','ctrlNumber','manufacturer','model','modelNumber','serialNumber','revisionNumber','templateId'];
const identityOf = asset => Object.fromEntries(keys.map(k => [k, asset[k] ?? null]));
const count = { $size: { $ifNull: ['$identificationReviews', []] } };

// Compare against the reviewed identity on every read, including legacy/import writes.
const status = { $let: {
  vars: { last: { $arrayElemAt: ['$identificationReviews', -1] } },
  in: { $switch: { branches: [
    { case: { $eq: [count, 0] }, then: 'unverified' },
    { case: { $and: [
      { $eq: ['$$last.status', 'verified'] },
      ...keys.map(k => ({ $eq: [{ $ifNull: ['$' + k, null] }, '$$last.identity.' + k] }))
    ] }, then: 'verified' }
  ], default: 'needsVerification' } }
} };

function filter(query, value) {
  if (!['unverified','verified','needsVerification'].includes(value)) {
    ownership.fail(400, 'Invalid identification filter');
  }
  query.$and.push({ $expr: { $eq: [status, value] } });
}

async function annotate(assets) {
  // Project only the label for the already authorized page. Never return notes in lists.
  if (!assets.length) return;
  const labels = await Asset.aggregate([
    { $match: { $or: assets.map(({_id, facilityId}) => ({_id, facilityId})) } },
    { $project: { identification: status } }
  ]);
  const byId = new Map(labels.map(row => [String(row._id), row.identification]));
  for (const asset of assets) asset.identification = byId.get(String(asset._id)) || 'unverified';
}

async function review(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const facilityId = await ownership.selectedFacility(req);
    const where = { _id: new Types.ObjectId(ownership.id(req.params.id)), facilityId, deletedAt: null, isArchived: { $ne: true } };
    const [asset] = await Asset.aggregate([
      { $match: where },
      { $project: { ...Object.fromEntries(keys.map(k => [k, 1])), identificationReviews: 1, current: status } }
    ]);
    if (!asset) ownership.fail(404, 'Asset not found');
    const identity = identityOf(asset);
    const events = asset.identificationReviews || [];
    const token = createHash('sha256').update(JSON.stringify([asset._id,identity,events.length])).digest('hex');
    if (req.method === 'GET' || req.method === 'HEAD') {
      const history = events.filter(e => String(e.identity.facilityId) === String(facilityId))
        .map(({status,username,at,note}) => ({status,username,at,note})).reverse();
      return res.json({status:asset.current, identity, token, history});
    }
    const body = ownership.pick(req.body, ['status','note','token','checkedNameplate'], true);
    if (!['needsVerification','verified'].includes(body.status) ||
      typeof body.note !== 'string' || !body.note.trim() || body.note.length > 500) {
      ownership.fail(400, 'Choose a review status and enter a note of up to 500 characters.');
    }
    if (body.token !== token) ownership.fail(409, 'Review changed. Reload the asset.');
    if (body.status === 'verified' && (body.checkedNameplate !== true ||
        ['ctrlNumber','manufacturer','model','serialNumber'].some(k => !identity[k]?.trim()))) {
      ownership.fail(400, 'Check the nameplate and complete the tag, manufacturer, model and serial number.');
    }
    const actor = await User.findById(req.user.id).select('username').lean();
    if (!actor?.username) ownership.fail(403, 'Reviewer unavailable');
    const entry = {status:body.status, note:body.note.trim(), actor:actor._id, username:actor.username,
      at:new Date(), identity};
    const result = await Asset.updateOne(
      {...where, ...identity, $expr: { $eq: [count, events.length] }},
      { $push: { identificationReviews: entry }, $set: {updatedBy:actor._id} },
      {runValidators:true}
    );
    if (!result.modifiedCount) ownership.fail(409, 'Asset changed. Reload before reviewing.');
    return res.status(201).json({status:entry.status});
  } catch (err) { return ownership.respond(res, err); }
}

module.exports = { filter, annotate, review };
