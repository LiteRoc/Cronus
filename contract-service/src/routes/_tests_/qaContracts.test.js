import { jest, test, expect, afterEach } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import axios from 'axios';
import Contract from '../../models/Contract.js';
import qa from '../qaContracts.js';

const app = express();
app.use('/qa', qa);
const facilityId = 'a'.repeat(24);
const read = () => request(app).get('/qa/contracts?facilityId=' + 'b'.repeat(24))
  .set('x-facility-id', facilityId).set('Authorization', 'Bearer test');
afterEach(() => jest.restoreAllMocks());

test('rejects missing, mismatched and unavailable access checks before reading data', async () => {
  const get = jest.fn().mockResolvedValueOnce({ data: { facilityId: 'b'.repeat(24) } })
    .mockRejectedValueOnce({ response: { status: 403 } }).mockRejectedValueOnce(new Error());
  jest.spyOn(axios, 'create').mockReturnValue({ get });
  const find = jest.spyOn(Contract, 'find').mockImplementation(() => { throw Error(); });
  await request(app).get('/qa/contracts').expect(403);
  await read().expect(403);
  await read().expect(403);
  await read().expect(503);
  await request(app).post('/qa/contracts').expect(404);
  expect(find).not.toHaveBeenCalled();
});

test('uses core authorization and limits returned contract and amendment fields', async () => {
  const get = jest.fn().mockResolvedValue({ data: { facilityId, actorId:'c'.repeat(24) } });
  jest.spyOn(axios, 'create').mockReturnValue({ get });
  const query = {
    select: jest.fn().mockReturnThis(), sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue([{ name:'Service', notes:'private',
      amendments:[{ amendmentNumber:'1', status:'draft', createdBy:'private', totalDelta:0 }] }])
  };
  jest.spyOn(Contract, 'find').mockReturnValue(query);
  const response = await read().expect(200);
  expect(axios.create).toHaveBeenCalledWith(expect.objectContaining({
    headers:expect.objectContaining({ Authorization:'Bearer test', 'x-facility-id':facilityId })
  }));
  expect(get).toHaveBeenCalledWith('qa/access', expect.objectContaining({ maxRedirects:0 }));
  expect(Contract.find).toHaveBeenCalledWith({ facilityId });
  expect(response.body.rows[0]).toMatchObject({ Amendment:'1', 'Amendment status':'draft' });
  expect(response.body.rows[0]).not.toHaveProperty('Change');
  expect(response.body.rows[0]).not.toHaveProperty('Base value');
  expect(response.text).not.toContain('private');
});
