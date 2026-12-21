import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayString, renewalRows, vendorSnapshot } from '../vendorPeriods.js';

const today = '2026-01-01';
const date = n => dayString(Date.parse(today) + 86400000*n);
const link = {_id:'first',vendorId:'v',startDate:date(-100),endDate:date(30),coveredAssetIds:['one'],annualCost:100};
const row = (fields, ...others) => renewalRows({vendorLinks:[{...link,...fields},...others]}, today)[0];

test('inclusive UTC renewal windows distinguish uncertainty from expiration', () => {
  for (const days of [0,1,30,31,60,61,90,91,120]) {
    const result = row({endDate:date(days)});
    assert.equal(result.threshold,Math.max(30,30*Math.ceil(days/30)));
    assert.equal(result.status,'Due soon');
  }
  assert.equal(row({endDate:date(121)}).status,'Active');
  assert.equal(row({endDate:date(-1)}).status,'Past end date');
  for (const endDate of [undefined,'invalid',date(-1)]) {
    assert.equal(row({endDate,datesUnverified:true}).status,'Verify dates');
  }
});

test('only contiguous verified successor coverage resolves a renewal', () => {
  const next = {...link,_id:'next',renewedFrom:link._id,startDate:date(31),endDate:date(300)};
  assert.equal(row({},next).status,'Renewed');
  for (const override of [{startDate:date(32)},{datesUnverified:true},{coveredAssetIds:['two']},{vendorId:'other'}])
    assert.equal(row({},{...next,...override}).status,'Due soon');
});

test('scheduled changes leave current prices and equipment alone', () => {
  const scheduled = {...link,termChanges:[{effectiveDate:date(1),annualCost:200,coveredAssetIds:['two']}]};
  assert.equal(vendorSnapshot(scheduled,today).annualCost,100);
  assert.deepEqual(vendorSnapshot(scheduled,today).coveredAssetIds,['one']);
  assert.equal(vendorSnapshot(scheduled,date(1)).annualCost,200);
});

test('cancellation stays scheduled through the final covered day', () => {
  const changes = {termChanges:[{effectiveDate:date(1),cancelled:true,annualCost:0}]};
  assert.equal(row(changes).status,'Cancellation scheduled');
  assert.equal(renewalRows({vendorLinks:[{...link,...changes}]},date(1))[0].status,'Cancelled');
});
