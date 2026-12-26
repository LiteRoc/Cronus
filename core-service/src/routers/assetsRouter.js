const ownership = require('../services/operationalOwnership');
const templateLifecycle = require('../services/templateLifecycle');
const express = require('express');
const mongoose = require('mongoose');
const debug = require('debug')('app:assetsRouter');
const Asset = require('../models/Asset'); // Import the Asset model
const EquipmentTemplate = require('../models/EquipmentTemplate.js');
const WorkOrder = require('../models/WorkOrder'); // Import the WorkOrder model
//const Contract = require('../models/Contract'); // Import the Contract model
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware'); // Middleware for authentication/authorization
const { buildTenantFilter } = require('../middleware/tenantScope');
const workOrderRouter = require('./workOrderRouter'); // Work order routes
const { isLifecycleDate } = require('../services/assetLifecycleAssessment');
const { computeBenchmarkComparison } = require('../utils/lifecycleBenchmark');

mongoose.set('strictPopulate', false); // Allow non-strict population

const assetRouter = express.Router();
const identification = require('../services/assetIdentification');
assetRouter.route('/:id/identification')
  .all(authenticateToken, authorizeRoles('admin', 'technician'))
  .get(identification.review)
  .post(identification.review);

// Manufacturers seen in this tenant's assets
assetRouter.get('/distinct/manufacturers', authenticateToken, async (req, res) => {
  try {
    const manufacturers = await Asset.distinct('manufacturer', buildTenantFilter(req));
    res.json((manufacturers || []).filter(Boolean).sort());
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch manufacturers.' });
  }
});

// Models seen in this tenant's assets (optionally by manufacturer)
assetRouter.get('/distinct/models', authenticateToken, async (req, res) => {
  try {
    const { manufacturer } = req.query;
    const filter = { ...buildTenantFilter(req), ...(manufacturer ? { manufacturer } : {}) };
    const models = await Asset.distinct('model', filter);
    res.json((models || []).filter(Boolean).sort());
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch models.' });
  }
});

// GET all assets with optional filtering
assetRouter.get('/', authenticateToken, async (req, res) => {

  const tenantFilter = buildTenantFilter(req);
  // Keep authorization separate from mutable operational/search filters.
  const base = { $and: [tenantFilter], status: { $ne: 'Archived' } };

    const { search, manufacturer, model, status, page = 1, limit = 10, facilityId, departmentId, templateId, ctrlNumber, replacementRecommended, ageExceeded, highMaintenance, ccrAboveBenchmark } = req.query;

    try {
        const query = { ...base };
        if (req.query.identification !== undefined) {
          identification.filter(query, req.query.identification);
        }
        if (search) {
            query.$or = [
                { ctrlNumber: { $regex: search, $options: 'i' } },
                { manufacturer: { $regex: search, $options: 'i' } },
                { model: { $regex: search, $options: 'i' } },
                { serialNumber: { $regex: search, $options: 'i' } },
            ];
        }

        if (facilityId && mongoose.Types.ObjectId.isValid(facilityId)) {
          query.facilityId = facilityId;
        }

        if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
          query.departmentId = departmentId;
        }

        if (templateId && mongoose.Types.ObjectId.isValid(templateId)) {
          query.templateId = new mongoose.Types.ObjectId(templateId);
        }

        if (ctrlNumber) {
          query.ctrlNumber = { $regex: ctrlNumber, $options: "i" };
        }

        if (manufacturer) query.manufacturer = manufacturer;
        if (model) query.model = model;
        //if (status) query.status = status || "Active";
        query.status = status ?? 'Active'
        if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
          query.departmentId = new mongoose.Types.ObjectId(departmentId); // ✅ only if explicitly provided
        }

        // Use if want to limit customer to a department
        /*if (req.user.role === 'customer' && req.user.departmentId) {
          query.departmentId = req.user.departmentId;
        }*/

        //console.log('Final asset query:', query);

        // Parse the `page` and `limit` to ensure they are numbers
        const pageNumber = parseInt(page, 10) || 1; // Default to 1 if not provided
        let limitNumber = parseInt(limit, 10) || 10; // Default to 10 if not provided

        // Cap limit between 1 and 100
        if (limitNumber < 1) limitNumber = 1;
        if (limitNumber > 100) limitNumber = 100;
        
        const skip = (pageNumber - 1) * limitNumber;

        const cacheQueries=require('../services/lifecycleCacheQueries');
        const lifecycleFiltered=cacheQueries.options(req.query);
        let assets,totalAssets,lifecycleFilterCoverage,lifecycleFilterSemantics;
        if(lifecycleFiltered){
          const result=await cacheQueries.filteredPage(query,req.query,{page:pageNumber,limit:limitNumber});
          ({assets,totalAssets,lifecycleFilterCoverage,lifecycleFilterSemantics}=result);
          await Asset.populate(assets,{path:'workOrders',select:'description status scheduledDate completionDate workOrderNumber'});
        }else{
          totalAssets=await Asset.countDocuments(query);
          assets=await Asset.find(query).skip(skip).limit(limitNumber).populate({path:'workOrders',select:'description status scheduledDate completionDate workOrderNumber'}).lean();
          assets=await cacheQueries.annotate(assets);
        }

        console.log('Returned assets count:', assets.length);
        // Add a fallback for legacy-required fields & schedule shape
        await identification.annotate(assets);
        const enrichedAssets = assets.map(asset => ({
            ...asset,

            // legacy fields some UIs expect:
            serialNumber: asset.serialNumber ?? '',
            description: asset.description ?? '',
            notes: asset.notes ?? '',

            // keep existing fallback schedule:
            maintenanceSchedule: asset.maintenanceSchedule || { message: 'No schedule defined' },
        }));

        res.status(200).json({
            assets: enrichedAssets,
            lifecycleFilterCoverage, lifecycleFilterSemantics,
            totalPages: Math.ceil(totalAssets / limitNumber),
            currentPage: pageNumber,
            totalAssets,
        });
    } catch (error) {
        if(error.status===400)return res.status(400).json({error:error.message});
        console.error('Error fetching assets:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Operational picker: assignment narrows eligibility; it never grants Facility access.
assetRouter.get('/test-equipment', authenticateToken, authorizeRoles('admin', 'technician'), async (req, res) => {
  try {
    const facilityId = await ownership.selectedFacility(req);
    const userId = ownership.id(req.user.id);
    const assets = await Asset.find({
      facilityId,
      assignedTo: userId,
      status: 'Active',
      deletedAt: null,
      isArchived: { $ne: true },
    })
      .select('_id ctrlNumber manufacturer model templateId')
      .populate({ path: 'templateId', match: { isTestEquipment: true }, select: '_id' })
      .lean();

    // Template identity is only needed to establish eligibility, not by the UI.
    return res.json(assets.filter(asset => asset.templateId != null).map(asset => ({
      _id: asset._id,
      ctrlNumber: asset.ctrlNumber,
      manufacturer: asset.manufacturer,
      model: asset.model,
    })));
  } catch (error) {
    return ownership.respond(res, error);
  }
});

// Read-only live batch: unavailable IDs stay in the requested population.
assetRouter.post('/lifecycle/batch', authenticateToken, async(req,res)=>{
  try {
    const facilityId=await ownership.selectedFacility(req);
    const input=req.body?.assetIds;
    if(!Array.isArray(input)||input.length>2000||input.some(id=>typeof id!=='string'||!/^[a-f\d]{24}$/i.test(id)))return res.status(400).json({error:'assetIds must contain at most 2000 valid Asset IDs'});
    const assetIds=[...new Set(input.map(id=>id.toLowerCase()))];
    const rawAsOf=req.body?.asOf,asOf=rawAsOf===undefined?new Date():new Date(rawAsOf);
    if(rawAsOf!==undefined&&!isLifecycleDate(rawAsOf))return res.status(400).json({error:'Invalid lifecycle asOf'});
    const rows=[];
    for(let offset=0;offset<assetIds.length;offset+=200){
      const ids=assetIds.slice(offset,offset+200);
      const assets=await Asset.find({_id:{$in:ids},...ownership.visibility(req),facilityId,deletedAt:null,isArchived:{$ne:true}}).populate('templateId').lean();
      const results=await require('../services/assetLifecycleAssessmentBatch').assessAssets(assets,{asOf});
      rows.push(...ids.map(assetId=>results.get(assetId)||{assetId,assessment:null,reason:'asset_unavailable'}));
    }
    const aggregate=require('../services/lifecycleAggregation').aggregateLifecycle(rows,{asOf});
    // Drop orchestration-only raw totals; transport canonical facts plus deprecated metrics.
    const transportRows=aggregate.rows.map(({maintenanceTotals,...row})=>row);
    res.json({...aggregate,rows:transportRows,facilityId:String(facilityId)});
  } catch(error) {return ownership.respond(res,error);}
});

// GET a single asset by ID
assetRouter.get('/:id', authenticateToken, async (req, res) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid asset ID format' });
    }

    try {
        const filter = { _id: id, ...buildTenantFilter(req) };
        const asset = await Asset.findOne(filter)
          .populate({ path: 'templateId', select:  'manufacturer model description benchmark lifecycleDefaults eolYears' })
          .populate({ path: 'maintenanceSchedule.procedure', select: 'name tasks' });

        if (!asset) return res.status(404).json({ error: 'Asset not found' });

        const relatedWorkOrders = await WorkOrder.find({ $and: [
          ownership.visibility(req),
          { _id: { $in: asset.workOrders }, facilityId: asset.facilityId || { $exists: false } },
        ] }).select("description status scheduledDate completionDate").lean();
        const benchmarkComparison = computeBenchmarkComparison(asset, asset.templateId);

        res.status(200).json({
          ...asset.toObject({ flattenMaps: true }),
          workOrders: relatedWorkOrders,
          benchmarkComparison,
        });
    } catch (error) {
        debug('Error fetching asset:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// POST: Create an asset
assetRouter.post('/', authenticateToken, authorizeRoles('admin', 'tech'), async (req, res) => {
  try {
    const facility = await ownership.selectedFacility(req);
    ownership.agreeFacility(req.body || {}, facility);
    const input = ownership.pick(req.body || {}, ownership.assetCreateFields);
    await ownership.assetReferences(input, facility);
    input.facilityId = facility;
    const {
      templateId,
      ctrlNumber,
      facilityId,
      departmentId,
      locationNote,
      notes,
      manufacturer,
      model,
      description,
      serialNumber,
      parentAsset,
      relationToParent,
      maintenanceSchedule,
      attributes,
    } = input;

    console.log('Incoming created Asset:', req.body);

    if (typeof ctrlNumber !== 'string' || !ctrlNumber.trim()) {
      return res.status(400).json({ error: 'ctrlNumber is required' });
    }

    if (templateId && !mongoose.Types.ObjectId.isValid(templateId)) {
      return res.status(400).json({ error: 'Invalid templateId format' });
    }
    if (parentAsset && !mongoose.Types.ObjectId.isValid(parentAsset)) {
      return res.status(400).json({ error: 'Invalid parentAsset format' });
    }
    if (facilityId && !mongoose.Types.ObjectId.isValid(facilityId)) {
      return res.status(400).json({ error: 'Invalid facilityId format' });
    }
    if (departmentId && !mongoose.Types.ObjectId.isValid(departmentId)) {
      return res.status(400).json({ error: 'Invalid departmentId format' });
    }

    let tpl = null;
    if (templateId) {
      tpl = await EquipmentTemplate.findById(templateId).lean();
      if (!tpl) return res.status(404).json({ error: 'Template not found' });
    }

    const payload = {
      ctrlNumber: ctrlNumber.trim(),
      templateId: templateId || null,
      manufacturer: (manufacturer ?? tpl?.manufacturer ?? '').toString().trim(),
      model: (model ?? tpl?.model ?? tpl?.versionOrModel ?? '').toString().trim(),
      description: (description ?? tpl?.description ?? tpl?.brandName ?? ''),
      kind: tpl?.kind || 'GenericAsset',
      modelNumber: input.modelNumber,
      serialNumber: serialNumber || undefined,
      equipmentClass: tpl?.equipmentClass || '',
      classificationName: tpl?.classificationName || '',
      regulationNumber: tpl?.regulationNumber || '',
      panel: tpl?.panel || '',
      recordStatus: tpl?.recordStatus || '',
      submissionNumber: tpl?.submissionNumber || '',
      manufacturerDUNS: tpl?.manufacturerDUNS || '',
      gmdnDefinition: tpl?.gmdnDefinition || '',
      facilityId,
      departmentId,
      locationNote,
      notes: notes ?? null,
      parentAsset: parentAsset || null,
      relationToParent,
      createdBy: req.user.id,
      updatedBy: req.user.id,
      attributes: {
        ...(attributes && typeof attributes === 'object' ? attributes : {}),
        ...(tpl?.di ? { di: tpl.di } : {}),
        ...(tpl?.fdaProductCode ? { fdaProductCode: tpl.fdaProductCode } : {}),
        ...(tpl?.gmdnTerm ? { gmdnTerm: tpl.gmdnTerm } : {}),
        ...(tpl?.gmdnCode ? { gmdnCode: tpl.gmdnCode } : {}),
        ...(tpl?.issuingAgency ? { issuingAgency: tpl.issuingAgency } : {}),
        ...(tpl?.brandName ? { brandName: tpl.brandName } : {}),
      },
    };

    if (!payload.manufacturer) {
      return res.status(400).json({ error: 'manufacturer is required (from template or body)' });
    }
    if (!payload.model) {
      return res.status(400).json({ error: 'model is required (from template or body)' });
    }

    if (maintenanceSchedule && typeof maintenanceSchedule === 'object') {
      payload.maintenanceSchedule = { ...maintenanceSchedule };
    } else if (tpl?.manufacturerRecommendedPMFrequency) {
      payload.maintenanceSchedule = {
        intervalMonths: tpl.manufacturerRecommendedPMFrequency,
      };
    }

    const assetId = new mongoose.Types.ObjectId();
    const saveAsset = () => templateLifecycle.withReference(tpl?._id, 'asset-create', assetId,
      () => Asset.create({ ...payload, _id: assetId }));
    const duplicate = await Asset.findOne({
      $and: [
        buildTenantFilter(req),
        { $or: [
          { ctrlNumber: payload.ctrlNumber },
          ...(payload.serialNumber ? [{ serialNumber: payload.serialNumber }] : []),
        ] },
      ],
    });

    if (duplicate) {
      payload.duplicateOf = duplicate._id; // Optional: add this field to your Asset model

      const asset = await saveAsset();
      return res.status(201).json({
        asset,
        duplicateOf: duplicate._id,
        warning: 'Potential duplicate detected based on Tag# or Serial#',
      });
    }

    console.log("attributes type:", typeof payload.attributes, Array.isArray(payload.attributes));
    console.dir(payload.attributes, { depth: 5 });


    console.log("Final payload to create Asset:", payload);

    const asset = await saveAsset();
    return res.status(201).json({ message: 'Asset created successfully', asset });

  } catch (error) {
    return ownership.respond(res, error);
  }
});

// ---------- Batch get assets ----------
assetRouter.post("/batch", authenticateToken, async (req, res) => {
    try {
      // NOTE: do not destructure here ... req.body.assetIds is an array
      const assetIds = req.body.assetIds ?? req.body.ids;

      console.log( "assetIds:", assetIds);

      if (!Array.isArray(assetIds) || assetIds.length === 0) {
        console.warn("assets/batch called without assetIds array", req.body);
        return res
          .status(400)
          .json({ message: "assetIds must be a non-empty array" });
      }

      // Query all assets by ID + tenant
      const assets = await Asset.find({
        _id: { $in: assetIds },
        ...buildTenantFilter(req),
      })
        .populate({
          path: "templateId",
          select: "manufacturer model description benchmark lifecycleDefaults eolYears",
        })
        .lean();

      return res.json({ assets: [].concat(assets) });
    } catch (error) {
      console.error("Error fetching batch assets:", error);
      return res.status(500).json({
        message: "Server error fetching assets",
        error,
      });
    }
  }
);

// PUT: Ordinary edits cannot transfer ownership or replace server-owned data.
assetRouter.put('/:id', authenticateToken, authorizeRoles('admin', 'tech'), async (req, res) => {
  try {
    ownership.id(req.params.id);
    const filter = { _id: req.params.id, ...ownership.visibility(req), deletedAt: null };
    const asset = await Asset.findOne(filter);
    if (!asset) return res.status(404).json({ error: 'Asset not found' });
    const patch = ownership.pick(req.body, ownership.assetEditFields, true);
    if (req.financialAccess !== 'editor') {
      const { protectedText } = require('../services/financialPrivacy');
      for (const key of Object.keys(patch)) {
        if (protectedText(key, asset[key])) ownership.fail(403, 'Asset text is restricted');
      }
    }
    if (!Object.keys(patch).length) ownership.fail(400, 'No editable fields');
    if (Object.hasOwn(patch, 'serviceStartDate') && patch.serviceStartDate !== null && !isLifecycleDate(patch.serviceStartDate)) ownership.fail(400, 'Invalid confirmed service start');
    if (Object.hasOwn(patch, 'lifecyclePolicy')) {
      if (req.user.role !== 'admin') ownership.fail(403, 'Lifecycle policy approval requires admin');
      if (patch.lifecyclePolicy !== null) {
        const policy = ownership.pick(patch.lifecyclePolicy, ['expectedLifeYears', 'ageRuleEnabled', 'ageBasis', 'sourceType', 'reference'], true);
        if (Object.hasOwn(policy, 'ageBasis') && !['service', 'manufacture'].includes(policy.ageBasis)) ownership.fail(400, 'Invalid replacement-review age basis');
        if (Object.hasOwn(policy, 'ageRuleEnabled') && typeof policy.ageRuleEnabled !== 'boolean') ownership.fail(400, 'Invalid age policy state');
        if (policy.ageRuleEnabled !== false && !(typeof policy.expectedLifeYears === 'number' && Number.isFinite(policy.expectedLifeYears) && policy.expectedLifeYears > 0)) ownership.fail(400, 'Expected life must be positive');
        if (typeof policy.reference !== 'string' || !policy.reference.trim()) ownership.fail(400, 'Policy evidence reference is required');
        if (policy.sourceType != null && !['asset_override', 'adopted_benchmark'].includes(policy.sourceType)) ownership.fail(400, 'Invalid lifecycle policy source');
        const templateId = Object.hasOwn(patch, 'templateId') ? patch.templateId : asset.templateId;
        if (policy.sourceType === 'adopted_benchmark' && !templateId) ownership.fail(400, 'Benchmark adoption requires a Template');
        ownership.id(req.user.id);
        patch.lifecyclePolicy = { ...policy, sourceType: policy.sourceType ?? 'asset_override',
          ...(policy.sourceType === 'adopted_benchmark' ? { templateId } : {}),
          approvedBy: req.user.id, approvedAt: new Date() };
      }
    }
    const previousTemplateId = asset.templateId;
    await ownership.assetReferences(patch, asset.facilityId, asset._id, previousTemplateId);
    const newTemplateId = patch.templateId && String(patch.templateId) !== String(previousTemplateId)
      ? patch.templateId : null;
    asset.set(patch);
    asset.updatedBy = req.user.id;
    await asset.validate();
    await asset.validateParentRelationship();
    // A stale historical ID must not reattach a reference removed concurrently.
    asset.$where = { ...ownership.visibility(req), deletedAt: null, facilityId: asset.facilityId,
      templateId: previousTemplateId || null };
    try {
      await templateLifecycle.withReference(newTemplateId, 'asset-template-update', asset._id, () => asset.save());
    } catch (error) {
      if (error.name === 'DocumentNotFoundError') ownership.fail(409, 'Asset reference changed; retry');
      throw error;
    }
    res.json({ message: 'Asset updated successfully', asset });
  } catch (error) { return ownership.respond(res, error); }
});

// PATCH: SOFT DELETE / Remove an asset by ID
assetRouter.patch('/:id/archive', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid asset ID format' });
    }

    try {
        //const deletedAsset = await Asset.findByIdAndDelete(id, ...tenantFilter);
        // instead of findByIdAndDelete
        const deleted = await Asset.findOneAndUpdate(
          { _id: id, ...ownership.visibility(req), deletedAt: null },
          { 
            $set: { 
              deletedAt: new Date(), 
              deletedBy: req.user.id, 
              status: 'Archived' 
            } 
          },
          { new: true } // return the updated doc
        );

        if (!deleted && !await Asset.exists({ _id: id, ...ownership.visibility(req) })) return res.status(404).json({ error: 'Asset not found' });

        res.status(200).json({ message: 'Asset deleted successfully' });
    } catch (error) {
        debug('Error deleting asset:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// PATCH: set or clear a parent for a child asset
assetRouter.patch('/:childId/parent', authenticateToken, authorizeRoles('admin', 'tech'), async (req, res) => {
  try {
    const { childId } = req.params;
    const { parentAsset, relationToParent } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(childId)) {
      return res.status(400).json({ error: 'Invalid childId format' });
    }
    if (parentAsset && !mongoose.Types.ObjectId.isValid(parentAsset)) {
      return res.status(400).json({ error: 'Invalid parentAsset format' });
    }

    // Ensure both child and (if provided) parent are within tenant scope for customers
    const child = await Asset.findOne({ _id: childId, ...ownership.visibility(req), deletedAt: null });
    if (!child) return res.status(404).json({ error: 'Child asset not found' });

    if (parentAsset) {
      const parent = await Asset.findOne({ _id: parentAsset, ...ownership.visibility(req), facilityId: child.facilityId });
      if (!parent) return res.status(404).json({ error: 'Parent asset not found (or not in tenant)' });
    }

    // Optional policy: enforce serial for children
    // if (parentAsset && !child.serialNumber) {
    //   return res.status(400).json({ error: 'Child assets must have a serialNumber.' });
    // }

    child.parentAsset = parentAsset || null;
    if (relationToParent !== undefined) {
      const allowed = ['Monitors', 'Component', 'Accessory', 'Connected', 'Other'];
      child.relationToParent = allowed.includes(relationToParent) ? relationToParent : 'Other';
    }

    child.updatedBy = req.user.id;
    child.$where = { ...ownership.visibility(req), facilityId: child.facilityId, deletedAt: null };
    await child.save(); // schema pre-save will guard against cycles/self-parenting
    res.json({ message: 'Parent updated', asset: child });
  } catch (err) {
    return ownership.respond(res, err);
  }
});

// DELETE: clear a parent from a child asset
assetRouter.delete('/:childId/parent', authenticateToken, authorizeRoles('admin', 'tech'), async (req, res) => {
  try {
    const { childId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(childId)) {
      return res.status(400).json({ error: 'Invalid childId format' });
    }
    const child = await Asset.findOne({ _id: childId, ...ownership.visibility(req), deletedAt: null });
    if (!child) return res.status(404).json({ error: 'Child asset not found' });

    // no-op if already null is fine
    child.parentAsset = null;
    child.relationToParent = 'Other'; // optional reset
    child.updatedBy = req.user.id;
    child.$where = { ...ownership.visibility(req), facilityId: child.facilityId, deletedAt: null };
    await child.save();

    res.json({ message: 'Parent cleared', asset: child });
  } catch (err) {
    return ownership.respond(res, err);
  }
});

// GET: direct children of an asset
assetRouter.get('/:id/children', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid asset ID format' });
    }
    // Ensure the root asset is in-tenant
    const root = await Asset.findOne({ _id: id, ...buildTenantFilter(req) }).lean();
    if (!root) return res.status(404).json({ error: 'Asset not found' });

    const children = await Asset.find({ parentAsset: id, ...buildTenantFilter(req) })
      .select('ctrlNumber manufacturer model serialNumber status relationToParent parentAsset')
      .lean();
    res.json(children);
  } catch (err) {
    res.status(400).json({ error: 'Failed to list children' });
  }
});

// GET: lineage (ancestors up the chain)
assetRouter.get('/:id/lineage', authenticateToken, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid asset ID format' });

  // validate ownership of starting node
  let node = await Asset.findOne({ _id: id, ...buildTenantFilter(req) }).select('parentAsset ctrlNumber').lean();
  if (!node) return res.status(404).json({ error: 'Asset not found' });

  const chain = [];
  let hops = 0;
  while (node?.parentAsset && hops < 20) {
    const parent = await Asset.findOne({ _id: node.parentAsset, ...buildTenantFilter(req) })
      .select('ctrlNumber manufacturer model serialNumber status parentAsset')
      .lean();
    if (!parent) break;
    chain.push(parent);
    node = parent; hops++;
  }
  res.json(chain);
});

// GET: small tree (asset + nested children up to ?depth=)
assetRouter.get('/:id/tree', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const depth = Math.min(parseInt(req.query.depth || '3', 10) || 3, 6);
  if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid asset ID format' });

  async function build(nodeId, level) {
    const node = await Asset.findOne({ _id: nodeId, ...buildTenantFilter(req) })
      .select('ctrlNumber manufacturer model serialNumber status relationToParent parentAsset')
      .lean();
    if (!node) return null;
    if (level >= depth) return { ...node, children: [] };

    const kids = await Asset.find({ parentAsset: nodeId, ...buildTenantFilter(req) })
      .select('ctrlNumber manufacturer model serialNumber status relationToParent parentAsset')
      .lean();

    const children = [];
    for (const k of kids) {
      const sub = await build(k._id, level + 1);
      if (sub) children.push(sub);
    }
    return { ...node, children };
  }

  const tree = await build(id, 1);
  if (!tree) return res.status(404).json({ error: 'Asset not found' });
  res.json(tree);
});

// Nested router for work orders
assetRouter.use('/:assetId/workorders', authenticateToken, async (req, res, next) => {
    const { assetId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(assetId)) return res.status(400).json({ error: 'Invalid assetId' });

    // Ensure the asset belongs to the tenant
    const owned = await Asset.exists({ _id: assetId, ...buildTenantFilter(req) });

    if (!owned) return res.status(404).json({ error: 'Asset not found' });

    // Fetch asset-specific work orders
    const workOrders = await WorkOrder.find({ assetId, ...buildTenantFilter(req) })
      .select("workOrderNumber description status workOrderType assignedTo createdAt dueDate scheduledDate")
      .populate("assignedTo", "name email username");

    res.json({ workOrders });
});

assetRouter.get('/:id/lifecycle', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid asset ID format' });

    const asset = await Asset.findOne({ _id: id, ...ownership.visibility(req) })
      .populate('templateId')
      .lean();

    if (!asset) return res.status(404).json({ error: 'Asset not found' });

    const template = asset.templateId || null // in case we want to pull lifecycle defaults from the template;

    const row=(await require('../services/assetLifecycleAssessmentBatch').assessAssets([asset])).get(String(asset._id));
    if(!row?.assessment)return res.status(503).json({error:'Lifecycle assessment unavailable'});
    const assessment=row.assessment;
    res.json({
      assetId: asset._id,
      templateId: template?._id ?? null,
      purchase: asset.purchase ?? null,
      assessment,
      metrics: row.metrics,
    });
  } catch (err) {
    if (err.status) return ownership.respond(res, err);
    console.error('GET /assets/:id/lifecycle failed:', err);
    return res.status(500).json({ error: 'Failed to calculate lifecycle' });
  }
});

module.exports = assetRouter;
