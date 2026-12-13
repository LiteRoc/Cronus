const { Types } = require('mongoose');
const Supplier = require('../../models/Supplier');
const WorkOrder = require('../../models/WorkOrder');
const { pick, id } = require('../operationalOwnership');
const { mutate, envelope, error } = require('./mutate');
const engine = require('./calculate');

function lineFor(w, usageId) {
  const matches = w.partsUsed.filter(p => String(p._id) === id(usageId));
  if (matches.length !== 1) throw error(409, 'Reload the work order and select a single usage');
  return matches[0];
}

async function history(filter, usageId) {
  const w = await WorkOrder.findOne(filter).select('partsUsed +partExpenseHistory').lean();
  if (!w) throw error(404, 'Completed work order not found');
  lineFor(w,usageId);
  return (w.partExpenseHistory || []).filter(h => h.usageId === usageId);
}

function required(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw error(400,'Supply a valid reference or explanation');
  return value.trim();
}

async function record(filter, usageId, input, actor) {
  if (actor.role !== 'admin') throw error(403,'Administrator required');
  const purchase = input?.treatment === 'purchase';
  const fields = ['revision','treatment','evidence'];
  if (purchase) fields.push('supplierId','reference','unitCents','shippingCents','taxCents');
  const body = pick(input,fields,true);
  const {revision,treatment} = body;
  if (!Number.isSafeInteger(revision) || revision < 0 || !['purchase','hospital','vendor','unknown'].includes(treatment))
    throw error(400,'Invalid expense decision');
  const evidence = required(body.evidence,1000);
  const audit = {usageId, treatment, evidence, actor:actor.id, at:new Date(), revision:revision+1};
  if (purchase) {
    const {unitCents,shippingCents,taxCents} = body;
    if (![unitCents,shippingCents,taxCents].every(n=>Number.isSafeInteger(n) && n>=0 && n<=1e12) || !unitCents)
      throw error(400,'Enter the unit price, shipping and tax in cents');
    const supplier = await Supplier.findById(id(body.supplierId)).select('name').lean();
    if (!supplier) throw error(400,'Supplier not found');
    audit.purchase = {supplierId:supplier._id,supplierName:supplier.name,reference:required(body.reference,200),
      unitCents,shippingCents,taxCents};
  }
  const {workOrder} = await mutate(filter,actor,w=>{
    if ((w.economics?.revision ?? 0) !== revision) throw error(409,'Work order changed. Reload before saving.');
    const previous = lineFor(w,usageId);
    const quantity = previous.quantity;
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw error(409,'Review usage quantity first');
    const unresolved = treatment === 'unknown';
    const cents = purchase ? body.unitCents * quantity + body.shippingCents + body.taxCents : 0;
    if (!Number.isSafeInteger(cents) || cents > 1e14) throw error(400,'Expense exceeds supported range');
    // Keep the existing cost engine contract. The audit holds exact invoice components.
    const extendedCost = unresolved ? null : cents / 100;
    const unitCost = unresolved ? null : extendedCost / quantity;
    if (!unresolved && engine.amount(quantity,unitCost) !== extendedCost) throw error(400,'Cannot allocate that total');
    const pricing = envelope(actor,{
      sourceKind:'part_expense', sourceId:String(new Types.ObjectId()), supplySource:purchase?'sigma':treatment,
      ...(unresolved ? {basis:'unknown',unknownReason:'part_expense_unverified'} :
        {basis:'documented',zeroEvidence:!purchase})
    });
    audit.previous = {unitCost:previous.unitCost,extendedCost:previous.extendedCost,pricing:previous.pricing};
    audit.quantity = quantity;
    audit.total = extendedCost;
    audit.sourceId = pricing.sourceId;
    audit.partId = previous.partId;
    w.partsUsed[w.partsUsed.indexOf(previous)] = {...previous,pricing,unitCost,extendedCost};
  },null,audit);
  return {revision:workOrder.economics.revision,total:audit.total};
}
module.exports = { history,record };
