import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { financialNumberAllocator } from '../numbering.js';
import { financialModels } from '../records.js';

// No app entry point, dotenv, configured database or runtime download.
let server, db, allocate, models;
const organizationId = new mongoose.Types.ObjectId();
const request = { organizationId, prefix: 'FI', createdAt: new Date('2027-01-01T00:00:00Z') };

before(async () => {
  process.env.MONGOMS_RUNTIME_DOWNLOAD = 'false';
  server = await MongoMemoryServer.create({
    binary: { version: '8.2.6' },
    instance: { ip: '127.0.0.1', dbName: 'financial_schema_test' },
  });
  const uri = server.getUri('financial_schema_test');
  const parsed = new URL(uri);
  assert.equal(parsed.protocol, 'mongodb:');
  assert.equal(parsed.hostname, '127.0.0.1');
  assert.equal(parsed.port, String(server.instanceInfo.port));
  assert.equal(parsed.pathname, '/financial_schema_test');
  db = await mongoose.createConnection(uri, { directConnection: true }).asPromise();
  models = financialModels(db);
  allocate = financialNumberAllocator(db);
  assert.deepEqual(await db.db.listCollections().toArray(), []);
  for (const model of Object.values(models)) await model.createIndexes();
});

after(async () => {
  try { await db?.close(); } finally { await server?.stop(); }
});

test('concurrent first use yields distinct, gap-free numbers absent failures', async () => {
  const issued = await Promise.all(Array.from({ length: 64 }, () => allocate(request)));
  assert.deepEqual(issued.sort(), Array.from({ length: 64 }, (_, i) =>
    'FI-2027-' + String(i + 1).padStart(5, '0')));
});

test('organization, type and UTC year are independent, including after rebinding', async () => {
  const scope = { ...request, organizationId: new mongoose.Types.ObjectId() };
  for (const prefix of ['FI', 'FIF', 'CA', 'VR']) {
    assert.equal(await allocate({ ...scope, prefix }), prefix + '-2027-00001');
  }
  assert.equal(await allocate({ ...request, organizationId: new mongoose.Types.ObjectId() }), 'FI-2027-00001');
  assert.equal(await allocate({ ...scope, createdAt: new Date('2026-12-31T23:59:59Z') }), 'FI-2026-00001');
  const next = financialNumberAllocator(db);
  assert.equal(await next(scope), 'FI-2027-00002');
  await assert.rejects(next({ ...request, organizationId: null }), /organization/);
  await assert.rejects(next({ ...request, prefix: 'FAL' }), /record type/);
});

test('sequence limit never wraps or changes on exhaustion', async () => {
  const org = new mongoose.Types.ObjectId();
  const counter = db.collection('financialSequences');
  const _id = org + ':FI-2027';
  await counter.insertOne({ _id, sequence: 99_998 });
  assert.equal(await allocate({ ...request, organizationId: org }), 'FI-2027-99999');
  await assert.rejects(allocate({ ...request, organizationId: org }), /exhausted/);
  assert.equal((await counter.findOne({ _id })).sequence, 99_999);
});

test('unique display number, immutable identity and stale saves', async () => {
  const Model = models.FinancialInvestigation;
  const actor = new mongoose.Types.ObjectId();
  const input = {
    organizationId, createdAt: request.createdAt, createdBy: actor, scopeFacilityIds: [new mongoose.Types.ObjectId()],
    category: 'review', title: 'Example', ownerId: actor, number: await allocate(request),
  };
  const first = await Model.create(input);
  await assert.rejects(Model.create(input), { code: 11000 });
  const tampered = await Model.findById(first.id);
  tampered.number = 'FI-2027-00100';
  await assert.rejects(tampered.save(), /immutable/);
  const stale = await Model.findById(first.id);
  assert.equal(stale.number, input.number);
  const rescope = await Model.findById(first.id);
  rescope.scopeFacilityIds.push(new mongoose.Types.ObjectId());
  await assert.rejects(rescope.save(), /immutable/);
  first.title = 'Revised';
  await first.save();
  assert.equal(first.number, input.number);
  assert.equal(first.revision, 1);
  stale.title = 'Stale';
  await assert.rejects(stale.save(), { name: 'VersionError' });
});

test('audit receipt uniqueness and historical modification guards', async () => {
  const Model = models.FinancialAuditEvent;
  const input = {
    organizationId, createdBy: new mongoose.Types.ObjectId(), scopeFacilityIds: [new mongoose.Types.ObjectId()],
    subject: { kind: 'FI', recordId: new mongoose.Types.ObjectId() }, requestId: 'example-request',
    command: 'create', payloadFingerprint: 'synthetic', resultingRevision: 0, outcomeRef: new mongoose.Types.ObjectId(),
  };
  const row = await Model.create(input);
  await assert.rejects(Model.create({ ...input, requestId: 'another' }), { code: 11000 });
  await assert.rejects(Model.create({ ...input, priorRevision: 0, resultingRevision: 1 }), { code: 11000 });
  row.command = 'overwrite';
  await assert.rejects(row.save(), /append-only/);
  await assert.rejects(Model.updateOne({}, { command: 'overwrite' }).exec(), /append-only/);
  await assert.rejects(Model.bulkWrite([{ deleteOne: { filter: {} } }]), /append-only/);
  await assert.rejects(row.deleteOne(), /append-only/);
  assert.equal((await Model.findById(row.id)).command, 'create');
});

test('historical notes and private draft revisions preserve creation and revision history', async () => {
  const newId = () => new mongoose.Types.ObjectId();
  const base = { organizationId, createdBy: newId(), scopeFacilityIds: [newId()] };
  const subject = { kind: 'FI', recordId: newId() };
  const Journal = models.FinancialJournalEntry;
  const note = await Journal.create({ ...base, subject, activityDate: '2023-02-28', category: 'review', note: 'Initial' });
  const changed = await Journal.findById(note.id);
  assert.equal(changed.activityDate, '2023-02-28');
  assert.equal(changed.recordedAt.valueOf(), note.recordedAt.valueOf());
  changed.note = 'Changed';
  await assert.rejects(changed.save(), /append-only/);
  await Journal.create({ ...base, subject, activityDate: '2023-02-28', category: 'correction',
    note: 'Correction', correctsId: note._id });
  const Draft = models.FinancialDraftRevision;
  const input = { ...base, draftId: newId(), kind: 'FIF', draftRevision: 1, fields: { title: 'Draft' } };
  const draft = await Draft.create(input);
  await assert.rejects(Draft.create(input), { code: 11000 });
  await assert.rejects(Draft.create({ ...input, draftRevision: 2 }), /supersedesId/);
  await Draft.create({ ...input, draftRevision: 2, supersedesId: draft._id });
  assert.equal(await Draft.countDocuments({ draftId: draft.draftId }), 2);
});

test('a finding and preliminary case retain line IDs, scope and independent prices on reload', async () => {
  const newId = () => new mongoose.Types.ObjectId();
  const facilityId = newId();
  const scope = {
    organizationId, createdAt: request.createdAt, facilityId, scopeFacilityIds: [facilityId], createdBy: newId(),
  };
  const snapshot = await models.FinancialSourceSnapshot.create({
    ...scope, sourceType: 'manual', service: 'manual', sourceId: 'example',
    revisionAtRead: '1', allowedFacts: { amountCents: 120000 },
  });
  const header = { ...scope, ownerId: newId(), investigationId: newId() };
  const finding = await models.FinancialFinding.create({
    ...header, number: await allocate({ ...request, prefix: 'FIF' }), discoveryDate: '2024-01-03',
    discoveredBy: scope.createdBy, sourceKind: 'review', explanation: 'Check discrepancy',
    estimateCents: 120000, sourceRefs: [snapshot._id],
  });
  const item = await models.FinancialCase.create({
    ...header, side: 'customer', number: await allocate({ ...request, prefix: 'CA' }),
    counterpartyRef: newId(), reason: 'Partial explanation',
    lines: [{ sourcePortionId: newId(), component: 'labor', amountCents: 80000, eligibility: 'eligible',
      contributions: [{ findingId: finding._id, findingRevision: finding.revision, snapshotId: snapshot._id,
        relationship: 'origin', coveredPortion: 'first portion' }] }],
  });
  const loaded = await models.FinancialCase.findById(item.id);
  loaded.reason = 'Verified source';
  await loaded.save();
  assert.equal(loaded.lines[0].id, item.lines[0].id);
  assert.equal(loaded.lines[0].amountCents, 80000);
  assert.equal(loaded.lines[0].currency, 'USD');
  const original = await models.FinancialFinding.findById(finding.id);
  await original.validate();
  assert.equal(original.estimateCents, 120000);
  assert.ok(original.facilityId.equals(facilityId));
});
