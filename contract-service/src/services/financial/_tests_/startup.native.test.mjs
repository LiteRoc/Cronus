import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer, MongoMemoryReplSet } from 'mongodb-memory-server';
import { financialOptions, financialStartup, workspaceModels } from '../../../../config/financialStartup.js';

const env = { FINANCIAL_WORKSPACE_MODE: 'write', JWT_SECRET: randomUUID(),
  CORE_API_URL: 'http://127.0.0.1:41000', NODE_ENV: 'production' };

test('disabled and read-only modes never provision database objects', async () => {
  assert.deepEqual(await financialStartup(null, {}), {});
  assert.deepEqual(await financialStartup(null, { FINANCIAL_WORKSPACE_MODE: 'off' }), {});
  assert.deepEqual(await financialStartup(null, { ...env, FINANCIAL_WORKSPACE_MODE: 'read-only' }),
    { reads: true, cases: true, journal: true, writes: false, promotions: false, drafts: false, sharedWrites: false });
});

test('refuse invalid modes, fallback authentication and malformed core endpoints', () => {
  for (const override of [{ FINANCIAL_WORKSPACE_MODE: 'true' }, { NODE_ENV: 'test' },
    { JWT_SECRET: '' }, { JWT_SECRET: 'dev_secret_change_me' }, { CORE_API_URL: 'file:///test' },
    { CORE_API_URL: undefined }]) assert.throws(() => financialOptions({ ...env, ...override }));
});

for (const replica of [false, true]) {
  test('verify required indexes and transaction support on ' + (replica ? 'replica set' : 'standalone'), async t => {
    process.env.MONGOMS_RUNTIME_DOWNLOAD = 'false';
    const binary = { version: '8.2.6' };
    const server = replica
      ? await MongoMemoryReplSet.create({ binary, replSet: { count: 1, ip: '127.0.0.1' } })
      : await MongoMemoryServer.create({ binary, instance: { ip: '127.0.0.1' } });
    t.after(() => server.stop());
    const uri = server.getUri('startup_test');
    assert.equal(new URL(uri).hostname, '127.0.0.1');
    const db = await mongoose.createConnection(uri, { autoIndex: false, autoCreate: false }).asPromise();
    try {
      const models = workspaceModels(db);
      for (const model of models) await model.createCollection();
      await assert.rejects(financialStartup(db, env), /Required financial index/);
      for (const model of models) await model.createIndexes();
      if (replica) {
        assert.deepEqual(await financialStartup(db, env), { reads: true, writes: true,
          cases: true, journal: true, drafts: true, promotions: true, sharedWrites: false });
      } else {
        await assert.rejects(financialStartup(db, env), error => error.code === 20);
      }
      for (const model of models) assert.equal(await model.countDocuments(), 0);
    } finally {
      await db.close();
    }
  });
}
