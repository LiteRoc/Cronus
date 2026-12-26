import { createRequire } from "node:module";
import { jest } from '@jest/globals';
import axios from 'axios';
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { createIsolatedMongoHarness } from "../../security/_tests_/securityTestHarness.js";
import Contract from "../../models/Contract.js";

const JWT_SECRET = "cronus-value-suite-only-secret-with-adequate-length";
const JWT_ISSUER = "cronus.api";
const JWT_AUDIENCE = "cronus.app";
const requireCore = createRequire(new URL("../../../../core-service/package.json", import.meta.url));
const coreMongoose = requireCore("mongoose");
const date = (value) => new Date(value);

let app;
let mongoHarness;
let facilityId;
let token, User, actor, core;

function headers() {
  return { Authorization: `Bearer ${token}`, "x-facility-id": String(facilityId) };
}

beforeAll(async () => {
  process.env.NODE_ENV = "security-test";
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.JWT_ISS = JWT_ISSUER;
  process.env.JWT_AUD = JWT_AUDIENCE;
  mongoHarness = await createIsolatedMongoHarness({ coreMongoose, contractMongoose: mongoose });
  const { createApp } = await import("../../../app.js");
  app = createApp();
  User = requireCore('./src/models/User');
  core = requireCore('express')();
  core.use('/auth', requireCore('./src/routers/authRouter'));
});

beforeEach(async () => {
  jest.spyOn(axios, 'create').mockImplementation(({ headers }) => ({
    async get(path) {
      if (path !== '/auth/financial-access') throw new Error('Unexpected external request');
      const result = await request(core).get(path).set(headers);
      return { status: result.status, data: result.body };
    }
  }));
  actor = new coreMongoose.Types.ObjectId();
  await User.collection.insertOne({ _id: actor, username: String(actor), email: actor+'@example.invalid',
    role: 'admin', financialAccess: 'viewer' });
  facilityId = new mongoose.Types.ObjectId();
  token = jwt.sign(
    {
      id: String(actor),
      role: "admin",
      facilityId: String(facilityId),
      facilities: [],
    },
    JWT_SECRET,
    { expiresIn: "10m", issuer: JWT_ISSUER, audience: JWT_AUDIENCE }
  );
});

afterEach(async () => {
  jest.restoreAllMocks();
  await User.deleteMany({});
  await Contract.deleteMany({});
});

afterAll(async () => {
  await mongoHarness.stop();
});

describe("GET /contracts/:id/value", () => {
  test("returns immutable base and signed applied timeline values", async () => {
    const contract = await Contract.create({
      contractNumber: "VALUE-ENDPOINT-1",
      name: "Value endpoint contract",
      type: "customer",
      facilityId,
      startDate: date("2026-01-01T00:00:00.000Z"),
      endDate: date("2027-01-01T00:00:00.000Z"),
      status: "active",
      totalValue: 100000,
      amendmentSeq: 2,
      amendments: [
        {
          amendmentNumber: "VALUE-ENDPOINT-1.1",
          date: date("2026-04-01T00:00:00.000Z"),
          changeType: "add",
          items: [{ assetId: new mongoose.Types.ObjectId(), deltaValue: 10000 }],
          totalDelta: 10000,
          status: "applied",
        },
        {
          amendmentNumber: "VALUE-ENDPOINT-1.2",
          date: date("2026-10-01T00:00:00.000Z"),
          changeType: "remove",
          items: [{ assetId: new mongoose.Types.ObjectId(), deltaValue: -20000 }],
          totalDelta: -20000,
          status: "applied",
        },
      ],
    });

    const between = await request(app)
      .get(`/contracts/${contract._id}/value`)
      .set(headers())
      .query({ asOf: "2026-06-01T00:00:00.000Z" })
      .expect(200);
    expect(between.body).toMatchObject({
      annualBase: 100000,
      annualDeltaApplied: 10000,
      annualValueAsOf: 110000,
    });
    expect(between.body.appliedEventsAsOf).toHaveLength(1);
    expect(between.body.fullTimeline).toHaveLength(2);

    const after = await request(app)
      .get(`/contracts/${contract._id}/value`)
      .set(headers())
      .query({
        asOf: "2026-10-01T00:00:00.000Z",
        rangeStart: "2026-01-01T00:00:00.000Z",
        rangeEnd: "2027-01-01T00:00:00.000Z",
      })
      .expect(200);
    expect(after.body.annualValueAsOf).toBe(90000);
    expect(after.body.proratedRangeValue).toBeGreaterThan(90000);
  });

  test("returns 404 for a tenant-scoped missing contract", async () => {
    await request(app)
      .get(`/contracts/${new mongoose.Types.ObjectId()}/value`)
      .set(headers())
      .query({ asOf: "2026-06-01T00:00:00.000Z" })
      .expect(404);
  });

  test("returns 400 for an invalid as-of date", async () => {
    const contract = await Contract.create({
      contractNumber: "VALUE-ENDPOINT-INVALID-DATE",
      name: "Invalid date test",
      type: "customer",
      facilityId,
      startDate: date("2026-01-01"),
      endDate: date("2027-01-01"),
      status: "draft",
      totalValue: 100000,
      amendments: [],
    });

    const response = await request(app)
      .get(`/contracts/${contract._id}/value`)
      .set(headers())
      .query({ asOf: "not-a-date" })
      .expect(400);
    expect(response.body.message.toLowerCase()).toContain("asof");
  });
});

test('live financial revocation denies the same admin token and ignores forged grants', async () => {
  const path = '/contracts/' + new mongoose.Types.ObjectId() + '/value';
  const read = () => request(app).get(path).set(headers()).set('x-financial-access','editor');
  await read().expect(404);
  await User.updateOne({ _id: actor }, { $unset: { financialAccess: 1 } });
  await read().expect(403);
  await User.updateOne({ _id: actor }, { $set: { financialAccess: 'editor' } });
  await read().expect(404);
  expect((await User.findById(actor).lean()).financialAccess).toBeUndefined();
  await request(app).get(path).set('Authorization', headers().Authorization).expect(403);
  await User.deleteOne({ _id: actor });
  await read().expect(403);
});

test('viewer needs a current facility assignment and an exact contract match', async () => {
  const selected = new coreMongoose.Types.ObjectId(String(facilityId));
  await User.updateOne({ _id: actor }, { $set: { role: 'viewer', facilities: [selected] } });
  token = jwt.sign({ id: String(actor), role: 'viewer', facilities: [String(facilityId)] },
    JWT_SECRET, { expiresIn: '10m', issuer: JWT_ISSUER, audience: JWT_AUDIENCE });
  const id = new mongoose.Types.ObjectId();
  await Contract.collection.insertOne({ _id: id, contractNumber: 'global', totalValue: 500 });
  const read = () => request(app).get('/contracts/' + id + '/value').set(headers());
  await read().expect(404);
  await User.updateOne({ _id: actor }, { $set: { facilities: [] } });
  await read().expect(403);
});

test('unavailable permission service and mismatched decisions fail closed', async () => {
  const read = () => request(app).get('/contracts/' + new mongoose.Types.ObjectId() + '/value').set(headers());
  axios.create.mockReturnValueOnce({ get: async () => { throw new Error('offline'); } });
  await read().expect(503);
  axios.create.mockReturnValueOnce({ get: async () => ({status:200, data:{
    actorId: String(actor), facilityId: String(new mongoose.Types.ObjectId()), access:'editor'
  }}) });
  await read().expect(403);
});

test('ordinary admin retains service details without commercial data and viewer cannot mutate', async () => {
  const id = new mongoose.Types.ObjectId();
  const vendor = new mongoose.Types.ObjectId();
  await Contract.collection.insertOne({ _id:id, facilityId, name:'Service', contractNumber:'SYNTHETIC',
    type:'customer', status:'active', totalValue:15000, vendorLinks:[{vendorId:vendor,
      nameSnapshot:'Service provider',coverageType:'parts-only',annualCost:1200,description:'commercial'}] });
  const path = '/contracts/' + id;
  await request(app).get(path).set(headers()).expect(200).expect(r => expect(r.body.totalValue).toBe(15000));
  await request(app).delete(path).set(headers()).expect(403);
  await request(app).post(path+'/customer-billing').set(headers()).send({}).expect(403);
  await User.updateOne({_id:actor},{$unset:{financialAccess:1}});
  const {body} = await request(app).get(path).set(headers()).expect(200);
  expect(body.vendorLinks).toEqual([{vendorId:String(vendor),nameSnapshot:'Service provider',coverageType:'parts-only'}]);
  expect(body.totalValue).toBeUndefined();
  for (const suffix of ['sigma-report','customer-billing','equipment-billing','profitability','lifecycle-intelligence','opening-inventory']) {
    await request(app).get(path+'/'+suffix).set(headers()).expect(403);
  }
});
