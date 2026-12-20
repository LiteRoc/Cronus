import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import OpeningInventory from './OpeningInventory';

const api = vi.hoisted(()=>({get:vi.fn(),post:vi.fn()}));
vi.mock('@/services/contractClient',()=>({default:api}));
const scope = {facilityId:'F',contractId:'C'};
const props = {...scope,onApproved:vi.fn()};
const review = {baseCents:12499,ledgerCents:12500,currentCents:24999,difference:-1,duplicate:true,
  blocked:'',token:'snap',rows:[{id:'a',number:'A1',date:'2024-01-01',amount:10000}],
  lines:[{id:'x',model:'Test model',amount:10000}]};
beforeEach(()=>{
  vi.resetAllMocks();
  api.get.mockResolvedValue({data:{...scope,review}});
});
function complete() {
  fireEvent.change(screen.getByLabelText('Evidence reference'),{target:{value:'Signed schedule'}});
  fireEvent.change(screen.getByLabelText(/Reason for correction/),{target:{value:'Import duplicated'}});
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Approve opening inventory'));
}
test('previews the original inventory and requires evidence and an explicit approval',async()=>{
  render(<OpeningInventory {...props}/>);
  expect(await screen.findByText(/Approve opening inventory/)).toBeDisabled();
  expect(screen.getByText(/\$249.99.*\$125.00/)).toBeInTheDocument();
  fireEvent.click(screen.getByText(/Opening equipment/));
  expect(screen.getByText(/Test model/)).toBeVisible();
  expect(api.post).not.toHaveBeenCalled();
  api.post.mockResolvedValue({data:{...scope,saved:true}});
  api.get.mockResolvedValue({data:{...scope,approval:{number:'A1',actor:'Reviewer',at:'2024-01-10',
    evidence:'Signed schedule',rationale:'Import duplicated',previousBaseCents:12499,openingCents:10000,ledgerCents:12500}}});
  complete();
  expect(await screen.findByText(/Opening inventory approved/)).toBeVisible();
  expect(screen.getByText(/Signed schedule/)).toBeVisible();
  expect(api.post).toHaveBeenCalledWith('/contracts/C/opening-inventory',
    {token:'snap',evidence:'Signed schedule',rationale:'Import duplicated',confirmed:true},
    {headers:{'x-facility-id':'F'}});
  expect(props.onApproved).toHaveBeenCalledOnce();
});
test('ambiguous data cannot be approved',async()=>{
  api.get.mockResolvedValue({data:{...scope,review:{...review,blocked:'Check opening prices'}}});
  render(<OpeningInventory {...props}/>);
  expect(await screen.findByText('Check opening prices')).toBeVisible();
  expect(screen.queryByText('Approve opening inventory')).toBeNull();
});
test('rejects a wrong facility and prevents a blind retry after stale approval',async()=>{
  api.get.mockResolvedValueOnce({data:{...scope,facilityId:'X',review}});
  render(<OpeningInventory {...props}/>);
  fireEvent.click(await screen.findByText('Reload review'));
  await screen.findByText('Approve opening inventory');
  api.post.mockRejectedValueOnce(new Error('stale'));
  complete();
  await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Reload'));
  expect(screen.queryByText('Approve opening inventory')).toBeNull();
  expect(props.onApproved).not.toHaveBeenCalled();
});
