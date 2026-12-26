vi.mock('@/hooks/useFinancialAccess', () => ({ useFinancialAccess: () => ({canEdit:true,canRead:true}) }));
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { SWRConfig } from 'swr';
import PartDetailPage from './PartDetailPage';
import api from '@/services/apiClient';
import { getPartById } from '@/services/partAPI';
import { getPricing, listCompanies } from '@/services/partPricingAPI';

const session = vi.hoisted(()=>({role:'technician',_id:'staff',facility:'a'}));
vi.mock('@/context/UserContext',()=>({useUser:()=>({user:session})}));
vi.mock('@/context/FacilityContext',()=>({useFacility:()=>({selectedFacilityId:session.facility})}));
vi.mock('@/services/apiClient',()=>({default:{get:vi.fn()}}));
vi.mock('@/services/partAPI',()=>({getPartById:vi.fn(),updatePart:vi.fn()}));
vi.mock('@/services/partPricingAPI',()=>({getPricing:vi.fn(),listCompanies:vi.fn(),changePricing:vi.fn()}));

beforeEach(()=>{
  vi.clearAllMocks();
  session.facility='a';
  session.role='technician';
  vi.mocked(getPartById).mockResolvedValue({_id:'p',partNumber:'Part-1',description:'Synthetic fan',manufacturerId:'maker',
    price:100,quantityOnHand:2,location:'Bay',status:'Active',createdBy:'',updatedBy:''});
  vi.mocked(listCompanies).mockImplementation(async kind=>kind==='manufacturers' ?
    [{_id:'maker',name:'Factory',status:'Active'}] :
    ['Low','Fast','Missing','Inactive','Archived'].map(name=>({_id:name,name,status:name==='Inactive'?'Inactive':'Active'})));
  vi.mocked(getPricing).mockResolvedValue({revision:7,preferredSupplierId:'Fast',
    offers:['Low','Fast','Missing','Inactive','Archived'].map((supplierId,i)=>({
      supplierId,archivedAt:i===4?'2025-01-01':undefined,
      versions:[{unitCents:[200,300,100,1,2][i],shippingCents:[500,0,null,0,0][i],leadDays:i===1?0:5,
        supplierName:supplierId,source:'quote',condition:'new',verifiedOn:'2025-01-01',
        recordedBy:'staff',recordedAt:'2025-01-01',supplierSku:'',productUrl:'',reference:''}]
    }))});
});
function tree() {
  return <SWRConfig value={{provider:()=>new Map()}}><MemoryRouter initialEntries={['/parts/p']}>
    <Routes><Route path="/parts/:partId" element={<PartDetailPage/>}/></Routes>
  </MemoryRouter></SWRConfig>;
}
const open = async(name:string)=>fireEvent.click(await screen.findByRole('button',{name}));
test('overview and comparison distinguish unknown shipping from free shipping',async()=>{
  render(tree());
  expect(await screen.findByText('Factory')).toBeInTheDocument();
  expect(getPartById).toHaveBeenCalledWith('p');
  await open('Compare suppliers');
  await screen.findByText('Missing');
  const rows=()=>screen.getAllByRole('row').slice(1);
  expect(rows()).toHaveLength(3);
  expect(rows()[0]).toHaveTextContent('Missing');
  expect(within(rows()[0]).getAllByText('Unknown')).toHaveLength(2);
  fireEvent.change(screen.getByLabelText('Sort by'),{target:{value:'delivered'}});
  expect(rows()[0]).toHaveTextContent('Fast');
  expect(rows()[0]).toHaveTextContent('Preferred');
  expect(within(rows()[0]).getAllByText('$3.00')).toHaveLength(2);
  expect(rows()[1]).toHaveTextContent('$7.00');
  expect(rows()[2]).toHaveTextContent('Missing');
});
test('where used preserves historical cost status and filters by current hospital',async()=>{
  const result = {facility:{_id:'a',name:'Alpha'},page:1,more:false,
    orders:[{id:'work',number:35,status:'Completed',completionDate:null,
      asset:{_id:'asset',ctrlNumber:'A1'},usages:[
        {source:'unknown',quantity:1,cost:null,basis:'unknown'},
        {source:'sigma',quantity:2,cost:5,basis:'catalog_default'}]}]};
  vi.mocked(api.get).mockResolvedValueOnce({data:result})
    .mockResolvedValueOnce({data:{...result,facility:{_id:'b',name:'Beta'},orders:[]}});
  const view=render(tree());
  await open('Where Used');
  expect(await screen.findByText('Unresolved')).toBeInTheDocument();
  expect(screen.getByText('$5.00')).toBeInTheDocument();
  expect(screen.getAllByText('#35')[0]).toHaveAttribute('href','/workorders/edit/work');
  expect(screen.getAllByText('A1')[0]).toHaveAttribute('href','/assets/edit/asset');
  session.facility='b';
  view.rerender(tree());
  expect(screen.queryByText('Unresolved')).toBeNull();
  expect(await screen.findByText('Beta')).toBeInTheDocument();
  expect(api.get).toHaveBeenLastCalledWith('/parts/p/usage',{params:{page:1},headers:{'x-facility-id':'b'}});
});
test('no selected facility never requests global work orders',async()=>{
  session.facility='';
  render(tree());
  await open('Where Used');
  expect(screen.getByText(/Select a facility/)).toBeInTheDocument();
  expect(api.get).not.toHaveBeenCalled();
});
test('a mismatched response is not displayed',async()=>{
  vi.mocked(api.get).mockResolvedValueOnce({data:{facility:{_id:'b',name:'Other'},page:1,orders:[]}});
  render(tree());
  await open('Where Used');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByText('Other')).toBeNull();
});
test('non-staff cannot fetch detail by direct link',()=>{
  session.role='customer';
  render(tree());
  expect(screen.getByText(/require staff access/)).toBeInTheDocument();
  expect(getPartById).not.toHaveBeenCalled();
  expect(getPricing).not.toHaveBeenCalled();
});
