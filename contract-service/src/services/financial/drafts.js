import { Types } from 'mongoose';
import { financialModels } from '../../models/financial/records.js';
import { authorize, check, identifier } from './access.js';
import { financialCommand } from './audit.js';
import { editable, only, validateFields } from './investigations.js';
import { linkedSubject, noteFields } from './journal.js';
import { exactScope } from './records.js';

const revision = n => Number.isSafeInteger(n) && n >= 0;
const keys = draft => draft.intent === 'journal' ? noteFields :
  editable[draft.kind].filter(key => key !== 'relatedFindingEdges');

function contents(row) {
  const fields = {};
  for (const name of keys(row)) {
    const value = row.fields[name];
    if (value !== undefined) fields[name] = name === 'correctsId' ? String(value) : value;
  }
  return fields;
}

export function privateDrafts(connection, flags, investigations, journal) {
  const models = financialModels(connection);
  const Draft = models.FinancialDraftRevision;
  const scopeFor = ctx => exactScope(ctx.organizationId, [ctx.selected]);
  const owned = ctx => ({ ...scopeFor(ctx), createdBy: ctx.actor });

  async function linked(ctx, draft, session = null) {
    const scope = scopeFor(ctx);
    if (draft.intent === 'journal') check(flags.journal === true, 403);
    const target = draft.subjectId ?? draft.parentId;
    if (!target) return null;
    const kind = draft.parentId ? 'FI' : draft.kind;
    const subject = await linkedSubject(models, flags, scope, kind, String(target), session);
    if (draft.fields.correctsId) {
      check(await models.FinancialJournalEntry.exists({ ...scope, 'subject.kind': kind,
        'subject.recordId': target, _id: identifier(String(draft.fields.correctsId)) }).session(session), 404);
    }
    return subject.revision;
  }

  async function load(ctx, id, version, session = null) {
    const query = { ...owned(ctx), draftId: identifier(id) };
    if (version !== undefined) {
      check(revision(version) && version > 0);
      query.draftRevision = version;
    }
    const row = await Draft.findOne(query).sort({ draftRevision: -1 }).session(session).lean();
    check(row, 404);
    const current = await linked(ctx, row, session);
    return { row, current };
  }

  const save = financialCommand(connection, flags, {
    kind: 'draft', command: 'draft.save',
    async verifyReplay(req, site, payload, session) {
      const ctx = await authorize(req, flags, true);
      if (payload.id) await load(ctx, payload.id, undefined, session);
      else await linked(ctx, payload, session);
    },
    async build({ payload, actor, organizationId, scopeFacilityIds, session }) {
      const ctx = { actor, organizationId, selected: scopeFacilityIds[0] };
      const { id, fields, expectedDraftRevision, baseRevision } = payload;
      const previous = id ? (await load(ctx, id, undefined, session)).row : null;
      if (previous) check(!previous.publishedId && previous.draftRevision === expectedDraftRevision, 409);
      const { kind, intent, subjectId, parentId } = previous ?? payload;
      check(['FI', 'FIF', 'CA', 'VR'].includes(kind));
      check(['create', 'revise', 'journal'].includes(intent));
      check(intent === 'journal' || kind === 'FI' || kind === 'FIF');
      check((intent === 'create') === (subjectId === undefined));
      check((intent === 'create' && kind === 'FIF') === (parentId !== undefined));
      const draft = { kind, intent, subjectId, parentId, fields };
      only(fields, keys(draft));
      if (intent !== 'journal') validateFields(kind, fields, true);
      if (fields.correctsId !== undefined) identifier(fields.correctsId);
      const current = await linked(ctx, draft, session);
      // Autosaves may continue on a stale base. Only an explicit, current
      // baseRevision changes that base after the editor reviews the conflict.
      const base = baseRevision === undefined ? previous?.baseRevision ?? null : baseRevision;
      check(base === null ? current === null : revision(base) &&
        (base === current || base === previous?.baseRevision), 409);
      return { ...draft, baseRevision: base ?? undefined, draftId: previous?.draftId ?? new Types.ObjectId(),
        draftRevision: (previous?.draftRevision ?? 0) + 1, supersedesId: previous?._id };
    },
  });

  async function context(req) {
    const ctx = await authorize(req, flags, true);
    check(flags.drafts === true, 403);
    return ctx;
  }

  return {
    async save(req, body, id) {
      const ctx = await context(req);
      only(body, id ? ['requestId', 'expectedDraftRevision', 'baseRevision', 'fields'] :
        ['requestId', 'intent', 'kind', 'subjectId', 'parentId', 'baseRevision', 'fields']);
      const { requestId, ...payload } = body;
      if (id) payload.id = identifier(id);
      for (const key of ['parentId', 'subjectId']) {
        if (key in payload) payload[key] = identifier(payload[key]);
      }
      const result = await save(req, { requestId, expectedRevision: null, payload });
      const row = await Draft.findOne({ ...owned(ctx), _id: result.id }).select('draftId draftRevision').lean();
      check(row, 404);
      return { draftId: row.draftId, draftRevision: row.draftRevision };
    },

    async list(req) {
      const ctx = await context(req);
      const seen = new Set(), results = [];
      // Revision is authoritative even when two servers' clocks disagree.
      const rows = Draft.find(owned(ctx)).sort({ draftId: 1, draftRevision: -1 })
        .select('draftId draftRevision intent kind subjectId parentId publishedId createdAt fields.correctsId').lean();
      for await (const row of rows) {
        const id = String(row.draftId);
        if (seen.has(id)) continue;
        seen.add(id);
        if (row.publishedId) continue;
        try { await linked(ctx, row); }
        catch (error) {
          if ([403, 404].includes(error.status)) continue;
          throw error;
        }
        results.push({ draftId: id, draftRevision: row.draftRevision, kind: row.kind,
          intent: row.intent, savedAt: row.createdAt });
      }
      return results.sort((a, b) => b.savedAt - a.savedAt);
    },

    async read(req, id, version) {
      const ctx = await context(req);
      const { row, current } = await load(ctx, id, version);
      const { draftId, draftRevision, kind, intent, subjectId, parentId, baseRevision, publishedId } = row;
      return { draftId, draftRevision, kind, intent, subjectId, parentId, baseRevision, publishedId,
        fields: contents(row), savedAt: row.createdAt, currentRevision: current,
        stale: !publishedId && current !== (baseRevision ?? null) };
    },

    async publish(req, id, body) {
      const ctx = await context(req);
      only(body, ['requestId', 'expectedDraftRevision', 'reason']);
      const { requestId, expectedDraftRevision, reason } = body;
      check(revision(expectedDraftRevision) && expectedDraftRevision > 0);
      const { row } = await load(ctx, id, expectedDraftRevision);
      check(!row.publishedId, 409);
      const latest = (await load(ctx, id)).row;
      // Allow an exact publication retry to reach the command receipt.
      check(latest.draftRevision === expectedDraftRevision ||
        (latest.publishedId && String(latest.supersedesId) === String(row._id)), 409);
      const fields = contents(row);
      const publication = {
        version: String(row._id),
        async seal(session, publishedId, fresh) {
          check(ctx.actor === fresh.actor && ctx.selected === fresh.selected &&
            ctx.organizationId === fresh.organizationId, 404);
          const latest = (await load(fresh, id, undefined, session)).row;
          check(String(latest._id) === String(row._id), 409);
          // The same unique next revision arbitrates save vs publish and
          // publish vs publish. Failed publication leaves the draft intact.
          await new Draft({ organizationId: ctx.organizationId, createdBy: ctx.actor,
            scopeFacilityIds: [ctx.selected], draftId: row.draftId, draftRevision: row.draftRevision + 1,
            supersedesId: row._id, intent: row.intent, kind: row.kind, parentId: row.parentId,
            subjectId: row.subjectId, baseRevision: row.baseRevision, fields, publishedId }).save({ session });
        },
      };
      if (row.intent === 'create') {
        check(reason === undefined);
        if (row.kind === 'FI') return investigations.create(req, { requestId, fields }, undefined, publication);
        return investigations.addFinding(req, { requestId, fields, parentRevision: row.baseRevision },
          String(row.parentId), publication);
      }
      const command = { requestId, fields, expectedRevision: row.baseRevision, reason };
      const target = String(row.subjectId);
      if (row.intent === 'journal') return journal.append(req, row.kind, target, command, publication);
      const revise = row.kind === 'FI' ? investigations.revise : investigations.reviseFinding;
      return revise(req, command, target, publication);
    },
  };
}
