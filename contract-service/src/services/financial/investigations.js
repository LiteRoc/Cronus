import { financialModels } from '../../models/financial/records.js';
import { financialNumberAllocator } from '../../models/financial/numbering.js';
import { authorize, check, identifier } from './access.js';
import { financialCommand } from './audit.js';
import { exactScope, subject } from './records.js';

export const editable = {
  FI: ['title', 'description', 'category', 'priority', 'reviewFrom', 'reviewThrough', 'nextAction', 'reviewOn'],
  FIF: ['discoveryDate', 'sourceKind', 'direction', 'estimateCents', 'confidence', 'explanation',
    'calculation', 'justification', 'cause', 'prevention', 'reviewOn', 'relatedFindingEdges'],
};
const facts = {
  FI: [...editable.FI, 'ownerId', 'status'],
  FIF: [...editable.FIF, 'ownerId', 'state', 'discoveredBy', 'currency'],
};

export function only(obj, keys) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(key => keys.includes(key)));
}

export function validateFields(kind, fields, creating) {
  only(fields, creating ? editable[kind] : [...editable[kind], kind === 'FI' ? 'status' : 'state']);
  check(Object.keys(fields).length);
  for (const [key, value] of Object.entries(fields)) {
    if (key === 'estimateCents') {
      check(value === null || (Number.isSafeInteger(value) && value >= 0));
    } else if (key === 'relatedFindingEdges') {
      check(Array.isArray(value));
      for (const edge of value) {
        only(edge, ['findingId', 'relationship']);
        identifier(edge.findingId);
        check(['explains', 'overlaps', 'duplicate'].includes(edge.relationship));
      }
    } else {
      check(typeof value === 'string' || (value === null &&
        ['reviewFrom', 'reviewThrough', 'reviewOn', 'nextAction', 'description',
          'calculation', 'justification', 'cause', 'prevention'].includes(key)));
    }
  }
}

async function validateEdges(Finding, filter, current, edges, session) {
  if (!edges?.length) return;
  const rows = await Finding.find(filter).select('relatedFindingEdges').session(session).lean();
  const graph = new Map(rows.map(row => [String(row._id), row.relatedFindingEdges]));
  const self = String(current?._id);
  const pending = [];
  for (const edge of edges) {
    const id = identifier(edge.findingId);
    check(graph.has(id), 404);
    check(id !== self);
    if (edge.relationship === 'explains') pending.push(id);
  }
  const seen = new Set();
  while (pending.length) {
    const id = pending.pop();
    check(id !== self, 409);
    if (seen.has(id)) continue;
    seen.add(id);
    for (const edge of graph.get(id) ?? []) {
      if (edge.relationship === 'explains') pending.push(String(edge.findingId));
    }
  }
}

export function investigations(connection, flags = {}) {
  const models = financialModels(connection);
  const { FinancialInvestigation: Parent, FinancialFinding: Finding, FinancialAuditEvent: Audit } = models;
  const allocate = financialNumberAllocator(connection);

  function operation(kind, creating) {
    const command = financialCommand(connection, flags, {
      kind, command: kind + (creating ? '.create' : '.revise'),
      snapshot: row => Object.fromEntries(facts[kind].map(key => [key, row[key]])),
      async build({ payload, current, actor, organizationId, scopeFacilityIds, session, createdAt }) {
        const { fields } = payload;
        const scope = exactScope(organizationId, scopeFacilityIds);
        const facilityId = scopeFacilityIds[0];
        if (kind === 'FI') {
          if (current?.status === 'explained') check(fields.status === 'investigating', 409);
          if (fields.status === 'explained') {
            check(!await Finding.exists({ organizationId, investigationId: current._id, state: 'open' })
              .session(session), 409);
          }
        } else {
          const investigationId = current?.investigationId ?? payload.investigationId;
          // All sibling changes contend on the same parent. A retried transaction
          // sees current edges and status, preventing concurrent cycles or late additions.
          const parent = await Parent.findOneAndUpdate({ ...scope, _id: investigationId },
            { $inc: { findingSequence: 1 } }, { session, timestamps: false }).select('status revision').lean();
          check(parent, 404);
          check(parent.status !== 'explained', 409);
          if (creating) check(parent.revision === payload.parentRevision, 409);
          if (current && current.state !== 'open') check(fields.state === 'open', 409);
          if (current && ('direction' in fields || 'estimateCents' in fields || 'state' in fields)) {
            const reserved = await models.FinancialPromotionCapacity.findOne({
              organizationId, facilityId, originFindingId: current._id,
            }).sort({ usedCents: -1 }).session(session).lean();
            if (reserved) {
              check(!fields.direction || fields.direction === current.direction, 409);
              check(!fields.state || fields.state === 'open', 409);
              if ('estimateCents' in fields) check(fields.estimateCents >= reserved.usedCents, 409);
            }
          }
          await validateEdges(Finding, { ...scope, facilityId, investigationId },
            current, fields.relatedFindingEdges, session);
          if (creating) Object.assign(fields, { investigationId, facilityId, discoveredBy: actor });
        }
        if (creating) {
          fields.ownerId = actor;
          fields.number = await allocate({ organizationId, prefix: kind, createdAt });
        }
        return fields;
      },
    });
    return (req, body, pathId, publication) => {
      const child = creating && kind === 'FIF';
      only(body, ['requestId', 'fields', ...(creating ? (child ? ['parentRevision'] : []) :
        ['expectedRevision', 'reason'])]);
      validateFields(kind, body.fields, creating);
      const payload = { fields: body.fields };
      if (child) {
        check(Number.isSafeInteger(body.parentRevision) && body.parentRevision >= 0);
        Object.assign(payload, { investigationId: identifier(pathId), parentRevision: body.parentRevision });
      }
      if (!creating) check(typeof body.reason === 'string' && body.reason.trim());
      return command(req, { payload, publication, requestId: body.requestId, id: creating ? undefined : identifier(pathId),
        expectedRevision: creating ? null : body.expectedRevision, reason: body.reason });
    };
  }

  async function inspect(req, kind, id, history = false) {
    const ctx = await authorize(req, flags);
    check(Object.hasOwn(facts, kind));
    const scope = exactScope(ctx.organizationId, [ctx.selected]);
    const { Model } = subject(models, kind);
    const row = await Model.findOne({ ...scope, _id: identifier(id) })
      .select(['number', 'revision', 'createdAt', 'createdBy', 'updatedAt', ...facts[kind],
        ...(kind === 'FIF' ? ['investigationId'] : [])].join(' ')).lean();
    check(row, 404);
    if (kind === 'FIF') {
      check(await Parent.exists({ ...scope, _id: row.investigationId }), 404);
    }
    if (!history) return row;
    return Audit.find({ ...scope, 'subject.kind': kind, 'subject.recordId': id })
      .select('-_id command createdBy recordedAt priorRevision resultingRevision reason publishedFacts')
      .sort({ resultingRevision: 1 }).lean();
  }

  return {
    create: operation('FI', true), revise: operation('FI', false),
    addFinding: operation('FIF', true), reviseFinding: operation('FIF', false), inspect,
  };
}
