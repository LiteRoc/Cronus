import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proratedValueBetween } from '../contractValueService.js';
import { agreementEstimate } from '../vendorAgreements.js';
import { expectedBilling } from '../expectedBilling.js';
import { reconcileBilling } from '../billingReconciliation.js';
import { buildSigmaReport, reportPeriod } from '../sigmaReportService.js';

const sample = (last, first='2026-01-01') => ({
  _id:'1'.repeat(24), facilityId:'2'.repeat(24), type:'customer', name:'Example',
  startDate:new Date(first), endDate:new Date(last), totalValue:3650, amendments:[],
  vendorLinks:[{annualCost:365,startDate:'2026-01-01',endDate:'2029-01-01'}]
});

for (const [from,to,last,days,flag] of [
  ['2027-01-01','2027-06-30','2027-06-30',181],
  ['2027-06-01','2027-06-30','2027-06-30',30],
  ['2027-06-30','2027-06-30','2027-06-30',1,'Partial report month'],
  ['2027-07-01','2027-07-31','2027-06-30',0,'Outside contract'],
  ['2027-06-01','2027-06-30','2027-06-01',1,'Partial contract month'],
  ['2028-02-01','2028-02-29','2028-02-29',29],
  ['2027-06-01','2027-06-29','2027-06-30',29,'Partial report month'],
  ['2027-12-01','2028-01-31','2027-12-31',31,'Outside contract'],
  ['2027-03-01','2027-03-31','2027-03-31',31]
]) test(from+' through '+to+' with customer end '+last, () => {
  const contract=sample(last), period=reportPeriod(from,to);
  const args={contract,period,groups:[],generatedAt:new Date('2029-01-01')};
  assert.equal(proratedValueBetween(contract,period.start,period.endExclusive), days*10);
  assert.equal(agreementEstimate(contract,period.start,period.endExclusive).total,days);
  for (const billing of [expectedBilling(args),reconcileBilling(args)]) {
    assert.deepEqual(billing.months.at(-1).flags.filter(f=>/Partial|Outside/.test(f)),flag?[flag]:[]);
  }
});

test('single day report includes the entire day in the inclusive Core query',async()=>{
  const contract=sample('2027-06-30','2027-06-30');
  let params;
  const coreClient={get:async (_,options)=>{params=options.params;return {data:{workOrders:[]}};}};
  const report=await buildSigmaReport({contract,coreClient,period:reportPeriod('2027-06-30','2027-07-01'),generatedAt:new Date('2028-01-01')});
  assert.equal(params.end,'2027-06-30T23:59:59.999Z');
  assert.equal(report.contractValue,10);
  assert.equal(report.vendorFees.total,1);
});

test('vendor coverage ends independently and a time-specific end remains exact',()=>{
  const c=sample('2027-06-30'), from=new Date('2027-06-01'), until=new Date('2027-07-02');
  c.vendorLinks[0].endDate='2027-06-29';
  assert.equal(agreementEstimate(c,from,until).total,29);
  c.vendorLinks[0].endDate='2027-06-30';
  assert.equal(agreementEstimate(c,from,until).total,30);
  assert.equal(proratedValueBetween({...c,type:'vendor'},from,until),290);
  assert.equal(proratedValueBetween(sample('2027-06-30T12:00Z'),from,until),295);
  assert.equal(proratedValueBetween(c,from,new Date('2027-06-30T12:00Z')),295);
});
