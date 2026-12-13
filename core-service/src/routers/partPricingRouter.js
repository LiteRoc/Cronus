const express = require('express');
const Part = require('../models/Part');
const Supplier = require('../models/Supplier');
const Pricing = require('../models/PartPricing');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { activeRecord, businessFields, id, respond } = require('../services/referenceLifecycle');
const router = express.Router({ mergeParams: true });
router.use(authenticateToken, authorizeRoles('admin', 'technician'));

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function text(value = '', max = 200) {
  check(typeof value === 'string' && value.length <= max, 'Invalid text field');
  return value.trim();
}
function number(value, max = 1e12) {
  if (value == null) return null;
  check(Number.isSafeInteger(value) && value >= 0 && value <= max, 'Invalid amount or lead time');
  return value;
}
function snapshot(body, supplier, actor) {
  const unitCents = number(body.unitCents);
  const source = body.source;
  const verifiedOn = text(body.verifiedOn, 10);
  const productUrl = text(body.productUrl, 2048);
  if (productUrl) {
    let url;
    try { url = new URL(productUrl); } catch { /* rejected below */ }
    check(url && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password,
      'Use a public HTTP or HTTPS product URL without credentials');
  }
  check((source === 'unpriced') === (unitCents === null), 'Select a source and enter a price together');
  if (verifiedOn || unitCents !== null) {
    check(/^\d{4}-\d{2}-\d{2}$/.test(verifiedOn) && Number.isFinite(Date.parse(verifiedOn)) &&
      new Date(verifiedOn).toISOString().slice(0, 10) === verifiedOn &&
      verifiedOn <= new Date().toISOString().slice(0, 10), 'Enter a valid verification date through today');
  }
  check(['listing','quote','invoice','unpriced'].includes(source), 'Invalid price source');
  const condition = body.condition ?? 'unknown';
  check(['unknown','new','refurbished','used'].includes(condition), 'Invalid part condition');
  return { unitCents, shippingCents: number(body.shippingCents), leadDays: number(body.leadDays, 3650),
    condition, source, productUrl, verifiedOn, reference: text(body.reference, 500),
    supplierSku: text(body.supplierSku), supplierName: supplier.name,
    recordedBy: actor, recordedAt: new Date() };
}

const empty = _id => ({ _id, revision: 0, preferredSupplierId: null, offers: [] });
router.get('/', async (req, res) => {
  try {
    const part = await activeRecord(Part, req.params.partId);
    res.json(await Pricing.findById(part._id).lean() || empty(part._id));
  } catch (err) { respond(res, err, 'Unable to load supplier offers'); }
});

router.post('/', async (req, res) => {
  try {
    const common = ['revision', 'action', 'supplierId'];
    const body = businessFields(req.body, req.body?.action === 'record' ?
      [...common, 'unitCents', 'shippingCents', 'supplierSku', 'productUrl', 'verifiedOn',
        'source', 'reference', 'condition', 'leadDays'] : common);
    const { action, revision } = body;
    check(['record','prefer','clear','archive'].includes(action), 'Invalid offer action');
    check(Number.isSafeInteger(revision) && revision >= 0, 'Missing pricing revision');
    const part = await activeRecord(Part, req.params.partId);
    const supplierId = id(body.supplierId).toLowerCase();
    const previous = await Pricing.findById(part._id).lean() || empty(part._id);
    const conflict = 'Pricing changed. Reload offers before retrying.';
    check(previous.revision === revision, conflict, 409);
    const { offers } = previous;
    let preferredSupplierId = previous.preferredSupplierId;
    let offer = offers.find(o => String(o.supplierId) === supplierId);
    if (action !== 'record') check(offer && !offer.archivedAt, 'Active offer not found', 404);
    if (action === 'archive' || action === 'clear') {
      if (action === 'archive') {
        check(req.user.role === 'admin', 'Administrator required', 403);
        offer.archivedAt = new Date();
        offer.archivedBy = req.user.id;
      }
      if (String(preferredSupplierId) === supplierId) preferredSupplierId = null;
    } else {
      const supplier = await Supplier.findOne({ _id: supplierId, status: 'Active' }).lean();
      check(supplier, 'Select an active supplier', 409);
      if (action === 'prefer') preferredSupplierId = supplierId;
      else {
        if (!offer) {
          offer = { supplierId, versions: [] };
          offers.push(offer);
        }
        check(!offer.archivedAt || req.user.role === 'admin', 'Administrator required to reopen an offer', 403);
        delete offer.archivedAt;
        delete offer.archivedBy;
        offer.versions.push(snapshot(body, supplier, req.user.id));
      }
    }
    // Compare-and-swap also guards two simultaneous first offers via unique _id.
    const result = await Pricing.findOneAndUpdate({ _id: part._id, revision },
      { $set: { offers, preferredSupplierId, updatedBy: req.user.id, revision: revision + 1 } },
      { new: true, upsert: revision === 0, runValidators: true, writeConcern: { w: 1, j: true } });
    check(result, conflict, 409);
    res.json(result);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Pricing changed. Reload offers before retrying.' });
    respond(res, err, 'Unable to save supplier pricing');
  }
});
module.exports = router;
