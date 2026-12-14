import { beforeAll, afterAll, test, expect } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import mongoose from 'mongoose';
import { createIsolatedMongoHarness } from '../../test/mongoMemoryHarness.mjs';
import users from '../userRouter.js';
import auth from '../authRouter.js';
import qa from '../qaRouter.js';
import User from '../../models/User.js';
import Facility from '../../models/Facility.js';
import Asset from '../../models/Asset.js';
import WorkOrder from '../../models/WorkOrder.js';
import Part from '../../models/Part.js';
import Pricing from '../../models/PartPricing.js';

const app = express();
app.use(express.json());
app.use('/users', users);
app.use('/auth', auth);
app.use('/qa', qa);
const login = async data => (await request(app).post('/auth/login').send(data).expect(200)).body.token;
const id = () => new mongoose.Types.ObjectId();
const a = id(), b = id(), c = id();
const account = { username: 'review', email: 'review@example.test', role: 'qa',
  password: 'fixture-only-qa-123', facilities: [a, b] };
let harness, admin, token;
beforeAll(async () => {
  harness = await createIsolatedMongoHarness(mongoose);
  await Facility.collection.insertMany([a,b,c].map((_id,i) => ({ _id, name: 'Site '+i })));
  const operator = { username: 'operator', email: 'operator@example.test', password: 'fixture-only-admin', role: 'admin' };
  await User.create(operator);
  admin = 'Bearer ' + await login(operator);
  await request(app).post('/users').set('Authorization', admin).send(account).expect(201);
  token = 'Bearer ' + await login(account);
}, 30000);
afterAll(async () => { await harness?.stop(); });
const get = (path, site = a) => request(app).get('/qa/' + path)
  .set('Authorization', token).set('x-facility-id', String(site));

test('QA cannot self-register, use operational credentials, write, or create accounts', async () => {
  await request(app).post('/auth/register').send({ ...account, email: 'another@example.test' }).expect(400);
  await request(app).post('/users').set('Authorization', token).send(account).expect(403);
  await request(app).get('/users/me').set('Authorization', token).expect(403);
  await request(app).get('/qa/assets').set('Authorization', admin).set('x-facility-id', String(a)).expect(403);
  for (const method of ['post','put','patch','delete']) {
    await request(app)[method]('/qa/assets').set('Authorization', token).expect(405);
  }
  for (const facilities of [[],[a,a],[id()],['bad']]) {
    await request(app).post('/users').set('Authorization', admin)
      .send({ ...account, username: 'bad', email: 'bad@example.test', facilities }).expect(400);
  }
  expect(await User.countDocuments({ role: 'qa' })).toBe(1);
});

test('facility scope applies to reads, related tags and direct-cost reports', async () => {
  const other = id();
  await Asset.collection.insertMany([{ facilityId:a, ctrlNumber:'one', notes:'private' },
    { _id:other, facilityId:c, ctrlNumber:'other' }]);
  await WorkOrder.collection.insertMany([{ facilityId:a, workOrderNumber:1, assetId:other, workOrderType:'PM' },
    { facilityId:c, workOrderNumber:2, workOrderType:'PM' }]);
  await request(app).get('/qa/assets').set('Authorization', token).expect(403);
  await get('assets', c).expect(403);
  await get('assets', b).expect(200, { rows: [], more:false });
  await get('assets?page=-1').expect(400);
  const assets = (await get('assets?facilityId='+c).expect(200)).body.rows;
  expect(assets).toEqual([{ Tag:'one' }]);
  const orders = (await get('workorders').expect(200)).body.rows;
  expect(orders).toHaveLength(1);
  expect(orders[0].Tag).toBeUndefined();
  expect(orders[0]['Direct cost']).toBe('Unknown');
  expect((await get('reports').expect(200)).body.rows[0]).toMatchObject({ Orders:1, Incomplete:1 });
  await get('templates').expect(200);
  const part = id();
  await Part.collection.insertOne({ _id:part, partNumber:'A', compatibleAssets:[other] });
  await Pricing.collection.insertOne({ _id:part, offers:[{ versions:[{ supplierName:'Supply', unitCents:123, reference:'internal' }] }] });
  const parts = (await get('parts').expect(200)).body.rows;
  expect(parts).toEqual([{ Part:'A', Catalog:'Unknown', Supplier:'Supply', Price:'$1.23' }]);
});

test('removal takes effect on active sessions, additions require a new login', async () => {
  const user = await User.findOne({ role:'qa' });
  const change = facilities => request(app).put('/users/'+user.id+'/qa-facilities')
    .set('Authorization', admin).send({ facilities }).expect(204);
  await request(app).put('/users/'+user.id).set('Authorization', admin).send({ role:'admin' }).expect(404);
  await request(app).put('/users/'+user.id+'/qa-facilities').set('Authorization', token)
    .send({ facilities:[c] }).expect(403);
  await change([c]);
  await get('access', a).expect(403);
  await get('access', c).expect(403);
  token = 'Bearer ' + await login(account);
  await get('access', c).expect(200);
  await change([]);
  await get('access', c).expect(403);
  await request(app).post('/auth/login').send(account).expect(403);
});
