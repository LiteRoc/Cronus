import Contract from '../models/Contract.js';
import Billing from '../models/CustomerBillingDocument.js';
import Schedule from '../models/EquipmentBillingSchedule.js';
import { BillingError, validId } from '../services/customerBilling.js';
import { billingVariance } from '../services/billingVariance.js';
import { reconcileBilling } from '../services/billingReconciliation.js';
import { checkRate } from '../services/contractReconciliation.js';
import { billingInventory, monthlyInventory, digest, nextRevision, servicePeriod } from '../services/equipmentBilling.js';

let indexes;
export async function equipmentBilling(req, res) {
  res.set('Cache-Control', 'no-store');
  if (req.user?.role !== 'admin' || !validId(req.user.id)) return res.sendStatus(403);
  const facilityId = req.headers['x-facility-id'], contractId = req.params.id;
  const { month } = req.query;
  if (!validId(contractId) || !validId(facilityId)) return res.status(400).json({ error: 'Select a facility and contract.' });
  const scope = { facilityId, contractId };
  try {
    const period = servicePeriod(month);
    const contract = await Contract.findOne({ _id: contractId, facilityId, type: 'customer',
      status: { $in: ['active','expired','terminated','superseded'] } }).lean();
    if (!contract) return res.status(404).json({ error: 'Customer contract unavailable.' });
    const stored = await Schedule.findOne(scope);
    const prior = stored?.revisions.at(-1)?.toObject();
    const inventory = await billingInventory(contract, prior?.items ?? [], req.core);
    const groups = await Billing.find(scope).select('facilityId contractId __v documents.kind documents.status documents.history.action documents.history.at ' +
      'documents.data.documentNumber documents.data.documentDate documents.data.periodStart documents.data.periodEnd ' +
      'documents.data.lines._id documents.data.lines.originalLineId documents.data.lines.category ' +
      'documents.data.lines.amountCents documents.data.lines.periodStart documents.data.lines.periodEnd').sort({ _id: 1 }).lean();
    const inventoryKey = digest([inventory, contract.startDate, contract.endDate, contract.totalValue,
      ...(contract.openingAmendmentId ? [contract.openingAmendmentId] : []),
      contract.amendments?.map(a => [a.status, a.date, a.totalDelta, a.excludeFromFinancials])]);
    // The stored inventory key spans months. Only the request token is month-specific.
    const assets = monthlyInventory(contract, inventory, prior?.items ?? [], month);
    const fingerprint = digest(groups);
    const token = digest([scope, month, stored?.__v, inventoryKey, fingerprint, assets.map(a => a.coverageStart)]);
    const generatedAt = new Date();
    const rate = checkRate(contract, period.start, period.endExclusive);
    const latest = prior && prior.inventoryKey === inventoryKey ? prior :
      { ...prior, confirmedMonths: [], invoiceChecks: [] };
    const schedule = prior ? { ...scope, revisions: [latest] } : null;
    const confirmations = (latest.invoiceChecks ?? []).filter(x => x.fingerprint === fingerprint)
      .map(x => ({ ...scope, month: x.month, evidence: x.evidence, status: x.status }));
    const result = billingVariance({ contract, period, generatedAt, groups, rate, schedule, confirmations });
    const comparison = result.months[0];
    const previous = new Date(period.start);
    previous.setUTCMonth(previous.getUTCMonth() - 1);
    const previousPeriod = servicePeriod(previous.toISOString().slice(0, 7));
    const trend = reconcileBilling({ contract, groups, generatedAt,
      period: { ...period, start: previous, startDate: previousPeriod.startDate } }).months;
    const fullMonth = period.start >= contract.startDate && period.endExclusive <= contract.endDate;
    if (req.method === 'POST') {
      if (!fullMonth) throw new BillingError('Only full contract months can be scheduled.');
      if (req.body?.token !== token) throw new BillingError('Billing changed. Refresh before saving.', 409);
      const revision = nextRevision({ prior, body: req.body, month, assets, inventoryKey, fingerprint,
        actor: req.user.id, now: generatedAt, comparison });
      const record = stored ?? new Schedule(scope);
      record.revisions.push(revision);
      indexes ??= Schedule.createIndexes().catch(error => { indexes = undefined; throw error; });
      await indexes;
      await record.save();
      return res.status(201).json({ ...scope, month, saved: true });
    }
    const history = (stored?.revisions ?? []).map(r => ({
      action: r.action, month: r.effectiveMonth, assetId: r.changedAsset,
      date: r.approvedAt, evidence: r.evidence, actor: r.approvedBy,
      decision: r.changedAsset && r.items.find(x => String(x.assetId) === String(r.changedAsset) && x.from === r.effectiveMonth),
    })).reverse();
    const invoiceHistory = groups.flatMap(g => g.documents.flatMap(d => (d.history ?? []).map(event => ({
      date: event.at, action: event.action, number: d.data.documentNumber, kind: d.kind,
    })))).sort((a,b) => +b.date - +a.date);
    return res.json({ ...scope, month, token, fullMonth, assets, history, invoiceHistory, trend, items: prior?.items ?? [],
      comparison, rate, generatedAt, confirmed: latest.confirmedMonths.includes(month) });
  } catch (error) {
    if (error instanceof BillingError) return res.status(error.status).json({ error: error.message });
    if (error.code === 11000 || error.name === 'VersionError') {
      return res.status(409).json({ error: 'Schedule changed. Refresh and retry.' });
    }
    return res.status(503).json({ error: 'Equipment billing unavailable. Refresh before retrying.' });
  }
}
