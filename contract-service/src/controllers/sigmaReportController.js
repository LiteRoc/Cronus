import Schedule from '../models/EquipmentBillingSchedule.js';
import { billingGroups, billingSnapshot } from '../services/billingSnapshot.js';
import { monthlyReconciliation } from '../services/monthlyReconciliation.js';
import { coverageExceptions } from '../services/coverageExceptions.js';
import { describeFinding, reviewQueue, appendDecision } from '../services/coverageDecisions.js';
import { reconcileBilling } from '../services/billingReconciliation.js';
import Contract from '../models/Contract.js';
import { buildSigmaReport, reportPeriod } from '../services/sigmaReportService.js';

// Adjacent months provide evidence even for a single-month selection. Keep
// them out of the returned report, financial totals and selectable issues.
function chargeContext(input, snapshot, months) {
  const {start,endExclusive} = input.period;
  if (start.getUTCDate() !== 1 || endExclusive.getUTCDate() !== 1) return months;
  const day = (date,offset) => new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+offset,1))
    .toISOString().slice(0,10);
  const neighbors = (from,to) => monthlyReconciliation({...input,snapshot,
    period:reportPeriod(from,new Date(Date.parse(to)-86400000).toISOString().slice(0,10))}).months;
  return [...neighbors(day(start,-2),day(start,0)), ...months,
    ...neighbors(day(endExclusive,0),day(endExclusive,2))];
}

export async function getSigmaContractReport(req, res) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if ((req.user.role !== 'admin' && !(req.method === 'GET' && req.financialScope?.access))) return res.status(403).json({ error: 'Forbidden' });
  const facilityId = req.headers['x-facility-id'];
  if (typeof facilityId !== 'string' || !/^[a-f\d]{24}$/i.test(facilityId) || !/^[a-f\d]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ error: 'A valid Contract and selected Facility are required' });
  }
  let period;
  try { period = reportPeriod(req.query.startDate, req.query.endDate); }
  catch (error) { return res.status(400).json({ error: error.message }); }
  try {
    // Exact Facility equality deliberately excludes global records.
    const writing = req.method === 'POST';
    const reviewing = writing || req.query.decisions === '1';
    // Admins select facilities across their portfolio. As in equipment billing,
    // require a real actor and exact contract/facility equality on every write.
    if (reviewing && !/^[a-f\d]{24}$/i.test(req.user.id)) return res.sendStatus(403);
    const query = Contract.findOne({ _id: req.params.id, facilityId });
    if (reviewing) query.select('+vendorChangeLog');
    const contract = await query.lean();
    if (!contract) return res.status(404).json({ error: 'Contract not found in selected Facility' });
    if (contract.type !== 'customer' || !['active', 'expired', 'terminated', 'superseded'].includes(contract.status)) {
      return res.status(400).json({ error: 'Report requires an active or historical customer Contract' });
    }
    const data = await buildSigmaReport({ contract, coreClient: req.core, period });
    const scope = { facilityId, contractId: contract._id };
    try {
      const groups = await billingGroups(scope);
      const input = { groups, contract, period, generatedAt: new Date(data.generatedAt) };
      try {
        const stored = await Schedule.findOne(scope).select({ revisions: { $slice: -1 } }).lean();
        const snapshot = await billingSnapshot({ contract, scope, prior: stored?.revisions?.at(-1),
          groups, core: req.core });
        data.billingReconciliation = monthlyReconciliation({ ...input, snapshot });
        // Optional projection. Never downgrade a verified reconciliation on review failure.
        try {
          data.coverageReview = coverageExceptions({ contract, snapshot, generatedAt: input.generatedAt,
            chargeContext: reviewing && req.query.charges === '1'
              ? chargeContext(input,snapshot,data.billingReconciliation.months) : undefined,
            describe: reviewing ? describeFinding(contract) : undefined,
            months: data.billingReconciliation.months, period });
        } catch {
          data.coverageReview = null;
        }
      } catch {
        // Schedule and inventory errors must not obscure verified invoices.
        data.billingReconciliation = { ...reconcileBilling(input), comparisonUnavailable: true };
      }
    } catch {
      data.billingReconciliation = { available: false };
    }
    res.setHeader('Cache-Control', 'no-store');
    if (writing && !data.coverageReview) return res.status(409).json({error:'Refresh the full service months.'});
    if (reviewing && data.coverageReview) {
      try {
        const queue = await reviewQueue(scope, data.coverageReview);
        if (writing) {
          await appendDecision(scope, queue, req.body, req.user.id, period);
          return res.status(201).json({ saved:true });
        }
        data.coverageReview = queue;
      } catch (error) {
        if (writing) return res.status(error.reviewStatus ?? 503).json({
          error: error.reviewStatus ? error.message : 'Cannot confirm save. Refresh before retrying.' });
        data.coverageReview.warnings.push('Review history unavailable. All source findings shown.');
      }
    }
    return res.json({ success: true, data });
  } catch (_) {
    return res.status(503).json({ error: 'Report unavailable. Contract inputs or scoped Work Order data could not be verified.' });
  }
}
