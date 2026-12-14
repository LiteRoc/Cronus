import express from 'express';
import Contract from '../models/Contract.js';
import { attachCoreClient } from '../middleware/forwardCoreHeaders.js';

const router = express.Router();
const day = value => value?.toISOString().slice(0, 10);
const money = value => Number.isFinite(value) ? '$' + value.toFixed(2) : 'Unknown';

router.get('/contracts', attachCoreClient, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const facilityId = req.get('x-facility-id');
  if (req.method !== 'GET' || !/^[a-f0-9]{24}$/.test(facilityId || '') ||
      !req.get('Authorization')) return res.sendStatus(403);
  const page = req.query.page ?? '1';
  if (typeof page !== 'string' || !/^[1-9]\d{0,5}$/.test(page)) return res.sendStatus(400);
  // Core owns QA authorization and checks live membership before every read.
  try {
    const { data } = await req.core.get('qa/access', { timeout: 5000, maxRedirects: 0 });
    if (data?.facilityId !== facilityId || !/^[a-f0-9]{24}$/.test(data.actorId || '')) return res.sendStatus(403);
    res.once('finish', () => console.info(JSON.stringify({
      event: 'qa.read', actorId: data.actorId, facilityId, resource: '/contracts',
      status: res.statusCode, at: new Date().toISOString()
    })));
  } catch (error) {
    return res.sendStatus([401, 403].includes(error.response?.status) ? 403 : 503);
  }
  try {
    const docs = await Contract.find({ facilityId })
      .select('contractNumber name status startDate endDate totalValue amendments.amendmentNumber amendments.status amendments.date amendments.totalDelta')
      .sort({ _id: -1 }).skip((Number(page) - 1) * 100).limit(101).lean();
    const rows = docs.slice(0, 100).flatMap(c => {
      const amendments = c.amendments?.length ? c.amendments : [{}];
      return amendments.map(a => ({
        Contract: c.contractNumber, Name: c.name, Status: c.status, Start: day(c.startDate),
        End: day(c.endDate), 'Base value': money(c.totalValue), Amendment: a.amendmentNumber,
        'Amendment status': a.status, Date: day(a.date), Change: money(a.totalDelta)
      }));
    });
    res.json({ rows, more: docs.length > 100 });
  } catch { res.sendStatus(500); }
});

export default router;
