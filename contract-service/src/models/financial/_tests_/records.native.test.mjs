import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { formatNumber } from '../numbering.js';
import { financialModels } from '../records.js';

const connection = mongoose.createConnection();
const {
  FinancialInvestigation: Investigation, FinancialFinding: Finding, FinancialCase: Case,
  FinancialSourceSnapshot: Snapshot, FinancialJournalEntry: Journal,
  FinancialDraftRevision: Draft, FinancialAuditEvent: Audit,
} = financialModels(connection);

const oid = () => new mongoose.Types.ObjectId();
const facilityId = oid();
const base = {
  organizationId: oid(), scopeFacilityIds: [facilityId],
  createdBy: oid(), createdAt: new Date('2027-01-02T12:00:00Z'),
};
const header = { ...base, ownerId: oid() };
const fi = { ...header, title: 'Test review', category: 'billing', number: 'FI-2027-00001' };
const finding = {
  ...header, facilityId, investigationId: oid(), number: 'FIF-2027-00001',
  discoveryDate: '2024-02-29', discoveredBy: oid(), sourceKind: 'invoice', explanation: 'Example',
};
const contribution = {
  findingId: oid(), findingRevision: 0, snapshotId: oid(), relationship: 'origin', coveredPortion: 'line 1',
};
const line = {
  component: 'parts', sourcePortionId: oid(), eligibility: 'eligible',
  amountCents: 30000, contributions: [contribution],
};
const item = {
  ...header, investigationId: finding.investigationId, facilityId, number: 'VR-2027-00001',
  side: 'vendor', counterpartyRef: oid(), reason: 'Repair', workOrderId: oid(), lines: [line],
};
const subject = { kind: 'FI', recordId: finding.investigationId };

function valid(Model, input) {
  const row = new Model(input);
  assert.ifError(row.validateSync());
  return row;
}

function invalid(Model, input, path) {
  const err = new Model(input).validateSync();
  assert.ok(err?.errors[path], path + ' should be invalid, got ' + (err?.message ?? 'no error'));
}

test('imports do not connect, register default models or enable auto-indexing', () => {
  assert.equal(connection.readyState, 0);
  assert.equal(mongoose.models.FinancialInvestigation, undefined);
  for (const model of Object.values(financialModels(connection))) {
    assert.equal(model.schema.options.autoIndex, false);
    assert.equal(model.schema.options.autoCreate, false);
    assert.equal(model.schema.options.optimisticConcurrency, true);
  }
});

test('permanent display numbers use the UTC creation year and type', () => {
  const day = new Date('2026-12-31T19:00:00-05:00');
  assert.equal(formatNumber('FIF', day, 1), 'FIF-2027-00001');
  for (const n of [0, -1, 0.1, '1', 100000, Infinity]) assert.throws(() => formatNumber('FI', day, n));
  assert.throws(() => formatNumber('FI', new Date(NaN), 1));
  for (const number of ['FIF-2024-00001', 'FI-2027-00001', 'FIF-2027-00000', 'FIF-2027-1']) {
    invalid(Finding, { ...finding, number }, 'number');
  }
});

test('explicit unique facility scope, single-origin children and valid linked IDs', () => {
  valid(Investigation, { ...fi, scopeFacilityIds: [facilityId, oid()] });
  for (const scopeFacilityIds of [[], [facilityId, facilityId], undefined, [null], facilityId, ['bad']]) {
    assert.ok(new Investigation({ ...fi, scopeFacilityIds }).validateSync());
  }
  invalid(Finding, { ...finding, scopeFacilityIds: [oid()] }, 'scopeFacilityIds');
  invalid(Case, { ...item, scopeFacilityIds: [facilityId, oid()] }, 'scopeFacilityIds');
  invalid(Investigation, { ...fi, title: '   ' }, 'title');
  invalid(Investigation, { ...fi, schemaVersion: 2 }, 'schemaVersion');
});

test('calendar dates reject impossible dates and reversed periods', () => {
  valid(Investigation, { ...fi, reviewFrom: '2026-01-01', reviewThrough: '2026-01-01' });
  invalid(Investigation, { ...fi, reviewFrom: '2026-02-01', reviewThrough: '2026-01-31' }, 'reviewThrough');
  invalid(Finding, { ...finding, discoveryDate: '2026-02-29' }, 'discoveryDate');
  invalid(Case, { ...item, lines: [{ ...line, serviceThrough: '2026-01-01' }] }, 'lines.0.serviceThrough');
});

test('unpriced finding, explicit zero and legitimate expense remain distinct', () => {
  const unknown = valid(Finding, finding);
  assert.equal(unknown.direction, 'unknown');
  assert.equal(unknown.confidence, 'undetermined');
  assert.equal(unknown.estimateCents, null);
  assert.equal(valid(Finding, { ...finding, estimateCents: 0 }).estimateCents, 0);
  valid(Finding, { ...finding, state: 'legitimateExpense', estimateCents: 125 });
  invalid(Finding, { ...finding, confidence: 'approved' }, 'confidence');
  invalid(Finding, { ...finding, currency: 'EUR' }, 'currency');
  for (const estimateCents of [-1, 0.2, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '100', true]) {
    invalid(Finding, { ...finding, estimateCents }, 'estimateCents');
  }
});

test('finding relationships cannot cite themselves or repeat a target', () => {
  const edge = { findingId: oid(), relationship: 'explains' };
  invalid(Finding, { ...finding, _id: edge.findingId, relatedFindingEdges: [edge] }, 'relatedFindingEdges');
  invalid(Finding, { ...finding, relatedFindingEdges: [edge, edge] }, 'relatedFindingEdges');
});

test('same finding supports independent cases, including non-contract work orders', () => {
  const vendor = valid(Case, item);
  const customer = valid(Case, { ...item, side: 'customer', number: 'CA-2027-00001',
    lines: [{ ...line, sourcePortionId: oid(), amountCents: 20000 }] });
  assert.equal(vendor.contractId, undefined);
  assert.ok(vendor.lines[0]._id);
  assert.ok(customer.lines[0].contributions[0].findingId.equals(contribution.findingId));
  invalid(Case, { ...item, side: 'customer' }, 'number');
  invalid(Case, { ...item, state: 'settled' }, 'state');
  assert.throws(() => new Case({ ...item, paidCents: 10 }), /strict/);
});

test('case lines require positive integer prices unless unresolved', () => {
  valid(Case, { ...item, lines: [{ ...line, eligibility: 'unresolved', amountCents: null }] });
  for (const amountCents of [null, 0, -1, '10', 10.1, 2 ** 53]) {
    invalid(Case, { ...item, lines: [{ ...line, amountCents }] }, 'lines.0.amountCents');
  }
  invalid(Case, { ...item, lines: [] }, 'lines');
  invalid(Case, { ...item, lines: [line, line] }, 'lines');
  invalid(Case, { ...item, lines: [line, { ...line, sourcePortionId: oid(),
    amountCents: Number.MAX_SAFE_INTEGER }] }, 'lines');
});

test('one priced portion can have multiple citations but exactly one origin', () => {
  const support = { ...contribution, findingId: oid(), relationship: 'support' };
  valid(Case, { ...item, lines: [{ ...line, contributions: [contribution, support] }] });
  for (const contributions of [[], [support], [contribution, contribution], [contribution, support, support]]) {
    invalid(Case, { ...item, lines: [{ ...line, contributions }] }, 'lines.0.contributions');
  }
});

test('source facts are allowlisted, journal separates original activity and entry time', () => {
  const source = { ...base, facilityId, service: 'core', sourceType: 'workOrder',
    sourceId: String(item.workOrderId), revisionAtRead: 'v1', allowedFacts: { workOrderId: item.workOrderId } };
  valid(Snapshot, source);
  invalid(Snapshot, { ...source, service: 'contract' }, 'service');
  assert.ok(new Snapshot({ ...source, allowedFacts: { arbitraryResponse: 'blocked' } }).validateSync());
  const note = valid(Journal, { ...base, subject, activityDate: '2024-01-01', category: 'review', note: 'Example' });
  assert.ok(note.recordedAt instanceof Date);
  assert.equal(note.activityDate, '2024-01-01');
});

test('drafts carry authorship and revisions without a reserved number', () => {
  const draft = { ...base, draftId: oid(), kind: 'FIF', draftRevision: 1, fields: { title: 'Incomplete' } };
  assert.equal(valid(Draft, draft).number, undefined);
  invalid(Draft, { ...draft, subjectId: oid() }, 'baseRevision');
  assert.throws(() => new Draft({ ...draft, number: fi.number }), /strict/);
});

test('audit revision progression and request identity are required', () => {
  const audit = { ...base, subject, command: 'revise', priorRevision: 1, resultingRevision: 2,
    requestId: 'synthetic-request', payloadFingerprint: 'synthetic', outcomeRef: oid() };
  valid(Audit, audit);
  invalid(Audit, { ...audit, resultingRevision: 3 }, 'resultingRevision');
  invalid(Audit, { ...audit, requestId: '' }, 'requestId');
});
