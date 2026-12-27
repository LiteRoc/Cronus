import express from 'express';
import { authorize, financialHandler, check } from '../services/financial/access.js';
import { financialReads } from '../services/financial/records.js';
import { investigations, only } from '../services/financial/investigations.js';
import { findingSources } from '../services/financial/sources.js';
import { promotions } from '../services/financial/promotions.js';
import { journal } from '../services/financial/journal.js';
import { privateDrafts } from '../services/financial/drafts.js';

// Mounted behind authenticateToken and attachCoreClient in createApp.
export function financialRoutes(connection, flags) {
  const router = express.Router();
  const service = investigations(connection, flags);
  const reads = financialReads(connection, flags);
  const sources = findingSources(connection, flags);
  router.get('/workspace', financialHandler(async req => {
    const { actor, selected } = await authorize(req, flags);
    return { actor, facilityId: selected, writes: flags.writes === true, drafts: flags.drafts === true,
      journal: flags.journal === true, cases: flags.cases === true, promotions: flags.promotions === true };
  }));
  // Keep free-text investigation searches out of URL logs.
  router.post('/register', financialHandler(req => {
    only(req.body, ['search', 'after']);
    return reads.list(req, 'FI', req.body);
  }));
  router.post('/source-options', financialHandler(req => sources.options(req, req.body)));
  const notes = journal(connection, flags);
  if (flags.journal === true) {
    const path = '/subjects/:kind/:id/journal';
    router.get(path, financialHandler(req => notes.list(req, req.params.kind, req.params.id)));
    router.post(path, financialHandler(req => notes.append(req, req.params.kind, req.params.id, req.body)));
  }
  if (flags.drafts === true) {
    const drafts = privateDrafts(connection, flags, service, notes);
    router.get('/drafts', financialHandler(req => drafts.list(req)));
    router.post('/drafts', financialHandler(req => drafts.save(req, req.body)));
    router.get('/drafts/:id', financialHandler(req => drafts.read(req, req.params.id)));
    router.get('/drafts/:id/revisions/:version', financialHandler(req =>
      drafts.read(req, req.params.id, Number(req.params.version))));
    router.put('/drafts/:id', financialHandler(req => drafts.save(req, req.body, req.params.id)));
    router.post('/drafts/:id/publish', financialHandler(req => drafts.publish(req, req.params.id, req.body)));
  }
  if (flags.cases === true) {
    const cases = promotions(connection, flags);
    router.get('/investigations/:id/preliminary', financialHandler(req => cases.summary(req, req.params.id)));
    router.get('/cases', financialHandler(req => cases.list(req)));
    router.get('/cases/:id', financialHandler(req => cases.detail(req, req.params.id)));
    router.get('/cases/:id/lines/:lineId/snapshot',
      financialHandler(req => cases.snapshot(req, req.params.id, req.params.lineId)));
    router.get('/cases/:id/history', financialHandler(req => cases.detail(req, req.params.id, true)));
    if (flags.promotions === true) {
      router.post('/promotions/preview', financialHandler(req => cases.preview(req, req.body)));
      router.post('/promotions', financialHandler(req => cases.confirm(req, req.body)));
    }
  }
  const path = '/findings/:id/sources';
  router.post(path + '/preview', financialHandler(req => sources.preview(req, req.params.id, req.body)));
  router.post(path, financialHandler(req => sources.link(req, req.params.id, req.body)));
  router.get(path, financialHandler(req => sources.list(req, req.params.id)));
  function list(req, kind, investigationId) {
    only(req.query, ['search', 'after', 'limit']);
    const { search, after, limit } = req.query;
    if (limit !== undefined) check(typeof limit === 'string' && /^\d{1,3}$/.test(limit));
    return reads.list(req, kind, { search, after, investigationId,
      limit: limit === undefined ? 50 : Number(limit) });
  }
  for (const [path, kind, revise] of [['/investigations', 'FI', service.revise],
    ['/findings', 'FIF', service.reviseFinding]]) {
    router.get(path, financialHandler(req => list(req, kind)));
    router.get(path + '/:id', financialHandler(req => service.inspect(req, kind, req.params.id)));
    router.get(path + '/:id/history', financialHandler(req => service.inspect(req, kind, req.params.id, true)));
    router.post(path + '/:id/revisions', financialHandler(req => revise(req, req.body, req.params.id)));
  }
  router.post('/investigations', financialHandler(req => service.create(req, req.body)));
  router.get('/investigations/:id/findings', financialHandler(req => list(req, 'FIF', req.params.id)));
  router.post('/investigations/:id/findings',
    financialHandler(req => service.addFinding(req, req.body, req.params.id)));
  return router;
}
