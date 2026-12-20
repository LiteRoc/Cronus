import { openingReview, approvalFor } from '../openingInventory.js';
import { calculateAnnualValueAsOf, proratedValueBetween } from '../contractValueService.js';

const ids = Array.from({length:33},(_,i)=>(i+1).toString(16).padStart(24,'0'));
const assets = ids.map(id=>({id,tag:'Unit '+id}));
function sample() {
  let i = 0;
  const amendments = [16,2,1,4,1,2,3,1,3].map((n,index)=>({
    _id:ids[index], amendmentNumber:'TEST.'+(index+1), date:new Date(Date.UTC(2024,index,1)),
    status:'applied', changeType:'add', totalDelta:n*100,
    items:Array.from({length:n},()=>({assetId:ids[i++],deltaValue:100})),
  }));
  return {startDate:new Date('2024-01-01'),endDate:new Date('2026-01-01'),totalValue:3299.99,amendments};
}
test('33 items, nine changes and a penny difference produce an exact preview without modifying history',()=>{
  const contract = sample();
  contract.amendments.reverse();
  const original = JSON.stringify(contract);
  const review = openingReview(contract,assets);
  expect(review.lines).toHaveLength(16);
  expect(review).toMatchObject({blocked:'',currentCents:659999,ledgerCents:330000,difference:-1});
  expect(JSON.stringify(contract)).toBe(original);
  const approved = {...contract,totalValue:1600,openingAmendmentId:review.rows[0].id};
  expect(calculateAnnualValueAsOf(approved,'2024-01-01').annualValueAsOf).toBe(1600);
  expect(calculateAnnualValueAsOf(approved,'2025-01-01').annualValueAsOf).toBe(3300);
  expect(proratedValueBetween(approved,'2024-01-01','2024-03-01')).toBeCloseTo((1600*31+1800*29)/365,8);
});
test.each([
  c=>{c.totalValue=3300.02;},
  c=>{c.amendments[1].date=c.startDate;},
  c=>{c.amendments[0].date=new Date('2024-01-02');},
  c=>{c.amendments[0].items[0].deltaValue=90;},
  c=>{c.amendments[0].items[1].assetId=ids[0];},
  c=>{c.amendments[0].changeType='remove';},
  c=>{c.amendments[0].excludeFromFinancials=true;},
])('ambiguous or unrelated contract cannot be approved %#',edit=>{
  const c=sample();
  edit(c);
  const review=openingReview(c,assets);
  expect(review.blocked).toBeTruthy();
  expect(()=>approvalFor(review,{token:review.token,confirmed:true,evidence:'A',rationale:'B'},ids[0])).toThrow();
});
test('a changed price or equipment identity invalidates approval even when the grand total is unchanged',()=>{
  const c=sample();
  const {token}=openingReview(c,assets);
  const updated = assets.map(a=>({...a,serial:'new'}));
  expect(openingReview(c,updated).token).not.toBe(token);
  c.amendments[0].items[0].deltaValue++;
  c.amendments[0].items[1].deltaValue--;
  expect(openingReview(c,assets).token).not.toBe(token);
});
test('missing equipment and invalid money fail closed',()=>{
  const c=sample();
  expect(()=>openingReview(c,[])).toThrow();
  c.totalValue=3300.001;
  expect(()=>openingReview(c,assets)).toThrow();
});
