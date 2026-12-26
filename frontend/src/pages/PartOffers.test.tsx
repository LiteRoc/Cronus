vi.mock('@/hooks/useFinancialAccess', () => ({ useFinancialAccess: () => ({canEdit:true,canRead:true}) }));
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { SWRConfig } from 'swr';
import PartsPage from './PartsPage';
import { getParts, updatePart } from '@/services/partAPI';
import { changePricing, getPricing, listCompanies, saveCompany, type Pricing } from '@/services/partPricingAPI';

const session = vi.hoisted(() => ({ role:'admin' }));
vi.mock('@/context/UserContext', () => ({useUser: () => ({user:session})}));
vi.mock('@/services/partAPI', () => ({getParts:vi.fn(), updatePart:vi.fn()}));
vi.mock('@/services/partPricingAPI', () => ({
  listCompanies:vi.fn(), saveCompany:vi.fn(), getPricing:vi.fn(), changePricing:vi.fn()
}));
const version = {unitCents:4321, shippingCents:null, leadDays:0, condition:'new', supplierSku:'S',
  productUrl:'', source:'listing', reference:'', verifiedOn:'2025-01-01',
  supplierName:'Test Works', recordedBy:'user', recordedAt:'2025-01-01T12:00:00Z'};
const book: Pricing = {revision:2, preferredSupplierId:'s', offers:[
  {supplierId:'s', versions:[{...version, unitCents:4567}, version]},
  {supplierId:'b', versions:[{...version, supplierName:'Beta', shippingCents:0, unitCents:4100}]}
]};
beforeEach(() => {
  vi.clearAllMocks();
  session.role = 'admin';
  vi.mocked(getParts).mockResolvedValue([{_id:'p',partNumber:'P1',description:'Fan',price:10,quantityOnHand:1,
    location:'',status:'Active',createdBy:'',updatedBy:''}]);
  vi.mocked(listCompanies).mockImplementation(async kind => kind === 'manufacturers'
    ? [{_id:'m',name:'Test Works',status:'Active'}]
    : [{_id:'s',name:'Test Works',status:'Active'},{_id:'b',name:'Beta',status:'Active'}]);
  vi.mocked(getPricing).mockResolvedValue({revision:0,preferredSupplierId:null,offers:[]});
  vi.mocked(changePricing).mockResolvedValue(book);
});
const click = (name: string) => fireEvent.click(screen.getByRole('button',{name}));
const enter = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name),{target:{value}});
async function show() {
  render(<SWRConfig value={{provider:() => new Map()}}><PartsPage/></SWRConfig>);
  await screen.findByText('Fan');
}
test('separate maker and seller roles, exact cents, no implied shipping charge', async () => {
  await show();
  click('Pricing');
  await screen.findByText('Add offer');
  enter('Manufacturer','m');
  click('Save manufacturer');
  await screen.findByText('Manufacturer saved.');
  expect(updatePart).toHaveBeenCalledWith('p',{manufacturerId:'m'});
  click('Add offer');
  enter('Supplier','s');
  enter('Unit price (USD)','43.21');
  enter('Verified on','2025-01-01');
  click('Save offer');
  await screen.findByText('Supplier pricing saved.');
  expect(changePricing).toHaveBeenCalledWith('p',0,expect.objectContaining({
    supplierId:'s',unitCents:4321,shippingCents:null,source:'listing',verifiedOn:'2025-01-01'
  }));
  expect(updatePart).toHaveBeenCalledTimes(1);
});
test('history, comparison and switching the preferred supplier', async () => {
  vi.mocked(getPricing).mockResolvedValue(book);
  vi.mocked(changePricing).mockResolvedValue({...book,revision:3,preferredSupplierId:'b'});
  await show();
  click('Pricing');
  await screen.findByText('Price history (2)');
  expect(screen.getByText(/\$45.67/)).toBeInTheDocument();
  expect(screen.getAllByText(/Shipping Unknown/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/Shipping \$0.00/).length).toBeGreaterThan(0);
  click('Make preferred');
  await waitFor(() => expect(screen.getByText('Preferred').parentElement).toHaveTextContent('Beta'));
  expect(changePricing).toHaveBeenCalledWith('p',2,{action:'prefer',supplierId:'b'});
});
test('only admins manage supplier identities', async () => {
  session.role = 'technician';
  await show();
  click('suppliers');
  await screen.findByText('Beta');
  expect(screen.queryByText('Add supplier')).toBeNull();
  expect(screen.queryByText('Edit')).toBeNull();
});
test('admin can inactivate a supplier and preserve directory fields', async () => {
  await show();
  click('suppliers');
  await screen.findByText('Beta');
  fireEvent.click(screen.getAllByText('Edit')[0]);
  enter('Status','Inactive');
  enter('Email','test@example.invalid');
  click('Save supplier');
  await waitFor(() => expect(saveCompany).toHaveBeenCalledWith('suppliers','s',
    expect.objectContaining({status:'Inactive',contactEmail:'test@example.invalid'})));
});
test('customer catalog has no internal pricing or directory controls', async () => {
  session.role = 'customer';
  await show();
  expect(screen.queryByText('Pricing')).toBeNull();
  expect(screen.queryByText('suppliers')).toBeNull();
  expect(listCompanies).not.toHaveBeenCalled();
  expect(getPricing).not.toHaveBeenCalled();
});
