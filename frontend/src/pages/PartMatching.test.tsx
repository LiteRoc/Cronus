import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { SWRConfig } from 'swr';
import PartCompatibility from './PartCompatibility';
import AddPartModal from './EditWorkOrder/modals/AddPartModal';
import PartExpense from './EditWorkOrder/components/PartExpense';

const {get,post,user} = vi.hoisted(()=>({get:vi.fn(),post:vi.fn(),user:{_id:'u',role:'admin'}}));
vi.mock('@/services/apiClient',()=>({default:{get,post}}));
vi.mock('@/context/FacilityContext',()=>({useFacility:()=>({selectedFacilityId:'f'})}));
vi.mock('@/context/UserContext',()=>({useUser:()=>({user})}));
vi.mock('@/services/partPricingAPI',()=>({listCompanies:async()=>[{_id:'s',name:'Supplier A'}]}));
vi.mock('@/utils/toastUtils',()=>({showSuccess:vi.fn(),showError:vi.fn()}));
beforeEach(()=>{get.mockReset();post.mockReset();user.role='admin';});
function mount(node:React.ReactNode) {
  render(<SWRConfig value={{provider:()=>new Map()}}>{node}</SWRConfig>);
}
const change=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));

test('technician sees assigned groups first and can search the remaining catalog',async()=>{
  user.role='technician';
  const attach=vi.fn();
  const other={_id:'b',partNumber:'A',description:'Other',rank:4};
  get.mockResolvedValueOnce({data:{facilityId:'f',parts:[{_id:'a',partNumber:'Z',description:'Matched',rank:1},other]}})
    .mockResolvedValue({data:{facilityId:'f',parts:[other]}});
  mount(<AddPartModal workOrderId="w" onAttachPart={attach} onClose={vi.fn()}/>);
  await screen.findByText('Z - Matched');
  expect(screen.getAllByRole('group').map(g=>g.getAttribute('label'))).toEqual(['Assigned to this template','Other catalog parts']);
  change('Select Part','a');
  change('Quantity','3');
  change('Search catalog','Other');
  expect(screen.getByText('Add')).toBeDisabled();
  await screen.findByText(/No matching assignments/);
  expect(get).toHaveBeenLastCalledWith('/parts/matching/work-order/w',{params:{q:'Other',page:1},headers:{'x-facility-id':'f'}});
  change('Select Part','b');
  click('Add');
  await waitFor(()=>expect(attach).toHaveBeenCalledWith('b',1,'unknown'));
});

test('assign a model variant or link an existing template',async()=>{
  get.mockImplementation(async url=>({data:url.endsWith('/templates')?
    {templates:[{_id:'t',manufacturer:'Maker',model:'Series'}]}:{templates:[],models:[]}}));
  mount(<PartCompatibility id="p" admin/>);
  await screen.findByText('Link model');
  change('Equipment manufacturer','Maker');
  change('Model','Series');
  change('Model number (optional)','12');
  click('Link model');
  await waitFor(()=>expect(post).toHaveBeenCalledWith('/parts/matching/p',{action:'add',manufacturer:'Maker',model:'Series',modelNumber:'12'}));
  change('Find template','Series');
  await screen.findByText('Link template');
  click('Link template');
  expect(post).toHaveBeenLastCalledWith('/parts/matching/p',{action:'add',templateId:'t'});
});

const expense={workId:'w',usageId:'line',quantity:3,revision:2,refresh:vi.fn()};
test('technicians have read-only assignments and no expense controls',async()=>{
  user.role='technician';
  get.mockResolvedValue({data:{templates:[],models:[]}});
  mount(<><PartCompatibility id="p" admin={false}/><PartExpense {...expense}/></>);
  await screen.findByText('No linked models.');
  expect(screen.queryByText('Link model')).toBeNull();
  expect(screen.queryByText('Review part expense')).toBeNull();
});
test('expense requires explicit shipping and tax, and applies them once per line',async()=>{
  get.mockResolvedValue({data:[]});
  mount(<PartExpense {...expense}/>);
  click('Review part expense');
  await waitFor(()=>expect(screen.getByLabelText('Expense treatment')).toBeEnabled());
  change('Expense treatment','purchase');
  await screen.findByText('Supplier A');
  change('Supplier','s');
  change('Invoice or PO reference','PO1');
  change('Unit price','10.20');
  change('Line shipping','4.01');
  expect(screen.getByText('Save expense')).toBeDisabled();
  change('Line tax','0');
  expect(screen.getByText(/New line cost/)).toHaveTextContent('$34.61');
  change('Evidence or reason','Invoice checked');
  click('Save expense');
  await waitFor(()=>expect(post).toHaveBeenCalledWith('/workorders/w/part-usages/line/expense',
    {revision:2,treatment:'purchase',supplierId:'s',unitCents:1020,shippingCents:401,taxCents:0,reference:'PO1',evidence:'Invoice checked'},
    {headers:{'x-facility-id':'f'}}));
});
