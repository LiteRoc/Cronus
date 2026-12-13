import { createRequire } from 'node:module';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { jest } from '@jest/globals';
import { createIsolatedMongoHarness } from '../../test/mongoMemoryHarness.mjs';
const require = createRequire(import.meta.url);
const m = require('mongoose'), id = () => new m.Types.ObjectId();
const app = express(), secret = 'synthetic-part-usage';
const f = id(), other = id(), asset = id(), foreignAsset = id(), part = id(), actor = id();
const url = '/parts/' + part + '/usage';
function headers(role='technician', selected=f) {
  return { 'x-facility-id': String(selected), Authorization:'Bearer ' + jwt.sign({
    sub:String(actor), role, facilityId:String(f), facilities:[String(f)]
  },secret,{issuer:'cronus.api',audience:'cronus.app'}) };
}
let h, W;
jest.setTimeout(120000);
const line = {partId:part, quantity:2, unitCost:12, extendedCost:24, usedAt:new Date(),
  pricing:{basis:'catalog_default',sourceKind:'part_catalog',version:1,sourceId:part,
    capturedBy:actor,capturedAt:new Date(),supplySource:'sigma'}};
const order = {assetId:asset,facilityId:f,partsUsed:[line],status:'Completed',workOrderNumber:1};
beforeAll(async () => {
  process.env.JWT_SECRET = secret;
  h = await createIsolatedMongoHarness(m);
  app.use('/parts',require('../partRouter'));
  W = require('../../models/WorkOrder');
  await require('../../models/Facility').collection.insertMany([{_id:f,name:'Alpha'},{_id:other,name:'Beta'}]);
  await require('../../models/Part').collection.insertOne({_id:part,price:999});
  await require('../../models/Asset').collection.insertMany([
    {_id:asset,facilityId:f,ctrlNumber:'A1',notes:'restricted'},
    {_id:foreignAsset,facilityId:other,ctrlNumber:'restricted'}
  ]);
});
afterEach(async () => { if (W) await W.collection.deleteMany({}); });
afterAll(async () => h?.stop());
test('requires an authorized selected facility even for administrators', async () => {
  await request(app).get(url).expect(401);
  await request(app).get(url).set(headers('admin','')).expect(400);
  await request(app).get(url).set(headers('customer')).expect(403);
  await request(app).get(url).set(headers('technician',other)).expect(403);
  await request(app).get(url+'?facilityId='+other).set(headers()).expect(400);
  await request(app).get(url+'?page=-1').set(headers()).expect(400);
  await request(app).get('/parts/'+id()+'/usage').set(headers()).expect(404);
});
test('only selected hospital, matching usages and verified historical amounts', async () => {
  await W.collection.insertMany([
    {...order,partsUsed:[line,{...line,partId:id()},{...line,pricing:null},{...line,extendedCost:25}]},
    {...order,workOrderNumber:2,assetId:foreignAsset},
    {...order,workOrderNumber:3,facilityId:other},
    {...order,workOrderNumber:4,deletedAt:new Date()},
    {...order,workOrderNumber:5,facilityId:null}
  ]);
  const {body} = await request(app).get(url).set(headers()).expect(200).expect('Cache-Control','no-store');
  expect(body.orders).toHaveLength(2);
  expect(JSON.stringify(body)).not.toContain('restricted');
  expect(JSON.stringify(body)).not.toContain(String(foreignAsset));
  const first = body.orders.find(x=>x.number===1);
  expect(first.asset.ctrlNumber).toBe('A1');
  expect(first.usages.map(x=>x.cost)).toEqual([24,null,null]);
  expect(first.usages[0]).toMatchObject({source:'sigma',basis:'catalog_default',quantity:2});
  expect(body.orders.find(x=>x.number===2).asset).toBeNull();
});
test('order pagination keeps repeated usage lines together', async () => {
  await W.collection.insertMany(Array.from({length:26},(_,i)=>({...order, workOrderNumber:100+i, partsUsed:[line,line]})));
  const page = async n => (await request(app).get(url+'?page='+n).set(headers('admin')).expect(200)).body;
  const a=await page(1), b=await page(2);
  expect(a.more).toBe(true);
  expect(b.more).toBe(false);
  expect(new Set([...a.orders,...b.orders].map(x=>x.id)).size).toBe(26);
  expect(b.orders[0].usages).toHaveLength(2);
});
