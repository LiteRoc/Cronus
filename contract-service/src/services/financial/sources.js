import { financialModels } from '../../models/financial/records.js';
import { authorize, check, FinancialError, identifier } from './access.js';
import { financialCommand } from './audit.js';
import { exactScope } from './records.js';
import { only } from './investigations.js';
import { sourceResolver } from './sourceResolver.js';

const selectors = {
  invoice: ['documentId', 'lineId'], credit: ['documentId', 'lineId'],
  schedule: ['assetId', 'fromMonth'], agreement: ['vendorLinkId'], amendment: ['amendmentId'],
  coverage: ['requestId', 'issue'], reconciliation: ['serviceMonth'],
  workOrder: [], asset: [], manual: ['reference'],
};

function normalize(source) {
  only(source, ['sourceType', 'sourceId', 'locator']);
  const { sourceType, sourceId, locator = {} } = source;
  check(typeof sourceType === 'string' && Object.hasOwn(selectors, sourceType));
  const keys = selectors[sourceType];
  only(locator, keys);
  const normalized = {};
  for (const key of keys) {
    const value = locator[key];
    if (key === 'vendorLinkId' && value === undefined) continue;
    check(typeof value === 'string' && value.trim() && value.trim() === value && value.length <= 200);
    if (key.endsWith('Month')) check(/^\d{4}-(0[1-9]|1[0-2])$/.test(value));
    if (key === 'requestId') check(value.length <= 100);
    normalized[key] = key.endsWith('Id') && key !== 'requestId' ? identifier(value) : value;
  }
  // Manual references are labels, never client-selected database keys.
  if (sourceType === 'manual') check(sourceId === undefined || sourceId === normalized.reference);
  return { sourceType, sourceId: sourceType === 'manual' ? normalized.reference : identifier(sourceId),
    locator: normalized };
}

export function stored(row) {
  const locator = {};
  for (const [key, value] of Object.entries(row.locator ?? {})) locator[key] = String(value);
  return normalize({ sourceType: row.sourceType, sourceId: row.sourceId, locator });
}

export function findingSources(connection, flags) {
  const { FinancialFinding: Finding, FinancialInvestigation: Parent,
    FinancialSourceSnapshot: Snapshot } = financialModels(connection);
  const resolve = sourceResolver(connection);

  async function finding(req, id, write) {
    const ctx = await authorize(req, flags, write);
    const scope = exactScope(ctx.organizationId, [ctx.selected]);
    const row = await Finding.findOne({ ...scope, facilityId: ctx.selected, _id: identifier(id) })
      .select('investigationId sourceRefs revision state').lean();
    check(row, 404);
    const parent = await Parent.findOne({ ...scope, _id: row.investigationId }).select('status').lean();
    check(parent, 404);
    if (write) check(row.state === 'open' && parent.status !== 'explained', 409);
    return { row, scope, facilityId: ctx.selected };
  }

  function history(row, scope, session = null) {
    return Snapshot.find({ ...scope, findingId: row._id, _id: { $in: row.sourceRefs } })
      .sort({ findingRevision: 1 }).session(session).lean();
  }

  const attach = financialCommand(connection, flags, {
    kind: 'FIF', command: 'FIF.source.link',
    async verifyReplay(req, facilityId, payload, session) {
      // The receipt remains valid across price changes, never across lost visibility.
      await resolve(req, facilityId, normalize(payload.source), session);
    },
    async build({ req, current, actor, organizationId, scopeFacilityIds, payload, session }) {
      const [facilityId] = scopeFacilityIds;
      const scope = exactScope(organizationId, scopeFacilityIds);
      check(current.state === 'open' && String(current.facilityId) === facilityId, 409);
      const parent = await Parent.findOne({ ...scope, _id: current.investigationId })
        .select('status').session(session).lean();
      check(parent, 404);
      check(parent.status !== 'explained', 409);
      const source = normalize(payload.source);
      const prior = await history(current, scope, session);
      check(prior.length === current.sourceRefs.length, 409);
      const previous = prior.findLast(row => JSON.stringify(stored(row)) === JSON.stringify(source));
      const fresh = await resolve(req, facilityId, source, session);
      check(fresh.revisionAtRead === payload.revisionAtRead &&
        previous?.revisionAtRead !== fresh.revisionAtRead, 409);
      const snapshot = new Snapshot({ ...fresh, organizationId, facilityId, scopeFacilityIds,
        createdBy: actor, findingId: current._id, findingRevision: current.revision + 1,
        predecessorId: previous?._id });
      await snapshot.save({ session });
      return { sourceRefs: [...current.sourceRefs, snapshot._id] };
    },
  });

  return {
    async options(req, body) {
      const { selected: facilityId } = await authorize(req, flags, true);
      only(body, ['contractId', 'sourceType']);
      const { Contract, CustomerBillingDocument, EquipmentBillingSchedule, CoverageLedger } = connection.models;
      if (!body.contractId) {
        const rows = await Contract.find({ facilityId }).select('contractNumber name').sort({ contractNumber: 1 }).lean();
        return rows.map(row => ({ id: row._id, label: [row.contractNumber, row.name].filter(Boolean).join(' · ') }));
      }
      const contractId = identifier(body.contractId);
      const type = body.sourceType;
      const contract = await Contract.findOne({ facilityId, _id: contractId })
        .select('contractNumber amendments._id amendments.amendmentNumber vendorLinks._id vendorLinks.agreementNumber vendorLinks.nameSnapshot').lean();
      check(contract, 404);
      const option = (sourceId, locator, label) => ({ sourceId, locator, label });
      if (type === 'invoice' || type === 'credit') {
        const groups = await CustomerBillingDocument.find({ facilityId, contractId })
          .select('documents._id documents.kind documents.status documents.data.documentNumber documents.data.lines._id documents.data.lines.category documents.data.lines.amountCents').lean();
        return groups.flatMap(g => g.documents.filter(d => d.kind === type).flatMap(d =>
          d.data.lines.map((line, i) => option(g._id, { documentId: d._id, lineId: line._id },
            [d.data.documentNumber, d.status, 'Line ' + (i + 1), line.category, '$' + (line.amountCents / 100).toFixed(2)].join(' · ')))));
      }
      if (type === 'agreement') return [option(contractId, {}, contract.contractNumber),
        ...(contract.vendorLinks ?? []).map(v => option(contractId, { vendorLinkId: v._id },
          [v.nameSnapshot, v.agreementNumber].filter(Boolean).join(' · ') || String(v._id)))];
      if (type === 'amendment') return (contract.amendments ?? []).map(a =>
        option(contractId, { amendmentId: a._id }, 'Amendment ' + a.amendmentNumber));
      if (type === 'schedule') {
        const row = await EquipmentBillingSchedule.findOne({ facilityId, contractId }).select({ revisions: { $slice: -1 } }).lean();
        return (row?.revisions.at(-1)?.items ?? []).map(item => option(row._id,
          { assetId: item.assetId, fromMonth: item.from }, [item.assetId, item.from, item.state].join(' · ')));
      }
      check(type === 'coverage');
      const ledger = await CoverageLedger.findOne({ _id: contractId, facilityId }).lean();
      return (ledger?.events ?? []).filter(e => e.requestId).flatMap(e => e.items.map(item =>
        option(contractId, { requestId: e.requestId, issue: item.issue },
          [item.kind, item.from, item.through, e.status, item.assetId].join(' · '))));
    },
    async preview(req, id, body) {
      const { row, facilityId } = await finding(req, id, true);
      const source = normalize(body);
      const result = await resolve(req, facilityId, source);
      return { ...result, expectedRevision: row.revision };
    },
    async link(req, id, body) {
      only(body, ['source', 'revisionAtRead', 'expectedRevision', 'requestId', 'reason']);
      check(typeof body.revisionAtRead === 'string' && /^[a-f0-9]{64}$/.test(body.revisionAtRead));
      check(typeof body.reason === 'string' && body.reason.trim());
      return attach(req, { id: identifier(id), requestId: body.requestId, reason: body.reason,
        expectedRevision: body.expectedRevision,
        payload: { source: normalize(body.source), revisionAtRead: body.revisionAtRead } });
    },
    async list(req, id) {
      const { row, scope, facilityId } = await finding(req, id, false);
      const results = [];
      const rows = await history(row, scope);
      const replaced = new Set(rows.map(item => String(item.predecessorId)));
      for (const item of rows) {
        try {
          const current = await resolve(req, facilityId, stored(item));
          const status = replaced.has(String(item._id)) ? 'replaced' :
            current.revisionAtRead === item.revisionAtRead ? 'current' : 'changed';
          const { _id, sourceType, sourceId, capturedAt, allowedFacts, childIds, effectiveFrom,
            effectiveThrough, findingRevision, predecessorId, reviewRequired, revisionAtRead } = item;
          results.push({ _id, sourceType, sourceId, capturedAt, allowedFacts, childIds, effectiveFrom,
            effectiveThrough, findingRevision, predecessorId, reviewRequired, revisionAtRead, status,
            locator: stored(item).locator,
            currentFacts: status === 'changed' ? current.allowedFacts : undefined });
        } catch (error) {
          if (!(error instanceof FinancialError) || ![404, 409].includes(error.status)) throw error;
          // A missing object and a visibility denial may be indistinguishable.
          results.push({ status: 'unavailable' });
        }
      }
      return results;
    },
  };
}
