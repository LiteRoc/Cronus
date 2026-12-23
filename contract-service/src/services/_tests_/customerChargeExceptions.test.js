import { customerChargeExceptions } from '../customerChargeExceptions.js';

const id = 'a'.repeat(24), other = 'b'.repeat(24);
const bill = {assetId:id, state:'billable', from:'2025-12', until:null, annualCents:120000,
  reason:'test',evidence:'private',decidedBy:id,decidedAt:new Date()};
const data = () => ['2025-10','2025-11','2025-12','2026-01','2026-02','2026-03'].map((month,i)=>{
  const actualCents = i<4 ? 110500 : 140500;
  const expectedCents = i<2 ? 100000 : 110000;
  return {month,actualCents,expectedCents,varianceCents:actualCents-expectedCents,
    totals:{recurringCredits:0},documents:[String(i)],adjustmentCents:0,blockers:[]};
});
function find(context=data(),items=[bill],months=context) {
  const rows=[];
  customerChargeExceptions({context,months,revision:{items},
    assets:new Map([[id,{tag:'X'}],[other,{tag:'Y'}]]),emit:r=>rows.push(r)});
  return rows;
}
test('isolates a persistent residual, preserves inputs and groups distinct issues',()=>{
  const months=data(),rows=find(months);
  expect(rows.map(r=>[r.kind,r.charge.amountCents,r.charge.documents])).toEqual([
    ['earlyBilling',10000,['0']],['earlyBilling',10000,['1']],
    ['repeatCatchup',30000,['4']],['repeatCatchup',30000,['5']]]);
  expect(new Set(rows.map(r=>r.issue)).size).toBe(4);
  expect(new Set(rows.map(r=>r.group)).size).toBe(1);
  expect(find(months,[bill],[months[5]])).toEqual([rows[3]]);
  expect(JSON.stringify(rows)).not.toContain('private');
  expect(months).toEqual(data());
});
test('one-off increases, incomplete evidence, applied credits and changed schedules do not establish a repeat',()=>{
  for(const change of [{actualCents:110500},{varianceCents:null},{totals:{recurringCredits:200}},{expectedCents:140500},{blockers:['duplicate']}]) {
    const months=data();
    Object.assign(months[5],change);
    expect(find(months).filter(r=>r.kind==='repeatCatchup')).toEqual([]);
  }
});
test('same-priced alternatives block attribution, conflicting decisions are excluded',()=>{
  expect(find(data(),[bill,{...bill,assetId:other}]).filter(r=>r.ambiguous)).toHaveLength(8);
  expect(find(data(),[bill,bill])).toEqual([]);
});
test('only exact rate matches without a transition, and changed invoices invalidate decisions',()=>{
  const m=data().slice(0,1);
  expect(find(m)).toEqual([]);
  m[0].varianceCents=10000;
  m[0].actualCents=110000;
  const [row]=find(m);
  expect(row.kind).toBe('earlyBilling');
  m[0].documents=['replacement'];
  expect(find(m)[0].material).not.toBe(row.material);
});
