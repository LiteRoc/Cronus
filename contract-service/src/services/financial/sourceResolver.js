import { createHash } from 'node:crypto';
import Contract from '../../models/Contract.js';
import Billing from '../../models/CustomerBillingDocument.js';
import Schedule from '../../models/EquipmentBillingSchedule.js';
import Ledger from '../../models/CoverageLedger.js';
import { billingGroups, billingSnapshot } from '../billingSnapshot.js';
import { monthlyReconciliation } from '../monthlyReconciliation.js';
import { reportPeriod } from '../sigmaReportService.js';
import { check } from './access.js';

const day = value => value == null ? undefined : new Date(value).toISOString().slice(0, 10);
const byId = (rows, id) => rows?.find(row => String(row._id) === id);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

// Do not invent a rounding policy for legacy dollar amounts with fractional cents.
function exactCents(value) {
  if (!Number.isFinite(value)) return undefined;
  const cents = Math.round(value * 100);
  return Number.isSafeInteger(cents) && cents / 100 === value ? cents : undefined;
}

async function operational(req, facilityId, type, id) {
  const path = type === 'asset' ? '/assets/' : '/workorders/';
  let response;
  try {
    response = await req.core.get(path + id, {
      headers: { 'x-facility-id': facilityId }, timeout: 4000, maxRedirects: 0,
    });
  } catch (error) {
    response = error.response;
  }
  check(![401, 403, 404].includes(response?.status), 404);
  check(response?.status === 200, 503);
  const row = response.data;
  check(row?._id === id && row.facilityId === facilityId && !row.deletedAt, 404);
  check(typeof row.updatedAt === 'string' && Number.isFinite(Date.parse(row.updatedAt)), 409);
  const facts = { sourceVersion: row.updatedAt, status: row.status };
  if (type === 'asset') return { ...facts, assetId: id, reference: String(row.ctrlNumber ?? id) };
  // Populated work order relationships do not grant access to their targets.
  return { ...facts, workOrderId: id, reference: String(row.workOrderNumber ?? id) };
}

async function comparison(req, models, contract, serviceMonth, session) {
  check(contract.type === 'customer' &&
    ['active', 'expired', 'terminated', 'superseded'].includes(contract.status), 409);
  const scope = { facilityId: contract.facilityId, contractId: contract._id };
  const groups = await billingGroups(scope, models.billing).session(session);
  const schedule = await models.schedule.findOne(scope).session(session).lean();
  const prior = schedule?.revisions.at(-1);
  const first = serviceMonth + '-01';
  const end = new Date(first);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const period = reportPeriod(first, day(end));
  const core = { post: (path, body, config) => req.core.post(path, body,
    { ...config, maxRedirects: 0, headers: { 'x-facility-id': String(scope.facilityId) } }) };
  let snapshot;
  try {
    snapshot = await billingSnapshot({ contract, scope, prior, groups, core });
  } catch (error) {
    check(![401, 403, 404].includes(error.response?.status) && error.status !== 409, 404);
    throw error;
  }
  const [row] = monthlyReconciliation({ contract, groups, period, snapshot, generatedAt: new Date() }).months;
  check(row?.month === serviceMonth, 409);
  return { contractId: contract._id, serviceMonth, scheduleRevisionId: prior?._id,
    contributors: [contract, ...groups, ...(schedule ? [schedule] : [])].map(item =>
      ({ recordId: item._id, version: String(item.__v ?? 0) })),
    sourceVersion: hash([snapshot.inventoryKey, snapshot.fingerprint, row.blockers]),
    actualCents: row.actualCents, expectedCents: row.expectedCents, amountCents: row.varianceCents,
    status: row.varianceCents == null ? 'review' : 'comparable' };
}

function billingLine(group, type, locator) {
  const doc = byId(group.documents, locator.documentId);
  check(doc?.kind === type, 404);
  const line = byId(doc.data.lines, locator.lineId);
  check(line, 404);
  check(group.currency === 'USD' && Number.isSafeInteger(line.amountCents), 409);
  const origin = line.originalLineId && group.documents.find(d =>
    d.kind === 'invoice' && byId(d.data.lines, String(line.originalLineId)));
  const chain = [];
  let cursor = doc;
  while (cursor) {
    check(!chain.includes(String(cursor._id)), 409);
    chain.push(String(cursor._id));
    if (!cursor.supersedes) break;
    cursor = byId(group.documents, String(cursor.supersedes));
    check(cursor?.kind === type, 409);
  }
  const facts = { contractId: group.contractId, documentNumber: doc.data.documentNumber,
    documentId: doc._id, lineId: line._id, originalLineId: line.originalLineId,
    originalDocumentId: origin?._id ?? (type === 'invoice' ? chain.at(-1) : undefined),
    supersedes: doc.supersedes, component: line.category, amountCents: line.amountCents,
    status: doc.status, sourceVersion: String(group.__v) };
  return { facts, from: line.periodStart ?? doc.data.periodStart, through: line.periodEnd ?? doc.data.periodEnd,
    childIds: [...chain, line._id], review: doc.status !== 'verified' ||
      (type === 'credit' && !origin) || (type === 'invoice' && chain.length > 1) };
}

export function sourceResolver(connection) {
  function bind(model) {
    return connection.models[model.modelName] ?? connection.model(model.modelName, model.schema,
      model.collection.name, { autoCreate: false, autoIndex: false });
  }
  const models = { billing: bind(Billing), schedule: bind(Schedule), ledger: bind(Ledger), contract: bind(Contract) };

  return async function resolve(req, facilityId, source, session = null) {
    const { sourceType: type, sourceId: id, locator: loc } = source;
    const load = async Model => {
      const row = await Model.findOne({ _id: id, facilityId }).session(session).lean();
      check(row, 404);
      return row;
    };
    let facts, from, through, review = false, childIds = [], service = 'contract';
    if (type === 'manual') {
      service = 'manual';
      facts = { reference: loc.reference };
      review = true;
    } else if (type === 'asset' || type === 'workOrder') {
      service = 'core';
      facts = await operational(req, facilityId, type, id);
    } else if (type === 'invoice' || type === 'credit') {
      ({ facts, from, through, childIds, review } = billingLine(await load(models.billing), type, loc));
    } else if (type === 'schedule') {
      const schedule = await load(models.schedule);
      const revision = schedule.revisions.at(-1);
      const items = revision?.items.filter(item => String(item.assetId) === loc.assetId && item.from === loc.fromMonth);
      check(items?.length === 1, 404);
      const [item] = items;
      childIds = [revision._id, item.assetId];
      facts = { contractId: schedule.contractId, assetId: item.assetId, fromMonth: item.from,
        untilMonth: item.until, component: 'annual', amountCents: item.annualCents, status: item.state,
        scheduleRevisionId: revision._id, sourceVersion: String(schedule.__v) };
      review = item.until === undefined;
    } else if (type === 'coverage') {
      const ledger = await load(models.ledger);
      const event = ledger.events.find(e => e.requestId === loc.requestId);
      const matches = event?.items.filter(item => item.issue === loc.issue);
      check(matches?.length === 1, 404);
      const [item] = matches;
      facts = { contractId: ledger._id, requestId: event.requestId, issue: item.issue,
        issueType: item.kind, assetId: item.assetId, status: event.status, sourceVersion: String(ledger.version) };
      from = item.from;
      through = item.through;
    } else {
      const contract = await load(models.contract);
      if (type === 'reconciliation') {
        facts = await comparison(req, models, contract, loc.serviceMonth, session);
        review = facts.status === 'review';
      } else {
        const item = type === 'amendment' ? byId(contract.amendments, loc.amendmentId) :
          loc.vendorLinkId ? byId(contract.vendorLinks, loc.vendorLinkId) : contract;
        check(item, 404);
        if (item !== contract) childIds = [item._id];
        const amountCents = exactCents(type === 'amendment' ? item.totalDelta :
          loc.vendorLinkId ? item.annualCost : contract.totalValue);
        facts = { contractId: contract._id, documentNumber: item.agreementNumber ?? contract.contractNumber,
          amendmentId: loc.amendmentId, vendorLinkId: loc.vendorLinkId, status: item.status ?? contract.status,
          amountCents, component: type === 'amendment' ? item.changeType : 'annual base' };
        from = item.date ?? item.startDate;
        through = item.endDate;
        review = !!item.datesUnverified || amountCents === undefined || !!item.termChanges?.length ||
          (type === 'amendment' && (item.status !== 'applied' || !!item.excludeFromFinancials));
        facts.sourceVersion = hash([contract.__v, item.totalDelta, item.annualCost, item.totalValue,
          item.termChanges, item.items, item.coveredAssetIds, item.excludeFromFinancials]);
      }
    }
    const result = { sourceType: type, sourceId: id, locator: loc, service, allowedFacts: facts, childIds,
      effectiveFrom: day(from), effectiveThrough: from ? day(through) : undefined, reviewRequired: review };
    return { ...result, revisionAtRead: hash(result) };
  };
}
