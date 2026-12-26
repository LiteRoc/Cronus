import { beforeAll, afterAll, test, expect } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import mongoose from 'mongoose';
import { createIsolatedMongoHarness } from '../../test/mongoMemoryHarness.mjs';
import auth from '../authRouter.js';
import { authenticateToken } from '../../middleware/authMiddleware.js';
import boundary from '../../middleware/financialBoundary.js';
import orders from '../workOrderRouter.js';
import assets from '../assetsRouter.js';
import interactions from '../interactionRouter.js';
import User from '../../models/User.js';
import Facility from '../../models/Facility.js';
import WorkOrder from '../../models/WorkOrder.js';
import Asset from '../../models/Asset.js';
import Interaction from '../../models/Interaction.js';

const app = express();
app.use(express.json());
app.use('/auth', auth);
app.use(['/workorders','/assets','/interactions'], authenticateToken, boundary);
app.use('/workorders', orders);
app.use('/assets', assets);
app.use('/interactions', interactions);
const id = () => new mongoose.Types.ObjectId();
const facilityId = id(), assetId = id(), order = id(), message = id();
const credentials = {};
let harness;
beforeAll(async () => {
  harness = await createIsolatedMongoHarness(mongoose);
  await Facility.collection.insertOne({_id:facilityId, name:'Test'});
  for (const name of ['technician','admin','viewer','editor']) {
    const email = name+'@example.test', password = 'fixture-only-'+name;
    await User.create({ username:name, email, password, facilities:[facilityId], facilityId,
      role:name==='technician' ? name : 'admin',
      financialAccess:['viewer','editor'].includes(name) ? name : undefined });
    const login = await request(app).post('/auth/login').send({email,password}).expect(200);
    credentials[name] = { Authorization:'Bearer '+login.body.token, 'x-facility-id':String(facilityId) };
  }
  await Asset.collection.insertOne({_id:assetId,facilityId,ctrlNumber:'Test',
    attributes:{serviceResponsibility:'Partner',truAssetImport:{cells:[{header:'Purchase Cost',value:98765}]}},
    documents:['private.pdf'],images:['private.png']});
  await WorkOrder.collection.insertOne({_id:order,facilityId,assetId,status:'Open',
    description:'Private repair $1234',vendorService:{vendorName:'Partner',serviceNotes:'Invoice 991',sourceDocument:'private.pdf'},
    vendorServiceHistory:[{previous:{serviceNotes:'old quote $90'}}],timeLogs:[],partsUsed:[]});
  await Interaction.collection.insertMany([
    {_id:message,facilityId,visibility:'operational',summary:'Follow up',body:'Private refund $1234'},
    {_id:id(),facilityId,visibility:'operational',summary:'Check pump',body:'Test completed'}
  ]);
}, 30000);
afterAll(async () => { await harness?.stop(); });
test.each(['technician','admin'])('%s cannot retrieve private history or overwrite hidden values',async name=>{
  const get = path => request(app).get(path).set(credentials[name]).expect(200);
  expect((await get('/workorders?q=Private')).body.total).toBe(0);
  const w = await get('/workorders/'+order);
  expect(w.text).toContain('Partner');
  expect(w.text).not.toMatch(/Private|991|private.pdf|old quote/);
  const a = await get('/assets/'+assetId);
  expect(a.text).not.toMatch(/98765|private|1234|Purchase Cost/i);
  expect(a.text).toContain('Partner');
  expect((await get('/interactions')).body.total).toBe(1);
  expect((await get('/interactions?search=Private')).body.total).toBe(0);
  await request(app).get('/interactions/'+message).set(credentials[name]).expect(404);
  await request(app).put('/workorders/'+order).set(credentials[name]).send({description:'Replacement'}).expect(403);
  await request(app).patch('/workorders/'+order+'/vendor-service').set(credentials[name])
    .send({expectedRevision:0,serviceNotes:'Replacement'}).expect(403);
  await request(app).put('/assets/'+assetId).set(credentials[name]).send({attributes:{}}).expect(403);
});
test.each(['technician','admin','viewer'])('%s can save operational asset changes without replacing hidden data', async name=>{
  const _id = id(), path = '/assets/'+_id;
  const preserved = {
    attributes:{serviceResponsibility:'Team',truAssetImport:{cells:[{value:12345}]}},
    notes:'Invoice 345', purchaseCost:12345, budgetValue:9800, contractValue:400,
    documents:['private.pdf'],images:['private.png'],
  };
  await Asset.collection.insertOne({_id,facilityId,ctrlNumber:'Edit-'+name,manufacturer:'Fixture',
    model:'Pump',locationNote:'A',maintenanceSchedule:{frequency:'Monthly'},...preserved});
  const put = body => request(app).put(path).set(credentials[name]).send(body);
  await put({locationNote:'B'}).expect(200);
  await put({maintenanceSchedule:{frequency:'Monthly',intervalMonths:1}}).expect(200);
  await put({attributes:{}}).expect(403);
  await put({notes:''}).expect(403);
  await put({locationNote:'C',purchaseCost:0}).expect(403);
  const saved = await request(app).get(path).set(credentials.editor).expect(200);
  expect(saved.body).toMatchObject({...preserved,locationNote:'B',
    maintenanceSchedule:{frequency:'Monthly',intervalMonths:1}});
});

test.each(['viewer','editor'])('%s retains original historical records', async name=>{
  const get = path => request(app).get(path).set(credentials[name]).expect(200);
  expect((await get('/workorders/'+order)).body.description).toBe('Private repair $1234');
  expect((await get('/assets/'+assetId)).text).toContain('98765');
  expect((await get('/interactions/'+message)).body.interaction.body).toBe('Private refund $1234');
});
test('a viewer cannot edit or archive a financial interaction',async()=>{
  await request(app).patch('/interactions/'+message).set(credentials.viewer).send({body:'changed'}).expect(404);
  await request(app).patch('/interactions/'+message+'/archive').set(credentials.viewer).send({}).expect(404);
  expect((await Interaction.findById(message)).body).toBe('Private refund $1234');
});
test('operational service notes stay readable and financial references stay private', async()=>{
  const _id = id();
  await WorkOrder.collection.insertOne({_id,facilityId,assetId,status:'Open',description:'Replace pump',
    vendorService:{serviceNotes:'Pressure checked',coverage:'contract'},timeLogs:[{description:'See receipt.pdf'}],partsUsed:[]});
  const response = await request(app).get('/workorders/'+_id).set(credentials.technician).expect(200);
  expect(response.body.vendorService.serviceNotes).toBe('Pressure checked');
  expect(response.body.vendorService.coverage).toBe('contract');
  expect(response.text).not.toContain('receipt.pdf');
  await request(app).put('/workorders/'+_id).set(credentials.viewer).send({description:'USD 100'}).expect(403);
});
