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
  jest.spyOn(axios, 'create').mockImplementation(() => ({ post: lookup }));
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

test('verified invoices support comparison until the evidence changes', async () => {
  const doc = { kind: 'invoice', status: 'verified', history: [{ at: new Date(), action: 'verify', actor }],
    data: { documentNumber: 'INV1', documentDate: '2024-01-31', notes: 'private test note',
      periodStart: '2024-01-01', periodEnd: '2024-01-31',
      lines: [{ _id: id(), category: 'recurring', amountCents: 9900 }] } };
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
