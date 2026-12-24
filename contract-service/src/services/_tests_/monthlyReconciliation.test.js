import { monthlyReconciliation, previewReconciliation } from '../monthlyReconciliation.js';
import { validateAmendmentDraftInput, applyApprovedAmendmentToContract } from '../amendmentLifecycleService.js';
import { billingSnapshot } from '../billingSnapshot.js';
import { reportPeriod } from '../sigmaReportService.js';

const id = n => String(n).padStart(24, '0');
const scope = { contractId:id(1), facilityId:id(2) };
const date = new Date('2025-01-01');
const contract = { _id:id(1), type:'customer', facilityId:id(2), totalValue:12000, coveredAssets:[id(3)],
  startDate:date, endDate:new Date('2026-01-01'), amendments:[] };
const core = {post: async (_, {assetIds}) => ({data:{assets:assetIds.map(_id=>({_id,facilityId:id(2)}))}})};
const charge = (month, amountCents) => {
  const end = ['31','28','31','30'][Number(month)-1];
  const periodEnd = '2025-' + month + '-' + end;
  return { kind:'invoice', status:'verified', data:{documentNumber:'D-'+month,documentDate:periodEnd,
    periodStart:'2025-'+month+'-01',periodEnd,
    lines:[{_id:month,category:'recurring',amountCents}]} };
};
const item = {assetId:id(3),from:'2025-01',until:null,state:'billable',annualCents:1200000,
  reason:'Test',evidence:'private',decidedBy:id(4),decidedAt:date};
async function run(documents, options={}) {
  const groups=[{...scope,documents}];
  const input={contract,scope,core,groups,...options.inputs};
  const initial=await billingSnapshot(input);
  const confirmedMonths=options.confirmed ?? [];
  const prior={items:[item],approvedAt:date,approvedBy:id(4),evidence:'private',
    inventoryKey:initial.inventoryKey,confirmedMonths,
    invoiceChecks:confirmedMonths.map(month=>({month,status:'complete',evidence:'private',fingerprint:initial.fingerprint})),
    ...options.prior};
  const snapshot=await billingSnapshot({...input,prior});
  return monthlyReconciliation({contract:input.contract,groups,snapshot,
    period:reportPeriod(options.start ?? '2025-01-01',options.end ?? '2025-01-31'),
    generatedAt:options.now ?? new Date('2026-02-01')});
}

test.each([2, 6])('one invoice with %i recurring lines remains comparable after confirmation', async count => {
  const invoice = charge('01', 100000);
  for (let n = 1; n < count; n++) {
    invoice.data.lines.push({ _id: id(n), category: 'recurring', amountCents: 125 });
  }
  const difference = (count - 1) * 125;
  const pending = await run([invoice]);
  expect(pending.months[0]).toMatchObject({ preliminaryCents: difference, varianceCents: null });
  const confirmed = await run([invoice], { confirmed: ['2025-01'] });
  expect(confirmed.months[0]).toMatchObject({ actualCents: 100000 + difference, varianceCents: difference });
  expect(confirmed.summary.netCents).toBe(difference);
});

test('partial range separates signed confirmed totals, preliminary and missing',async()=>{
  const r=await run([charge('01',110000),charge('02',96000),charge('03',105000)],
    {confirmed:['2025-01','2025-02'],end:'2025-04-30'});
  expect(r.summary).toEqual({aboveCents:10000,belowCents:4000,netCents:6000});
  expect(r.comparableCount).toBe(2);
  expect(r.varianceCents).toBeNull();
  expect(r.months[2]).toMatchObject({preliminaryCents:5000,varianceCents:null,subtotalCents:100000});
  expect(r.months[3]).toMatchObject({actualCents:null,preliminaryCents:null});
  expect(JSON.stringify(r)).not.toContain('private');
});
test('opposing differences remain visible at zero net',async()=>{
  const r=await run([charge('01',107500),charge('02',92500)],{confirmed:['2025-01','2025-02'],end:'2025-02-28'});
  expect(r.summary).toEqual({aboveCents:7500,belowCents:7500,netCents:0});
});
test('preliminary zero stays pending and adjustments remain separate', async()=>{
  const doc=charge('01',101000);
  doc.data.lines.push({_id:'adj',category:'adjustment',amountCents:-1000});
  const r=await run([doc]);
  expect(r.summary).toBeNull();
  expect(r.months[0]).toMatchObject({status:'pending',preliminaryCents:0,recurringChargeCents:101000,adjustmentCents:-1000});
});
test.each([
  ['duplicate',{},[charge('01',10)]],
  ['draft',{},[{...charge('01',1),status:'draft'}]],
  ['open',{now:date}],['partial',{start:'2025-01-02'}],
  ['stale equipment',{prior:{inventoryKey:'old'}}],
  ['stale invoice',{confirmed:['2025-01'],prior:{invoiceChecks:[{month:'2025-01',fingerprint:'old',status:'complete',evidence:'old'}]}}],
  ['unresolved',{prior:{items:[]}}],['invalid revision',{prior:{approvedBy:null}}],
  ['unallocated',{},[{...charge('01',9),data:{...charge('01',9).data,periodStart:null}}]],
])('%s blocks both differences',async(_,opts,extra=[])=>{
  const r=await run([charge('01',110000),...extra],opts);
  expect(r.months[0]).toMatchObject({varianceCents:null,preliminaryCents:null});
  expect(r.summary).toBeNull();
});
test('later addition blocks only its eligible month until decided',async()=>{
  const addition={date:new Date('2025-02-15'),status:'applied',changeType:'add',items:[{assetId:id(5)}],totalDelta:30};
  const r=await run([charge('01',101000),charge('02',101000)],{end:'2025-02-28',
    inputs:{contract:{...contract,amendments:[addition]}}});
  expect(r.months.map(m=>m.preliminaryCents)).toEqual([1000,null]);
});

test('confirmed no billing is zero only with independent evidence',async()=>{
  const r=await run([],{confirmed:['2025-01'],prior:{invoiceChecks:[]}});
  expect(r.months[0].actualCents).toBeNull();
  const groups=[];
  const input={core,scope,contract,groups};
  const {fingerprint,inventoryKey}=await billingSnapshot(input);
  const snapshot=await billingSnapshot({...input,prior:{inventoryKey,items:[item],approvedAt:date,
    approvedBy:id(4),evidence:'test',confirmedMonths:['2025-01'],
    invoiceChecks:[{month:'2025-01',fingerprint,status:'no-recurring',evidence:'check'}]}});
  const result=monthlyReconciliation({contract,groups,snapshot,period:reportPeriod('2025-01-01','2025-01-31'),
    generatedAt:new Date('2025-02-01')});
  expect(result.months[0]).toMatchObject({actualCents:0,varianceCents:-100000,preliminaryCents:null});
});

test('late full credit preserves both links and a true zero',async()=>{
  const credit={kind:'credit',status:'verified',data:{documentNumber:'CM',documentDate:'2025-04-30',
    lines:[{category:'credit',originalLineId:'01',amountCents:-100000}]}};
  const r=await run([charge('01',100000),credit],{confirmed:['2025-01']});
  expect(r.months[0]).toMatchObject({documents:['CM','D-01'],actualCents:0,varianceCents:-100000});
});

test('check duplicate opening value at each monthly cutoff',async()=>{
  const change={date:new Date('2025-02-01'),status:'applied',changeType:'add',items:[],totalDelta:12000};
  const r=await run([charge('01',110000),charge('02',110000)],{end:'2025-02-28',
    inputs:{contract:{...contract,amendments:[change]}}});
  expect(r.months.map(row=>row.preliminaryCents)).toEqual([10000,null]);
  expect(r.months[1].blockers).toContain('Opening baseline unresolved');
});

describe('coverage corrections', () => {
  const confirmedMonths = ['2025-01','2025-02','2025-03'];
  const groups = [{ ...scope, documents: ['01','02','03'].map(m => charge(m, 120000)) }];
  const input = { contract, scope, groups, core };
  const removal = { changeType:'remove', date:new Date('2025-02-01'), amendmentNumber:'R1',
    status:'applied', totalDelta:0, items:[{ assetId:id(3), deltaValue:0 }] };
  const after = { ...contract, coveredAssets:[], amendments:[removal] };
  async function baseline() {
    const { inventoryKey, fingerprint } = await billingSnapshot(input);
    const { annualCents, ...excluded } = item;
    return { approvedAt:date, approvedBy:id(4), evidence:'review', confirmedMonths, inventoryKey,
      items:[{ ...item, until:'2025-02' }, { ...excluded, from:'2025-02', state:'excluded' }],
      invoiceChecks:confirmedMonths.map(month=>({ month, status:'complete', evidence:'review', fingerprint })) };
  }
  test.each(['draft','submitted','approved','declined','voided'])('%s leaves billing intact',async status => {
    const prior = await baseline();
    const snapshot = await billingSnapshot({ ...input, prior,
      contract:{ ...contract, amendments:[{ ...removal, status }] } });
    expect(snapshot.latest).toEqual(prior);
  });
  test('exact exclusions preserve history without mutating the stored confirmation',async () => {
    const prior = await baseline();
    const snapshot = await billingSnapshot({ ...input, prior, contract:after });
    expect(snapshot.inventory[0].current).toBe(false);
    expect(snapshot.latest.inventoryKey).not.toBe(prior.inventoryKey);
    expect(snapshot.latest.items).toEqual(prior.items);
    expect(snapshot.confirmations).toHaveLength(3);
    expect(previewReconciliation({ contract:after, groups, snapshot, confirmedMonths,
      generatedAt:new Date('2026-02-01') })).toEqual({total:3,comparable:3,review:[]});
    const stale = await billingSnapshot({ ...input, prior, contract:after, groups:[] });
    expect(stale.confirmations).toHaveLength(0);
    const changed = await billingSnapshot({ ...input, prior, contract:{ ...after, totalValue:999 } });
    expect(changed.latest.confirmedMonths).toEqual([]);
  });
  test('a billing conflict drops only the affected month and its invoice check',async () => {
    const prior = await baseline();
    prior.items[0].until = prior.items[1].from = '2025-03';
    const snapshot = await billingSnapshot({ ...input, prior, contract:after });
    expect(snapshot.latest.confirmedMonths).toEqual(['2025-01','2025-03']);
    expect(snapshot.confirmations.map(c=>c.month)).toEqual(['2025-01','2025-03']);
    expect(prior.confirmedMonths).toHaveLength(3);
  });
  test.each([100,-100])('priced removal %i reduces annual value once and preserves earlier months',async deltaValue => {
    const prior = await baseline();
    const draft = validateAmendmentDraftInput({ ...removal, items:[{assetId:id(3),deltaValue}] });
    expect(draft.totalDelta).toBe(-100);
    const snapshot = await billingSnapshot({ ...input, prior,
      contract:{ ...after, amendments:[{...removal,...draft}] } });
    expect(snapshot.latest.confirmedMonths).toEqual(['2025-01']);
  });
  test('legacy positive removal cannot be applied', () => {
    const invalid = { ...contract, amendments:[{ ...removal, status:'approved', totalDelta:50,
      items:[{ assetId:id(3), deltaValue:50 }] }], toObject(){return this;} };
    expect(()=>applyApprovedAmendmentToContract(invalid,0,null)).toThrow(/Recreate/);
    expect(invalid.coveredAssets).toEqual([id(3)]);
  });
});
