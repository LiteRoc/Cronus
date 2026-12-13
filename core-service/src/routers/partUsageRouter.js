const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const ownership = require('../services/operationalOwnership');
const costs = require('../services/workOrderCosts/calculate');
const Part = require('../models/Part');
const WorkOrder = require('../models/WorkOrder');
const Asset = require('../models/Asset');
const Facility = require('../models/Facility');
const router = express.Router({ mergeParams: true });
const pageSize = 25;

// A catalog price today cannot resolve an earlier unpriced usage.
function usage(line) {
  const quantity = costs.finite(line.quantity) && line.quantity >= 1 ? line.quantity : null;
  const source = line.pricing?.supplySource;
  const result = {
    quantity, loggedAt: line.usedAt ?? null,
    source: ['sigma', 'vendor', 'hospital'].includes(source) ? source : 'unknown',
    cost: null, basis: 'unknown'
  };
  if (quantity && costs.trusted(line.pricing, line.unitCost)) {
    try {
      if (costs.amount(quantity, line.unitCost) === line.extendedCost) {
        result.cost = line.extendedCost;
        result.basis = line.pricing.basis;
      }
    } catch { /* An invalid or overflowing snapshot remains unresolved. */ }
  }
  return result;
}

router.get('/', authenticateToken, authorizeRoles('admin', 'technician'), async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const facilityId = await ownership.selectedFacility(req);
    const partId = req.params.partId;
    const page = req.query.page ?? '1';
    if (!/^[a-f0-9]{24}$/i.test(partId) || typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page) ||
        Object.keys(req.query).some(key => key !== 'page')) {
      return res.status(400).json({error:'Invalid part or page'});
    }
    const part = await Part.findOne({_id:partId, deletedAt:null}).select('_id').lean();
    if (!part) return res.status(404).json({error:'Part unavailable'});
    const facility = await Facility.findById(facilityId).select('name timezone').lean();
    const orders = await WorkOrder.find({facilityId, deletedAt:null, 'partsUsed.partId':part._id})
      .select('workOrderNumber assetId status requestDate completionDate partsUsed')
      .sort({requestDate:-1, _id:-1}).skip((Number(page)-1)*pageSize).limit(pageSize+1).maxTimeMS(10000).lean();
    const more = orders.length > pageSize;
    const rows = orders.slice(0,pageSize);
    const ids = rows.map(w => w.assetId).filter(id => /^[a-f0-9]{24}$/i.test(String(id)));
    const assets = await Asset.find({facilityId, deletedAt:null, _id:{$in:ids}})
      .select('ctrlNumber manufacturer model').maxTimeMS(10000).lean();
    const byId = new Map(assets.map(a => [String(a._id),a]));
    return res.json({facility, page:Number(page), more, orders:rows.map(w => ({
      id:w._id, number:w.workOrderNumber, status:w.status, requestDate:w.requestDate,
      completionDate:w.completionDate, asset:byId.get(String(w.assetId)) ?? null,
      usages:w.partsUsed.filter(p => String(p?.partId) === String(part._id)).map(usage)
    }))});
  } catch (error) {
    if (error instanceof ownership.OwnershipError) return ownership.respond(res,error);
    return res.status(503).json({error:'Part usage is unavailable'});
  }
});
module.exports = router;
