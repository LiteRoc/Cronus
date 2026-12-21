import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import EquipmentBilling from './EquipmentBilling';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/services/contractClient', () => ({ default: api }));
const props = { facilityId:'F', contractId:'C', section:'Equipment billing', month:'2024-10',
  setMonth:vi.fn(), navigate:vi.fn(), invoice:vi.fn(), clearFocus:vi.fn() };
function view() {
  return { facilityId:'F', contractId:'C', month:'2024-10', token:'snap', fullMonth:true,
    assets:[{ id:'A', tag:'EQ1', model:'Synthetic scanner', status:'Inactive', flags:['Check cutoff'], sources:[] }],
    comparison:{ documents:['100'], blockers:['Schedule incomplete'], actualCents:12345, expectedCents:null,
      supportedAnnualCents:0, varianceCents:null, totals:{net:12345,additional:0} },
    items:[], history:[], trend:[], invoiceHistory:[], rate:{possibleDuplicate:false} };
}
beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = function() { this.open=true; };
  HTMLDialogElement.prototype.close = function() { this.open=false; };
  api.get.mockResolvedValue({data:view()});
  api.post.mockResolvedValue({data:{...view(),saved:true}});
});
test('review and save an exclusion with explicit evidence and revision token', async () => {
  render(<EquipmentBilling {...props}/>);
  fireEvent.click(await screen.findByText(/Review →/));
  expect(screen.getByRole('button',{name:'Save decision'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Billing decision'),{target:{value:'excluded'}});
  fireEvent.change(screen.getByLabelText('Reason'),{target:{value:'Equipment retired'}});
  fireEvent.change(screen.getByLabelText('Evidence reference'),{target:{value:'Test note'}});
  fireEvent.click(screen.getByText('Save decision'));
  await waitFor(()=>expect(api.get).toHaveBeenCalledTimes(2));
  expect(api.post).toHaveBeenCalledWith('/contracts/C/equipment-billing',
    {action:'decision',assetId:'A',state:'excluded',reason:'Equipment retired',evidence:'Test note',token:'snap'},
    {headers:{'x-facility-id':'F'},params:{month:'2024-10'}});
});
test('invoice links, equipment filters and pending comparison', async () => {
  render(<EquipmentBilling {...props}/>);
  fireEvent.click(await screen.findByText('#100'));
  expect(props.invoice).toHaveBeenCalledWith('100');
  expect(screen.getByText('Confirm month')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Search equipment'),{target:{value:'absent'}});
  fireEvent.click(screen.getByText(/Clear filters/));
  expect(screen.getByText('Synthetic scanner')).toBeInTheDocument();
});
test('foreign snapshot never renders', async () => {
  api.get.mockResolvedValueOnce({data:{...view(),facilityId:'B'}});
  render(<EquipmentBilling {...props}/>);
  expect(await screen.findByText(/Unable to verify/)).toBeInTheDocument();
  expect(screen.queryByText('Synthetic scanner')).toBeNull();
});
test('a stale save reports the conflict and keeps evidence for review', async () => {
  api.post.mockRejectedValueOnce({response:{data:{error:'Refresh before saving.'}}});
  render(<EquipmentBilling {...props}/>);
  fireEvent.click(await screen.findByText(/Review →/));
  fireEvent.change(screen.getByLabelText('Billing decision'),{target:{value:'billable'}});
  fireEvent.change(screen.getByLabelText(/Annual customer/),{target:{value:'116.25'}});
  fireEvent.change(screen.getByLabelText('Reason'),{target:{value:'Opening schedule'}});
  fireEvent.change(screen.getByLabelText('Evidence reference'),{target:{value:'Test rate'}});
  fireEvent.click(screen.getByText('Save decision'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Refresh before saving.');
  expect(api.post.mock.calls[0][1].annualCents).toBe(11625);
  expect(screen.getByLabelText('Evidence reference')).toHaveValue('Test rate');
});
test('overview shortcuts open the correct sections and pending filter', async () => {
  const { rerender } = render(<EquipmentBilling {...props} section="Overview"/>);
  await screen.findByText('Equipment records');
  for (const [name, section] of [['Equipment records','Equipment'],['Verified recurring','Customer invoices'],
    ['Net billed','Reconciliation'],['Pending decisions','Equipment billing']]) {
    fireEvent.click(screen.getByRole('button',{name:new RegExp(name)}));
    expect(props.navigate).toHaveBeenLastCalledWith(section);
  }
  rerender(<EquipmentBilling {...props}/>);
  expect(await screen.findByLabelText('Filter decisions')).toHaveValue('pending');
});
test('monthly progress includes exclusions and warranties, ignores filters and leaves review pending', async () => {
  const data = view();
  const states = ['billable','excluded','warranty','review'];
  const assets = [...states, 'unconfirmed'].map((_,i) => ({...data.assets[0],id:String(i),tag:'T'+i}));
  const items = states.map((state,i) => ({assetId:String(i),from:'2024-10',until:null,state,
    annualCents:i===0 ? 10000 : undefined}));
  api.get.mockResolvedValueOnce({data:{...data,assets,items,comparison:{...data.comparison,supportedAnnualCents:10000}}});
  render(<EquipmentBilling {...props}/>);
  const progress = await screen.findByRole('progressbar');
  expect(progress).toHaveAttribute('value','3');
  expect(progress).toHaveAttribute('max','5');
  expect(screen.getByText('2 Awaiting review')).toBeInTheDocument();
  expect(screen.getAllByText('$0.00')).toHaveLength(2);
  expect(screen.getAllByText('$8.33')).toHaveLength(2);
  fireEvent.change(screen.getByLabelText('Filter decisions'),{target:{value:'pending'}});
  expect(screen.getByText(/2 of 5$/)).toBeInTheDocument();
  expect(progress).toHaveAttribute('value','3');
  expect(screen.queryByText('$0.00')).toBeNull();
});
test('switching effective month checks scope and saves the selected revision only', async () => {
  render(<EquipmentBilling {...props}/>);
  fireEvent.click(await screen.findByRole('button',{name:/^Review /}));
  fireEvent.change(screen.getByLabelText('Billing decision'),{target:{value:'excluded'}});
  fireEvent.change(screen.getByLabelText('Reason'),{target:{value:'Equipment removed from service'}});
  fireEvent.change(screen.getByLabelText('Evidence reference'),{target:{value:'Demo'}});
  api.get.mockResolvedValueOnce({data:{...view(),month:'2024-11',token:'nov'}});
  api.post.mockResolvedValueOnce({data:{...view(),month:'2024-11',saved:true}});
  fireEvent.change(screen.getByLabelText('First excluded month'),{target:{value:'2024-11'}});
  expect(screen.getByText('Save decision')).toBeDisabled();
  await screen.findByText(/Monthly CAM preview.*November 2024/);
  expect(screen.getByText(/Proposed monthly charge/)).toHaveTextContent('$0.00');
  fireEvent.click(screen.getByText('Save decision'));
  await waitFor(()=>expect(props.setMonth).toHaveBeenCalledWith('2024-11'));
  expect(api.post.mock.calls[0][1].token).toBe('nov');
  expect(api.post.mock.calls[0][2].params.month).toBe('2024-11');
});

test('cutoff resolves only for excluded months and keeps independent review flags', async () => {
  const base = view();
  const assets = [{...base.assets[0],flags:['Check cutoff','Shared serial']}];
  const first = {assetId:'A',from:'2024-10',until:'2024-11',state:'billable',annualCents:120006,reason:'Signed schedule'};
  const last = {assetId:'A',from:'2024-11',until:null,state:'excluded',reason:'Retirement'};
  const history = [last, first, first].map((item,i)=>({assetId:'A',month:item.from,actor:'Reviewer',
    date:'2024-12-01T12:00:00Z',evidence:'Record '+i,decision:{...item,until:null}}));
  api.get.mockImplementation((_,config)=>Promise.resolve({data:{...base,month:config.params.month,assets,items:[first,last],history}}));
  const page = render(<EquipmentBilling {...props}/>);
  expect(await screen.findByText('Check cutoff')).toBeInTheDocument();
  page.rerender(<EquipmentBilling {...props} month="2024-11"/>);
  expect(await screen.findByText('Cutoff recorded')).toBeInTheDocument();
  expect(screen.queryByText('Check cutoff')).toBeNull();
  expect(screen.getByText('Shared serial')).toBeInTheDocument();
  fireEvent.click(screen.getByText(/^Review →/));
  expect(screen.getByText('October 2024 only')).toBeInTheDocument();
  expect(screen.getByText('October 2024 · Superseded')).toBeInTheDocument();
  expect(screen.getByText('November 2024 onward')).toBeInTheDocument();
  expect(screen.getAllByText('$100.01')).toHaveLength(2);
  expect(screen.getByText('Record 0')).toBeInTheDocument();
});

test('later equipment stays searchable without blocking the historical month', async () => {
  const data = view();
  const later = { ...data.assets[0], id:'B', tag:'EQ2', model:'Future scanner', coverageStart:'2024-11-15' };
  api.get.mockResolvedValueOnce({data:{...data, assets:[...data.assets,later],
    items:[{assetId:'A',from:'2024-01',until:null,state:'excluded'}]}});
  render(<EquipmentBilling {...props}/>);
  expect(await screen.findByText('Added 2024-11-15')).toBeInTheDocument();
  expect(screen.getByText('1 Not yet covered')).toBeInTheDocument();
  expect(screen.getByText('0 Awaiting review')).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAttribute('max','1');
  expect(screen.getByText('Confirm month')).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Filter decisions'),{target:{value:'future'}});
  expect(screen.queryByText('Synthetic scanner')).toBeNull();
  expect(screen.getByText('Future scanner')).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:/^Review /})).toBeNull();
});

test('a month with only future assets cannot be confirmed', async () => {
  const data = view();
  api.get.mockResolvedValueOnce({data:{...data,assets:[{...data.assets[0],coverageStart:'2025-01-01'}]}});
  render(<EquipmentBilling {...props}/>);
  expect(await screen.findByText('Confirm month')).toBeDisabled();
  expect(screen.queryByRole('progressbar')).toBeNull();
  fireEvent.change(screen.getByLabelText('Filter decisions'),{target:{value:'pending'}});
  expect(screen.queryByText('Synthetic scanner')).toBeNull();
});
