import { financialModels } from '../src/models/financial/records.js';
import { financialNumberAllocator } from '../src/models/financial/numbering.js';

export function financialOptions(env) {
  const mode = env.FINANCIAL_WORKSPACE_MODE ?? 'off';
  if (mode === 'off') return {};
  if (!['read-only', 'write'].includes(mode)) throw Error('Invalid financial workspace mode');
  if (env.NODE_ENV === 'test' || !env.JWT_SECRET?.trim() || env.JWT_SECRET === 'dev_secret_change_me')
    throw Error('Financial workspace requires authenticated service configuration');
  const core = new URL(env.CORE_API_URL);
  if (!['https:', 'http:'].includes(core.protocol) || core.username || core.password)
    throw Error('Invalid core service address');
  const writes = mode === 'write';
  return { reads: true, writes, cases: true, journal: true, promotions: writes, drafts: writes, sharedWrites: false };
}

// Bind existing schemas without creating collections or building indexes at boot.
export function workspaceModels(connection) {
  financialNumberAllocator(connection);
  return [...Object.values(financialModels(connection)), connection.models.FinancialSequence];
}

export async function financialStartup(connection, env = process.env) {
  const flags = financialOptions(env);
  if (!flags.writes) return flags;
  const models = workspaceModels(connection);
  for (const model of models) {
    const indexes = await model.listIndexes();
    for (const [key, options] of model.schema.indexes()) {
      if (!indexes.some(index => JSON.stringify(index.key) === JSON.stringify(key) &&
        !!index.unique === !!options.unique && !index.sparse && !index.partialFilterExpression &&
        !index.hidden && !index.buildUUID && index.expireAfterSeconds == null))
        throw Error('Required financial index unavailable on ' + model.modelName);
    }
  }
  // Verify transactions with a read and abort. Never seed data during startup.
  const session = await connection.startSession();
  try {
    session.startTransaction();
    await models[0].collection.findOne({}, { session, projection: { _id: 1 } });
    await session.abortTransaction();
  } finally {
    await session.endSession();
  }
  return flags;
}
