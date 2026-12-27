import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import { financialModels } from '../../models/financial/records.js';
import { financialNumberAllocator } from '../../models/financial/numbering.js';
import { authorize, check, identifier } from './access.js';
import { canonical, financialCommand } from './audit.js';
import { exactScope, financialReads } from './records.js';
import { only } from './investigations.js';
import { stored } from './sources.js';
import { sourceResolver } from './sourceResolver.js';

const digest = data => createHash('sha256').update(canonical(data)).digest('hex');
const positive = n => Number.isSafeInteger(n) && n > 0;
const kind = side => side === 'customer' ? 'CA' : 'VR';

function validate(p) {
  only(p, ['investigationId', 'parentRevision', 'side', 'vendorId', 'reason', 'lines']);
  identifier(p.investigationId);
  check(Number.isSafeInteger(p.parentRevision) && p.parentRevision >= 0);
  check(['customer', 'vendor'].includes(p.side));
  if (p.side === 'vendor') identifier(p.vendorId);
  else check(p.vendorId === undefined);
  check(typeof p.reason === 'string' && p.reason.trim() && p.reason.length <= 500);
  check(Array.isArray(p.lines) && p.lines.length && p.lines.length <= 100);
  for (const line of p.lines) {
    only(line, ['amountCents', 'month', 'origin', 'support', 'explanation']);
    check(line.amountCents === null || positive(line.amountCents));
    check(typeof line.explanation === 'string' && line.explanation.trim() && line.explanation.length <= 200);
    if (line.month !== undefined) check(typeof line.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(line.month));
    check(Array.isArray(line.support ?? []) && (line.support?.length ?? 0) <= 20);
    const seen = new Set();
    for (const ref of [line.origin, ...(line.support ?? [])]) {
      only(ref, ['findingId', 'findingRevision', 'snapshotId']);
      identifier(ref.findingId);
      check(Number.isSafeInteger(ref.findingRevision) && ref.findingRevision >= 0);
      const id = identifier(ref.snapshotId);
      check(!seen.has(id));
      seen.add(id);
    }
  }
}

async function vendor(req, id, site) {
  let response;
  try {
    response = await req.core.get('/vendors/' + identifier(id), {
      headers: { 'x-facility-id': site }, timeout: 4000, maxRedirects: 0,
    });
  } catch (error) { response = error.response; }
  check(![401, 403, 404].includes(response?.status), 404);
  check(response?.status === 200, 503);
  check(response.data?._id === id, 404);
}

// Use a single stable charge identity even if a finding, contract assignment,
// display label or revision changes. Evidence-only sources never set capacity.
function slice(source, line, side, estimate) {
  const { sourceType, sourceId, allowedFacts: facts, effectiveFrom, effectiveThrough } = source;
  const base = { component: sourceType, serviceFrom: effectiveFrom, serviceThrough: effectiveThrough };
  if (sourceType !== 'schedule') check(line.month === undefined);
  if (sourceType === 'manual') {
    check(line.amountCents === null);
    return { ...base, identity: ['manual', sourceId], limit: 0 };
  }
  check(!source.reviewRequired && positive(line.amountCents), 409);
  switch (sourceType) {
    case 'invoice':
      check(side === 'customer' && positive(facts.amountCents), 409);
      return { ...base, component: facts.component, limit: facts.amountCents,
        identity: ['invoice', String(facts.originalDocumentId), String(facts.lineId)] };
    case 'schedule': {
      const month = line.month;
      check(side === 'customer' && facts.status === 'billable' && month && month >= facts.fromMonth &&
        (facts.untilMonth === null || month < facts.untilMonth), 409);
      const end = new Date(month + '-01');
      end.setUTCMonth(end.getUTCMonth() + 1, 0);
      return { component: 'recurring', serviceFrom: month + '-01', serviceThrough: end.toISOString().slice(0, 10),
        identity: ['schedule', String(facts.contractId), String(facts.assetId), month], limit: line.amountCents };
    }
    case 'workOrder':
      return { ...base, identity: ['workOrder', sourceId], limit: estimate };
    default: check(false, 409);
  }
}

export function promotions(connection, flags) {
  const { FinancialInvestigation: Parent, FinancialFinding: Finding, FinancialSourceSnapshot: Snapshot,
    FinancialCase: Case, FinancialPromotionCapacity: Capacity } = financialModels(connection);
  const allocate = financialNumberAllocator(connection);
  const resolve = sourceResolver(connection);
  const reads = financialReads(connection, flags);

  async function plan(req, ctx, p, session = null, replay = false) {
    const { selected: site, organizationId: org, actor } = ctx;
    const scope = exactScope(org, [site]);
    const parentQuery = { ...scope, _id: p.investigationId };
    // Serialize graph reads with sibling edge edits as well as closeout.
    const parent = session && !replay ? await Parent.findOneAndUpdate(parentQuery,
      { $inc: { findingSequence: 1 } }, { session, timestamps: false }).lean() :
      await Parent.findOne(parentQuery).session(session).lean();
    check(parent, 404);
    if (!replay) check(parent.status !== 'explained' && parent.revision === p.parentRevision, 409);
    if (p.side === 'vendor') await vendor(req, p.vendorId, site);
    const findings = new Map(), evidence = new Map(), balances = new Map();
    const contracts = new Set(), orders = new Set(), parties = new Set();
    const lines = [], slices = [], seen = new Set();
    let totalCents = 0;

    async function cite(ref) {
      const fid = identifier(ref.findingId), sid = identifier(ref.snapshotId);
      if (!findings.has(fid)) {
        const query = { ...scope, facilityId: site, investigationId: parent._id, _id: fid };
        // Contend with concurrent revisions, source additions and resolutions.
        const finding = session && !replay ? await Finding.findOneAndUpdate(query,
          { $inc: { promotionSequence: 1 } }, { session, timestamps: false }).lean() :
          await Finding.findOne(query).session(session).lean();
        check(finding, 404);
        findings.set(fid, finding);
      }
      const finding = findings.get(fid);
      check(finding.sourceRefs.some(id => String(id) === sid), 404);
      if (!replay) check(finding.revision === ref.findingRevision && finding.state === 'open', 409);
      if (!evidence.has(sid)) {
        const snap = await Snapshot.findOne({ ...scope, _id: sid, facilityId: site, findingId: fid })
          .session(session).lean();
        check(snap, 404);
        const source = await resolve(req, site, stored(snap), session);
        if (!replay) {
          check(source.revisionAtRead === snap.revisionAtRead, 409);
          check(!await Snapshot.exists({ ...scope, findingId: fid, predecessorId: sid }).session(session), 409);
        }
        evidence.set(sid, source);
      }
      return { finding, source: evidence.get(sid) };
    }

    async function balance(identity, limit, fid) {
      const key = digest([org, site, ...identity]);
      if (!balances.has(key)) {
        const saved = await Capacity.findById(key).session(session).lean();
        const used = saved?.usedCents ?? 0;
        check(Number.isSafeInteger(used) && used >= 0 && used <= limit, 409);
        balances.set(key, { key, limit, used, before: used, priorLimit: saved?.limitCents, fid,
          differentOrigin: !!saved && String(saved.originFindingId) !== fid });
      }
      return balances.get(key);
    }

    for (const line of p.lines) {
      const { finding, source } = await cite(line.origin);
      for (const ref of line.support ?? []) await cite(ref);
      if (replay) continue;
      const fid = String(finding._id);
      const provisional = source.sourceType === 'manual';
      check(finding.direction === p.side && (provisional || positive(finding.estimateCents)), 409);
      const portion = slice(source, line, p.side, finding.estimateCents);
      const facts = source.allowedFacts;
      if (facts.contractId) contracts.add(String(facts.contractId));
      if (facts.workOrderId) orders.add(String(facts.workOrderId));
      const bucket = await balance(['source', p.side, ...portion.identity], portion.limit, fid);
      check(!seen.has(bucket.key), 409);
      seen.add(bucket.key);
      const budget = provisional ? null : await balance(['finding', fid], finding.estimateCents, fid);
      // Only leaves can be priced. A finding pointing to its parent as an
      // explanation is a leaf unless it has explanations of its own.
      const ambiguous = finding.relatedFindingEdges.some(edge => edge.relationship !== 'explains') ||
        await Finding.exists({ ...scope, investigationId: parent._id, state: 'open',
          'relatedFindingEdges.findingId': finding._id }).session(session);
      const units = line.amountCents ?? 0;
      const exhausted = provisional ? bucket.priorLimit !== undefined : bucket.used === bucket.limit;
      const conflict = exhausted ? 'reserved' :
        ambiguous || bucket.differentOrigin || (bucket.priorLimit !== undefined && bucket.priorLimit !== bucket.limit) ||
        units > bucket.limit - bucket.used || (budget && units > budget.limit - budget.used) ? 'review' : null;
      slices.push({ findingId: fid, month: line.month ?? null, amountCents: line.amountCents,
        availableCents: provisional ? null : bucket.limit - bucket.used,
        offsetCents: provisional ? null : bucket.used,
        status: conflict ?? (provisional ? 'unresolved' : 'eligible') });
      if (conflict) continue;
      const { component, serviceFrom, serviceThrough } = portion;
      lines.push({ sourcePortionId: new Types.ObjectId(), component, serviceFrom, serviceThrough,
        capacityKey: bucket.key, offsetCents: bucket.used, eligibility: provisional ? 'unresolved' : 'eligible',
        amountCents: line.amountCents, explanation: line.explanation,
        contributions: [line.origin, ...(line.support ?? [])].map((ref, i) =>
          ({ ...ref, relationship: i ? 'support' : 'origin', coveredPortion: line.explanation })) });
      bucket.used += units;
      bucket.reserve = true;
      if (budget) budget.used += units;
      totalCents += line.amountCents ?? 0;
      check(Number.isSafeInteger(totalCents));
    }
    if (replay) return;
    check(contracts.size <= 1 && orders.size <= 1);
    for (const contractId of contracts) {
      const contract = await connection.models.Contract.findOne({ _id: contractId, facilityId: site })
        .select('linkedCustomer').session(session).lean();
      check(contract, 404);
      parties.add(String(contract.linkedCustomer ?? site));
    }
    const counterpartyRef = p.vendorId ?? [...parties][0] ?? site;
    const residuals = [];
    for (const fid of new Set(slices.map(s => s.findingId))) {
      const amount = findings.get(fid).estimateCents;
      const used = balances.get(digest([org, site, 'finding', fid]))?.used ?? 0;
      residuals.push({ findingId: fid, unpromotedCents: amount == null ? null : amount - used });
    }
    const preview = { side: p.side, counterpartyRef, slices, residuals, totalCents, confirmable: lines.length > 0 };
    const previewId = digest([actor, org, site, p, preview, [...evidence.values()].map(s => s.revisionAtRead)]);
    return { preview: { ...preview, previewId }, balances, lines, counterpartyRef,
      contractId: [...contracts][0], workOrderId: [...orders][0] };
  }

  function submit(prefix) {
    return financialCommand(connection, flags, {
      kind: prefix, command: prefix + '.promote',
      verifyReplay: (req, site, payload, session) => authorize(req, flags, true)
        .then(ctx => plan(req, ctx, payload.proposal, session, true)),
      async build({ req, payload, organizationId, scopeFacilityIds, session, actor, createdAt }) {
        const [facilityId] = scopeFacilityIds;
        const ctx = { actor, organizationId, selected: facilityId };
        const { proposal: p, previewId } = payload;
        const result = await plan(req, ctx, p, session);
        check(result.preview.confirmable && previewId === result.preview.previewId, 409);
        for (const item of result.balances.values()) {
          if (item.before === item.used && !item.reserve) continue;
          const filter = { _id: item.key, usedCents: item.before, organizationId, facilityId,
            originFindingId: item.fid };
          const write = await Capacity.updateOne(filter,
            { $set: { usedCents: item.used, limitCents: item.limit } },
            { session, upsert: item.priorLimit === undefined, runValidators: true });
          check(write.matchedCount + write.upsertedCount === 1, 409);
        }
        return { facilityId, investigationId: p.investigationId, side: p.side, reason: p.reason,
          ownerId: actor, lines: result.lines, counterpartyRef: result.counterpartyRef,
          contractId: result.contractId, workOrderId: result.workOrderId,
          number: await allocate({ organizationId, prefix, createdAt }) };
      },
    });
  }
  const commands = { CA: submit('CA'), VR: submit('VR') };

  // Join origins only within the exact case, parent, organization and site.
  // A supporting citation must never stand in for the charge being reviewed.
  async function caseOrigins(req, id, lineId) {
    const ctx = await authorize(req, flags);
    const scope = exactScope(ctx.organizationId, [ctx.selected]);
    const site = { ...scope, facilityId: ctx.selected };
    const row = await Case.findOne({ ...site, _id: identifier(id) })
      .select('number side state revision reason ownerId lines investigationId').lean();
    check(row && await Parent.exists({ ...scope, _id: row.investigationId }), 404);
    const origins = new Map();
    for (const line of row.lines) {
      const refs = line.contributions.filter(ref => ref.relationship === 'origin');
      if (refs.length === 1 && (!lineId || String(line._id) === lineId)) origins.set(String(line._id), refs[0]);
    }
    const findings = await Finding.find({ ...site, investigationId: row.investigationId,
      _id: { $in: [...origins.values()].map(ref => ref.findingId) } })
      .select('number revision sourceRefs').lean();
    const byId = new Map(findings.map(f => [String(f._id), f]));
    function lookup(key) {
      const ref = origins.get(key);
      const finding = ref && byId.get(String(ref.findingId));
      if (finding && finding.revision >= ref.findingRevision) return { ref, finding };
    }
    return { row, lookup, site };
  }

  return {
    async snapshot(req, id, lineId) {
      const key = identifier(lineId);
      const { lookup, site } = await caseOrigins(req, id, key);
      const origin = lookup(key);
      check(origin, 404);
      const { ref, finding } = origin;
      check(finding.sourceRefs.some(value => value.equals(ref.snapshotId)), 404);
      const item = await Snapshot.findOne({ ...site, _id: ref.snapshotId, findingId: finding._id,
        findingRevision: { $lte: ref.findingRevision } }).lean();
      check(item, 404);
      // Always recheck the live source before returning historical facts.
      const current = await resolve(req, site.facilityId, stored(item));
      const replaced = await Snapshot.exists({ ...site, findingId: finding._id, predecessorId: item._id });
      const changed = current.revisionAtRead !== item.revisionAtRead;
      return { sourceType: item.sourceType, capturedAt: item.capturedAt, allowedFacts: item.allowedFacts,
        effectiveFrom: item.effectiveFrom, effectiveThrough: item.effectiveThrough,
        status: replaced ? 'replaced' : changed ? 'changed' : 'current',
        currentFacts: changed ? current.allowedFacts : undefined };
    },
    async preview(req, p) {
      const ctx = await authorize(req, flags, true);
      check(flags.cases === true && flags.promotions === true, 403);
      validate(p);
      return (await plan(req, ctx, p)).preview;
    },
    async confirm(req, input) {
      only(input, ['requestId', 'proposal', 'previewId']);
      validate(input.proposal);
      const { proposal, previewId, requestId } = input;
      check(typeof previewId === 'string' && /^[a-f0-9]{64}$/.test(previewId));
      return commands[kind(proposal.side)](req, { requestId, expectedRevision: null,
        payload: { proposal, previewId }, reason: proposal.reason });
    },
    async list(req) {
      only(req.query, ['side', 'investigationId', 'after', 'search']);
      const { side, ...options } = req.query;
      check(['customer', 'vendor'].includes(side));
      return reads.list(req, kind(side), options);
    },
    async summary(req, id) {
      const ctx = await authorize(req, flags);
      const scope = exactScope(ctx.organizationId, [ctx.selected]);
      const investigationId = identifier(id);
      check(await Parent.exists({ ...scope, _id: investigationId }), 404);
      // Never sum the estimate, citations or header alongside the case line.
      const totals = { customerCents: 0, vendorCents: 0, unresolvedLines: 0, currency: 'USD' };
      const rows = Case.find({ ...scope, facilityId: ctx.selected, investigationId, state: 'preliminary' })
        .select('side lines.eligibility lines.amountCents lines.currency').lean();
      for await (const row of rows) {
        check(['customer', 'vendor'].includes(row.side), 409);
        const key = row.side + 'Cents';
        for (const line of row.lines) {
          if (line.eligibility === 'unresolved') totals.unresolvedLines++;
          if (line.eligibility !== 'eligible') continue;
          check(line.currency === 'USD' && positive(line.amountCents), 409);
          totals[key] += line.amountCents;
          check(Number.isSafeInteger(totals[key]), 409);
        }
      }
      return totals;
    },
    async detail(req, id, history = false) {
      const { row, lookup } = await caseOrigins(req, id);
      if (history) return reads.history(req, kind(row.side), id);
      delete row.investigationId;
      row.lines = row.lines.map(({ _id, component, serviceFrom, serviceThrough, eligibility, amountCents,
        currency, explanation, contributions }) => {
        const link = lookup(String(_id));
        const origin = link && { id: link.finding._id, number: link.finding.number, revision: link.ref.findingRevision };
        return { _id, component, serviceFrom, serviceThrough, eligibility, amountCents, currency,
          explanation, citationCount: contributions.length, origin };
      });
      return row;
    },
  };
}
