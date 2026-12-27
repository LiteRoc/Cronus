import { test, before, after } from 'node:test';
import express from 'express';
import supertest from 'supertest';
import { financialRoutes } from '../../../routes/financialRoutes.js';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { financialModels } from '../../../models/financial/records.js';
import { financialNumberAllocator } from '../../../models/financial/numbering.js';
import { authorize, financialHandler } from '../access.js';
import { financialCommand } from '../audit.js';
import { financialReads } from '../records.js';

const core = createRequire(new URL('../../../../../core-service/package.json', import.meta.url));
const coreDb = core('mongoose');
const { financialAccess } = core('./src/middleware/financialAccess');
const User = core('./src/models/User');
const Facility = core('./src/models/Facility');
const oid = () => String(new mongoose.Types.ObjectId());
const object = id => new coreDb.Types.ObjectId(id);
const [org, a, b, other, editor, second, viewer, admin, limited, qa] = Array.from({ length: 10 }, oid);
const flags = { reads: true, writes: true, drafts: true, sharedWrites: true };
let server, db, models, read, create, revise, local, shared;

function request(id = editor, role = 'admin', selected = a) {
  const user = { id, role, facilities: [a, b] };
  const headers = { 'x-facility-id': selected };
  return { user, headers, core: { async get(path, options) {
    assert.equal(path, '/auth/financial-access');
    assert.equal(options.maxRedirects, 0);
    return financialAccess({ user, headers: { ...headers, ...options.headers } }, {
      set(name, value) { assert.equal(value, 'private, no-store'); },
      sendStatus(status) { return { status }; }, json(data) { return { status: 200, data }; },
    });
  } } };
}

const input = (requestId, title, sites = [a]) => ({ requestId, sites, payload: { title }, expectedRevision: null });
before(async () => {
  process.env.MONGOMS_RUNTIME_DOWNLOAD = 'false';
  server = await MongoMemoryReplSet.create({ binary: { version: '8.2.6' },
    replSet: { count: 1, ip: '127.0.0.1', storageEngine: 'wiredTiger' } });
  function uri(name) {
    const address = server.getUri(name);
    const url = new URL(address);
    assert.equal(url.protocol, 'mongodb:');
    assert.equal(url.hostname, '127.0.0.1');
    assert.equal(url.port, String(server.servers[0].instanceInfo.port));
    assert.equal(url.pathname, '/' + name);
    return address;
  }
  db = await mongoose.createConnection(uri('financial_boundary_test')).asPromise();
  await coreDb.connect(uri('core_grant_test'), { autoIndex: false });
  await Facility.collection.insertMany([a, b, other].map(id =>
    ({ _id: object(id), organizationId: object(id === other ? oid() : org) })));
  await User.collection.insertMany([[editor, 'admin', 'editor'], [second, 'admin', 'editor'],
    [viewer, 'viewer', 'viewer'], [admin, 'admin', 'none'], [limited, 'viewer', 'editor'],
    [qa, 'qa', 'editor']].map(([id, role, financialAccess]) => ({
      _id: object(id), role, financialAccess, facilityId: object(a), facilities: [],
    })));
  models = financialModels(db);
  for (const model of Object.values(models)) await model.createIndexes();
  const allocate = financialNumberAllocator(db);
  read = financialReads(db, flags);
  create = financialCommand(db, flags, { kind: 'FI', command: 'create',
    build: async ({ payload, actor, organizationId, createdAt }) => ({
      title: payload.title, ownerId: actor, category: 'test',
      number: await allocate({ organizationId, createdAt, prefix: 'FI' }),
    }) });
  revise = financialCommand(db, flags, { kind: 'FI', command: 'revise',
    build: ({ payload }) => ({ title: payload.title }) });
  local = await create(request(), input('local', 'Local'));
  shared = await create(request(), input('shared', 'Restricted', [a, b]));
});
after(async () => {
  try { await Promise.all([db?.close(), coreDb.disconnect()]); } finally { await server?.stop(); }
});

test('ordinary core response unchanged, authenticated investigation grant binds organization', async () => {
  const req = request();
  const { data } = await req.core.get('/auth/financial-access', { maxRedirects: 0 });
  assert.deepEqual(data, { actorId: editor, facilityId: a, access: 'editor' });
  assert.equal((await authorize(req, flags)).organizationId, org);
  await assert.rejects(authorize(request(editor, 'admin', other), flags), { status: 403 });
  await assert.rejects(authorize(request(editor, 'viewer'), flags), { status: 403 });
});

test('default off, selected site, role and live financial grant required', async () => {
  await assert.rejects(financialReads(db).list(request(), 'FI'), { status: 403 });
  await assert.rejects(authorize({}, flags), { status: 401 });
  await assert.rejects(authorize(request(editor, 'admin', ''), flags), { status: 400 });
  for (const req of [request(admin), request(qa, 'qa'), request(viewer, 'viewer'), request(limited, 'viewer')]) {
    await assert.rejects(create(req, input('denied', 'hidden')), { status: 403 });
  }
  await assert.rejects(read.list(request(admin), 'FI'), { status: 403 });
  const ctx = await authorize(request(), { ...flags, sharedWrites: false }, true);
  await assert.rejects(ctx.verify([a, b]), { status: 403 });
});

test('wrong grant binding and outages fail closed without disclosing provider text', async () => {
  const req = request();
  for (const mismatch of [{ actorId: viewer }, { facilityId: b }, { organizationId: null }]) {
    req.core.get = async () => ({ status: 200, data: {
      actorId: editor, facilityId: a, access: 'editor', organizationId: org, ...mismatch } });
    await assert.rejects(authorize(req, flags), { status: 403 });
  }
  req.core.get = async () => { throw Error('private details'); };
  const res = { set(k,v) { assert.equal(v, 'private, no-store'); },
    status(s) { assert.equal(s, 503); return this; }, json(body) { return body; } };
  assert.deepEqual(await financialHandler(r => read.list(r, 'FI'))(req, res),
    { error: 'Financial service unavailable' });
});

test('full scope before detail, history, search, totals and pagination', async () => {
  const req = request(viewer, 'viewer');
  assert.equal((await read.list(req, 'FI', { search: 'Restricted' })).total, 0);
  assert.equal((await read.list(req, 'FI', { limit: 1 })).total, 1);
  for (const id of [shared.id, oid()]) {
    await assert.rejects(read.detail(req, 'FI', id), { status: 404 });
    await assert.rejects(read.history(req, 'FI', id), { status: 404 });
  }
  await User.updateOne({ _id: viewer }, { $set: { facilities: [b] } });
  try {
    assert.equal((await read.list(req, 'FI', { workspace: [a, b], limit: 1 })).total, 2);
    assert.equal((await read.detail(req, 'FI', shared.id)).title, 'Restricted');
    assert.equal(req.headers['x-facility-id'], a);
    req.user.facilities = [a];
    await assert.rejects(read.detail(req, 'FI', shared.id), { status: 404 });
  } finally { await User.updateOne({ _id: viewer }, { $set: { facilities: [] } }); }
  req.user.facilities = [a, b];
  await assert.rejects(read.detail(req, 'FI', shared.id), { status: 404 });
});

test('draft is private even from another admin editor and linked scope is rechecked', async () => {
  const draftId = oid();
  await models.FinancialDraftRevision.create({ organizationId: org, scopeFacilityIds: [a],
    createdBy: editor, draftId, draftRevision: 1, kind: 'FI', fields: { title: 'Private' } });
  assert.equal((await read.draft(request(), draftId)).fields.title, 'Private');
  await assert.rejects(read.draft(request(second), draftId), { status: 404 });
  await assert.rejects(read.draft(request(viewer, 'viewer'), draftId), { status: 403 });
  const bad = oid();
  await models.FinancialDraftRevision.create({ organizationId: org, scopeFacilityIds: [a],
    createdBy: editor, draftId: bad, draftRevision: 1, kind: 'FI', fields: { title: 'Private' },
    subjectId: shared.id, baseRevision: 0 });
  await assert.rejects(read.draft(request(), bad), { status: 404 });
});

test('replay is actor scoped, payload bound and reauthorized', async () => {
  const args = input('local', 'Local');
  assert.deepEqual(await create(request(), args), local);
  await assert.rejects(create(request(), input('local', 'changed')), { status: 409 });
  assert.notEqual((await create(request(second), args)).id, local.id);
  await User.updateOne({ _id: editor }, { $set: { financialAccess: 'viewer' } });
  try { await assert.rejects(create(request(), args), { status: 403 }); }
  finally { await User.updateOne({ _id: editor }, { $set: { financialAccess: 'editor' } }); }
});

test('concurrent identical creates produce one receipt and one record', async () => {
  const submit = () => create(request(), input('parallel', 'Concurrent'));
  const results = await Promise.all([submit(), submit(), submit()]);
  assert.equal(new Set(results.map(r => r.id)).size, 1);
  assert.equal(await models.FinancialInvestigation.countDocuments({ title: 'Concurrent' }), 1);
  assert.equal(await models.FinancialAuditEvent.countDocuments({ requestId: 'parallel' }), 1);
});

test('one concurrent update wins, replay remains valid, history is redacted', async () => {
  const args = { id: local.id, expectedRevision: 0, requestId: 'revision', payload: { title: 'Updated' } };
  const submissions = [args, { ...args, requestId: 'other', payload: { title: 'Other' } }];
  const results = await Promise.allSettled(submissions.map(arg => revise(request(), arg)));
  const winner = results.findIndex(r => r.status === 'fulfilled');
  assert.ok(winner >= 0);
  assert.equal(results[1 - winner].reason.status, 409);
  assert.deepEqual(await revise(request(), submissions[winner]), { id: local.id, revision: 1 });
  const history = await read.history(request(viewer, 'viewer'), 'FI', local.id);
  assert.deepEqual(history.map(e => e.resultingRevision), [0, 1]);
  for (const event of history) {
    for (const key of ['requestId', 'payloadFingerprint', 'reason', 'outcomeRef']) assert.ok(!(key in event));
  }
});

test('a local finding never exposes a withheld parent or source references', async () => {
  const add = financialCommand(db, flags, { kind: 'FIF', command: 'find',
    build: async ({ actor, organizationId, createdAt }) => ({
      facilityId: a, investigationId: shared.id, discoveredBy: actor, ownerId: actor,
      discoveryDate: '2026-12-27', sourceKind: 'manual', sourceRefs: [oid()],
      explanation: 'Restricted parent narrative',
      number: await financialNumberAllocator(db)({ organizationId, createdAt, prefix: 'FIF' }),
    }) });
  const finding = await add(request(), input('finding', 'local'));
  const req = request(viewer, 'viewer');
  const row = await read.detail(req, 'FIF', finding.id);
  assert.equal(row.state, 'open');
  for (const field of ['investigationId', 'sourceRefs', 'explanation']) assert.ok(!(field in row));
  assert.equal((await read.list(req, 'FIF', { search: 'Restricted' })).total, 0);
  await assert.rejects(read.detail(request(editor, 'admin', b), 'FIF', finding.id), { status: 404 });
});

test('an authorized second site in another organization cannot join a grant', async () => {
  const req = request();
  const original = req.core.get;
  req.core.get = async (...args) => {
    const result = await original(...args);
    if (result.data.facilityId === b) result.data.organizationId = oid();
    return result;
  };
  await assert.rejects(read.detail(req, 'FI', shared.id), { status: 404 });
  await assert.rejects(create(req, input('shared', 'Restricted', [a, b])), { status: 404 });
});

test('missing replay index blocks writes without attempting repair', async () => {
  const Audit = models.FinancialAuditEvent;
  const index = (await Audit.listIndexes()).find(i => i.key.requestId);
  await Audit.collection.dropIndex(index.name);
  try {
    await assert.rejects(create(request(), input('unindexed', 'Unindexed')), { status: 503 });
    assert.equal(await models.FinancialInvestigation.countDocuments({ title: 'Unindexed' }), 0);
  } finally { await Audit.createIndexes(); }
});

test('database refusal of audit insert rolls back the record change', async () => {
  const collection = models.FinancialAuditEvent.collection.name;
  await db.db.command({ collMod: collection, validator: { command: { $ne: 'revise' } } });
  try {
    await assert.rejects(revise(request(), { id: shared.id, sites: [a, b], expectedRevision: 0,
      requestId: 'rollback', payload: { title: 'Failed' } }), { status: 503 });
    assert.equal((await read.detail(request(), 'FI', shared.id)).title, 'Restricted');
    assert.equal(await models.FinancialAuditEvent.countDocuments({ requestId: 'rollback' }), 0);
  } finally { await db.db.command({ collMod: collection, validator: {} }); }
});

function api(actor = request(), capabilities = flags) {
  const app = express();
  app.use(express.json(), (req, res, next) => {
    req.user = actor.user;
    req.core = actor.core;
    req.headers['x-facility-id'] = actor.headers['x-facility-id'];
    next();
  }, financialRoutes(db, capabilities));
  return supertest(app);
}
const parentBody = () => ({ requestId: oid(), fields: { title: 'Synthetic audit', category: 'review' } });
const findingBody = () => ({ requestId: oid(), parentRevision: 0,
  fields: { explanation: 'Unclassified variance', discoveryDate: '2026-12-27', sourceKind: 'manual' } });
const change = (fields, expectedRevision = 0) => ({ fields, requestId: oid(), expectedRevision, reason: 'Reviewed' });
async function start() {
  const client = api();
  const { body } = await client.post('/investigations').send(parentBody()).expect(200);
  const path = '/investigations/' + body.id;
  const add = async () => (await client.post(path + '/findings').send(findingBody()).expect(200)).body.id;
  return { client, path, add };
}

test('published findings distinguish null and zero, preserve corrections and replay safely', async () => {
  const { client, path, add } = await start();
  const finding = '/findings/' + await add();
  const reader = api(request(viewer, 'viewer'));
  const original = (await reader.get(finding).expect(200)).body;
  assert.equal(original.direction, 'unknown');
  assert.equal(original.estimateCents, null);
  assert.equal(original.ownerId, editor);
  assert.match(original.number, /^FIF-\d{4}-\d{5}$/);
  const edit = change({ estimateCents: 0, direction: 'customer', confidence: 'confirmed' });
  await reader.post(finding + '/revisions').send(edit).expect(403);
  for (let i = 0; i < 2; i++) await client.post(finding + '/revisions').send(edit).expect(200);
  await client.post(finding + '/revisions').send(change({ estimateCents: 123 })).expect(409);
  const history = (await reader.get(finding + '/history').expect('Cache-Control', 'private, no-store').expect(200)).body;
  assert.deepEqual(history.map(h => h.publishedFacts.estimateCents), [null, 0]);
  assert.equal(history[1].reason, 'Reviewed');
  assert.ok(!('payloadFingerprint' in history[1]));
  assert.equal((await reader.get(path + '/findings').expect(200)).body.total, 1);
  assert.equal((await reader.get(finding).expect(200)).body.estimateCents, 0);
});

test('input allowlists, stale parents, unauthorized sites and protected history', async () => {
  const { client, path } = await start();
  for (const invalid of [{ ownerId: second }, { status: 'explained' }, { scopeFacilityIds: [b] },
    { title: { $ne: null } }, { contractRefs: [oid()] }]) {
    const body = parentBody();
    Object.assign(body.fields, invalid);
    await client.post('/investigations').send(body).expect(400);
  }
  await client.post(path + '/revisions').send({ ...change({ status: 'review' }), reason: '' }).expect(400);
  await client.post(path + '/revisions').send(change({ status: 'review' })).expect(200);
  await client.post(path + '/findings').send(findingBody()).expect(409);
  const foreign = api(request(editor, 'admin', b));
  for (const suffix of ['', '/history', '/findings']) await foreign.get(path + suffix).expect(404);
  await foreign.post(path + '/findings').send(findingBody()).expect(404);
  await client.get('/findings?investigationId=' + shared.id).expect(400);
  await client.get('/investigations/' + shared.id).expect(404);
});

test('explained investigations require resolved children and explicit reopening', async () => {
  const { client, path, add } = await start();
  const child = '/findings/' + await add() + '/revisions';
  const update = path + '/revisions';
  await client.post(update).send(change({ status: 'explained' })).expect(409);
  await client.post(child).send(change({ state: 'legitimateExpense' })).expect(200);
  await client.post(update).send(change({ status: 'explained' })).expect(200);
  await client.post(child).send(change({ state: 'open' }, 1)).expect(409);
  await client.post(update).send(change({ status: 'investigating' }, 1)).expect(200);
  await client.post(child).send(change({ state: 'open' }, 1)).expect(200);
  assert.equal(await models.FinancialCase.countDocuments(), 0);
});

test('concurrent explanations cannot create a cycle or link across investigations', async () => {
  const { client, add } = await start();
  const x = await add(), y = await add(), z = await (await start()).add();
  const link = (from, to) => client.post('/findings/' + from + '/revisions')
    .send(change({ relatedFindingEdges: [{ findingId: to, relationship: 'explains' }] }));
  await link(x, z).expect(404);
  await link(x, x).expect(400);
  const results = await Promise.all([link(x, y), link(y, x)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
});

test('parent close and concurrent child addition cannot both commit', async () => {
  const { client, path } = await start();
  const results = await Promise.all([client.post(path + '/revisions').send(change({ status: 'explained' })),
    client.post(path + '/findings').send(findingBody())]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
});

const objectId = id => new mongoose.Types.ObjectId(id);
async function sourceSetup() {
  const { add, client } = await start();
  const findingId = await add();
  const path = '/findings/' + findingId + '/sources';
  return { client, path, findingId };
}
const confirmSource = (source, preview) => ({ source, revisionAtRead: preview.revisionAtRead,
  expectedRevision: preview.expectedRevision, requestId: oid(), reason: 'Compared to original' });

test('verified invoice and signed credit preserve lineage without copying notes or changing estimates', async () => {
  const { client, path, findingId } = await sourceSetup();
  const [sourceId, doc, line, memo, credit] = Array.from({ length: 5 }, oid);
  const source = { sourceType: 'invoice', sourceId, locator: { documentId: doc, lineId: line } };
  const group = { _id: objectId(sourceId), facilityId: objectId(a), contractId: objectId(oid()),
    currency: 'USD', __v: 2, documents: [
      { _id: objectId(doc), kind: 'invoice', status: 'verified', data: { documentNumber: 'INV1',
        periodStart: '2026-10-01', periodEnd: '2026-10-31', notes: 'private note',
        lines: [{ _id: objectId(line), category: 'recurring', amountCents: 40000 }] } },
      { _id: objectId(memo), kind: 'credit', status: 'verified', data: { documentNumber: 'C1',
        lines: [{ _id: objectId(credit), category: 'credit', amountCents: -500, originalLineId: objectId(line) }] } },
    ] };
  const collection = db.models.CustomerBillingDocument.collection;
  await collection.insertOne(group);
  const preview = async s => (await client.post(path + '/preview').send(s).expect(200)).body;
  const original = await preview(source);
  assert.equal(original.effectiveThrough, '2026-10-31');
  assert.ok(!JSON.stringify(original).includes('private note'));
  const commit = confirmSource(source, original);
  await client.post(path).send(commit).expect(200);
  await client.post(path).send(commit).expect(200);
  await client.post(path).send(confirmSource(source, await preview(source))).expect(409);
  const memoSource = { sourceType: 'credit', sourceId, locator: { documentId: memo, lineId: credit } };
  const m = await preview(memoSource);
  assert.equal(m.allowedFacts.originalDocumentId, doc);
  assert.equal(m.allowedFacts.originalLineId, line);
  assert.equal(m.allowedFacts.amountCents, -500);
  await client.post(path).send(confirmSource(memoSource, m)).expect(200);
  const before = await preview(source);
  await collection.updateOne({ _id: group._id }, { $inc: { __v: 1, 'documents.0.data.lines.0.amountCents': 10 } });
  await client.post(path).send(confirmSource(source, before)).expect(409);
  const changed = (await client.get(path).expect(200)).body;
  assert.equal(changed[0].status, 'changed');
  assert.equal(changed[0].allowedFacts.amountCents, 40000);
  await client.post(path).send(confirmSource(source, await preview(source))).expect(200);
  const rows = (await client.get(path).expect(200)).body;
  assert.deepEqual(rows.map(r => r.status), ['replaced', 'changed', 'current']);
  assert.equal(rows[2].predecessorId, rows[0]._id);
  assert.equal(rows[2].allowedFacts.amountCents, 40010);
  assert.equal((await models.FinancialFinding.findById(findingId)).estimateCents, null);
  const replacement = objectId(oid()), replacementLine = objectId(oid());
  await collection.updateOne({ _id: group._id }, { $inc: { __v: 1 },
    $set: { 'documents.0.status': 'superseded' } });
  await collection.updateOne({ _id: group._id }, { $push: { documents: {
    _id: replacement, kind: 'invoice', status: 'verified', supersedes: objectId(doc),
    data: { documentNumber: 'INV2', lines: [{ _id: replacementLine, category: 'recurring', amountCents: 38000 }] },
  } } });
  const corrected = { sourceType: 'invoice', sourceId, locator: { documentId: replacement, lineId: replacementLine } };
  const correction = await preview(corrected);
  assert.equal(correction.allowedFacts.originalDocumentId, doc);
  assert.equal(correction.allowedFacts.originalLineId, undefined);
  assert.equal(correction.reviewRequired, true);
  await client.post(path).send(confirmSource(corrected, correction)).expect(200);
  const retained = (await client.get(path).expect(200)).body;
  assert.equal(retained[2].status, 'changed');
  assert.equal(retained[3].allowedFacts.amountCents, 38000);
  assert.equal(retained[3].status, 'current');
  await collection.deleteOne({ _id: group._id });
  assert.deepEqual((await client.get(path).expect(200)).body, retained.map(() => ({ status: 'unavailable' })));
  assert.equal(await models.FinancialSourceSnapshot.countDocuments({ findingId }), 4);
});

test('core access is checked on every read and a hidden source discloses no stored identifiers', async () => {
  const { path } = await sourceSetup();
  const actor = request(), original = actor.core.get;
  const sourceId = oid();
  let site = b, status = 200;
  actor.core.get = async (url, options) => {
    if (url.startsWith('/auth/')) return original(url, options);
    assert.equal(options.headers['x-facility-id'], a);
    assert.equal(options.maxRedirects, 0);
    return { status, data: { _id: sourceId, facilityId: site, workOrderNumber: 90, ctrlNumber: 'A',
      updatedAt: '2026-12-01T00:00:00Z', notes: 'SECRET', contractId: { _id: oid() } } };
  };
  const client = api(actor);
  let lastCommit;
  for (const sourceType of ['workOrder', 'asset']) {
    const source = { sourceType, sourceId };
    site = b;
    await client.post(path + '/preview').send(source).expect(404);
    site = a;
    const preview = (await client.post(path + '/preview').send(source).expect(200)).body;
    lastCommit = confirmSource(source, preview);
    await client.post(path).send(lastCommit).expect(200);
  }
  const rows = (await client.get(path).expect(200)).body;
  assert.ok(!JSON.stringify(rows).includes('SECRET'));
  assert.deepEqual(rows.map(item => item.status), ['current', 'current']);
  status = 403;
  await client.post(path).send(lastCommit).expect(404);
  assert.deepEqual((await client.get(path).expect(200)).body, rows.map(() => ({ status: 'unavailable' })));
  status = 503;
  await client.get(path).expect(503);
});

test('typed contract, vendor, amendment, schedule, reconciliation and coverage sources', async () => {
  const { client, path } = await sourceSetup();
  const [id, vendor, amendment, asset, schedule, revision] = Array.from({ length: 6 }, oid).map(objectId);
  const base = { facilityId: objectId(a), __v: 3 };
  await db.models.Contract.collection.insertOne({ ...base, _id: id, type: 'customer', status: 'active',
    contractNumber: 'SYN', startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31'), totalValue: 1200,
    coveredAssets: [], vendorLinks: [{ _id: vendor, agreementNumber: 'Vendor-1' }],
    amendments: [{ _id: amendment, status: 'draft', date: new Date('2026-03-04') }] });
  await db.models.CoverageLedger.collection.insertOne({ ...base, _id: id, version: 5,
    events: [{ requestId: 'event-1', status: 'accepted', items: [{ issue: 'issue-1', kind: 'gap',
      from: '2026-04-01', through: '2026-04-30', assetId: asset }] }] });
  async function link(sourceType, locator, sourceId = id) {
    const source = { sourceType, sourceId, locator };
    const preview = (await client.post(path + '/preview').send(source).expect(200)).body;
    await client.post(path).send(confirmSource(source, preview)).expect(200);
    return preview;
  }
  assert.equal((await link('agreement', {})).allowedFacts.documentNumber, 'SYN');
  assert.equal((await link('agreement', { vendorLinkId: vendor })).allowedFacts.documentNumber, 'Vendor-1');
  assert.equal((await link('amendment', { amendmentId: amendment })).reviewRequired, true);
  assert.equal((await link('coverage', { requestId: 'event-1', issue: 'issue-1' })).allowedFacts.issueType, 'gap');
  const month = await link('reconciliation', { serviceMonth: '2026-10' });
  assert.equal(month.allowedFacts.contributors[0].recordId, String(id));
  assert.equal(month.reviewRequired, true);
  await db.models.EquipmentBillingSchedule.collection.insertOne({ ...base, _id: schedule, contractId: id,
    revisions: [{ _id: revision, items: [{ assetId: asset, from: '2026-01', until: null, annualCents: 2500,
      state: 'included' }] }] });
  const item = await link('schedule', { assetId: asset, fromMonth: '2026-01' }, schedule);
  assert.equal(item.allowedFacts.scheduleRevisionId, String(revision));
});

test('manual support is review only, client facts, wrong scope and viewer writes rejected', async () => {
  const { client, path } = await sourceSetup();
  const source = { sourceType: 'manual', locator: { reference: 'Synthetic worksheet' } };
  await client.post(path + '/preview').send({ ...source, allowedFacts: { amountCents: 42 } }).expect(400);
  await api(request(editor, 'admin', b)).post(path + '/preview').send(source).expect(404);
  const result = (await client.post(path + '/preview').send(source).expect(200)).body;
  assert.equal(result.reviewRequired, true);
  const body = confirmSource(source, result);
  await api(request(viewer, 'viewer')).post(path).send(body).expect(403);
  await client.post(path).send(body).expect(200);
  assert.equal((await client.get(path).expect(200)).body[0].status, 'current');
});

test('audit rejection rolls back snapshot, finding revision and reference together', async () => {
  const { client, path, findingId } = await sourceSetup();
  const source = { sourceType: 'manual', locator: { reference: 'Rollback test' } };
  const preview = (await client.post(path + '/preview').send(source).expect(200)).body;
  const command = confirmSource(source, preview);
  const collection = models.FinancialAuditEvent.collection.name;
  await db.db.command({ collMod: collection, validator: { command: { $ne: 'FIF.source.link' } } });
  try {
    await client.post(path).send(command).expect(503);
    const row = await models.FinancialFinding.findById(findingId).lean();
    assert.equal(row.revision, 0);
    assert.deepEqual(row.sourceRefs, []);
    assert.equal(await models.FinancialSourceSnapshot.countDocuments({ findingId }), 0);
  } finally { await db.db.command({ collMod: collection, validator: {} }); }
  await client.post(path).send(command).expect(200);
});

const enabled = { ...flags, cases: true, promotions: true };
const casesApi = actor => api(actor, enabled);
async function charges() {
  const [contract, group, doc, line, schedule, asset] = Array.from({ length: 6 }, oid).map(objectId);
  const base = { facilityId: objectId(a), __v: 0 };
  await db.models.Contract.collection.insertOne({ ...base, _id: contract, contractNumber: oid(), linkedCustomer: objectId(oid()) });
  await db.models.CustomerBillingDocument.collection.insertOne({ ...base, _id: group, contractId: contract,
    currency: 'USD', documents: [{ _id: doc, kind: 'invoice', status: 'verified',
      data: { documentNumber: 'P-' + group, lines: [{ _id: line, amountCents: 120000, category: 'service' }] } }] });
  await db.models.EquipmentBillingSchedule.collection.insertOne({ ...base, _id: schedule, contractId: contract,
    revisions: [{ _id: objectId(oid()), items: [{ assetId: asset, from: '2026-01', until: '2026-10',
      state: 'billable', annualCents: 120000 }] }] });
  return { invoice: { sourceType: 'invoice', sourceId: group, locator: { documentId: doc, lineId: line } },
    schedule: { sourceType: 'schedule', sourceId: schedule, locator: { assetId: asset, fromMonth: '2026-01' } } };
}

async function proposalFor(source, estimateCents, side = 'customer', actor = request()) {
  const client = casesApi(actor);
  const investigationId = (await client.post('/investigations').send(parentBody()).expect(200)).body.id;
  async function citation() {
    const body = findingBody();
    Object.assign(body.fields, { direction: side, estimateCents });
    const fid = (await client.post('/investigations/' + investigationId + '/findings').send(body).expect(200)).body.id;
    const path = '/findings/' + fid + '/sources';
    const preview = (await client.post(path + '/preview').send(source).expect(200)).body;
    await client.post(path).send(confirmSource(source, preview)).expect(200);
    const snap = (await client.get(path).expect(200)).body[0];
    return { findingId: fid, findingRevision: 1, snapshotId: snap._id };
  }
  const origin = await citation();
  const proposal = { investigationId, parentRevision: 0, side, reason: 'Documented discrepancy',
    lines: [{ origin, amountCents: estimateCents, explanation: 'Verified portion' }] };
  return { client, proposal, citation };
}
async function previewCase(client, proposal) {
  const preview = (await client.post('/promotions/preview').send(proposal).expect(200)).body;
  const command = { proposal, requestId: oid(), previewId: preview.previewId };
  return { preview, command };
}

test('partial promotion preserves residual, multiple citations count once, replay and read isolation', async () => {
  const { client, proposal, citation } = await proposalFor((await charges()).invoice, 120000);
  proposal.lines[0].amountCents = 80000;
  proposal.lines[0].support = [await citation()];
  const { command, preview } = await previewCase(client, proposal);
  assert.equal(preview.totalCents, 80000);
  assert.equal(preview.residuals[0].unpromotedCents, 40000);
  const receipt = (await client.post('/promotions').send(command).expect(200)).body;
  assert.deepEqual((await client.post('/promotions').send(command).expect(200)).body, receipt);
  const path = '/cases/' + receipt.id;
  const reader = casesApi(request(viewer, 'viewer'));
  const row = (await reader.get(path).expect(200)).body;
  assert.match(row.number, /^CA-/);
  assert.equal(row.lines[0].citationCount, 2);
  assert.equal(row.lines[0].origin.id, proposal.lines[0].origin.findingId);
  assert.ok(!JSON.stringify(row).includes(proposal.lines[0].origin.snapshotId));
  const cited = path + '/lines/' + row.lines[0]._id + '/snapshot';
  const captured = (await reader.get(cited).expect('Cache-Control', 'private, no-store').expect(200)).body;
  assert.equal(captured.allowedFacts.amountCents, 120000);
  assert.equal(captured.status, 'current');
  await reader.get(path + '/lines/' + oid() + '/snapshot').expect(404);
  await casesApi(request(editor, 'admin', b)).get(cited).expect(404);
  await casesApi(request(admin)).get(cited).expect(403);
  assert.equal(row.lines[0].amountCents, 80000);
  assert.ok(!JSON.stringify(row).includes('capacityKey'));
  assert.equal((await reader.get(path + '/history').expect(200)).body.length, 1);
  await casesApi(request(editor, 'admin', b)).get(path).expect(404);
  await reader.post('/promotions').send(command).expect(403);
  await api().post('/promotions').send(command).expect(404);
  assert.equal((await previewCase(client, proposal)).preview.confirmable, false);
  proposal.lines[0].amountCents = 40000;
  const remainder = await previewCase(client, proposal);
  assert.equal(remainder.preview.residuals[0].unpromotedCents, 0);
  await client.post('/promotions').send(remainder.command).expect(200);
  assert.equal((await client.get('/cases?side=customer&investigationId=' + proposal.investigationId)).body.total, 2);
  await reader.get('/cases/' + receipt.id + '/lines/' +
    (await models.FinancialCase.findOne({ investigationId:proposal.investigationId, _id:{$ne:receipt.id} })).lines[0]._id +
    '/snapshot').expect(404);
  const summary = '/investigations/' + proposal.investigationId + '/preliminary';
  assert.deepEqual((await reader.get(summary).expect(200)).body,
    { customerCents: 120000, vendorCents: 0, unresolvedLines: 0, currency: 'USD' });
  await casesApi(request(editor, 'admin', b)).get(summary).expect(404);
});

test('case snapshot keeps the cited version, even after replacement, and rechecks live source rights', async () => {
  const actor = request(), original = actor.core.get, sourceId = oid();
  let status = 200, reference = 8102;
  actor.core.get = async (url, options) => url.startsWith('/auth/') ? original(url, options) :
    { status, data: { _id: sourceId, facilityId: a, workOrderNumber: reference, updatedAt: '2026-10-01T00:00:00Z' } };
  const source = { sourceType: 'workOrder', sourceId };
  const { client, proposal } = await proposalFor(source, 30000, 'customer', actor);
  const { command } = await previewCase(client, proposal);
  const { id } = (await client.post('/promotions').send(command).expect(200)).body;
  const detail = (await client.get('/cases/' + id).expect(200)).body;
  const path = '/cases/' + id + '/lines/' + detail.lines[0]._id + '/snapshot';
  const sources = '/findings/' + proposal.lines[0].origin.findingId + '/sources';
  reference = 9999;
  const preview = (await client.post(sources + '/preview').send(source).expect(200)).body;
  await client.post(sources).send(confirmSource(source, preview)).expect(200);
  const result = (await client.get(path).expect(200)).body;
  assert.equal(result.status, 'replaced');
  assert.equal(result.allowedFacts.reference, '8102');
  assert.equal(result.currentFacts.reference, '9999');
  status = 403;
  const denied = (await client.get(path).expect(404)).body;
  status = 404;
  assert.deepEqual((await client.get(path).expect(404)).body, denied);
  assert.ok(!JSON.stringify(denied).includes(sourceId));
  status = 503;
  await client.get(path).expect(503);
});

test('concurrent investigations cannot consume one charge twice', async () => {
  const source = (await charges()).invoice;
  const first = await proposalFor(source, 120000), second = await proposalFor(source, 120000);
  const attempts = await Promise.all([first, second].map(p => previewCase(p.client, p.proposal)));
  const results = await Promise.all(attempts.map(p => first.client.post('/promotions').send(p.command)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal(await models.FinancialCase.countDocuments({ investigationId:
    { $in: [first.proposal.investigationId, second.proposal.investigationId] } }), 1);
});

test('overlap preview keeps only July through September and honors exclusive end month', async () => {
  const source = (await charges()).schedule;
  const { client, proposal } = await proposalFor(source, 90000);
  const line = proposal.lines[0];
  const months = start => Array.from({ length: 6 }, (_, i) => ({ ...line, amountCents: 10000,
    month: '2026-' + String(i + start).padStart(2, '0') }));
  proposal.lines = months(1);
  await client.post('/promotions').send((await previewCase(client, proposal)).command).expect(200);
  proposal.lines = months(4);
  const { command, preview } = await previewCase(client, proposal);
  assert.deepEqual(preview.slices.map(l => l.status), ['reserved','reserved','reserved','eligible','eligible','eligible']);
  assert.equal(preview.totalCents, 30000);
  const receipt = (await client.post('/promotions').send(command).expect(200)).body;
  const row = (await client.get('/cases/' + receipt.id)).body;
  assert.deepEqual(row.lines.map(l => l.serviceFrom), ['2026-07-01','2026-08-01','2026-09-01']);
  proposal.lines = months(5);
  await client.post('/promotions/preview').send(proposal).expect(409);
});

test('stale source and stale finding block confirmation', async () => {
  const source = (await charges()).invoice;
  const { client, proposal } = await proposalFor(source, 500);
  const { command } = await previewCase(client, proposal);
  await db.models.CustomerBillingDocument.collection.updateOne({ _id: source.sourceId }, { $inc: { __v: 1 } });
  await client.post('/promotions').send(command).expect(409);
  const next = await proposalFor(source, 500);
  const edited = await previewCase(client, next.proposal);
  await client.post('/findings/' + next.proposal.lines[0].origin.findingId + '/revisions')
    .send(change({ estimateCents: 400 }, 1)).expect(200);
  await client.post('/promotions').send(edited.command).expect(409);
});

test('non-contract work order supports separate customer and vendor cases without netting', async () => {
  const actor = request(), get = actor.core.get, vendorId = oid(), sourceId = oid();
  actor.core.get = async (url, options) => {
    if (url.startsWith('/auth/')) return get(url, options);
    if (url === '/vendors/' + vendorId) return { status: 200, data: { _id: vendorId } };
    assert.equal(url, '/workorders/' + sourceId);
    return { status: 200, data: { _id: sourceId, facilityId: a, updatedAt: '2026-01-01T00:00:00Z' } };
  };
  for (const [side, cents, prefix] of [['customer', 30000, 'CA'], ['vendor', 25000, 'VR']]) {
    const { client, proposal } = await proposalFor({ sourceType: 'workOrder', sourceId }, cents, side, actor);
    if (side === 'vendor') proposal.vendorId = vendorId;
    const { command } = await previewCase(client, proposal);
    const receipt = (await client.post('/promotions').send(command).expect(200)).body;
    const row = await models.FinancialCase.findById(receipt.id);
    assert.equal(row.number.slice(0, 2), prefix);
    assert.equal(row.lines[0].amountCents, cents);
    assert.equal(String(row.workOrderId), sourceId);
    assert.equal(row.contractId, undefined);
  }
});

test('manual case remains unresolved with no priced reservation', async () => {
  const source = { sourceType: 'manual', locator: { reference: 'Research pending' } };
  const { client, proposal } = await proposalFor(source, null);
  const { preview, command } = await previewCase(client, proposal);
  assert.equal(preview.totalCents, 0);
  const receipt = (await client.post('/promotions').send(command).expect(200)).body;
  const row = await models.FinancialCase.findById(receipt.id);
  assert.equal(row.lines[0].amountCents, null);
  assert.equal(row.lines[0].eligibility, 'unresolved');
  assert.deepEqual((await client.get('/investigations/' + proposal.investigationId + '/preliminary')).body,
    { customerCents: 0, vendorCents: 0, unresolvedLines: 1, currency: 'USD' });
  assert.equal((await models.FinancialPromotionCapacity.findById(row.lines[0].capacityKey)).usedCents, 0);
  assert.equal((await previewCase(client, proposal)).preview.confirmable, false);
});

test('promotion audit failure rolls back case, claim and finding counters', async () => {
  const { client, proposal } = await proposalFor((await charges()).invoice, 30000);
  const { command } = await previewCase(client, proposal);
  const fid = proposal.lines[0].origin.findingId;
  const collection = models.FinancialAuditEvent.collection.name;
  await db.db.command({ collMod: collection, validator: { command: { $ne: 'CA.promote' } } });
  try {
    await client.post('/promotions').send(command).expect(503);
    assert.equal(await models.FinancialCase.countDocuments({ investigationId: proposal.investigationId }), 0);
    assert.equal(await models.FinancialPromotionCapacity.countDocuments({ originFindingId: fid }), 0);
  } finally { await db.db.command({ collMod: collection, validator: {} }); }
  await client.post('/promotions').send(command).expect(200);
  await client.post('/findings/' + fid + '/revisions').send(change({ estimateCents: 1 }, 1)).expect(409);
  await client.post('/findings/' + fid + '/revisions').send(change({ state: 'explained' }, 1)).expect(409);
});

test('ambiguous duplicates and parent estimates do not create exposure', async () => {
  const { client, proposal, citation } = await proposalFor((await charges()).invoice, 50000);
  const child = await citation();
  const parent = proposal.lines[0].origin;
  const setEdge = (relationship, rev) => client.post('/findings/' + child.findingId + '/revisions')
    .send(change({ relatedFindingEdges: [{ findingId: parent.findingId, relationship }] }, rev)).expect(200);
  await setEdge('explains', 1);
  const blocked = await previewCase(client, proposal);
  assert.equal(blocked.preview.totalCents, 0);
  await client.post('/promotions').send(blocked.command).expect(409);
  proposal.lines[0].origin = { ...child, findingRevision: 2 };
  assert.equal((await previewCase(client, proposal)).preview.totalCents, 50000);
  await setEdge('duplicate', 2);
  proposal.lines[0].origin.findingRevision = 3;
  assert.equal((await previewCase(client, proposal)).preview.confirmable, false);
});

const notebook = actor => api(actor, { ...enabled, journal: true });
const note = (expectedRevision, text = 'Historical activity') => ({ requestId: oid(), expectedRevision,
  fields: { activityDate: '2024-01-08', category: 'Review', note: text } });
const draftRequest = () => ({ requestId: oid(), kind: 'FI', intent: 'create', fields: { title: 'Private study' } });
const publishRequest = expectedDraftRevision => ({ expectedDraftRevision, requestId: oid() });

test('journal preserves historical dates, actor, original and correction chain with no cross-subject links', async () => {
  const editorApi = notebook(), reader = notebook(request(viewer, 'viewer'));
  const { path } = await start();
  const id = path.split('/').at(-1);
  const journal = '/subjects/FI/' + id + '/journal';
  const entry = note(0);
  await reader.post(journal).send(entry).expect(403);
  await editorApi.post(journal).send({ ...entry, recordedAt: '2024-01-01' }).expect(400);
  await editorApi.post(journal).send(entry).expect(200);
  await editorApi.post(journal).send(entry).expect(200);
  const [original] = (await reader.get(journal).expect(200)).body;
  assert.equal(original.activityDate, '2024-01-08');
  assert.equal(original.createdBy, editor);
  assert.ok(original.recordedAt > '2024-01-09');
  const fix = note(1, 'Corrected observation');
  fix.fields.correctsId = original._id;
  await editorApi.post(journal).send(fix).expect(400);
  fix.reason = 'Reviewed source';
  await editorApi.post(journal).send(fix).expect(200);
  const entries = (await reader.get(journal)).body;
  assert.deepEqual(entries.map(e => e.note), ['Historical activity', 'Corrected observation']);
  assert.equal(entries[1].correctsId, original._id);
  assert.equal(entries[1].correctionReason, fix.reason);
  await editorApi.post(journal).send({ ...fix, expectedRevision: 2, requestId: oid() }).expect(409);
  const other = (await start()).path.split('/').at(-1);
  await editorApi.post('/subjects/FI/' + other + '/journal').send({ ...fix, expectedRevision: 0, requestId: oid() }).expect(404);
  await notebook(request(editor, 'admin', b)).get(journal).expect(404);
  assert.equal((await reader.get(path).expect(200)).body.revision, 2);
});

test('author-only autosave, restoration, replay, stale tab and single publication', async () => {
  const client = notebook(), other = notebook(request(second)), first = draftRequest();
  const saved = (await client.post('/drafts').send(first).expect(200)).body;
  assert.deepEqual((await client.post('/drafts').send(first).expect(200)).body, saved);
  const path = '/drafts/' + saved.draftId;
  await client.post(path + '/publish').send(publishRequest(1)).expect(400);
  await other.get(path).expect(404);
  await other.post(path + '/publish').send(publishRequest(1)).expect(404);
  await notebook(request(editor, 'admin', b)).get(path).expect(404);
  await notebook(request(viewer, 'viewer')).get(path).expect(403);
  assert.ok(!(await other.get('/drafts').expect(200)).body.some(r => r.draftId === saved.draftId));
  assert.equal((await client.get('/investigations?search=Private')).body.total, 0);
  const next = { ...publishRequest(1), fields: { title: 'Published study', category: 'Audit' } };
  await client.put(path).send(next).expect(200);
  await client.put(path).send({ ...next, requestId: oid() }).expect(409);
  assert.equal((await client.get(path + '/revisions/1')).body.fields.title, first.fields.title);
  assert.equal((await client.get(path)).body.fields.title, next.fields.title);
  const publish = publishRequest(2);
  const receipt = (await client.post(path + '/publish').send(publish).expect(200)).body;
  assert.deepEqual((await client.post(path + '/publish').send(publish).expect(200)).body, receipt);
  await client.post(path + '/publish').send(publishRequest(2)).expect(409);
  assert.equal((await client.get(path)).body.publishedId, receipt.id);
  assert.ok(!(await client.get('/drafts').expect(200)).body.some(r => r.draftId === saved.draftId));
  assert.equal(await models.FinancialInvestigation.countDocuments({ title: next.fields.title }), 1);
  const audit = (await client.get('/investigations/' + receipt.id + '/history')).body;
  assert.equal(audit.length, 1);
  assert.ok(!JSON.stringify(audit).includes('Private study'));
});

test('stale edit stays private until explicit base review, then publishes through normal revision checks', async () => {
  const { path } = await start(), client = notebook();
  const body = { requestId: oid(), kind: 'FI', intent: 'revise', subjectId: path.split('/').at(-1),
    baseRevision: 0, fields: { description: 'Unpublished research' } };
  const draft = '/drafts/' + (await client.post('/drafts').send(body).expect(200)).body.draftId;
  await client.post(path + '/revisions').send(change({ priority: 'high' })).expect(200);
  assert.equal((await client.get(draft)).body.stale, true);
  await client.post(draft + '/publish').send({ ...publishRequest(1), reason: 'Checked' }).expect(409);
  await client.put(draft).send({ ...publishRequest(1), fields: body.fields }).expect(200);
  assert.equal((await client.get(draft)).body.stale, true);
  await client.put(draft).send({ ...publishRequest(2), fields: body.fields, baseRevision: 1 }).expect(200);
  await client.post(draft + '/publish').send({ ...publishRequest(3), reason: 'Compared revisions' }).expect(200);
  const result = (await client.get(path)).body;
  assert.equal(result.priority, 'high');
  assert.equal(result.description, body.fields.description);
});

test('new finding and historical journal drafts stay out of shared records until publication', async () => {
  const client = notebook(), { path } = await start();
  const body = { requestId: oid(), kind: 'FIF', intent: 'create', parentId: path.split('/').at(-1),
    baseRevision: 0, fields: { ...findingBody().fields, estimateCents: 0 } };
  const draft = (await client.post('/drafts').send(body).expect(200)).body;
  assert.equal((await client.get(path + '/findings')).body.total, 0);
  const finding = (await client.post('/drafts/' + draft.draftId + '/publish').send(publishRequest(1)).expect(200)).body;
  assert.equal((await client.get('/findings/' + finding.id)).body.estimateCents, 0);
  const journal = '/subjects/FIF/' + finding.id + '/journal';
  const privateNote = { requestId: oid(), intent: 'journal', kind: 'FIF', subjectId: finding.id,
    baseRevision: 0, fields: note(0).fields };
  const saved = (await client.post('/drafts').send(privateNote).expect(200)).body;
  assert.deepEqual((await client.get(journal)).body, []);
  await client.post('/drafts/' + saved.draftId + '/publish').send(publishRequest(1)).expect(200);
  assert.equal((await client.get(journal)).body[0].note, privateNote.fields.note);
});

test('journal on a preliminary case preserves line amounts and cannot change the case side', async () => {
  const { client, proposal } = await proposalFor((await charges()).invoice, 4400);
  const { command } = await previewCase(client, proposal);
  const { id } = (await client.post('/promotions').send(command).expect(200)).body;
  const app = notebook();
  await app.post('/subjects/VR/' + id + '/journal').send(note(0)).expect(404);
  await app.post('/subjects/CA/' + id + '/journal').send(note(0)).expect(200);
  const row = (await app.get('/cases/' + id)).body;
  assert.equal(row.lines[0].amountCents, 4400);
  assert.equal(row.revision, 1);
});

test('failed audit rolls back publication marker and journal insert, concurrent retries publish once', async () => {
  const client = notebook(), { path } = await start();
  const id = path.split('/').at(-1);
  const journal = '/subjects/FI/' + id + '/journal';
  const saved = (await client.post('/drafts').send({ requestId: oid(), intent: 'journal',
    kind: 'FI', subjectId: id, baseRevision: 0, fields: note(0).fields }).expect(200)).body;
  const draft = '/drafts/' + saved.draftId;
  const collection = models.FinancialAuditEvent.collection.name;
  await db.db.command({ collMod: collection, validator: { command: { $ne: 'journal.append' } } });
  try {
    await client.post(draft + '/publish').send(publishRequest(1)).expect(503);
    assert.deepEqual((await client.get(journal)).body, []);
    assert.equal((await client.get(draft)).body.draftRevision, 1);
    assert.equal((await client.get(path)).body.revision, 0);
  } finally { await db.db.command({ collMod: collection, validator: {} }); }
  const results = await Promise.all([1, 2].map(() => client.post(draft + '/publish').send(publishRequest(1))));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal((await client.get(journal)).body.length, 1);
});

test('concurrent private save and publication cannot both consume one draft version', async () => {
  const client = notebook();
  const first = draftRequest();
  first.fields = { title: 'Race ' + oid(), category: 'Test' };
  const saved = (await client.post('/drafts').send(first).expect(200)).body;
  const path = '/drafts/' + saved.draftId;
  const [write, publish] = await Promise.all([
    client.put(path).send({ ...publishRequest(1), fields: { title: 'New research' } }),
    client.post(path + '/publish').send(publishRequest(1)),
  ]);
  assert.deepEqual([write.status, publish.status].sort(), [200, 409]);
  const latest = (await client.get(path).expect(200)).body;
  assert.equal(latest.draftRevision, 2);
  assert.equal(Boolean(latest.publishedId), publish.status === 200);
  assert.equal(await models.FinancialInvestigation.countDocuments({ title: first.fields.title }),
    publish.status === 200 ? 1 : 0);
});

test('revocation blocks private discovery, read, save, replay and publication', async () => {
  const client = notebook(request(second));
  const first = draftRequest();
  const saved = (await client.post('/drafts').send(first).expect(200)).body;
  const path = '/drafts/' + saved.draftId;
  await User.updateOne({ _id: second }, { $set: { financialAccess: 'none' } });
  try {
    await client.get('/drafts').expect(403);
    await client.get(path).expect(403);
    await client.post('/drafts').send(first).expect(403);
    await client.put(path).send({ ...publishRequest(1), fields: first.fields }).expect(403);
    await client.post(path + '/publish').send(publishRequest(1)).expect(403);
  } finally { await User.updateOne({ _id: second }, { $set: { financialAccess: 'editor' } }); }
  assert.equal((await client.get(path).expect(200)).body.draftRevision, 1);
});

test('workspace capabilities, private search and source options respect grant and facility', async () => {
  const { invoice } = await charges();
  const editorApi = notebook();
  const reader = notebook(request(viewer, 'viewer'));
  const { body } = await reader.get('/workspace').expect('Cache-Control', 'private, no-store').expect(200);
  assert.equal(body.actor, viewer);
  assert.equal(body.facilityId, a);
  await notebook(request(admin)).get('/workspace').expect(403);
  await reader.post('/source-options').send({}).expect(403);
  const contractId = String((await db.models.CustomerBillingDocument.findById(invoice.sourceId)).contractId);
  const query = { contractId, sourceType: 'invoice' };
  const options = (await editorApi.post('/source-options').send(query).expect(200)).body;
  assert.equal(options[0].locator.lineId, String(invoice.locator.lineId));
  await notebook(request(editor, 'admin', b)).post('/source-options').send(query).expect(404);
  await reader.post('/register').send({ search: 'Synthetic audit' }).expect(200);
  await reader.post('/register').send({ workspace: [b] }).expect(400);
});
