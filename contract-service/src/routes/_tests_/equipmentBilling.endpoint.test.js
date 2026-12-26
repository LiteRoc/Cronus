// Synthetic grant from core for this suite's administrative business fixtures.
jest.unstable_mockModule('../../middleware/currentGrant.js', () => ({
  currentGrant: async req => req.user.role === 'admin' ? 'editor' : 'none',
}));
import { jest } from '@jest/globals';
import axios from 'axios';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import Contract from '../../models/Contract.js';
import Schedule from '../../models/EquipmentBillingSchedule.js';
import Billing from '../../models/CustomerBillingDocument.js';
import { createIsolatedMongoHarness } from '../../security/_tests_/securityTestHarness.js';

const id = () => new mongoose.Types.ObjectId();
const facility = id(), other = id(), actor = id(), contract = id(), asset = id();
const path = '/contracts/' + contract + '/equipment-billing';
const secret = 'equipment-only-synthetic-test-key';
let harness, app, lookup;
jest.setTimeout(90000);
function auth(selected = facility, role = 'admin') {
  return { 'x-facility-id': String(selected), Authorization: 'Bearer ' + jwt.sign({
    sub: String(actor), role, facilityId: String(facility), facilities: [String(facility)]
  }, secret, { issuer: 'cronus.api', audience: 'cronus.app' }) };
}
beforeAll(async () => {
  Object.assign(process.env, { NODE_ENV: 'security-test', CRON_ENABLED: 'false',
    LIFECYCLE_CACHE_CRON_ENABLED: 'false', JWT_SECRET: secret, JWT_ISS: 'cronus.api', JWT_AUD: 'cronus.app' });
  harness = await createIsolatedMongoHarness({ coreMongoose: new mongoose.Mongoose(), contractMongoose: mongoose });
  app = (await import('../../../app.js')).createApp();
  await Contract.collection.insertOne({ _id: contract, contractNumber: 'TEST-E', type: 'customer',
    facilityId: facility, status: 'active', totalValue: 100, coveredAssets: [asset],
    startDate: new Date('2024-01-01'), endDate: new Date('2025-01-01') });
});
beforeEach(async () => {
  for (const level of ['log','warn','error']) jest.spyOn(console, level).mockImplementation(() => {});
  lookup = jest.fn().mockResolvedValue({ data: { assets: [{ _id: asset, facilityId: facility, status: 'Active' }] } });
  jest.spyOn(axios, 'create').mockImplementation(() => ({ post: lookup, defaults: {} }));
  await Schedule.deleteMany({});
  await Billing.deleteMany({});
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => { if (harness) await harness.stop(); });
const read = (month = '2024-01', headers = auth()) => request(app).get(path).query({ month }).set(headers);
const save = (view, data) => request(app).post(path).set(auth()).query({ month: view.month })
  .send({ token: view.token, evidence: 'Signed schedule', ...data });
const decision = { action: 'decision', assetId: String(asset), reason: 'Opening', state: 'billable', annualCents: 120000 };
test('admin only, selected facility and Core asset ownership required', async () => {
  expect((await read('2024-01', auth(facility, 'technician'))).status).toBe(403);
  expect([403,404]).toContain((await read('2024-01', auth(other))).status);
  expect((await read('2024-14')).status).toBe(400);
  lookup.mockResolvedValue({ data: { assets: [{ _id: asset, facilityId: other }] } });
  expect((await read()).status).toBe(409);
  expect(await Schedule.countDocuments()).toBe(0);
});
test('append revisions, preserve future decisions, reject stale or forged saves', async () => {
  const jan = (await read().expect(200)).body;
  await save(jan, { ...decision, assetId: String(id()) }).expect(400);
  await save(jan, { ...decision, approvedBy: String(id()) }).expect(400);
  await save(jan, { ...decision, annualCents: -1 }).expect(400);
  await save(jan, decision).expect(201);
  await save(jan, decision).expect(409);
  const mar = (await read('2024-03')).body;
  await save(mar, { ...decision, state: 'excluded', annualCents: undefined }).expect(201);
  await save((await read('2024-02')).body, { ...decision, annualCents: 60000 }).expect(201);
  const result = (await read()).body;
  expect(result.history).toHaveLength(3);
  expect(result.history[0].actor).toBe(String(actor));
  expect(result.comparison.supportedAnnualCents).toBe(120000);
  expect((await read('2024-02')).body.comparison.supportedAnnualCents).toBe(60000);
  expect((await read('2024-03')).body.comparison.supportedAnnualCents).toBe(0);
});
test('requires independent confirmation for a missing invoice and invalidates on correction', async () => {
  const proof = { action: 'confirm', invoiceStatus: 'no-recurring' };
  const first = (await read()).body;
  await save(first, proof).expect(409);
  await save(first, decision).expect(201);
  await save((await read()).body, { ...proof, invoiceStatus: 'pending' }).expect(201);
  const pending = (await read()).body;
  expect(pending.comparison).toMatchObject({ expectedCents: 10000, actualCents: null, varianceCents: null });
  await save(pending, { ...proof, invoiceStatus: 'complete' }).expect(409);
  await save(pending, proof).expect(201);
  const confirmed = (await read()).body;
  expect(confirmed.comparison.varianceCents).toBe(-10000);
  await save(confirmed, { ...decision, annualCents: 0 }).expect(201);
  expect((await read()).body.comparison.varianceCents).toBeNull();
});

test.each([[9900], [7500, 2400]])('verified invoice starting at %i cents supports comparison until evidence changes', async (...amounts) => {
  const doc = { kind: 'invoice', status: 'verified', history: [{ at: new Date(), action: 'verify', actor }],
    data: { documentNumber: 'INV1', documentDate: '2024-01-31', notes: 'private test note',
      periodStart: '2024-01-01', periodEnd: '2024-01-31',
      lines: amounts.map(amountCents => ({ _id: id(), category: 'recurring', amountCents })) } };
  await Billing.collection.insertOne({ facilityId: facility, contractId: contract, documents: [doc] });
  await save((await read()).body, decision).expect(201);
  const pending = (await read()).body;
  expect(pending.trend[1].totals.net).toBe(9900);
  expect(pending.invoiceHistory[0].action).toBe('verify');
  expect(JSON.stringify(pending)).not.toContain('private test note');
  await save(pending, { action: 'confirm', invoiceStatus: 'complete' }).expect(201);
  expect((await read()).body.comparison.varianceCents).toBe(-100);
  await Billing.updateOne({ contractId: contract }, { $set: { 'documents.0.status': 'voided' } });
  expect((await read()).body.comparison.varianceCents).toBeNull();
});

test('opening approval is scoped, atomic and preserves every schedule revision and price source', async () => {
  const endpoint = '/contracts/' + contract + '/opening-inventory';
  const preview = (headers = auth()) => request(app).get(endpoint).set(headers);
  const submit = data => request(app).post(endpoint).set(auth()).send(data);
  const change = (date, amount) => ({ _id: id(), status: 'applied', changeType: 'add',
    date: new Date(date), amendmentNumber: date, totalDelta: amount, items: [{assetId: asset, deltaValue: amount}] });
  const amendments = [change('2024-05-01', 25), change('2024-01-01', 100)];
  const original = await Contract.findById(contract).lean();
  try {
    await Contract.collection.updateOne({_id:contract}, {$set:{amendments,totalValue:124.99}});
    await preview(auth(other)).expect(404);
    await preview(auth(facility,'technician')).expect(403);
    await request(app).post(endpoint).set(auth(other)).send({}).expect(404);
    await request(app).post(endpoint).set(auth(facility,'technician')).send({}).expect(403);
    await save((await read()).body, decision).expect(201);
    const before = (await read('2024-06')).body;
    expect(before.rate.possibleDuplicate).toBe(true);
    const history = await Schedule.findOne({contractId:contract}).lean();
    const {review} = (await preview().expect(200)).body;
    expect(review).toMatchObject({currentCents:24999, ledgerCents:12500, difference:-1, blocked:''});
    const proof = {token:review.token, confirmed:true, rationale:'Documented import discrepancy', evidence:'Signed inventory'};
    await submit({...proof, evidence:' '}).expect(400);
    await submit({...proof, totalValue:90}).expect(400);
    await submit({...proof, confirmed:false}).expect(400);
    await submit({...proof, token:'old'}).expect(409);
    expect((await Contract.findById(contract).lean()).totalValue).toBe(124.99);
    const results = await Promise.all([submit(proof),submit(proof)]);
    expect(results.map(r=>r.status).sort()).toEqual([201,409]);
    const after = (await read('2024-06')).body;
    expect(after.rate).toMatchObject({base:100, applied:25, annual:125, possibleDuplicate:false});
    expect((await read()).body.rate.annual).toBe(100);
    expect(after.assets).toEqual(before.assets);
    expect(after.items).toEqual(before.items);
    expect(await Schedule.findOne({contractId:contract}).lean()).toEqual(history);
    expect(after.confirmed).toBe(false);
    await save(before, decision).expect(409);
    expect((await preview()).body.approval).toMatchObject({actor:String(actor),evidence:proof.evidence,previousBaseCents:12499});
    const saved = await Contract.findById(contract).lean();
    expect(saved.openingApproval).toBeUndefined();
    expect(saved.amendments).toEqual(amendments);
  } finally {
    await Contract.collection.replaceOne({_id:contract},original);
  }
});

test('first applied add skips earlier months only and never creates a synthetic decision', async () => {
  const original = await Contract.collection.findOne({_id:contract});
  const later = id();
  const addition = { _id:id(), status:'applied', changeType:'add', date:new Date('2024-03-15'),
    items:[{assetId:later,deltaValue:12}], totalDelta:12 };
  try {
    await Contract.collection.updateOne({_id:contract},{$set:{coveredAssets:[asset,later],amendments:[addition]}});
    lookup.mockResolvedValue({data:{assets:[asset,later].map(_id=>({_id,facilityId:facility,serialNumber:'SAME'}))}});
    const feb = (await read('2024-02').expect(200)).body;
    expect(feb.assets.find(a=>a.id===String(later)).coverageStart).toBe('2024-03-15');
    await save(feb,{...decision,assetId:String(later)}).expect(409);
    await save(feb,decision).expect(201);
    const proof = {action:'confirm',invoiceStatus:'pending'};
    await save((await read('2024-02')).body,proof).expect(201);
    const mar = (await read('2024-03')).body;
    expect(mar.assets.every(a=>!a.coverageStart)).toBe(true);
    await save(mar,proof).expect(409);
    await save(mar,{...decision,assetId:String(later)}).expect(201);
    const historical = (await read('2024-02')).body;
    expect(historical.confirmed).toBe(true);
    expect(historical.items).toHaveLength(2);
    expect(historical.comparison.supportedAnnualCents).toBe(120000);
    expect(historical.assets.every(a=>a.flags.includes('Shared serial'))).toBe(true);
  } finally {
    await Contract.collection.replaceOne({_id:contract},original);
  }
});

test('a customer term ending on the last calendar day permits that full month only',async()=>{
  await Contract.updateOne({_id:contract},{$set:{endDate:new Date('2024-06-30')}});
  try {
    await save((await read('2024-06').expect(200)).body,decision).expect(201);
    await save((await read('2024-07').expect(200)).body,decision).expect(400);
  } finally {
    await Contract.updateOne({_id:contract},{$set:{endDate:new Date('2025-01-01')}});
  }
});

test('removal preview, application and a later revision preserve confirmed history', async () => {
  const original = await Contract.collection.findOne({ _id:contract });
  try {
    await Contract.collection.updateOne({ _id:contract }, { $set:{ name:'Removal test', amendments:[] } });
    await save((await read()).body,decision).expect(201);
    const excluded = { ...decision, state:'excluded', annualCents:undefined };
    await save((await read('2024-02')).body,excluded).expect(201);
    const proof = { action:'confirm', invoiceStatus:'no-recurring' };
    for (const month of ['2024-01','2024-02']) await save((await read(month)).body,proof).expect(201);
    const url = '/contracts/' + contract + '/amendments/';
    await request(app).post(url+'draft').set(auth()).send({ changeType:'remove', date:'2024-02-01',
      items:[{assetId:String(asset),deltaValue:0}] }).expect(201);
    for (const step of ['submit','approve']) {
      await request(app).post(url+'0/'+step).set(auth()).send({}).expect(200);
    }
    const preview = await request(app).get(url+'0/preview').set(auth()).expect(200);
    expect(preview.body.data.reconciliation).toEqual({total:2,comparable:2,review:[]});
    expect((await read()).body.assets[0].current).toBe(true);
    await request(app).post(url+'0/apply').set(auth()).send({}).expect(200);
    const feb = (await read('2024-02')).body;
    expect(feb.assets[0].current).toBe(false);
    expect(feb.comparison.varianceCents).toBe(0);
    await save((await read('2024-03')).body,excluded).expect(201);
    expect((await read()).body.comparison.varianceCents).toBe(-10000);
    expect((await read('2024-02')).body.confirmed).toBe(true);
  } finally {
    await Contract.collection.replaceOne({ _id:contract },original);
  }
});
