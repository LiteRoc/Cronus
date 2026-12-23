import { coverageExceptions } from '../coverageExceptions.js';
import { reportPeriod } from '../sigmaReportService.js';

const a = '1'.repeat(24), b = '2'.repeat(24);
const term = { _id:'v1', vendorId:'v', nameSnapshot:'Synthetic', agreementNumber:'AGR',
  coverageType:'full', startDate:'2025-01-01', endDate:'2027-01-31', annualCost:1200, coveredAssetIds:[a] };
function review(links, state='excluded', options={}) {
  const months = (options.months ?? ['2026-05']).map(month => ({month,expectedCents:0,subtotalCents:0}));
  const revision = { approvedBy:a, approvedAt:new Date('2026-07-01'), evidence:'private-test',
    inventoryKey:'current', confirmedMonths:months.map(m => m.month),
    items:[{assetId:a,state,from:'2026-05',until:null,reason:'Test',evidence:'private-test',
      decidedBy:a,decidedAt:new Date('2026-07-01'),annualCents:state === 'billable' ? 1200 : undefined}],
    ...options.revision };
  return coverageExceptions({contract:{vendorLinks:links}, generatedAt:new Date('2026-08-01'),
    snapshot:{inventory:[{id:a, tag:'Unit A'},{id:b,tag:'Unit B'}], inventoryKey:'current',
      schedule:{revisions:[revision]}}, months, period:reportPeriod('2026-05-01', options.end ?? '2026-05-31')});
}

test('conflicting decisions and a missing successor require review, never assumed fees', () => {
  const bill = {assetId:a,state:'billable',from:'2026-04',until:null,annualCents:1200,
    reason:'Test',evidence:'private-test',decidedBy:a,decidedAt:new Date('2026-05-01')};
  const stop = {...bill,state:'excluded',annualCents:undefined,from:'2026-05'};
  for (const items of [[bill,stop],[stop,bill],[{...bill,until:'2026-05'}],[{...stop,until:undefined}]]) {
    const result = review([term],'excluded',{revision:{items}});
    expect(result.rows).toMatchObject([{kind:'verify',state:'Unverified'}]);
    expect(result.warnings).toHaveLength(1);
  }
});
test('paid terms end the day before cancellation, without computing losses or exposing evidence', () => {
  const result = review([{...term, termChanges:[{effectiveDate:'2026-05-04',cancelled:true}]}]);
  expect(result.rows).toMatchObject([{kind:'expense',from:'2026-05-01',through:'2026-05-03'}]);
  expect(JSON.stringify(result)).not.toMatch(/private|1200|loss/i);
});
test('same-day stop still prompts a boundary check, with no expense', () => {
  expect(review([{...term,termChanges:[{effectiveDate:'2026-05-01',cancelled:true}]}]).rows)
    .toMatchObject([{kind:'boundary',from:'2026-05-01'}]);
});
test('earlier agreements prompt once at the cutoff without inferring an ongoing charge', () => {
  const options = {months:['2026-05','2026-06'],end:'2026-06-30'};
  expect(review([{...term,endDate:'2026-01-31'}],'excluded',options).rows)
    .toMatchObject([{kind:'history',from:'2026-05-01',through:'2026-05-01'}]);
});
test('zero price and bundled fees still prompt review', () => {
  expect(review([{...term,annualCost:0}]).rows[0].kind).toBe('scope');
  expect(review([{...term,annualCost:0,coveredAssetIds:[a,b]}],'warranty').rows[0].kind).toBe('bundle');
});
test('group consecutive months, split revised price periods', () => {
  const options = {months:['2026-05','2026-06'],end:'2026-06-30'};
  expect(review([term],'excluded',options).rows).toMatchObject([{from:'2026-05-01',through:'2026-06-30'}]);
  const changes = [{effectiveDate:'2026-06-05',coveredAssetIds:[a],annualCost:1500}];
  expect(review([{...term,termChanges:changes}],'excluded',options).rows)
    .toMatchObject([{through:'2026-06-04'},{from:'2026-06-05'}]);
});
test('only the uncovered days prompt responsibility review', () => {
  expect(review([{...term,startDate:'2026-05-08'}],'billable').rows)
    .toMatchObject([{kind:'responsibility', from:'2026-05-01', through:'2026-05-07'}]);
});
test('partial successors do not clear unrelated equipment, even at the report boundary', () => {
  const result = review([{...term,endDate:'2026-05-31',coveredAssetIds:[a,b]},
    {...term,_id:'v2',renewedFrom:'v1',startDate:'2026-06-01'}],'billable');
  expect(result.rows).toMatchObject([{kind:'expiry',assetId:b}]);
});
test('complementary duties are not duplicates, inclusive overlap counts', () => {
  const labor = {...term,_id:'v2',coverageType:'labor-only',startDate:'2026-05-20'};
  expect(review([{...term,coverageType:'parts-only'}, labor],'billable').rows.map(r=>r.kind)).not.toContain('overlap');
  expect(review([{...term,endDate:'2026-05-20'},labor]).rows.find(r=>r.kind==='overlap'))
    .toMatchObject({from:'2026-05-20',through:'2026-05-20'});
});
test('uncertain history, missing confirmation and stale decisions do not establish expense', () => {
  for (const revision of [{confirmedMonths:[]},{inventoryKey:'old'}]) {
    const result = review([term],'excluded',{revision});
    expect(result.warnings).toHaveLength(1);
    expect(result.rows[0].kind).toBe('verify');
  }
  expect(review([{...term,responsibilityHistory:[{}]}]).rows[0].kind).toBe('verify');
});
test('unknown equipment and dates produce warnings without exposing unverified IDs', () => {
  const result = review([{...term,coveredAssetIds:['unknown-id']},{...term,datesUnverified:true}]);
  expect(result.rows).toMatchObject([{kind:'history',assetId:a}]);
  expect(result.warnings).toHaveLength(2);
  expect(JSON.stringify(result)).not.toContain('unknown-id');
});
