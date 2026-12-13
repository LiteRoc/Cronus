const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const Part = require('../models/Part');
const Asset = require('../models/Asset');
const WorkOrder = require('../models/WorkOrder');
const Template = require('../models/EquipmentTemplate');
const { activeFilter } = require('../services/templateArchiveState');
const { id, businessFields, respond } = require('../services/referenceLifecycle');
const { selectedFacility } = require('../services/operationalOwnership');
const router = express.Router();
const staff = [authenticateToken, authorizeRoles('admin','technician')];
const admin = [authenticateToken, authorizeRoles('admin')];
const templateFields = 'manufacturer model versionOrModel catalogNumber di description';
const size = 40;
function bad(message, status = 400) { throw Object.assign(new Error(message), {status}); }
function clean(v) { return typeof v === 'string' ? v.trim().replace(/\s+/g,' ').toLowerCase() : ''; }
function usable(v) { return v && !['na','n/a','none','unknown','-','unspecified'].includes(v); }
function keys(asset) {
  const [maker,model,number] = [asset?.manufacturer,asset?.model,asset?.modelNumber].map(clean);
  if (!usable(maker) || !usable(model)) return [];
  const result = [JSON.stringify([maker,model,''])];
  if (usable(number)) result.unshift(JSON.stringify([maker,model,number]));
  return result;
}
function search(q, fields) {
  if (q === undefined || q === '') return {};
  if (typeof q !== 'string' || q.length > 100) bad('Invalid search');
  const terms = q.trim().split(/\s+/);
  if (terms.length > 10) bad('Use at most 10 search terms');
  return {$and:terms.map(term => {
    const pattern = new RegExp(term.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&'),'i');
    return {$or:fields.map(field => ({[field]:pattern}))};
  })};
}
function route(fn) {
  return async (req,res) => {
    res.set('Cache-Control','no-store');
    try { await fn(req,res); }
    catch(err) { respond(res,err,'Part matching unavailable'); }
  };
}
router.get('/templates', ...staff, route(async(req,res)=>{
  const filter = {...activeFilter(), ...search(req.query.q,['manufacturer','model','versionOrModel','catalogNumber','di'])};
  const rows = await Template.find(filter).select(templateFields).sort({manufacturer:1,model:1,_id:1})
    .limit(26).maxTimeMS(8000).lean();
  res.json({templates:rows.slice(0,25),more:rows.length>25});
}));
router.get('/work-order/:id', ...staff, route(async(req,res)=>{
  const facilityId = await selectedFacility(req);
  const w = await WorkOrder.findOne({_id:id(req.params.id),facilityId,deletedAt:null}).select('assetId').lean();
  if (!w) bad('Work order not found',404);
  const asset = w.assetId && await Asset.findOne({_id:w.assetId,facilityId,deletedAt:null})
    .select('manufacturer model modelNumber templateId').lean();
  const template = asset?.templateId && await Template.findOne({_id:asset.templateId,...activeFilter()})
    .select(templateFields).lean();
  const page = req.query.page ?? '1';
  if (typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page)) bad('Invalid page');
  const branches = [];
  if (asset) branches.push({case:{$in:[asset._id,{$ifNull:['$compatibleAssets',[]]}]},then:0});
  if (template) branches.push({case:{$in:[template._id,{$ifNull:['$matchTemplates',[]]}]},then:1});
  for (const key of keys(asset)) branches.push({case:{$in:[{$literal:key},{$ifNull:['$matchModels',[]]}]},
    then:JSON.parse(key)[2] ? 2 : 3});
  const rows = await Part.aggregate([
    {$match:{deletedAt:null,...search(req.query.q,['partNumber','description','location'])}},
    {$project:{partNumber:1,description:1,price:1,quantityOnHand:1,location:1,status:1,
      rank:branches.length ? {$switch:{branches,default:4}} : {$literal:4}}},
    {$sort:{rank:1,partNumber:1,_id:1}},{$skip:(Number(page)-1)*size},{$limit:size+1}
  ]).option({maxTimeMS:8000});
  res.json({facilityId,template:template || null,
    asset:asset ? {manufacturer:asset.manufacturer,model:asset.model,modelNumber:asset.modelNumber} : null,
    parts:rows.slice(0,size),more:rows.length>size});
}));
router.get('/:id', ...staff, route(async(req,res)=>{
  const part = await Part.findOne({_id:id(req.params.id),deletedAt:null}).select('+matchTemplates +matchModels').lean();
  if (!part) bad('Part unavailable',404);
  const templates = await Template.find({_id:{$in:part.matchTemplates || []},...activeFilter()}).select(templateFields).lean();
  const byId = new Map(templates.map(t=>[String(t._id),t]));
  res.json({templates:(part.matchTemplates || []).map(t=>byId.get(String(t)) || {_id:t,unavailable:true}),
    models:(part.matchModels || []).map(key=>{
      const [manufacturer,model,modelNumber]=JSON.parse(key);
      return {manufacturer,model,modelNumber};
    })});
}));
router.post('/:id', ...admin, route(async(req,res)=>{
  const {action,templateId,manufacturer,model,modelNumber} = businessFields(req.body,
    ['action','templateId','manufacturer','model','modelNumber']);
  if (!['add','remove'].includes(action)) bad('Invalid action');
  let target;
  if (templateId !== undefined) {
    if ([manufacturer,model,modelNumber].some(v=>v!==undefined)) bad('Select one match type');
    id(templateId);
    if (action === 'add' && !await Template.exists({_id:templateId,...activeFilter()})) bad('Template unavailable',404);
    target = {matchTemplates:templateId};
  } else {
    if ([manufacturer,model,modelNumber ?? ''].some(v=>typeof v!=='string' || v.length>250) ||
        (clean(modelNumber) && !usable(clean(modelNumber)))) bad('Invalid model details');
    const [key] = keys({manufacturer,model,modelNumber});
    if (!key) bad('Enter both manufacturer and model');
    target = {matchModels:key};
  }
  const result = await Part.updateOne({_id:id(req.params.id),deletedAt:null,referenceReservation:null},
    {[action==='add'?'$addToSet':'$pull']:target,$set:{updatedBy:req.user.id}}, {runValidators:true});
  if (!result.matchedCount) bad('Part unavailable or in use. Reload before retrying.',409);
  res.json({ok:true});
}));
module.exports = router;
