import { beforeAll, afterAll, test, expect } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import mongoose from 'mongoose';
import { createIsolatedMongoHarness } from '../../test/mongoMemoryHarness.mjs';
import User from '../../models/User';
import boundary from '../../middleware/financialBoundary';

const app = express();
const actor = new mongoose.Types.ObjectId();
const facility = String(new mongoose.Types.ObjectId());
let harness;
beforeAll(async () => {
  harness = await createIsolatedMongoHarness(mongoose);
  await User.collection.insertOne({ _id: actor, role: 'admin' });
});
afterAll(async () => { await harness?.stop(); });
app.use(express.json());
app.use(['/workorders','/assets','/templates','/parts','/reports','/internal-cost-rates'],
  (req,res,next) => { req.user = {id:String(actor),role:'admin'}; next(); }, boundary);
app.use((req,res) => res.json({ service:'PM', parts:[{ quantity:2, price:200 }],
  scopes:{internal:{total:400}}, vendorService:{vendorName:'Provider',reportedInvoiceTotal:500},
  costs:{total:900}, benchmark:{expectedAnnualMaintenance:340,averageListPrice:25,expectedUsefulLifeYears:8}, assessment:{capital:{amount:1000},serviceAge:3} }));
const send = (path,method='get') => request(app)[method](path).set('x-facility-id',facility);

test('mixed responses retain operations and remove financial fields', async () => {
  const r = await send('/assets/a/workorders/b').set('x-financial-access','editor').expect(200);
  expect(r.body).toEqual({ service:'PM', parts:[{quantity:2}], vendorService:{vendorName:'Provider'}, benchmark:{expectedUsefulLifeYears:8}, assessment:{serviceAge:3} });
  await send('/workorders/a/parts','post').send({partId:'a',quantity:2}).expect(200);
  await send('/workorders/a','patch').send({vendorService:{reportedInvoiceTotal:200}}).expect(403);
  await send('/assets?sort=purchaseCost').expect(403);
  await send('/templates/a','put').send({benchmark:null}).expect(403);
  await send('/templates/a','put').send({description:'Pump'}).expect(200);
});
test.each(['/parts/a/pricing','/reports/workorders/42/pdf','/workorders/a/vendor-service/report',
  '/internal-cost-rates','/workorders/a/cost-review','/assets/a/workorders/b/part-usages/c/expense'])(
  'denies restricted resource %s without grant', async path => { await send(path).expect(403); });
test('viewer may read but cannot publish, editor can publish and revocation takes effect',async()=>{
  const path='/internal-cost-rates/publish';
  await User.updateOne({_id:actor},{$set:{financialAccess:'viewer'}});
  expect((await send('/parts/a/pricing').expect(200)).body.parts[0].price).toBe(200);
  await send(path,'post').expect(403);
  await send('/assets/a','put').send({budgetValue:12}).expect(403);
  await User.updateOne({_id:actor},{$set:{financialAccess:'editor'}});
  await send(path,'post').expect(200);
  await User.updateOne({_id:actor},{$unset:{financialAccess:1}});
  await send(path,'post').expect(403);
});
