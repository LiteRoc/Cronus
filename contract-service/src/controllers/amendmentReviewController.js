import { contractEndExclusive, utcDayStart } from '../services/contractDates.js';
import Contract from '../models/Contract.js';
import { resolveCurrentContractCoverage } from '../services/currentContractCoverage.js';

const valid = value => typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);

// Core asks for this scope again on every decision. No work orders are modified here.
export async function amendmentReviewScope(req, res) {
  res.set('Cache-Control', 'no-store');
  const facilityId = req.headers['x-facility-id'];
  if (!valid(facilityId) || !valid(req.params.id)) return res.status(400).json({ error: 'Select a facility and contract.' });
  try {
    const contract = await Contract.findOne({ _id: req.params.id, facilityId, type: 'customer', status: 'active' })
      .select('facilityId startDate endDate amendments coveredAssets').lean();
    if (!contract) return res.status(404).json({ error: 'Active customer contract unavailable.' });
    const end = contractEndExclusive(contract);
    const current = resolveCurrentContractCoverage(contract);
    if (current.invalidReferenceCount || !(contract.startDate < end)) {
      return res.status(409).json({ error: 'Check contract coverage and dates.' });
    }
    const covered = new Set(current.assetIds);
    const changes = new Map();
    const additions = [];
    let skipped = 0;
    for (const a of contract.amendments ?? []) {
      if (!['applied', 'superseded'].includes(a.status) || !['add', 'remove'].includes(a.changeType)) continue;
      const ids = [...new Set((a.items ?? []).map(item => String(item.assetId)))];
      for (const id of ids) changes.set(id, (changes.get(id) ?? 0) + 1);
      if (a.status !== 'applied' || a.changeType !== 'add' || a.setsBase) continue;
      if (!valid(String(a._id)) || !a.amendmentNumber || !a.date || !a.appliedAt ||
          !ids.length || !ids.every(valid) || a.appliedAt > new Date()) {
        skipped++;
        continue;
      }
      const assetIds = ids.filter(id => covered.has(id));
      if (assetIds.length && a.appliedAt >= a.date) {
        additions.push({ id: String(a._id), number: a.amendmentNumber, effective: a.date, applied: a.appliedAt, assetIds });
      }
    }
    const targets = [...new Set(additions.flatMap(a => a.assetIds))];
    const ambiguous = new Set(targets.filter(id => changes.get(id) > 1));
    if (targets.length) {
      const competing = await Contract.find({
        _id: { $ne: contract._id }, facilityId, type: 'customer',
        status: { $in: ['active', 'expired', 'terminated', 'superseded'] },
        startDate: { $lt: end },
        $or: [{ endDate: { $gt: contract.startDate } }, { endDate: utcDayStart(contract.startDate) }],
        coveredAssets: { $in: targets },
      }).select('coveredAssets').lean();
      for (const other of competing) {
        for (const asset of other.coveredAssets) if (covered.has(String(asset))) ambiguous.add(String(asset));
      }
    }
    return res.json({ contractId: contract._id, facilityId: contract.facilityId, start: contract.startDate,
      end, additions, skipped, ambiguous: [...ambiguous] });
  } catch {
    return res.status(503).json({ error: 'Unable to verify amendment coverage.' });
  }
}
