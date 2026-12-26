import mongoose from 'mongoose';
import Contract from '../models/Contract.js';
import { BillingError, validId } from '../services/customerBilling.js';
import { billingInventory } from '../services/equipmentBilling.js';
import { openingReview, approvalFor } from '../services/openingInventory.js';

export async function openingInventory(req, res) {
  res.set('Cache-Control', 'no-store');
  const contractId = req.params.id, facilityId = req.headers['x-facility-id'];
  if ((req.user.role !== 'admin' && !(req.method === 'GET' && req.financialScope?.access)) || !validId(req.user.id)) return res.sendStatus(403);
  if (!validId(contractId) || !validId(facilityId)) return res.status(400).json({ error: 'Select a facility and contract.' });
  const scope = { contractId, facilityId };
  try {
    const contract = await Contract.findOne({ _id: contractId, facilityId, type: 'customer',
      status: { $in: ['active','expired','terminated','superseded'] } }).select('+openingApproval').lean();
    if (!contract) return res.status(404).json({ error: 'Customer contract unavailable.' });
    if (contract.openingApproval || contract.openingAmendmentId) {
      if (req.method === 'POST' || !contract.openingApproval || !contract.openingAmendmentId) {
        throw new BillingError('Opening inventory already recorded. Reload before continuing.',409);
      }
      const { token, ...approval } = contract.openingApproval;
      return res.json({ ...scope, approval });
    }
    const assets = await billingInventory(contract, [], req.core);
    const review = openingReview(contract, assets);
    if (req.method !== 'POST') return res.json({ ...scope, review });
    const approval = approvalFor(review, req.body, new mongoose.Types.ObjectId(req.user.id));
    // Exact BSON compare-and-set, including legacy versionless documents. Avoid
    // casting defaults into historical amendment subdocuments on the way back.
    const filter = { openingAmendmentId: { $exists: false }, openingApproval: { $exists: false } };
    for (const key of ['_id','facilityId','type','status','startDate','endDate','totalValue',
      'amendments','coveredAssets','__v']) {
      filter[key] = contract[key] === undefined ? { $exists: false } : { $eq: contract[key] };
    }
    const result = await Contract.collection.updateOne(filter, {
      $set: { openingApproval: approval, totalValue: approval.openingCents / 100,
        openingAmendmentId: new mongoose.Types.ObjectId(review.rows[0].id), updatedAt: approval.at },
      $inc: { __v: 1 },
    });
    if (result.modifiedCount !== 1) throw new BillingError('Contract changed. Reload before continuing.',409);
    return res.status(201).json({ ...scope, saved: true });
  } catch (error) {
    if (error instanceof BillingError) return res.status(error.status).json({ error: error.message });
    return res.status(503).json({ error: 'Opening inventory unavailable. Reload to check saved state.' });
  }
}
