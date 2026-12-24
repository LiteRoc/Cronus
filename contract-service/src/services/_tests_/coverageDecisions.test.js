import { jest } from '@jest/globals';
import Ledger from '../../models/CoverageLedger.js';
import { reviewQueue } from '../coverageDecisions.js';

afterEach(() => jest.restoreAllMocks());

async function replay(status, prior, current, changes = {}) {
  const item = { issue:'same', material:'terms', state:prior, from:'2026-01-01', through:'2026-01-31' };
  const events = [{ status, items:[item] }];
  jest.spyOn(Ledger, 'findOne').mockReturnValue({ lean:async () => ({version:1, events}) });
  const row = { ...item, state:current, ...changes };
  const queue = await reviewQueue({}, { rows:[row], warnings:[] });
  expect(queue.events[0].items[0].state).toBe(prior);
  return queue.rows[0];
}

test.each([
  ['accepted','billable'], ['waiting','billable'], ['resolved','excluded'], ['investigating','warranty']
])('confirmation preserves %s on unchanged %s equipment', async (status,state) => {
  expect(await replay(status,'Unverified · '+state,state)).toMatchObject({status,changed:false});
});

test.each([
  ['billable','Unverified · billable',{}],
  ['Unverified · billable','excluded',{}],
  ['Unverified','billable',{}],
  ['Unverified · review','review',{}],
  ['Unverified · billable','billable',{material:'changed'}],
  ['Unverified · billable','billable',{ambiguous:true}],
  ['Unverified · billable','billable',{through:'2026-02-28'}]
])('reopens when evidence changes: %s to %s %j', async (prior,current,changes) => {
  expect(await replay('resolved',prior,current,changes)).toMatchObject({status:'open',changed:true});
});
