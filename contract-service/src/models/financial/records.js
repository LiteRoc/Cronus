import mongoose from 'mongoose';
import { matchesNumber } from './numbering.js';

const { Schema } = mongoose;
const id = { type: Schema.Types.ObjectId, required: true };
const immutableId = { ...id, immutable: true };
const ref = Schema.Types.ObjectId;
const embedded = { _id: false, strict: 'throw' };
const text = (maxlength = 500, required = false) => ({
  type: String, cast: false, trim: true, minlength: 1, maxlength, required,
});
const choice = (...values) => ({ type: String, cast: false, enum: values, required: true });
const integer = { type: Number, cast: false, min: 0, validate: Number.isSafeInteger };
const cents = { ...integer, default: null, validate: value => value === null || Number.isSafeInteger(value) };
const usd = { ...choice('USD'), default: () => 'USD', immutable: true };
const timestamp = { type: Date, required: true, immutable: true, default: Date.now };
const day = {
  type: String, cast: false,
  validate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  },
};
const ids = {
  type: [ref], castNonArrays: false, required: true,
  validate: values => values.every(Boolean) && new Set(values.map(String)).size === values.length,
};
const singleSite = { facilityId: immutableId };
const confidence = choice('confirmed', 'probable', 'possible', 'unlikely', 'undetermined');
const direction = choice('unknown', 'customer', 'vendor');

function range(schema, from, through) {
  schema.path(through).validate(function (end) {
    return end == null || (this[from] != null && this[from] <= end);
  }, 'End requires a start and cannot precede it');
}

function record(collection, fields, prefix) {
  const schema = new Schema({
    organizationId: immutableId,
    scopeFacilityIds: {
      ...ids, required: true, immutable: true, default: undefined,
      validate(values) {
        return values.length > 0 && ids.validate(values) && (!this.facilityId ||
          (values.length === 1 && values[0]?.equals(this.facilityId)));
      },
    },
    schemaVersion: { ...integer, default: () => 1, enum: [1], required: true, immutable: true },
    createdBy: immutableId,
    ...(prefix ? { journalSequence: { ...integer, default: 0 } } : {}),
    createdAt: timestamp,
    ...fields,
  }, {
    collection, strict: 'throw', timestamps: true, versionKey: 'revision',
    optimisticConcurrency: true, autoCreate: false, autoIndex: false, bufferCommands: false,
  });
  // Mongoose's immutable setter alone does not cover in-place array mutations.
  schema.pre('save', function () {
    if (!this.isNew && this.isModified('scopeFacilityIds')) {
      throw new Error('Financial facility scope is immutable');
    }
  });
  if (prefix) {
    schema.add({
      number: {
        type: String, cast: false, immutable: true, required: true,
        validate(value) {
          return matchesNumber(value, prefix(this), this.createdAt);
        },
      },
    });
    schema.index({ organizationId: 1, number: 1 }, { unique: true });
    schema.index({ organizationId: 1, scopeFacilityIds: 1, ownerId: 1, reviewOn: 1 });
  }
  return schema;
}

const investigation = record('financialInvestigations', {
  // Serialize child graph changes with parent closeout without changing its public revision.
  findingSequence: { ...integer, default: 0, select: false },
  title: text(200, true), description: text(4000), category: text(100, true),
  ownerId: id, priority: { ...choice('low', 'normal', 'high', 'critical'), default: 'normal' },
  reviewFrom: day, reviewThrough: day, contractRefs: ids,
  status: { ...choice('investigating', 'review', 'explained'), default: 'investigating' },
  nextAction: text(), reviewOn: day,
}, () => 'FI');
range(investigation, 'reviewFrom', 'reviewThrough');

const findingEdge = new Schema({
  findingId: id, relationship: choice('explains', 'overlaps', 'duplicate'),
}, embedded);

const finding = record('financialFindings', {
  promotionSequence: { ...integer, default: 0, select: false },
  ...singleSite, investigationId: immutableId, ownerId: id,
  discoveryDate: { ...day, required: true }, discoveredBy: id, sourceKind: text(100, true),
  direction: { ...direction, default: 'unknown' }, estimateCents: cents, currency: usd,
  confidence: { ...confidence, default: 'undetermined' },
  explanation: text(4000, true), calculation: text(4000), justification: text(4000),
  cause: text(), prevention: text(2000), reviewOn: day, sourceRefs: ids,
  state: { ...choice('open', 'explained', 'legitimateExpense', 'operationalCorrection'), default: 'open' },
  relatedFindingEdges: {
    type: [findingEdge], castNonArrays: false, required: true,
    validate(edges) {
      return edges.every(edge => edge?.findingId && !edge.findingId.equals(this._id)) &&
        new Set(edges.map(edge => String(edge.findingId))).size === edges.length;
    },
  },
}, () => 'FIF');
finding.index({ organizationId: 1, facilityId: 1, investigationId: 1, state: 1 });

// A reference is never a second priced amount. Cross-record lineage, scope
// and graph cycles require the later source/promotion command boundary.
const contribution = new Schema({
  findingId: id, findingRevision: { ...integer, required: true }, snapshotId: id,
  relationship: choice('origin', 'support'), coveredPortion: text(200, true),
}, embedded);

// The line's _id is its durable identity. The enclosing case supplies caseId.
const line = new Schema({
  // Derived from the original charge, never a user-provided grouping key.
  capacityKey: text(64), offsetCents: integer,
  sourcePortionId: immutableId, component: text(100, true),
  serviceFrom: day, serviceThrough: day,
  eligibility: choice('eligible', 'unresolved', 'legitimateExpense'),
  amountCents: {
    ...cents, min: 1, required() { return this.eligibility !== 'unresolved'; },
  },
  currency: usd, explanation: text(2000),
  contributions: {
    type: [contribution], castNonArrays: false, required: true, default: undefined,
    validate(values) {
      return values.every(Boolean) && values.filter(c => c.relationship === 'origin').length === 1 &&
        new Set(values.map(c => String(c.findingId) + ':' + c.snapshotId)).size === values.length;
    },
  },
}, { strict: 'throw' });
range(line, 'serviceFrom', 'serviceThrough');

const preliminaryCase = record('financialCases', {
  ...singleSite, investigationId: immutableId, contractId: ref, workOrderId: ref,
  counterpartyRef: immutableId, side: { ...choice('customer', 'vendor'), immutable: true },
  reason: text(2000, true), state: { ...choice('preliminary'), default: 'preliminary' },
  ownerId: id, reviewOn: day,
  lines: {
    type: [line], castNonArrays: false, required: true, default: undefined,
    validate(lines) {
      return lines.length > 0 && lines.every(l => l?._id && l.sourcePortionId) &&
        new Set(lines.map(l => String(l._id))).size === lines.length &&
        new Set(lines.map(l => String(l.sourcePortionId))).size === lines.length &&
        // Invalid individual prices are reported on the offending line.
        Number.isSafeInteger(lines.reduce((total, l) =>
          total + (Number.isSafeInteger(l.amountCents) && l.amountCents > 0 ? l.amountCents : 0), 0));
    },
  },
}, doc => doc.side === 'customer' ? 'CA' : 'VR');
preliminaryCase.index({ organizationId: 1, facilityId: 1, investigationId: 1, side: 1 });
preliminaryCase.index({ organizationId: 1, facilityId: 1, 'lines.sourcePortionId': 1 });

const facts = new Schema({
  documentNumber: text(100), originalLineId: ref, requestId: text(100),
  assetId: ref, workOrderId: ref, contractId: ref, component: text(100),
  // Source evidence preserves signed credits and variances. Estimates remain nonnegative.
  amountCents: { type: Number, cast: false, validate: v => v == null || Number.isSafeInteger(v) },
  currency: usd, issueType: text(100), status: text(100), supersedes: ref,
  originalDocumentId: ref, documentId: ref, lineId: ref, vendorLinkId: ref,
  amendmentId: ref, scheduleRevisionId: ref, fromMonth: text(7), untilMonth: text(7),
  serviceMonth: text(7), contributors: { type: [new Schema({
    recordId: id, version: text(100, true),
  }, embedded)], default: undefined },
  sourceVersion: text(100), reference: text(200), issue: text(200),
  expectedCents: { type: Number, cast: false, validate: v => v == null || Number.isSafeInteger(v) },
  actualCents: { type: Number, cast: false, validate: v => v == null || Number.isSafeInteger(v) },
}, embedded);
const snapshot = record('financialSourceSnapshots', {
  reviewRequired: { type: Boolean, default: true },
  findingId: ref, findingRevision: integer, locator: new Schema({
    documentId: ref, lineId: ref, amendmentId: ref, vendorLinkId: ref, assetId: ref,
    fromMonth: text(7), serviceMonth: text(7), requestId: text(100), issue: text(200),
    reference: text(200),
  }, embedded),
  ...singleSite, sourceType: choice('invoice', 'credit', 'agreement', 'amendment', 'schedule',
    'asset', 'workOrder', 'coverage', 'reconciliation', 'manual'),
  service: {
    ...choice('core', 'contract', 'manual'),
    validate(value) {
      if (this.sourceType === 'manual') return value === 'manual';
      if (['asset', 'workOrder'].includes(this.sourceType)) return value === 'core';
      return value === 'contract';
    },
  },
  sourceId: text(200, true), childIds: ids,
  revisionAtRead: text(200, true), effectiveFrom: day, effectiveThrough: day,
  capturedAt: timestamp, allowedFacts: { type: facts, required: true },
  predecessorId: ref, evidenceVersionRefs: ids,
});
range(snapshot, 'effectiveFrom', 'effectiveThrough');
snapshot.index({ organizationId: 1, facilityId: 1, sourceType: 1, sourceId: 1 });

const subject = new Schema({ kind: choice('FI', 'FIF', 'CA', 'VR'), recordId: id }, embedded);
const subjectPath = { type: subject, required: true };
const journal = record('financialJournalEntries', {
  subject: subjectPath, activityDate: { ...day, required: true }, recordedAt: timestamp,
  category: text(100, true), note: text(8000, true), correctsId: ref,
  subjectRevision: integer, correctionReason: text(),
});
journal.index({ organizationId: 1, 'subject.recordId': 1, recordedAt: 1 });

// Draft payload is deliberately partial and allowlisted. No model for
// approvals, settlement amounts, private files or arbitrary client objects.
const draftFields = new Schema({
  title: text(200), description: text(4000), category: text(100),
  explanation: text(4000), calculation: text(4000), justification: text(4000),
  prevention: text(2000), cause: text(), nextAction: text(), reviewOn: day,
  estimateCents: { ...cents, default: undefined }, currency: usd, sourceRefs: ids,
  priority: text(20), reviewFrom: day, reviewThrough: day, discoveryDate: day,
  sourceKind: text(100), direction: text(20), confidence: text(20),
  activityDate: day, note: text(8000), correctsId: ref,
}, embedded);
const draft = record('financialDraftRevisions', {
  intent: { ...choice('create', 'revise', 'journal'), default: 'create' },
  parentId: ref, publishedId: ref,
  draftId: immutableId, kind: choice('FI', 'FIF', 'CA', 'VR'), subjectId: ref,
  baseRevision: { ...integer, required() { return this.subjectId != null; } },
  draftRevision: { ...integer, min: 1, required: true },
  fields: { type: draftFields, required: true },
  supersedesId: {
    type: ref,
    required() { return this.draftRevision > 1; },
    validate(value) { return value == null || (this.draftRevision > 1 && !value.equals(this._id)); },
  },
});
draft.index({ organizationId: 1, createdBy: 1, draftId: 1, draftRevision: 1 }, { unique: true });

// Only published investigation/finding facts. Never serialize an arbitrary body.
const publishedFacts = new Schema({
  ownerId: id, reviewOn: day, title: text(200), description: text(4000), category: text(100),
  priority: text(), reviewFrom: day, reviewThrough: day, status: text(), nextAction: text(),
  discoveryDate: day, discoveredBy: ref, sourceKind: text(100), direction: text(),
  estimateCents: { ...cents, default: undefined }, currency: text(), confidence: text(),
  explanation: text(4000), calculation: text(4000), justification: text(4000),
  cause: text(), prevention: text(2000), state: text(),
  relatedFindingEdges: { type: [findingEdge], default: undefined },
}, embedded);
const audit = record('financialAuditEvents', {
  publishedFacts,
  subject: { type: new Schema({ kind: choice('FI', 'FIF', 'CA', 'VR', 'draft'), recordId: id }, embedded),
    required: true },
  command: text(100, true), recordedAt: timestamp, reason: text(),
  priorRevision: integer, resultingRevision: {
    ...integer, required: true,
    validate(value) { return value === (this.priorRevision ?? -1) + 1; },
  },
  requestId: text(100, true), payloadFingerprint: text(128, true), outcomeRef: id,
});
audit.index({ organizationId: 1, createdBy: 1, requestId: 1 }, { unique: true });
audit.index({ organizationId: 1, 'subject.recordId': 1, resultingRevision: 1 }, { unique: true });

// Corrections are new revisions, never edits to the historical document.
for (const schema of [snapshot, journal, draft, audit]) {
  schema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace',
    'deleteOne', 'deleteMany', 'findOneAndDelete', 'bulkWrite'], function () {
    throw new Error('Financial history is append-only');
  });
  schema.pre('deleteOne', { document: true, query: false }, function () {
    throw new Error('Financial history is append-only');
  });
  schema.pre('save', function () {
    if (!this.isNew) throw new Error('Financial history is append-only');
  });
}

// One conditional counter per source slice and per originating finding.
// The built-in _id index serializes competing first reservations.
const capacity = new Schema({
  _id: { type: String, required: true }, organizationId: immutableId, facilityId: immutableId,
  usedCents: { ...integer, required: true }, limitCents: { ...integer, required: true },
  originFindingId: immutableId,
}, { collection: 'financialPromotionCapacity', strict: 'throw', optimisticConcurrency: true, versionKey: 'revision',
  autoCreate: false, autoIndex: false, bufferCommands: false });
capacity.index({ organizationId: 1, facilityId: 1, originFindingId: 1, usedCents: -1 });

const schemas = {
  FinancialPromotionCapacity: capacity,
  FinancialInvestigation: investigation, FinancialFinding: finding, FinancialCase: preliminaryCase,
  FinancialSourceSnapshot: snapshot, FinancialJournalEntry: journal,
  FinancialDraftRevision: draft, FinancialAuditEvent: audit,
};

// Explicit binding only. Importing this module opens no connection or collection.
export function financialModels(connection) {
  return Object.fromEntries(Object.entries(schemas).map(([name, schema]) =>
    [name, connection.models[name] || connection.model(name, schema)]));
}
