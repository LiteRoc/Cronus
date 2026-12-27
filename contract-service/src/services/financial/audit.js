import { createHash } from 'node:crypto';
import { financialModels } from '../../models/financial/records.js';
import { authorize, check, FinancialError, identifier } from './access.js';
import { exactScope, subject } from './records.js';

// Commands use canonical JSON values, including integer cents and string IDs.
export function canonical(value) {
  if (value === null || ['string', 'boolean'].includes(typeof value) || Number.isSafeInteger(value)) {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return '[' + Array.from(value, canonical).join(',') + ']';
  check(typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype);
  return '{' + Object.keys(value).sort().map(key =>
    JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
}

// Auto-indexing is deliberately disabled. Never accept a write if a deployment
// has skipped the uniqueness constraints protecting numbers or replay.
async function requireUniqueIndexes(model) {
  const actual = await model.listIndexes();
  for (const [key, options] of model.schema.indexes()) {
    if (!options.unique) continue;
    check(actual.some(index => index.unique && !index.sparse && !index.partialFilterExpression &&
      JSON.stringify(index.key) === JSON.stringify(key)), 503);
  }
}

function receipt(event) {
  return { id: String(event.outcomeRef), revision: event.resultingRevision };
}

// Bind the command name, kind and allowlisted field builder in server code.
// The builder can be retried. Only use the supplied session for related writes.
// Never mount this function directly as a route or pass request.body as fields.
export function financialCommand(connection, flags, { kind, command, build, snapshot, verifyReplay }) {
  const models = financialModels(connection);
  const { Model, filter } = kind === 'draft' ?
    { Model: models.FinancialDraftRevision, filter: {} } : subject(models, kind);
  const Audit = models.FinancialAuditEvent;
  check(['FI', 'FIF', 'CA', 'VR', 'draft'].includes(kind) && typeof build === 'function');
  check(typeof command === 'string' && /^[a-zA-Z][a-zA-Z0-9_.-]{0,99}$/.test(command));

  return async function execute(req, { requestId, id, expectedRevision, sites, payload, reason = null, publication }) {
    const ctx = await authorize(req, flags, true);
    const scopeFacilityIds = await ctx.verify(sites ?? [ctx.selected]);
    const { organizationId, actor: createdBy } = ctx;
    const scope = exactScope(organizationId, scopeFacilityIds);
    const creating = id === undefined;
    if (kind === 'draft') check(creating && flags.drafts === true, 403);
    if (kind === 'CA' || kind === 'VR') {
      check(flags.cases === true && (creating ? flags.promotions === true :
        command === 'journal.append' && flags.journal === true), 403);
    }
    const target = creating ? null : identifier(id);
    check(creating ? expectedRevision === null :
      Number.isSafeInteger(expectedRevision) && expectedRevision >= 0);
    check(typeof requestId === 'string' && /^[a-zA-Z0-9_.:-]{1,100}$/.test(requestId));
    check(reason === null || (typeof reason === 'string' && reason.trim() && reason.length <= 500));
    const key = { organizationId, createdBy, requestId };
    const input = canonical({ command, kind, target, expectedRevision, scopeFacilityIds, payload, reason,
      ...(publication ? { draftVersion: publication.version } : {}) });
    const payloadFingerprint = createHash('sha256').update(input).digest('hex');

    async function run(session) {
      const record = creating ? new Model({ organizationId, scopeFacilityIds, createdBy }) :
        await Model.findOne({ ...scope, ...filter, _id: target }).session(session);
      check(record, 404);
      const prior = await Audit.findOne(key).session(session);
      if (prior) {
        check(prior.scopeFacilityIds.map(String).sort().join() === scopeFacilityIds.join(), 404);
        check(prior.payloadFingerprint === payloadFingerprint, 409);
        if (verifyReplay) await verifyReplay(req, ctx.selected, JSON.parse(input).payload, session);
        check(await Model.exists({ ...scope, ...filter, _id: prior.outcomeRef }).session(session), 404);
        return receipt(prior);
      }
      check(creating || record.revision === expectedRevision, 409);
      const fields = await build({ req, payload: JSON.parse(input).payload, session,
        current: creating ? null : record.toObject(), organizationId, scopeFacilityIds: [...scopeFacilityIds],
        actor: createdBy, createdAt: record.createdAt });
      for (const name of Object.keys(fields)) {
        check(Model.schema.path(name) && !['_id', 'organizationId', 'scopeFacilityIds', 'createdBy',
          'createdAt', 'updatedAt', 'revision', 'schemaVersion'].includes(name));
      }
      record.set(fields);
      if (filter.side) check(record.side === filter.side, 409);
      check(creating || record.isModified(), 409);
      await record.save({ session });
      if (publication) await publication.seal(session, record._id, ctx);
      check(record.revision === (expectedRevision ?? -1) + 1, 409);
      const event = new Audit({
        publishedFacts: snapshot?.(record.toObject()),
        ...key, scopeFacilityIds, subject: { kind, recordId: record._id },
        command, priorRevision: expectedRevision ?? undefined, resultingRevision: record.revision,
        reason: reason ?? undefined, payloadFingerprint, outcomeRef: record._id,
      });
      await event.save({ session });
      return receipt(event);
    }

    // Each retry loads fresh documents. Use the driver transaction directly:
    // Mongoose's transaction reset tries to restore __v on strict revision schemas.
    try {
      await Promise.all([requireUniqueIndexes(Model), requireUniqueIndexes(Audit),
        ...(publication ? [requireUniqueIndexes(models.FinancialDraftRevision)] : [])]);
    } catch {
      throw new FinancialError(503);
    }
    let runs = 0;
    for (let attempt = 0; ; attempt++) {
      try {
        const session = await connection.startSession();
        try {
          return await session.withTransaction(async () => {
            if (runs++ > 0) {
              const fresh = await authorize(req, flags, true);
              check(fresh.actor === createdBy && fresh.organizationId === organizationId, 404);
              await fresh.verify(scopeFacilityIds);
            }
            return run(session);
          }, {
            readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' },
          });
        } finally {
          await session.endSession();
        }
      } catch (error) {
        if (error instanceof FinancialError) throw error;
        // A concurrent first submission may win the unique receipt index.
        if (error.code === 11000 && attempt === 0) continue;
        if (error.code === 11000 || error.name === 'VersionError') throw new FinancialError(409);
        if (['ValidationError', 'StrictModeError', 'CastError'].includes(error.name)) throw new FinancialError(400);
        throw new FinancialError(503);
      }
    }
  };
}
