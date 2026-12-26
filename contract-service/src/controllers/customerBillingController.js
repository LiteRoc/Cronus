import Contract from '../models/Contract.js';
import Billing from '../models/CustomerBillingDocument.js';
import { BillingError, changeBilling, validId } from '../services/customerBilling.js';

let ensureIndexes;
export async function customerBilling(req, res) {
  res.set('Cache-Control', 'no-store');
  const facilityId = req.headers['x-facility-id'];
  const { id: contractId, groupId } = req.params;
  if ((req.user.role !== 'admin' && !(req.method === 'GET' && req.financialScope?.access)) || !validId(req.user.id)) return res.sendStatus(403);
  if (!validId(facilityId) || !validId(contractId) || (groupId && !validId(groupId))) {
    return res.status(400).json({ error: 'Choose a facility and contract.' });
  }
  try {
    // Match the Sigma report's selected-facility admin scope, including historical contracts.
    const allowed = await Contract.exists({ _id: contractId, facilityId, type: 'customer',
      status: { $in: ['active', 'expired', 'terminated', 'superseded'] } });
    if (!allowed) return res.status(404).json({ error: 'Customer contract unavailable.' });
    const scope = { facilityId, contractId };
    if (req.method === 'GET') {
      const groups = await Billing.find(scope).select('-keys').sort({ _id: -1 }).lean();
      return res.json({ ...scope, groups });
    }
    const group = groupId ? await Billing.findOne({ ...scope, _id: groupId }) : new Billing(scope);
    if (!group) return res.status(404).json({ error: 'Billing record unavailable.' });
    changeBilling(group, req.body, req.user.id);
    // Fail closed if the unique index cannot be built. No startup migration.
    ensureIndexes ??= Billing.createIndexes().catch(error => { ensureIndexes = undefined; throw error; });
    await ensureIndexes;
    await group.save();
    const result = group.toObject();
    delete result.keys;
    return res.status(groupId ? 200 : 201).json(result);
  } catch (error) {
    if (error instanceof BillingError) return res.status(error.status).json({ error: error.message });
    if (error.code === 11000) return res.status(409).json({ error: 'Billing reference already in use.' });
    if (error.name === 'VersionError') return res.status(409).json({ error: 'Billing changed. Refresh and retry.' });
    return res.status(503).json({ error: 'Unable to confirm billing state. Refresh before retrying.' });
  }
}
