import { createRequire } from 'node:module';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { jest } from '@jest/globals';
import { createIsolatedMongoHarness } from '../../test/mongoMemoryHarness.mjs';

const require = createRequire(import.meta.url);
const m = require('mongoose');
const app = express();
const secret = 'synthetic-pricing-only';
const actor = String(new m.Types.ObjectId());
const auth = (role = 'technician') => ({ Authorization: 'Bearer ' + jwt.sign({sub:actor, role}, secret,
  {issuer:'cronus.api', audience:'cronus.app'}) });
let h, Part, Supplier, Pricing, part, a, b, url;
jest.setTimeout(120000);
beforeAll(async () => {
  process.env.JWT_SECRET = secret;
  h = await createIsolatedMongoHarness(m);
  Part = require('../../models/Part');
  Supplier = require('../../models/Supplier');
  Pricing = require('../../models/PartPricing');
  app.use(express.json());
  app.use('/parts', require('../partRouter'));
});
beforeEach(async () => {
  [a,b] = await Supplier.create([{name:'Alpha'},{name:'Beta'}]);
  part = await Part.create({partNumber:'S1', description:'Spare', quantityOnHand:1, price:50, supplierId:a.id});
  url = '/parts/' + part.id + '/pricing';
});
afterEach(async () => {
  await Promise.all([Part.deleteMany({}), Supplier.deleteMany({}), Pricing.deleteMany({})]);
});
afterAll(async () => h?.stop());

const save = (revision, fields = {}, role) => request(app).post(url).set(auth(role))
  .send({supplierId:a.id, action:'record', revision, source:'listing', unitCents:1001,
    verifiedOn:'2025-02-03', ...fields});
const action = (revision, op, supplier, role) => request(app).post(url).set(auth(role))
  .send({supplierId:supplier.id, action:op, revision});
test('history, single preference and unchanged catalog', async () => {
  await request(app).get(url).set(auth()).expect(200).expect(r => expect(r.body.revision).toBe(0));
  await save(0, {shippingCents:0, supplierSku:'SKU'}).expect(200);
  await save(1, {supplierId:b.id, source:'unpriced', unitCents:null, verifiedOn:''}).expect(200);
  await action(2,'prefer',a).expect(200);
  await action(3,'prefer',b).expect(200);
  await save(4,{unitCents:1111}).expect(200);
  const {body} = await request(app).get(url).set(auth()).expect(200);
  expect(body.preferredSupplierId).toBe(b.id);
  expect(body.offers[0].versions.map(v => v.unitCents)).toEqual([1001,1111]);
  expect(body.offers[0].versions[0]).toMatchObject({shippingCents:0, recordedBy:actor, supplierSku:'SKU'});
  expect(body.offers[1].versions[0].unitCents).toBeNull();
  const {body: catalog} = await request(app).get('/parts').set(auth('customer')).expect(200);
  expect(catalog[0]).toMatchObject({price:50, supplierId:a.id});
  expect(catalog[0]).not.toHaveProperty('offers');
});
test('access and lifecycle checks', async () => {
  await request(app).get(url).expect(401);
  await request(app).get(url).set(auth('customer')).expect(403);
  await save(0,{},'viewer').expect(403);
  await save(0).expect(200);
  await action(1,'prefer',a).expect(200);
  await action(2,'archive',a).expect(403);
  const r = await action(2,'archive',a,'admin').expect(200);
  expect(r.body.preferredSupplierId).toBeNull();
  await save(3).expect(403);
  const restored = await save(3,{},'admin').expect(200);
  expect(restored.body.offers[0].versions).toHaveLength(2);
  await Supplier.updateOne({_id:a.id},{status:'Inactive'});
  await save(4).expect(409);
  await action(4,'prefer',a).expect(409);
  await Part.updateOne({_id:part.id},{deletedAt:new Date()});
  await save(4,{supplierId:b.id}).expect(409);
});
test('simultaneous first writes and stale edits cannot overwrite history', async () => {
  const results = await Promise.all([save(0),save(0)]);
  expect(results.map(r => r.status).sort()).toEqual([200,409]);
  await save(0).expect(409);
  expect((await Pricing.findById(part.id)).offers[0].versions).toHaveLength(1);
});
test('invalid inputs do not create a pricing record', async () => {
  for (const data of [{unitCents:-1},{unitCents:0.1},{unitCents:null},{verifiedOn:'2025-02-30'},
    {productUrl:'javascript:bad'},{recordedBy:actor},{leadDays:-1},{supplierId:'bad'},{revision:'0'}]) {
    await save(0,data).expect(400);
  }
  expect(await Pricing.countDocuments()).toBe(0);
});
