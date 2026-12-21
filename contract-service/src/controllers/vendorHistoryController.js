import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import Contract from '../models/Contract.js';
import { resolveAuthorizedFacilityId } from '../middleware/tenantScope.js';
import { sendCoverageError, validateVendorAssetAdditions } from '../services/currentContractCoverage.js';
import { previewVendorChange } from '../services/vendorChangePreview.js';
import { vendorPeriods, renewalRows } from '../services/vendorPeriods.js';

function scoped(action) {
  return async (req, res) => {
    let facilityId;
    try {
      facilityId = resolveAuthorizedFacilityId(req);
    } catch {
      return res.status(403).json({ error: 'Select a valid facility' });
    }
    try {
      const { id, linkId } = req.params;
      if (![id, linkId].every(value => mongoose.isObjectIdOrHexString(value)))
        return res.status(400).json({ error: 'Invalid agreement identifier' });
      const contract = await Contract.findOne({ _id: id, type: 'customer', facilityId }).select('+vendorChangeLog');
      const link = contract?.vendorLinks.id(linkId);
      if (!link) return res.status(404).json({ error: 'Vendor agreement not found' });
      return await action(req, res, contract, link, facilityId);
    } catch (error) {
      if (sendCoverageError(res, error)) return;
      return res.status(500).json({ error: 'Unable to process the vendor agreement' });
    }
  };
}

export const getVendorHistory = scoped(async (req, res, contract, link) => {
  const logs = new Map((contract.vendorChangeLog ?? []).filter(log => link._id.equals(log.linkId))
    .map(log => [String(log.revisionId), log.toObject()]));
  const periods = vendorPeriods(link.toObject()).map(p => ({
    startDate: p.startDate, endDate: p.endDate, coveredAssetIds: p.coveredAssetIds,
    annualCost: p.annualCost, revisionId: p.revisionId,
  }));
  const revisions = (link.termChanges ?? []).map(change => ({
    ...change.toObject(), ...logs.get(String(change._id)),
  }));
  return res.json({ success: true, data: { periods, revisions } });
});

function changeHandler(commit) {
  return scoped(async (req, res, contract, link, facilityId) => {
    const { previewId, ...draft } = req.body ?? {};
    const raw = contract.toObject();
    const source = raw.vendorLinks.find(item => link._id.equals(item._id));
    if (link.$isDefault('annualCost')) return res.status(409).json({error:'Verify the annual cost first'});
    // Bind the exact inputs, agreement, actor and current contract revision.
    const fingerprint = createHash('sha256').update(JSON.stringify([
      contract.id, facilityId, req.user.id, contract.__v, source, draft
    ])).digest('hex');
    if (commit && previewId !== fingerprint)
      return res.status(409).json({ error: 'The preview is stale. Refresh and review the change again.' });
    const data = previewVendorChange(raw, source, draft);
    await validateVendorAssetAdditions({ contract, assetIds: data.add, coreClient: req.core, facilityId });
    if (!commit) return res.json({ success: true, data: { ...data, previewId: fingerprint } });

    const revisionId = new mongoose.Types.ObjectId();
    link.termChanges ??= [];
    link.termChanges.push({ _id: revisionId, effectiveDate: data.effectiveDate,
      coveredAssetIds: data.after.coveredAssetIds, annualCost: data.after.annualCost, cancelled: data.cancel });
    contract.vendorChangeLog ??= [];
    contract.vendorChangeLog.push({ linkId: link._id, revisionId, reason: data.reason,
      evidence: data.evidence, recordedBy: req.user.id, recordedAt: new Date() });
    // One version-checked document write includes both the terms and audit record.
    await contract.save();
    return res.status(201).json({ success: true, data: { revisionId } });
  });
}
export const previewVendorLinkChange = changeHandler(false);
export const recordVendorChange = changeHandler(true);

export async function getRenewals(req, res) {
  let facilityId;
  try { facilityId = resolveAuthorizedFacilityId(req); }
  catch { return res.status(403).json({error:'Select a valid facility'}); }
  try {
    const contracts = await Contract.find({ facilityId, type:'customer', status: { $in:['active','approved'] },
      'vendorLinks.0': { $exists:true } }).select('contractNumber name facilityId vendorLinks').lean();
    return res.json({ success:true, data: contracts.flatMap(contract => renewalRows(contract)) });
  } catch {
    return res.status(500).json({error:'Unable to load vendor renewals'});
  }
}
