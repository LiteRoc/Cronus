import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { SigmaReport } from '@/types/SigmaReport';
import FinancialPerformance from './FinancialPerformance';
import { performanceFor } from './performanceSummary';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
vi.mock('@/services/contractAPI', () => ({getSigmaContractReport: get,saveCoverageDecision:post}));
const props = {contractId:'C', facilityId:'F', initialMonth:'2024-02', showing:true,
  navigate:vi.fn(), openInvoice:vi.fn(), openMonth:vi.fn()};
function fixture(actual: number | null = 12000, fees: number | null = 30) {
  return {
    contract:{id:'C',facilityId:'F'}, period:{startDate:'2024-02-01',endDate:'2024-02-29',effectiveStart:'2024-02-01'},
    contractValue:150, activity:{total:0}, costs:{components:{},scopes:{}},
    vendorFees:{total:fees,lines:[{vendor:'Test service',days:29,amount:fees,annualCost:380}]},
    billingReconciliation:{available:true,unallocated:[],allocated:{additional:9000,net:21000,credits:-500,recurringCredits:-500},
      months:[{month:'2024-02',actualCents:actual,subtotalCents:10000,expectedCents:null,
        preliminaryCents:2000,varianceCents:null,flags:[],blockers:['Schedule incomplete'],documents:['42']}]}
  } as unknown as SigmaReport;
}
beforeEach(() => { get.mockReset().mockResolvedValue(fixture()); });

test('customer charge candidates show selected amounts separately from posted credits', async () => {
  const rows = (['earlyBilling','repeatCatchup'] as const).map((kind,index)=>({
    assetId:'A',equipment:'Unit X',kind,from:'2024-02-01',through:'2024-02-29',
    state:'Review',agreements:[],group:'G',key:kind,issue:kind,status:'pendingCredit' as const,
    charge:{start:'2024-03',documents:['inv-'+index],amountCents:10000*(index+1)}
  }));
  get.mockResolvedValue({...fixture(),coverageReview:{version:0,events:[],warnings:[],rows}});
  render(<FinancialPerformance {...props}/>);
  expect(await screen.findByText(/Selected for review \$100.00/)).toBeVisible();
  expect(screen.getByText(/Pending customer credit review .*\$300.00 for selected months/)).toBeVisible();
  fireEvent.click(screen.getByRole('checkbox',{name:/Possible repeated catch-up/}));
  expect(screen.getByText(/Selected for review \$300.00/)).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:/Open customer invoices/}));
  expect(props.navigate).toHaveBeenCalledWith('Customer invoices');
  expect(post).not.toHaveBeenCalled();
});

test('CT resolution keeps warnings, captures evidence and permits reopening from Resolved', async () => {
  const ct = {assetId:'A', equipment:'SOMATOM', kind:'history' as const, from:'2024-02-01',through:'2024-02-01',
    state:'excluded',agreements:['Block'],group:'G',key:'ct',issue:'ct-event',status:'open' as const,
    source:[{date:'2024-01-02',evidence:'Credit memo'}]};
  const data=fixture();
  data.coverageReview={version:0,events:[],warnings:['Schedule unverified'],rows:[ct]};
  get.mockResolvedValueOnce(data).mockResolvedValue({...data,coverageReview:{...data.coverageReview,
    version:1,rows:[{...ct,status:'resolved'}]}});
  post.mockResolvedValue(undefined);
  render(<FinancialPerformance {...props}/>);
  fireEvent.change(await screen.findByLabelText('Decision'),{target:{value:'resolved'}});
  expect(screen.getByLabelText('Evidence or reference')).toHaveValue('Credit memo');
  fireEvent.change(screen.getByLabelText('Reason and next step'),{target:{value:'Cancellation documented'}});
  fireEvent.click(screen.getByText('Resolve · 1'));
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox',{name:/I verified/}));
  fireEvent.click(screen.getByText('Resolve · 1'));
  expect(await screen.findByText('Resolved · 1')).toBeVisible();
  expect(post).toHaveBeenCalledWith('C','2024-02-01','2024-02-29','F',expect.objectContaining({
    keys:['ct'],verified:true,status:'resolved',version:0,evidence:'Credit memo'}));
  expect(screen.getByText(/Incomplete evidence/)).toBeVisible();
  fireEvent.click(screen.getByText('Resolved · 1'));
  expect(screen.getByLabelText('Reason for reopening')).toBeRequired();
  expect(screen.getByLabelText('Owner')).toBeRequired();
});

test('coverage queue filters within the selected report and navigates without mutations', async () => {
  const data = fixture();
  const item = {assetId:'A', equipment:'Unit A', from:'2024-02-01', through:'2024-02-29',
    state:'excluded', agreements:['Example agreement']};
  data.coverageReview = {warnings:['Verify dates'], rows:[
    {...item, kind:'bundle'}, {...item, equipment:'Unit B', assetId:'B', kind:'overlap'}]};
  get.mockResolvedValue(data);
  render(<FinancialPerformance {...props}/>);
  expect(await screen.findByText(/No portion of the fee/)).toBeVisible();
  expect(screen.getByText(/Incomplete evidence/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('Filter coverage findings'), {target:{value:'overlap'}});
  expect(screen.queryByText('Unit A')).toBeNull();
  expect(screen.getByText(/Compare duties/)).toBeVisible();
  fireEvent.click(screen.getByText(/Open billing month/));
  expect(props.openMonth).toHaveBeenCalledWith('2024-02');
  fireEvent.click(screen.getByText(/Open vendor agreements/));
  expect(props.navigate).toHaveBeenCalledWith('Vendor agreements');
  expect(get).toHaveBeenCalledTimes(1);
});

test('uses net recurring cents separately from additional charges and prorated dollars', () => {
  const data = performanceFor(fixture());
  expect(data.confirmed).toBe(false);
  expect(data.views.map(v => v.contribution)).toEqual([9000,7000,12000]);
  expect(data.views.map(v => v.margin)).toEqual(['75.00%','70.00%','80.00%']);
});
test('missing fees, missing revenue, no billing and negative billing remain distinct', () => {
  expect(performanceFor(fixture(12000,null)).views.every(v => v.contribution === null)).toBe(true);
  expect(performanceFor(fixture(null)).views[0].contribution).toBeNull();
  expect(performanceFor(fixture(0)).views[0]).toMatchObject({contribution:-3000,margin:'—'});
  expect(performanceFor(fixture(-350)).views[0]).toMatchObject({contribution:-3350,margin:'—'});
});
test('missing months or unavailable comparisons never produce partial period totals', () => {
  const data = fixture();
  data.period.endDate = '2024-03-31';
  expect(performanceFor(data).views[0].amount).toBeNull();
  data.billingReconciliation = {available:false};
  expect(performanceFor(data).views.map(v => v.amount)).toEqual([null,null,15000]);
});
test('requests the leap month only while visible, navigates and switches locally', async () => {
  const {rerender} = render(<FinancialPerformance {...props} showing={false}/>);
  expect(get).not.toHaveBeenCalled();
  rerender(<FinancialPerformance {...props}/>);
  fireEvent.click(await screen.findByText('#42'));
  expect(props.openInvoice).toHaveBeenCalledWith('42');
  expect(get).toHaveBeenCalledWith('C','2024-02-01','2024-02-29','F',true);
  fireEvent.click(screen.getByRole('button',{name:'2024-02'}));
  expect(props.openMonth).toHaveBeenCalledWith('2024-02');
  fireEvent.click(screen.getByRole('button',{name:'Contract value'}));
  expect(screen.getByText('Prorated value')).toBeVisible();
  expect(get).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText('Through'),{target:{value:'2024-01'}});
  expect(screen.getByRole('alert')).toBeVisible();
  expect(screen.queryByText('#42')).toBeNull();
});
test('drops late responses after facility switch and rejects a mismatched report', async () => {
  let resolve!: (value: SigmaReport) => void;
  get.mockReturnValueOnce(new Promise(done => {resolve = done;}));
  const {rerender} = render(<FinancialPerformance {...props}/>);
  rerender(<FinancialPerformance {...props} facilityId="another"/>);
  expect(await screen.findByRole('alert')).toBeVisible();
  await act(async () => resolve(fixture()));
  expect(screen.queryByText('#42')).toBeNull();
});
test('refresh clears visible values on failure', async () => {
  render(<FinancialPerformance {...props}/>);
  await screen.findByText('#42');
  get.mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByText('Refresh performance'));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.queryByText('#42')).toBeNull();
});

test('totals consecutive months and rejects a skipped month', () => {
  const data = fixture();
  const b = data.billingReconciliation;
  if (!b?.available) throw Error('Expected available billing');
  data.period.endDate = '2024-03-31';
  b.months[1] = {...b.months[0], month:'2024-03'};
  expect(performanceFor(data).views.map(v => v.amount)).toEqual([24000,20000,15000]);
  b.months[1].month = '2024-04';
  expect(performanceFor(data).complete).toBe(false);
});
test('filters period end dates and keeps credit evidence separate', async () => {
  get.mockResolvedValue({...fixture(),generatedAt:'2024-04-01T00:00:00Z'});
  render(<FinancialPerformance {...props} vendorLinks={[{vendorId:'v',nameSnapshot:'Example vendor',
    coverageType:'full',annualCost:380,startDate:'2023-02-12',endDate:'2024-02-11'}]}/>);
  await screen.findByText('Example vendor');
  fireEvent.change(screen.getByLabelText('Filter review topics'),{target:{value:'Vendors'}});
  expect(screen.getByText(/Recorded end 2024-02-11/)).toBeVisible();
  expect(screen.queryByText(/Schedule incomplete/)).toBeNull();
});

test('renders readable separators, navigation, missing values and chart labels', async () => {
  const {container} = render(<FinancialPerformance {...props}/>);
  expect(screen.getByRole('status')).toHaveTextContent('Loading financial performance\u2026');
  await screen.findByText('#42');
  expect(screen.getByText('Service months \u00b7 UTC \u00b7 Before direct costs and overhead')).toBeVisible();
  expect(screen.getByText('Items to review \u00b7 1')).toBeVisible();
  expect(screen.getByText('Vendor fee estimate \u00b7 $30.00')).toBeVisible();
  expect(screen.getByRole('cell', {name:'\u2014'})).toBeVisible();
  expect(screen.getByRole('button', {name:'Open reconciliation \u2192'})).toBeVisible();
  expect(screen.getByRole('button', {name:'Review agreements and history \u2192'})).toBeVisible();
  const legend = screen.getByRole('list', {name:'Chart legend'});
  expect(Array.from(legend.children, item => item.textContent)).toEqual(['Vendor fees','Contribution','Shortfall']);
  expect(container.textContent).not.toMatch(/[\u00c2\u00e2\u00e3\ufffd]/);
});
