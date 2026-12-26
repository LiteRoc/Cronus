// Synthetic grant from core for this suite's administrative business fixtures.
jest.unstable_mockModule('../../middleware/currentGrant.js', () => ({
  currentGrant: async req => req.user.role === 'admin' ? 'editor' : 'none',
}));
import { createRequire } from 'node:module';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import axios from 'axios';
import { jest } from '@jest/globals';
import { createIsolatedMongoHarness } from '../../security/_tests_/securityTestHarness.js';
import Contract from '../../models/Contract.js';
import { applyApprovedAmendmentToContract } from '../../services/amendmentLifecycleService.js';
const require = createRequire(new URL('../../../../core-service/package.json', import.meta.url)),
  cm = require('mongoose'),
  express = require('express');
const secret = 'synthetic-21-coverage-secret';
let h, app, core, A, F, W, T, facility, foreign, actor, a, b, x, v, c, forwarded;
const id = () => new mongoose.Types.ObjectId();
const headers = (role = 'admin', selected = facility) => ({
  Authorization: `Bearer ${jwt.sign({
    sub: String(actor),
    role,
    facilityId: String(facility),
    facilities: [String(facility)]
  }, secret, {
    issuer: 'cronus.api',
    audience: 'cronus.app',
    expiresIn: '10m'
  })}`,
  'x-facility-id': String(selected)
});
const create = (ids = [String(a)], vendor = v, coverageType = 'full', requestHeaders = headers()) => request(app).post(`/contracts/${c.id}/vendor-links`).set(requestHeaders).send({
  vendorId: String(vendor),
  coveredAssetIds: ids,
  coverageType
});
const update = (link, body) => request(app).post(`/contracts/${c.id}/vendor-links/${link}/assets`).set(headers()).send(body);
const saved = () => Contract.findById(c.id).lean();
async function seed(extra = {}) {
  return Contract.create({
    name: 'Synthetic #21',
    contractNumber: String(id()),
    facilityId: facility,
    type: 'customer',
    status: 'active',
    startDate: '2026-01-01',
    endDate: '2027-01-01',
    totalValue: 1000,
    coveredAssets: [a],
    ...extra
  });
}
jest.setTimeout(120000);
beforeAll(async () => {
  process.env.NODE_ENV = 'security-test';
  process.env.CRON_ENABLED = 'false';
  process.env.JWT_SECRET = secret;
  process.env.JWT_ISS = 'cronus.api';
  process.env.JWT_AUD = 'cronus.app';
  h = await createIsolatedMongoHarness({
    coreMongoose: cm,
    contractMongoose: mongoose
  });
  A = require('./src/models/Asset');
  F = require('./src/models/Facility');
  W = require('./src/models/WorkOrder');
  T = require('./src/models/EquipmentTemplate');
  core = express();
  core.use(express.json());
  core.use('/assets', require('./src/routers/assetsRouter'));
  app = (await import('../../../app.js')).createApp();
});
beforeEach(async () => {
  for (const level of ['log', 'warn', 'error']) jest.spyOn(console, level).mockImplementation(() => {});
  facility = id();
  foreign = id();
  actor = id();
  a = id();
  b = id();
  x = id();
  v = id();
  forwarded = [];
  await F.collection.insertMany([{
    _id: new cm.Types.ObjectId(String(facility)),
    name: 'Synthetic selected'
  }, {
    _id: new cm.Types.ObjectId(String(foreign)),
    name: 'Synthetic foreign'
  }]);
  await A.collection.insertMany([{
    _id: new cm.Types.ObjectId(String(a)),
    facilityId: new cm.Types.ObjectId(String(facility)),
    ctrlNumber: 'A',
    manufacturer: 'Synthetic',
    model: 'Pump',
    workOrders: []
  }, {
    _id: new cm.Types.ObjectId(String(b)),
    facilityId: new cm.Types.ObjectId(String(facility)),
    ctrlNumber: 'B',
    workOrders: []
  }, {
    _id: new cm.Types.ObjectId(String(x)),
    facilityId: new cm.Types.ObjectId(String(foreign)),
    ctrlNumber: 'X',
    workOrders: []
  }]);
  c = await seed();
  jest.spyOn(axios, 'create').mockImplementation(config => ({
    defaults:{baseURL:'synthetic-core-only'},
    async get(path, options) {
      forwarded.push({
        path,
        headers: config.headers,
        options
      });
      if (path.startsWith('/vendors/')) return {
        data: {
          _id: path.split('/')[2],
          name: 'Synthetic Vendor'
        }
      };
      if (path.startsWith('/assets/')) {
        const r = await request(core).get(path).set(config.headers);
        if (r.status !== 200) throw {
          response: {
            status: r.status
          }
        };
        return {
          data: r.body
        };
      }
      if (path.startsWith('/workorders/by-contract/')) return {
        data: {
          workOrders: []
        }
      };
      if (path === '/workorders') return {
        data: {
          items: []
        }
      };
      throw new Error('Unapproved synthetic core target ' + path);
    },
    async post(path, body, options = {}) {
      if (!['/assets/batch','/assets/lifecycle/batch'].includes(path)) throw new Error('Unapproved target');
      const r = await request(core).post(path).set({...config.headers,...options.headers}).send(body);
      if (r.status !== 200) throw {
        response: {
          status: r.status
        }
      };
      return {
        data: r.body
      };
    }
  }));
});
afterEach(async () => {
  await Promise.all([Contract.deleteMany({}), A.deleteMany({}), F.deleteMany({}), W.deleteMany({}), T.deleteMany({})]);
  jest.restoreAllMocks();
});
afterAll(async () => {
  if (h) await h.stop();
});
test('A / vendor A valid and headers are request-specific', async () => {
  const requestHeaders = headers();
  const r = await create([String(a)], v, 'full', requestHeaders).expect(201);
  expect(r.body.data.coveredAssetIds).toEqual([String(a)]);
  const call = forwarded.find(row => row.path === `/assets/${a}`);
  expect(call.headers).toMatchObject(requestHeaders);
  expect(r.body.coverage.isConsistent).toBe(true);
});
test('A,B / vendor B valid', async () => {
  c = await seed({
    coveredAssets: [a, b]
  });
  await create([String(b)]).expect(201);
});
test('A / vendor B rejected without membership expansion', async () => {
  await create([String(b)]).expect(409);
  expect((await saved()).vendorLinks).toHaveLength(0);
  expect((await saved()).coveredAssets.map(String)).toEqual([String(a)]);
});
test('missing current member Asset rejected', async () => {
  const missing = id();
  c = await seed({
    coveredAssets: [missing]
  });
  await create([String(missing)]).expect(400);
  expect((await saved()).vendorLinks).toHaveLength(0);
});
test('cross-Facility member reference rejected by actual core authorization', async () => {
  c = await seed({
    coveredAssets: [x]
  });
  await create([String(x)]).expect(400);
  expect((await saved()).vendorLinks).toHaveLength(0);
});
test('archived member Asset rejected', async () => {
  await A.collection.updateOne({
    _id: new cm.Types.ObjectId(String(a))
  }, {
    $set: {
      isArchived: true
    }
  });
  await create().expect(400);
});
test('deleted member Asset rejected', async () => {
  await A.collection.updateOne({
    _id: new cm.Types.ObjectId(String(a))
  }, {
    $set: {
      deletedAt: new Date()
    }
  });
  await create().expect(400);
});
for (const ids of [['bad'], [null], 'not-array', [123]]) test(`invalid create ${JSON.stringify(ids)} rejected`, async () => {
  await create(ids).expect(400);
  expect((await saved()).vendorLinks).toHaveLength(0);
});
test('duplicate create IDs stored once', async () => expect((await create([String(a), String(a)]).expect(201)).body.data.coveredAssetIds).toEqual([String(a)]));
test('all Contract members can be assigned', async () => {
  c = await seed({
    coveredAssets: [a, b]
  });
  expect((await create([String(a), String(b)]).expect(201)).body.data.coveredAssetIds).toHaveLength(2);
});
test('complementary overlap preserved', async () => {
  await create([String(a)], v, 'parts-only').expect(201);
  const r = await create([String(a)], id(), 'labor-only').expect(201);
  expect(r.body.coverage.overlaps[0].status).toBe('complementary');
});
test('full/full overlap explicitly surfaced; no unsupported exclusivity', async () => {
  await create().expect(201);
  const r = await create([String(a)], id()).expect(201);
  expect(r.body.coverage).toMatchObject({
    exclusivityPolicy: 'not_configured',
    overlaps: [{
      status: 'requires_review'
    }]
  });
});
test('invalid coverage type rejected', async () => await create([String(a)], v, 'unsupported').expect(400));
test('duplicate Vendor link still conflicts', async () => {
  await create().expect(201);
  await create().expect(409);
});
test('update adds valid member and records prospective history', async () => {
  c = await seed({
    coveredAssets: [a, b]
  });
  const r = await create().expect(201);
  await update(r.body.data._id, {
    add: [String(b)]
  }).expect(200);
  const link = (await saved()).vendorLinks[0];
  expect(link.coveredAssetIds.map(String)).toEqual([String(a), String(b)]);
  expect(link.responsibilityHistory[0]).toMatchObject({
    changedBy: actor,
    beforeAssetIds: [a],
    afterAssetIds: [a, b]
  });
});
test('valid removal preserves history, nonmember removal idempotent', async () => {
  const r = await create().expect(201);
  await update(r.body.data._id, {
    remove: [String(a), String(b)]
  }).expect(200);
  const link = (await saved()).vendorLinks[0];
  expect(link.coveredAssetIds).toHaveLength(0);
  expect(link.responsibilityHistory[0].beforeAssetIds.map(String)).toEqual([String(a)]);
});
test('duplicate add is safe and does not append fake history', async () => {
  const r = await create().expect(201);
  await update(r.body.data._id, {
    add: [String(a), String(a)]
  }).expect(200);
  expect((await saved()).vendorLinks[0].responsibilityHistory).toHaveLength(0);
});
test('rejected batch has no partial addition/removal/history', async () => {
  c = await seed({
    coveredAssets: [a, b]
  });
  const r = await create().expect(201);
  const before = JSON.stringify(await saved());
  await update(r.body.data._id, {
    add: [String(b), String(x)],
    remove: [String(a)]
  }).expect(409);
  expect(JSON.stringify(await saved())).toBe(before);
});
for (const body of [{add:null},{remove:null},{
  add: ['bad']
}, {
  remove: ['bad']
}, {
  add: 'bad'
}, {
  remove: {}
}]) test(`invalid update ${JSON.stringify(body)} rejects`, async () => {
  const r = await create().expect(201);
  await update(r.body.data._id, body).expect(400);
});
test('ambiguous add/remove same ID rejected', async () => {
  const r = await create().expect(201);
  await update(r.body.data._id, {
    add: [String(a)],
    remove: [String(a)]
  }).expect(400);
});
test('missing link returns 404', async () => await update(id(), {
  add: [String(a)]
}).expect(404));
test('legacy anomaly retained on read, lifecycle includes only Contract A', async () => {
  await Contract.collection.updateOne({
    _id: c._id
  }, {
    $set: {
      vendorLinks: [{
        _id: id(),
        vendorId: v,
        coveredAssetIds: [a, b],
        coverageType: 'full'
      }]
    }
  });
  const before = JSON.stringify(await saved());
  const r = await request(app).get(`/contracts/${c.id}/lifecycle-intelligence`).set(headers()).expect(200);
  expect(r.body.summary).toMatchObject({
    coveredAssetCount: 1,
    hydratedAssetCount: 1,
    replacementRecommendedCount: 0
  });
  expect(r.body.coverage.vendorResponsibility.anomalies[0].outOfCoverageAssetIds).toEqual([String(b)]);
  expect(r.body.population).toMatchObject({populationAssetCount:1,assessedAssetCount:1});
  expect(r.body.members.map(row=>row.assetId)).toEqual([String(a)]);
  expect(JSON.stringify(await saved())).toBe(before);
});
test('legacy anomaly blocks adding until explicit removal; removal audited', async () => {
  const link = id();
  await Contract.collection.updateOne({
    _id: c._id
  }, {
    $set: {
      vendorLinks: [{
        _id: link,
        vendorId: v,
        coveredAssetIds: [a, b],
        coverageType: 'full'
      }]
    }
  });
  await update(link, {
    add: [String(a)]
  }).expect(409);
  await update(link, {
    remove: [String(b)]
  }).expect(200);
  const savedLink = (await saved()).vendorLinks[0];
  expect(savedLink.coveredAssetIds.map(String)).toEqual([String(a)]);
  expect(savedLink.responsibilityHistory[0].beforeAssetIds.map(String)).toEqual([String(a), String(b)]);
});
test('commercial patch cannot silently validate an anomalous link', async () => {
  const link = id();
  await Contract.collection.updateOne({
    _id: c._id
  }, {
    $set: {
      vendorLinks: [{
        _id: link,
        vendorId: v,
        coveredAssetIds: [b],
        coverageType: 'full'
      }]
    }
  });
  await request(app).patch(`/contracts/${c.id}/vendor-links/${link}`).set(headers()).send({
    notes: 'x'
  }).expect(409);
});
for (const [role, status] of [['technician', 403], ['customer', 403]]) test(`${role} cannot mutate`, async () => await request(app).post(`/contracts/${c.id}/vendor-links`).set(headers(role)).send({
  vendorId: String(v),
  coveredAssetIds: [String(a)]
}).expect(status));
test('unauthenticated mutation denied', async () => await request(app).post(`/contracts/${c.id}/vendor-links`).send({
  vendorId: String(v)
}).expect(401));
test('wrong selected Facility Contract inaccessible', async () => await request(app).post(`/contracts/${c.id}/vendor-links`).set(headers('admin', foreign)).send({
  vendorId: String(v),
  coveredAssetIds: [String(a)]
}).expect(404));
test('non-admin wrong Facility read denied', async () => await request(app).get(`/contracts/${c.id}/lifecycle-intelligence`).set(headers('technician', foreign)).expect(403));
test('active Asset lookup never finds a vendor-only member', async () => {
  await Contract.collection.updateOne({
    _id: c._id
  }, {
    $set: {
      vendorLinks: [{
        _id: id(),
        vendorId: v,
        coveredAssetIds: [b]
      }]
    }
  });
  const r = await request(app).get(`/contracts/active-for-asset/${b}`).set(headers()).expect(200);
  expect(r.body.contractId).toBeNull();
});
test('Asset coverage never finds a vendor-only member', async () => {
  await Contract.collection.updateOne({
    _id: c._id
  }, {
    $set: {
      vendorLinks: [{
        _id: id(),
        vendorId: v,
        coveredAssetIds: [b]
      }]
    }
  });
  const r = await request(app).get(`/contracts/asset/${b}/coverage`).set(headers()).expect(200);
  expect(r.body.isCovered).toBe(false);
});
async function amendment(changeType, asset) {
  c.amendments.push({
    amendmentNumber: 'synthetic.1',
    status: 'approved',
    date: '2026-01-01',
    changeType,
    items: [{
      assetId: asset,
      deltaValue: 0
    }],
    totalDelta: 0
  });
  await c.save();
}
test('applied add becomes current coverage; nonapplied does not', async () => {
  await amendment('add', b);
  expect((await saved()).coveredAssets.map(String)).toEqual([String(a)]);
  await request(app).post(`/contracts/${c.id}/amendments/0/apply`).set(headers()).send({}).expect(200);
  expect((await saved()).coveredAssets.map(String)).toEqual([String(a), String(b)]);
});
test('unassigned applied remove ceases current coverage', async () => {
  await amendment('remove', a);
  await request(app).post(`/contracts/${c.id}/amendments/0/apply`).set(headers()).send({}).expect(200);
  expect((await saved()).coveredAssets).toHaveLength(0);
});
test('assigned removal conflicts without changing coverage/amendment/responsibility', async () => {
  await amendment('remove', a);
  await create().expect(201);
  const before = JSON.stringify(await saved());
  const r = await request(app).post(`/contracts/${c.id}/amendments/0/apply`).set(headers()).send({}).expect(409);
  expect(r.body.code).toBe('vendor_responsibility_conflict');
  expect(JSON.stringify(await saved())).toBe(before);
});
test('explicit responsibility removal permits amendment; history retained', async () => {
  await amendment('remove', a);
  const r = await create().expect(201);
  await update(r.body.data._id, {
    remove: [String(a)]
  }).expect(200);
  await request(app).post(`/contracts/${c.id}/amendments/0/apply`).set(headers()).send({}).expect(200);
  const result = await saved();
  expect(result.coveredAssets).toHaveLength(0);
  expect(result.vendorLinks[0].responsibilityHistory[0].beforeAssetIds.map(String)).toEqual([String(a)]);
});
test('concurrent coverage/removal cannot overwrite a newer responsibility mutation', async () => {
  await amendment('remove', a);
  const stale = await Contract.findById(c.id);
  applyApprovedAmendmentToContract(stale, 0, actor);
  await create().expect(201);
  await expect(stale.save()).rejects.toMatchObject({
    name: 'VersionError'
  });
  expect((await saved()).coveredAssets.map(String)).toEqual([String(a)]);
});
test('concurrent responsibility save cannot overwrite removed coverage', async () => {
  await amendment('remove', a);
  const stale = await Contract.findById(c.id);
  const fresh = await Contract.findById(c.id);
  applyApprovedAmendmentToContract(fresh, 0, actor);
  await fresh.save();
  stale.vendorLinks.push({
    vendorId: v,
    coveredAssetIds: [a]
  });
  await expect(stale.save()).rejects.toMatchObject({
    name: 'VersionError'
  });
  expect((await saved()).vendorLinks).toHaveLength(0);
});
test('coverage receipts stay Facility-scoped even for inconsistent foreign references', async () => {
  await seed({
    facilityId: foreign,
    coveredAssets: [b],
    amendments: [{
      amendmentNumber: 'foreign.1',
      status: 'approved',
      date: '2026-01-01',
      changeType: 'add',
      items: [{
        assetId: b,
        deltaValue: 0
      }]
    }]
  });
  const r = await request(app).get(`/contracts/asset/${b}/coverage`).set(headers()).expect(200);
  expect(r.body.isCovered).toBe(false);
  expect(r.body.contractsTouchingAsset).toEqual([]);
  expect(r.body.amendmentHistory).toEqual([]);
});
test('overview exposes raw anomalies without hydrating vendor-only Assets', async () => {
  await Contract.collection.updateOne({
    _id: c._id
  }, {
    $set: {
      vendorLinks: [{
        _id: id(),
        vendorId: v,
        coveredAssetIds: [a, b]
      }]
    }
  });
  const r = await request(app).get(`/contracts/${c.id}/overview`).set(headers()).expect(200);
  expect(r.body.assets.map(asset => asset._id)).toEqual([String(a)]);
  expect(r.body.contract.vendorLinks[0]).toMatchObject({
    coveredAssetIds: [String(a), String(b)],
    coveredAssetsCount: 1,
    responsibility: {
      assetIds: [String(a)],
      outOfCoverageAssetIds: [String(b)]
    }
  });
});
test('vendor-specific overview uses valid overlay but retains anomaly references', async () => {
  const link = id();
  await Contract.collection.updateOne({
    _id: c._id
  }, {
    $set: {
      vendorLinks: [{
        _id: link,
        vendorId: v,
        coveredAssetIds: [a, b]
      }]
    }
  });
  const r = await request(app).get(`/contracts/${c.id}/vendor-links/${link}/overview`).set(headers()).expect(200);
  expect(r.body.data.assets.map(asset => asset._id)).toEqual([String(a)]);
  expect(r.body.data.vendorLink.responsibility.outOfCoverageAssetIds).toEqual([String(b)]);
  expect(forwarded.find(row => row.path === '/workorders').options.params.assetIds).toBe(String(a));
});
test('profitability vendor population cannot exceed Contract population', async () => {
  await Contract.collection.updateOne({
    _id: c._id
  }, {
    $set: {
      vendorLinks: [{
        _id: id(),
        vendorId: v,
        coveredAssetIds: [a, b]
      }]
    }
  });
  const r = await request(app).get(`/contracts/${c.id}/profitability`).set(headers()).expect(200);
  expect(r.body.data.assets).toEqual({
    totalCovered: 1,
    vendorCovered: 1,
    nonVendorCovered: 0
  });
  expect(r.body.data.byVendor[0].responsibility.outOfCoverageAssetIds).toEqual([String(b)]);
  expect(forwarded.filter(row => row.path === '/workorders').every(row => row.options.params.assetIds === String(a))).toBe(true);
});
for (const status of ['draft', 'submitted', 'approved']) test(`${status} amendment does not change current membership`, async () => {
  c = await seed({
    amendments: [{
      amendmentNumber: 'test.1',
      status,
      date: '2026-01-01',
      changeType: 'add',
      items: [{
        assetId: b,
        deltaValue: 0
      }]
    }]
  });
  await create([String(b)]).expect(409);
  expect((await saved()).coveredAssets.map(String)).toEqual([String(a)]);
});
test('upstream extraneous or duplicate rows fail closed instead of influencing lifecycle', async () => {
  axios.create.mockImplementation(()=>({post:async()=>({data:{schemaVersion:'lifecycle-aggregate-v1',rows:[{assetId:String(a)},{assetId:String(b)},{assetId:String(a)}]}})}));
  const r=await request(app).get(`/contracts/${c.id}/lifecycle-intelligence`).set(headers()).expect(503);
  expect(r.body.population).toMatchObject({populationAssetCount:1,assessedAssetCount:0,unavailableAssessmentCount:1});
});
test('legacy versionless Contract concurrency cannot break containment', async () => {
  await amendment('remove', a);
  await Contract.collection.updateOne({
    _id: c._id
  }, {
    $unset: {
      __v: ''
    }
  });
  const stale = await Contract.findById(c.id);
  applyApprovedAmendmentToContract(stale, 0, actor);
  await create().expect(201);
  await expect(stale.save()).rejects.toThrow();
  expect((await saved()).coveredAssets.map(String)).toEqual([String(a)]);
});

test('legacy version guard clears after successful save on reused document',async()=>{await Contract.collection.updateOne({_id:c._id},{$unset:{__v:''}});const doc=await Contract.findById(c.id);doc.vendorLinks.push({vendorId:v,coveredAssetIds:[a]});await doc.save();doc.notes='Synthetic later edit';await expect(doc.save()).resolves.toBe(doc);expect((await saved()).vendorLinks).toHaveLength(1);});
test('amendment preview exposes disposition conflict without saving',async()=>{await amendment('remove',a);await create().expect(201);const before=JSON.stringify(await saved());const r=await request(app).get(`/contracts/${c.id}/amendments/0/preview`).set(headers()).expect(200);expect(r.body.data.coverageDisposition).toMatchObject({isConsistent:false,anomalies:[{outOfCoverageAssetIds:[String(a)]}]});expect(JSON.stringify(await saved())).toBe(before);});

// #11 consumes live #20 assessments; raw prices and vendor overlays never reprice them.
const lifecycleRead=()=>request(app).get(`/contracts/${c.id}/lifecycle-intelligence`).set(headers());
test('missing assessment keeps covered denominator and incomplete capital',async()=>{
 const missing=id();c=await seed({coveredAssets:[a,missing]});const r=(await lifecycleRead().expect(200)).body;
 expect(r.population).toMatchObject({populationAssetCount:2,assessedAssetCount:1,unavailableAssessmentCount:1});
 expect(r.capital.replacementValue).toMatchObject({total:null,missingAssetCount:2});
 expect(r.replacementReview).toMatchObject({insufficientDataCount:1,unavailableAssessmentCount:1,notRecommendedCount:0});
 expect(r.members.find(row=>row.assetId===String(missing))).toMatchObject({asset:null,reason:'asset_unavailable'});
});
test('purchase and stored metrics cannot become canonical replacement estimates',async()=>{
 await A.collection.updateOne({_id:new cm.Types.ObjectId(String(a))},{$set:{purchase:{price:100000,currency:'USD'},metrics:{currentBookValue:100,estimatedReplacementValue:999,replacementRecommended:true}}});
 const r=(await lifecycleRead().expect(200)).body;expect(r.capital.replacementValue).toMatchObject({knownSubtotal:0,total:null,valuedAssetCount:0});expect(r.summary.estimatedReplacementValue).toBeNull();expect(r.replacementReview.recommendedCount).toBe(0);
});
test('benchmark replacement remains separate, with currency evidence unknown',async()=>{
 const template=await T.create({manufacturer:'Synthetic',model:'Pump',benchmark:{averageQuotedPrice:100000}});
 await A.collection.updateOne({_id:new cm.Types.ObjectId(String(a))},{$set:{templateId:template._id}});
 const r=(await lifecycleRead().expect(200)).body;expect(r.capital.replacementValue).toMatchObject({knownSubtotal:100000,total:null,currency:null,currencyUnknownAssetCount:1});expect(r.capital.estimatedDepreciatedValue).toMatchObject({knownSubtotal:0,total:null,missingAssetCount:1});
});
test('tri-state recommendation counts use canonical adopted policy',async()=>{
 const third=id();c=await seed({coveredAssets:[a,b,third]});
 const policy={sourceType:'asset_override',expectedLifeYears:5,reference:'synthetic',approvedBy:new cm.Types.ObjectId(String(actor)),approvedAt:new Date('2025-01-01')};
 await A.collection.updateOne({_id:new cm.Types.ObjectId(String(a))},{$set:{serviceStartDate:new Date('2000-01-01'),lifecyclePolicy:policy}});
 await A.collection.updateOne({_id:new cm.Types.ObjectId(String(b))},{$set:{serviceStartDate:new Date(),lifecyclePolicy:policy}});
 await A.collection.insertOne({_id:new cm.Types.ObjectId(String(third)),facilityId:new cm.Types.ObjectId(String(facility)),ctrlNumber:'C'});
 const r=(await lifecycleRead().expect(200)).body;expect(r.replacementReview).toMatchObject({populationAssetCount:3,recommendedCount:1,notRecommendedCount:1,insufficientDataCount:1,evaluatedCount:2,recommendedPercentOfEvaluated:50});expect(r.replacementCandidates.map(row=>row._id)).toEqual([String(a)]);
});
test('empty Contract population percentages null',async()=>{c=await seed({coveredAssets:[]});const r=(await lifecycleRead().expect(200)).body;expect(r.summary.replacementRecommendedPercent).toBeNull();expect(r.replacementReview.recommendedPercentOfEvaluated).toBeNull();});
test('upstream outage fails without fake complete zero totals',async()=>{axios.create.mockImplementation(()=>({post:async()=>{throw new Error('synthetic unavailable');}}));const r=(await lifecycleRead().expect(503)).body;expect(r.population.unavailableAssessmentCount).toBe(1);expect(r.capital).toBeUndefined();});

test('renews without overwriting history, allows split scope and rejects date or asset collisions', async () => {
  c = await seed({coveredAssets:[a,b]});
  const post = fields => request(app).post(`/contracts/${c.id}/vendor-links`).set(headers()).send({
    vendorId:String(v), annualCost:365, coveredAssetIds:[String(a)], startDate:'2026-01-01',
    endDate:'2026-12-31', agreementNumber:'R2', ...fields
  });
  const previous = (await post({startDate:'2025-01-01', endDate:'2025-12-31', agreementNumber:'R1'}).expect(201)).body.data;
  const renewal = await post({renewedFrom:previous._id,coverageType:'pm-only'}).expect(201);
  expect(renewal.body.coverage.overlaps).toHaveLength(0);
  const split = (await post({coveredAssetIds:[String(b)]}).expect(201)).body.data;
  await post({startDate:'2026-12-31'}).expect(409);
  await post({startDate:'2026-02-30'}).expect(400);
  await post({annualCost:-1}).expect(400);
  await post({renewedFrom:String(id())}).expect(400);
  await update(split._id, {add:[String(a)]}).expect(409);
  await request(app).patch(`/contracts/${c.id}/vendor-links/${previous._id}`).set(headers()).send({endDate:'2026-01-01'}).expect(400);
  const links=(await saved()).vendorLinks;
  expect(links.map(l=>l.agreementNumber)).toEqual(['R1','R2','R2']);
  expect(String(links[1].renewedFrom)).toBe(previous._id);
  expect(links[2].coveredAssetIds.map(String)).toEqual([String(b)]);
});

const editPreflight = origin => request(app)
  .options(`/contracts/${c.id}/vendor-links/${id()}`)
  .set('Origin', origin)
  .set('Access-Control-Request-Method', 'PATCH')
  .set('Access-Control-Request-Headers', 'authorization,content-type,x-facility-id');

test.each(['http://localhost:5173', 'http://192.168.1.185:5173'])(
  'vendor edit preflight permits PATCH from %s', async origin => {
    const { headers } = await editPreflight(origin).expect(204);
    expect(headers['access-control-allow-origin']).toBe(origin);
    expect(headers['access-control-allow-methods'].split(/,\s*/)).toContain('PATCH');
    expect(headers['access-control-allow-headers'].toLowerCase().split(/,\s*/))
      .toEqual(expect.arrayContaining(['authorization', 'content-type', 'x-facility-id']));
  }
);

test('vendor edit preflight does not authorize an unlisted origin', async () => {
  const { headers } = await editPreflight('https://unlisted.example');
  expect(headers['access-control-allow-origin']).toBeUndefined();
});

test('only an admin can correct the vendor end date and retain assigned assets', async () => {
  await create().expect(201);
  const [link] = (await saved()).vendorLinks;
  const edit = role => request(app).patch(`/contracts/${c.id}/vendor-links/${link._id}`)
    .set(headers(role)).send({ endDate: '2027-03-20' });
  await edit('technician').expect(403);
  await edit('customer').expect(403);
  await edit('admin').expect(200);
  const [updated] = (await saved()).vendorLinks;
  expect(updated.endDate.toISOString()).toBe('2027-03-20T00:00:00.000Z');
  expect(updated.coveredAssetIds.map(String)).toEqual([String(a)]);
});

describe('read-only vendor change preview', () => {
  const draft = { effectiveDate: '2026-07-01', annualCost: 3650, reason: 'Scope change', evidence: 'Sample amendment' };
  const preview = (body = {}, auth = headers()) => request(app)
    .post(`/contracts/${c.id}/vendor-links/${c.vendorLinks[0]._id}/changes/preview`)
    .set(auth).send({ ...draft, ...body });
  const term = () => ({ vendorId: v, coveredAssetIds: [a, b], startDate: '2026-01-01',
    endDate: '2026-12-31', annualCost: 7300, coverageType: 'full' });
  beforeEach(async () => { c = await seed({ coveredAssets: [a,b], vendorLinks: [term()] }); });

  const url = () => `/contracts/${c.id}/vendor-links/${c.vendorLinks[0]._id}`;
  const commit = (input,previewId,auth=headers()) => request(app).post(url()+'/changes')
    .set(auth).send({...draft,...input,previewId});
  async function record(input) {
    const {body:{data}} = await preview(input).expect(200);
    await commit(input,data.previewId).expect(201);
    return data;
  }

  test('persists audited revisions atomically and rejects stale, tampered and unauthorized writes', async () => {
    const input = { remove:[String(b)] };
    const {body:{data}} = await preview(input).expect(200);
    await commit(input,data.previewId,headers('technician')).expect(403);
    await commit(input,data.previewId,headers('admin',foreign)).expect(404);
    await commit({...input,annualCost:25},data.previewId).expect(409);
    await commit(input,data.previewId).expect(201);
    await commit(input,data.previewId).expect(409);
    const doc = await saved();
    expect(doc.vendorLinks[0].termChanges).toHaveLength(1);
    expect(doc.vendorLinks[0].annualCost).toBe(7300);
    expect(doc.vendorChangeLog).toBeUndefined();
    const history = await request(app).get(url()+'/history').set(headers()).expect(200);
    expect(history.body.data.revisions[0]).toMatchObject({reason:draft.reason,evidence:draft.evidence,recordedBy:String(actor)});
    await request(app).get(url()+'/history').set(headers('admin',foreign)).expect(404);
    await request(app).get(url()+'/history').set(headers('technician')).expect(403);
    await request(app).patch(url()).set(headers()).send({annualCost:1}).expect(409);
    await update(c.vendorLinks[0]._id,{remove:[String(a)]}).expect(409);
    await request(app).patch(url()).set(headers()).send({notes:'Reviewed'}).expect(200);
  });

  test('backdating and same-day corrections retain later decisions and all audit entries', async () => {
    await record({ remove:[String(b)] });
    const data = await record({effectiveDate:'2026-03-01',annualCost:6000});
    expect(data.endDate).toBe('2026-06-30');
    const correction = await record({effectiveDate:'2026-03-01',annualCost:5500});
    expect(correction.supersedes).toBe(true);
    const {body:{data:history}} = await request(app).get(url()+'/history').set(headers()).expect(200);
    expect(history.periods.map(p=>p.annualCost)).toEqual([7300,5500,3650]);
    expect(history.revisions).toHaveLength(3);
    expect(history.periods[2].coveredAssetIds).toEqual([String(a)]);
  });

  test('a scheduled decision must be resolved before cancelling an earlier period', async () => {
    await record({annualCost:5000});
    await preview({effectiveDate:'2026-03-01',cancel:true,annualCost:0}).expect(400);
    expect((await saved()).vendorLinks[0].termChanges).toHaveLength(1);
  });

  test('competing saves cannot append the same decision twice', async () => {
    const {body:{data}} = await preview().expect(200);
    const results = await Promise.all([commit({},data.previewId),commit({},data.previewId)]);
    expect(results.map(r=>r.status).sort()).toEqual([201,409]);
    const history = await request(app).get(url()+'/history').set(headers()).expect(200);
    expect(history.body.data.revisions).toHaveLength(1);
  });

  test('cancellation ends coverage and dashboard does not expose other facilities', async () => {
    await seed({facilityId:foreign,vendorLinks:[term()]});
    await record({cancel:true,annualCost:0});
    const {body:{data}} = await request(app).get('/contracts/vendor-renewals').set(headers()).expect(200);
    expect(data).toHaveLength(1);
    const status = new Date().toISOString().slice(0,10) >= '2026-07-01' ? 'Cancelled' : 'Cancellation scheduled';
    expect(data[0]).toMatchObject({status,endDate:'2026-06-30',facilityId:String(facility)});
    await request(app).get('/contracts/vendor-renewals').set(headers('customer')).expect(403);
  });

  test('splits an inclusive term and leaves all stored fields intact', async () => {
    const before = await saved();
    const { body: {data} } = await preview({ remove: [String(b)] }).expect(200);
    expect(data).toMatchObject({ unchangedThrough: '2026-06-30', annualChange: -3650, monthlyChange: -304.17,
      before: { remainingEstimate: 3680, coveredAssetIds: [String(a),String(b)] },
      after: { remainingEstimate: 1840, coveredAssetIds: [String(a)] } });
    expect(await saved()).toEqual(before);
  });
  test('allows bundled price retention and checks added equipment with core', async () => {
    c = await seed({ coveredAssets:[a,b],vendorLinks:[{...term(),coveredAssetIds:[a]}] });
    const {body:{data}} = await preview({add:[String(b)], annualCost:7300}).expect(200);
    expect(data.annualChange).toBe(0);
    expect(forwarded.some(call => call.path === '/assets/' + b)).toBe(true);
  });
  test('checks the final day and permits explicit zero', async () => {
    const {body:{data}} = await preview({effectiveDate:'2026-12-31', annualCost:0}).expect(200);
    expect(data.before.remainingEstimate).toBe(20);
    expect(data.after.remainingEstimate).toBe(0);
  });
  test.each([{effectiveDate:'2026-01-01'}, {effectiveDate:'2027-01-01'}, {effectiveDate:'2026-02-30'},
    {evidence:' '},{reason:''},{annualCost:-1},{annualCost:7300},{annualCost:null},{annualCost:'1.234'},
    {save:true}])('rejects invalid preview %j', async fields => { await preview(fields).expect(400); });
  test('rejects out-of-scope assets, empty assignments and incompatible overlapping changes', async () => {
    await preview({add:[String(x)]}).expect(409);
    await preview({remove:[String(a),String(b)]}).expect(400);
    c = await seed({coveredAssets:[a,b],vendorLinks:[{...term(),coveredAssetIds:[a]},
      {...term(),coveredAssetIds:[b],endDate:'2026-06-30'}]});
    await preview({add:[String(b)]}).expect(200);
    await preview({add:[String(b)],effectiveDate:'2026-06-30'}).expect(409);
  });
  test('clips a vendor term at the customer boundary and preserves a separate renewal', async () => {
    const parent = { ...term(), _id:id(), endDate:'2027-02-28' };
    c = await seed({ coveredAssets:[a,b],vendorLinks:[parent,
      {...term(),renewedFrom:parent._id,startDate:'2027-03-01',endDate:'2028-02-29'}] });
    const {body:{data}} = await preview({effectiveDate:'2026-12-31'}).expect(200);
    // Both December 31 and the customer's last day, January 1, are covered.
    expect(data.before.remainingEstimate).toBe(40);
    expect(data.after.remainingEstimate).toBe(20);
    expect(data.recordedStart).toBe('2026-01-01');
    expect(data.endDate).toBe('2027-02-28');
  });
  test('rejects an unverified term and an asset from another facility even if listed', async () => {
    c = await seed({ coveredAssets:[a,b],vendorLinks:[{...term(),endDate:undefined}] });
    await preview().expect(400);
    c = await seed({ coveredAssets:[a,b,x],vendorLinks:[term()] });
    await preview({add:[String(x)]}).expect(400);
  });
  test('denies non-admin access and isolates facilities', async () => {
    await preview({},headers('technician')).expect(403);
    await preview({},headers('admin',foreign)).expect(404);
    await preview({},{}).expect(401);
  });
});

test('technician sees service responsibilities without pricing or commercial history', async () => {
  await Contract.collection.updateOne({ _id: c._id }, { $set: {
    vendorLinks: [{ vendorId: v, nameSnapshot: 'Service team', coverageType: 'parts-only',
      startDate: new Date('2026-01-01'), endDate: new Date('2026-06-30'), coveredAssetIds: [a], annualCost: 12345 }],
    amendments: [{ date: new Date('2026-01-01'), status: 'applied', changeType: 'add',
      description: 'private pricing', items: [{ assetId: a, coverageCode: 'FSC', deltaValue: 56789 }] }]
  }});
  const read = date => request(app).get('/contracts/asset/' + a + '/coverage')
    .set(headers('technician')).query({ date }).expect(200);
  const { body } = await read('2026-06-30');
  expect(body.isCovered).toBe(true);
  expect(body.activeContract.responsibilities).toMatchObject([{ nameSnapshot: 'Service team', coverageType: 'parts-only' }]);
  expect(body.amendmentHistory[0].items).toEqual([{ assetId: String(a), coverageCode: 'FSC' }]);
  expect(JSON.stringify(body)).not.toMatch(/annualCost|deltaValue|totalValue|itemDelta|private pricing|vendorLinks/);
  expect((await read('2026-07-01')).body.activeContract.responsibilities).toEqual([]);
});
