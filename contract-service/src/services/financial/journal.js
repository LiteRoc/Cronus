import { financialModels } from '../../models/financial/records.js';
import { authorize, check, identifier } from './access.js';
import { financialCommand } from './audit.js';
import { only } from './investigations.js';
import { exactScope, subject } from './records.js';

export const noteFields = ['activityDate', 'category', 'note', 'correctsId'];

export async function linkedSubject(models, flags, scope, kind, id, session = null) {
  if (kind === 'CA' || kind === 'VR') check(flags.cases === true, 403);
  const { Model, filter } = subject(models, kind);
  const row = await Model.findOne({ ...scope, ...filter, _id: identifier(id) })
    .select('revision investigationId').session(session).lean();
  check(row, 404);
  if (kind !== 'FI') {
    check(await models.FinancialInvestigation.exists({ ...scope, _id: row.investigationId }).session(session), 404);
  }
  return row;
}

export function journal(connection, flags) {
  const models = financialModels(connection);
  const Entry = models.FinancialJournalEntry;
  const operations = new Map();
  for (const kind of ['FI', 'FIF', 'CA', 'VR']) {
    operations.set(kind, financialCommand(connection, flags, {
      kind, command: 'journal.append',
      async build({ current, actor, organizationId, scopeFacilityIds, session, payload }) {
        const scope = exactScope(organizationId, scopeFacilityIds);
        if (kind !== 'FI') check(await models.FinancialInvestigation.exists({
          ...scope, _id: current.investigationId,
        }).session(session), 404);
        const { fields, reason } = payload;
        if (fields.correctsId) {
          const thread = { ...scope, 'subject.kind': kind, 'subject.recordId': current._id };
          check(await Entry.exists({ ...thread, _id: fields.correctsId }).session(session), 404);
          // The subject revision serializes concurrent corrections to the same note.
          check(!await Entry.exists({ ...thread, correctsId: fields.correctsId }).session(session), 409);
        }
        await new Entry({ ...fields, organizationId, scopeFacilityIds, createdBy: actor,
          subject: { kind, recordId: current._id }, subjectRevision: current.revision + 1,
          correctionReason: reason ?? undefined }).save({ session });
        return { journalSequence: (current.journalSequence ?? 0) + 1 };
      },
    }));
  }
  return {
    async append(req, kind, id, body, publication) {
      check(flags.journal === true, 403);
      check(operations.has(kind));
      only(body, ['requestId', 'expectedRevision', 'fields', 'reason']);
      const { requestId, expectedRevision, fields, reason = null } = body;
      only(fields, noteFields);
      if (fields.correctsId !== undefined) {
        identifier(fields.correctsId);
        check(typeof reason === 'string' && reason.trim());
      }
      return operations.get(kind)(req, { id: identifier(id), expectedRevision, requestId,
        payload: { fields, reason }, reason, publication });
    },
    async list(req, kind, id) {
      const ctx = await authorize(req, flags);
      check(flags.journal === true, 403);
      const scope = exactScope(ctx.organizationId, [ctx.selected]);
      await linkedSubject(models, flags, scope, kind, id);
      return Entry.find({ ...scope, 'subject.kind': kind, 'subject.recordId': id })
        .sort({ activityDate: 1, recordedAt: 1, _id: 1 })
        .select('activityDate recordedAt createdBy category note correctsId correctionReason subjectRevision').lean();
    },
  };
}
