// Separate audience: these sessions cannot authenticate on operational routes.
const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Facility = require('../models/Facility');
const Asset = require('../models/Asset');
const WorkOrder = require('../models/WorkOrder');
const Template = require('../models/EquipmentTemplate');
const Part = require('../models/Part');
const Manufacturer = require('../models/Manufacturer');
const Pricing = require('../models/PartPricing');
const costs = require('../services/workOrderCosts/calculate');

const router = express.Router();
const read = fn => async (req, res, next) => {
  try { await fn(req, res, next); }
  catch { res.status(500).json({ error: 'Unable to read QA data' }); }
};

router.use(read(async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.sendStatus(405);
  const facility = req.get('x-facility-id');
  const token = /^Bearer (\S+)$/.exec(req.get('Authorization') || '');
  if (!token) return res.sendStatus(401);
  let claims;
  try {
    claims = jwt.verify(token[1], process.env.JWT_SECRET || 'dev_secret_change_me', {
      issuer: process.env.JWT_ISS || 'cronus.api',
      audience: (process.env.JWT_AUD || 'cronus.app') + '.qa',
      algorithms: ['HS256']
    });
  } catch { return res.sendStatus(403); }
  const valid = id => typeof id === 'string' && /^[a-f0-9]{24}$/.test(id);
  if (!valid(facility) || !valid(claims.id) || claims.role !== 'qa' ||
      !Array.isArray(claims.facilities) || !claims.facilities.includes(facility)) return res.sendStatus(403);

  // Check current membership too, including revocations during a session.
  if (!await User.exists({ _id: claims.id, role: 'qa', facilities: facility }) ||
      !await Facility.exists({ _id: facility })) return res.sendStatus(403);
  res.locals.scope = { facilityId: facility, deletedAt: null };
  res.locals.actorId = claims.id;
  res.once('finish', () => {
    console.info(JSON.stringify({
      event: 'qa.read', actorId: claims.id, facilityId: facility,
      resource: req.route?.path || 'unmatched', status: res.statusCode, at: new Date().toISOString()
    }));
  });
  next();
}));

router.get('/access', (req, res) => res.json({ facilityId: res.locals.scope.facilityId, actorId: res.locals.actorId }));

const day = value => value?.toISOString().slice(0, 10);
const money = value => Number.isFinite(value) ? '$' + value.toFixed(2) : 'Unknown';
const list = (path, model, projection, map, shared = false) => {
  router.get(path, read(async (req, res) => {
    const page = req.query.page ?? '1';
    if (typeof page !== 'string' || !/^[1-9]\d{0,5}$/.test(page)) return res.sendStatus(400);
    const scope = shared ? { deletedAt: null } : res.locals.scope;
    const docs = await model.find(scope).select(projection).sort({ _id: -1 })
      .skip((Number(page) - 1) * 100).limit(101).lean();
    res.json({ more: docs.length > 100, rows: await map(docs.slice(0, 100), scope) });
  }));
};

list('/assets', Asset, 'ctrlNumber manufacturer model modelNumber serialNumber status isArchived',
  docs => docs.map(a => ({
    Tag: a.ctrlNumber, Manufacturer: a.manufacturer, Model: a.model,
    'Model number': a.modelNumber, Serial: a.serialNumber, Status: a.isArchived ? 'Archived' : a.status
  })));

// Templates and catalog pricing are shared reference data. Never include facility usage.
list('/templates', Template, 'manufacturer model equipmentClass classificationName description',
  docs => docs.map(t => ({
    Manufacturer: t.manufacturer, Model: t.model, Class: t.equipmentClass,
    Classification: t.classificationName, Description: t.description
  })), true);

list('/parts', Part, 'partNumber description manufacturerId price status', async docs => {
  const manufacturers = await Manufacturer.find({ _id: { $in: docs.map(d => d.manufacturerId).filter(Boolean) } })
    .select('name').lean();
  const names = new Map(manufacturers.map(m => [String(m._id), m.name]));
  const prices = await Pricing.find({ _id: { $in: docs.map(d => d._id) } })
    .select('offers.archivedAt offers.versions.supplierName offers.versions.unitCents offers.versions.source offers.versions.verifiedOn').lean();
  const offers = new Map(prices.map(p => [String(p._id), p.offers]));
  return docs.flatMap(p => {
    const base = { Part: p.partNumber, Description: p.description, Manufacturer: names.get(String(p.manufacturerId)),
      Status: p.status, Catalog: money(p.price) };
    const versions = (offers.get(String(p._id)) || []).flatMap(o =>
      (o.versions || []).map(v => ({ ...v, archived: Boolean(o.archivedAt) })));
    return (versions.length ? versions : [{}]).map(v => ({
      ...base, Supplier: v.supplierName, Price: v.unitCents == null ? undefined : money(v.unitCents / 100),
      Source: v.source, Verified: v.verifiedOn, Offer: v.archived ? 'Archived' : undefined
    }));
  });
}, true);

const orderFields = 'facilityId assetId workOrderNumber workOrderType status requestDate completionDate timeLogs partsUsed travelLogs vendorService economics costs';
list('/workorders', WorkOrder, orderFields, async (docs, scope) => {
  const assets = await Asset.find({ ...scope, _id: { $in: docs.map(d => d.assetId).filter(Boolean) } })
    .select('ctrlNumber').lean();
  const tags = new Map(assets.map(a => [String(a._id), a.ctrlNumber]));
  return docs.map(w => {
    const { components, scopes } = costs.read(w);
    return {
      WO: w.workOrderNumber, Tag: tags.get(String(w.assetId)), Type: w.workOrderType, Status: w.status,
      Opened: day(w.requestDate), Closed: day(w.completionDate),
      'Service dates': (w.timeLogs || []).map(l => l.workDate || 'Undated').join(', '),
      Minutes: (w.timeLogs || []).reduce((total, l) => total + l.timeSpent, 0),
      Labor: money(components.internalLabor.total), Parts: money(components.internalParts.total),
      Travel: money(components.internalTravel.total), Vendor: money(scopes.vendorDirect.total),
      'Direct cost': money(scopes.directMaintenance.total)
    };
  });
});

router.get('/reports', read(async (req, res) => {
  const totals = new Map();
  for await (const w of WorkOrder.find(res.locals.scope).select(orderFields).lean().cursor()) {
    const type = w.workOrderType || 'Unclassified';
    const row = totals.get(type) || { Type: type, Orders: 0, Completed: 0, Incomplete: 0, cents: 0 };
    row.Orders++;
    if (w.status === 'Completed') row.Completed++;
    const direct = costs.read(w).scopes.directMaintenance;
    if (direct.isComplete && Number.isFinite(direct.total)) row.cents += Math.round(direct.total * 100);
    else row.Incomplete++;
    totals.set(type, row);
  }
  res.json({ more: false, rows: [...totals.values()].map(({ cents, ...r }) => ({
    ...r, 'Priced subtotal': r.Incomplete === r.Orders ? 'Unknown' : money(cents / 100),
    'Direct total': r.Incomplete ? 'Incomplete' : money(cents / 100)
  })) });
}));

module.exports = router;
