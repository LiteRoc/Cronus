import { financialModels } from '../../models/financial/records.js';
import { authorize, check, identifier } from './access.js';

export function subject(models, kind) {
  switch (kind) {
    case 'FI': return { Model: models.FinancialInvestigation, filter: {}, fields: 'title category status priority' };
    case 'FIF': return { Model: models.FinancialFinding, filter: {}, fields: 'state direction confidence discoveryDate' };
    case 'CA':
    case 'VR': return { Model: models.FinancialCase, filter: { side: kind === 'CA' ? 'customer' : 'vendor' }, fields: 'state side' };
    default: check(false);
  }
}

export function exactScope(organizationId, sites) {
  return { organizationId, scopeFacilityIds: { $all: sites, $size: sites.length } };
}

// Avoid joining unverified parents, sources, related findings or case lines.
// Later domain services must authorize those references independently.
export function financialReads(connection, flags = {}) {
  const models = financialModels(connection);
  async function locate(ctx, kind, id) {
    const { Model, filter } = subject(models, kind);
    const envelope = await Model.findOne({
      ...filter, _id: identifier(id), organizationId: ctx.organizationId, scopeFacilityIds: ctx.selected,
    }).select('scopeFacilityIds').lean();
    check(envelope, 404);
    const sites = await ctx.verify(envelope.scopeFacilityIds);
    return exactScope(ctx.organizationId, sites);
  }

  return {
    async detail(req, kind, id) {
      const ctx = await authorize(req, flags);
      const scope = await locate(ctx, kind, id);
      const { Model, fields, filter } = subject(models, kind);
      const row = await Model.findOne({ ...filter, ...scope, _id: id })
        .select('number revision ownerId reviewOn ' + fields).lean();
      check(row, 404);
      return row;
    },

    async list(req, kind, { workspace, search = '', after, limit = 50, investigationId } = {}) {
      const ctx = await authorize(req, flags);
      const sites = await ctx.verify(workspace ?? [ctx.selected]);
      const { Model, fields, filter } = subject(models, kind);
      check(Number.isInteger(limit) && limit > 0 && limit <= 100);
      check(typeof search === 'string' && search.length <= 100);
      const query = {
        ...filter, organizationId: ctx.organizationId,
        scopeFacilityIds: { $all: [ctx.selected], $not: { $elemMatch: { $nin: sites } } },
      };
      if (investigationId !== undefined) {
        check(['FIF', 'CA', 'VR'].includes(kind));
        const scope = await locate(ctx, 'FI', investigationId);
        check(scope.scopeFacilityIds.$all.length === 1, 404);
        query.investigationId = identifier(investigationId);
      }
      if (search) {
        const literal = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        query.$or = [{ number: literal }];
        if (kind === 'FI') query.$or.push({ title: literal });
      }
      const page = after === undefined ? query : { ...query, _id: { $gt: identifier(after) } };
      const rows = await Model.find(page).select('number revision reviewOn ' + fields)
        .sort({ _id: 1 }).limit(limit).lean();
      return { rows, total: await Model.countDocuments(query) };
    },

    async history(req, kind, id) {
      const ctx = await authorize(req, flags);
      const scope = await locate(ctx, kind, id);
      return models.FinancialAuditEvent.find({
        ...scope, 'subject.kind': kind, 'subject.recordId': id,
      }).sort({ resultingRevision: 1 })
        .select('-_id command createdBy recordedAt priorRevision resultingRevision').lean();
    },

    async draft(req, draftId) {
      const ctx = await authorize(req, flags, true);
      check(flags.drafts === true, 403);
      const Draft = models.FinancialDraftRevision;
      const query = { organizationId: ctx.organizationId, createdBy: ctx.actor, draftId: identifier(draftId) };
      const latest = await Draft.findOne(query).sort({ draftRevision: -1 })
        .select('scopeFacilityIds kind subjectId parentId intent').lean();
      check(latest, 404);
      const sites = await ctx.verify(latest.scopeFacilityIds);
      if (latest.intent === 'journal') check(flags.journal === true, 403);
      if (['CA', 'VR'].includes(latest.kind)) check(flags.cases === true, 403);
      if (latest.subjectId || latest.parentId) {
        const linked = await locate(ctx, latest.parentId ? 'FI' : latest.kind,
          String(latest.parentId ?? latest.subjectId));
        check(linked.scopeFacilityIds.$all.every(id => sites.includes(id)), 404);
      }
      const row = await Draft.findOne({ ...query, ...exactScope(ctx.organizationId, sites), _id: latest._id })
        .select('-fields.sourceRefs -organizationId -createdBy -supersedesId').lean();
      check(row, 404);
      return row;
    },
  };
}
