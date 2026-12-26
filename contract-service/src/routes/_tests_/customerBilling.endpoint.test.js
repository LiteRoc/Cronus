// Synthetic grant from core for this suite's administrative business fixtures.
jest.unstable_mockModule('../../middleware/currentGrant.js', () => ({
  currentGrant: async req => req.user.role === 'admin' ? 'editor' : 'none',
}));
import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import Contract from '../../models/Contract.js';
import Billing from '../../models/CustomerBillingDocument.js';
import { createIsolatedMongoHarness } from '../../security/_tests_/securityTestHarness.js';

const id = () => new mongoose.Types.ObjectId();
const facility = id(), other = id(), actor = id(), contract = id();
const path = '/contracts/' + contract + '/customer-billing';
const secret = 'billing-only-synthetic-test-key';
let harness, app;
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
  await Contract.collection.insertOne({ _id: contract, contractNumber: 'TEST-A', type: 'customer', facilityId: facility, status: 'active' });
});
beforeEach(async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await Billing.deleteMany({});
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => { if (harness) await harness.stop(); });

function invoice(overrides = {}) {
  return { documentNumber: 'INV-A', documentDate: '2026-01-31', documentTotalCents: 12000,
    lines: [{ description: 'Monthly', category: 'recurring', amountCents: 10000 },
      { description: 'Repair', category: 'service', amountCents: 2000 }], ...overrides };
}
const create = data => request(app).post(path).set(auth()).send({ action: 'create', data: data ?? invoice() });
function act(group, action, extra = {}, index = 0) {
  return request(app).post(path + '/' + group._id).set(auth()).send({
    action, version: group.__v, documentId: group.documents[index]._id, ...extra });
}
async function verified() {
  const draft = (await create().expect(201)).body;
  return (await act(draft, 'verify').expect(200)).body;
}
function credit(group, number, value) {
  return invoice({ documentNumber: number, documentTotalCents: -value,
    lines: [{ description: 'Reversal', category: 'credit', amountCents: -value,
      originalLineId: group.documents[0].data.lines[1]._id }] });
}

test('requires verified admin identity, selected facility, exact contract and scoped group', async () => {
  await request(app).get(path).expect(401);
  await request(app).get(path).set(auth(facility, 'user')).expect(403);
  await request(app).post(path).set(auth(facility, 'user')).send({ action: 'create', data: invoice() }).expect(403);
  await request(app).get(path).set(auth('bad')).expect(400);
  await request(app).get(path).set(auth(other)).expect(404);
  await request(app).post(path).set(auth(other)).send({ action: 'create', data: invoice() }).expect(404);
  const group = await verified();
  const second = id();
  await Contract.collection.insertOne({ _id: second, contractNumber: 'TEST-B', facilityId: other, type: 'customer', status: 'active' });
  const secondPath = '/contracts/' + second + '/customer-billing';
  expect((await request(app).get(secondPath).set(auth(other))).body.groups).toEqual([]);
  await request(app).post(secondPath + '/' + group._id).set(auth(other)).send({ action: 'void' }).expect(404);
  expect((await request(app).get(path).set(auth()).expect(200)).body.groups[0].keys).toBeUndefined();
});
test('rejects client provenance, invalid money, dates and duplicate source keys', async () => {
  for (const bad of [{ actor: String(actor) }, { status: 'verified' }, { documentTotalCents: 1.2 },
    { documentDate: '2026-02-30' }, { periodStart: '2026-02-01' }, { lines: [] }]) {
    await create(invoice(bad)).expect(400);
  }
  await create(invoice({ sourceDocumentId: 'qb-a' })).expect(201);
  await create(invoice({ documentNumber: ' inv-a ' })).expect(409);
  await create(invoice({ documentNumber: 'B', sourceDocumentId: 'QB-A' })).expect(409);
});
test('draft edits are versioned, verified snapshots are immutable and replacements retain evidence', async () => {
  let g = (await create(invoice({ documentTotalCents: 100 })).expect(201)).body;
  await act(g, 'verify').expect(400);
  const edited = (await act(g, 'edit', { data: invoice() }).expect(200)).body;
  expect(edited.documents[0].history[1].before.documentTotalCents).toBe(100);
  await act(g, 'verify').expect(409);
  g = (await act(edited, 'verify').expect(200)).body;
  await act(g, 'edit', { data: invoice() }).expect(409);
  await act(g, 'void').expect(400);
  g = (await act(g, 'supersede', { reason: 'Source corrected', data: invoice({ notes: 'Correction' }) }).expect(200)).body;
  expect(g.documents.map(d => d.status)).toEqual(['superseded', 'verified']);
  expect(g.documents[1].supersedes).toBe(g.documents[0]._id);
  expect(g.documents[0].history.at(-1).actor).toBe(String(actor));
  g = (await act(g, 'void', { reason: 'Cancelled' }, 1).expect(200)).body;
  expect(g.documents[1].status).toBe('voided');
});
test('credits are line scoped, reversible and cannot be counted twice', async () => {
  let g = await verified();
  const bad = credit(g, 'X', 100);
  bad.lines[0].originalLineId = String(id());
  await act(g, 'credit', { data: bad }).expect(400);
  g = (await act(g, 'credit', { data: credit(g, 'A', 1500) }).expect(200)).body;
  g = (await act(g, 'verify', {}, 1).expect(200)).body;
  await act(g, 'verify', {}, 1).expect(409);
  await act(g, 'void', { reason: 'Cancel' }).expect(409);
  g = (await act(g, 'credit', { data: credit(g, 'B', 600) }).expect(200)).body;
  await act(g, 'verify', {}, 2).expect(409);
  g = (await act(g, 'void', { reason: 'Reversed' }, 1).expect(200)).body;
  await act(g, 'verify', {}, 2).expect(200);
});
test('concurrent number and revision collisions cannot create two winners', async () => {
  const responses = await Promise.all([create(), create()]);
  expect(responses.map(r => r.status).sort()).toEqual([201, 409]);
  const g = responses.find(r => r.status === 201).body;
  const results = await Promise.all([act(g, 'verify'), act(g, 'void', { reason: 'Cancelled' })]);
  expect(results.map(r => r.status).sort()).toEqual([200, 409]);
});
