import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi, beforeEach } from 'vitest';
import { getCostReview, saveCostReview, type CostReview } from '@/services/workOrderAPI';
import WorkOrderCostReview from './WorkOrderCostReview';

vi.mock('@/services/workOrderAPI', () => ({getCostReview: vi.fn(), saveCostReview: vi.fn()}));
const info: CostReview = {
  token: 'version-1', revision:1, approved:false, history:[], vendor:{covered:0},
  items: [
    {key:'labor',count:1,amount:28.75,blockers:[]},
    {key:'travel',count:0,amount:0,blockers:[]},
    {key:'parts',count:0,amount:0,blockers:[]}
  ]
};
beforeEach(() => vi.resetAllMocks());

async function open(review=info) {
  vi.mocked(getCostReview).mockResolvedValueOnce(review);
  const onSaved = vi.fn();
  const view = render(<WorkOrderCostReview id="sample" revision={1} onSaved={onSaved}/>);
  fireEvent.click(screen.getByText('Review costs'));
  await screen.findByRole('status');
  return {onSaved,view};
}
test('requires explicit decisions and evidence and previews the exact direct cost', async () => {
  const {onSaved} = await open();
  const button = screen.getByText('Approve costs');
  expect(button).toBeDisabled();
  for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box);
  fireEvent.change(screen.getByRole('combobox'), {target:{value:'covered'}});
  expect(screen.getByText(/Proposed direct cost/)).toHaveTextContent('28.75');
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox'), {target:{value:'Service agreement A'}});
  vi.mocked(saveCostReview).mockResolvedValueOnce({review:{...info,approved:true},updatedAt:'2026-09-01'});
  fireEvent.click(button);
  await screen.findByText('Reopen cost review');
  expect(saveCostReview).toHaveBeenCalledWith('sample',{token:'version-1',action:'approve',
    evidence:'Service agreement A',labor:true,parts:true,travel:true,vendor:'covered'});
  expect(onSaved).toHaveBeenCalledWith({updatedAt:'2026-09-01'});
});
test('displays unresolved pricing and hides a stale decision when costs change', async () => {
  const {view,onSaved} = await open({...info,vendor:{},items:[{...info.items[0],blockers:['unverified_snapshot']}]});
  expect(screen.getByText('Verify the entry price.')).toBeInTheDocument();
  expect(screen.getByRole('checkbox')).toBeDisabled();
  expect(screen.getByText('Approve costs')).toBeDisabled();
  view.rerender(<WorkOrderCostReview id="sample" revision={2} onSaved={onSaved}/>);
  expect(screen.getByRole('alert')).toHaveTextContent('Costs changed');
  expect(screen.queryByText('Approve costs')).toBeNull();
});
test('reopening a verified review requires a reason and surfaces server conflicts', async () => {
  await open({...info,approved:true,history:[{action:'approve',actor:'admin-id',revision:1,
    at:'2026-01-01',total:28.75,evidence:'Invoice A'}]});
  expect(screen.getByText('Invoice A')).toBeInTheDocument();
  const button = screen.getByText('Reopen cost review');
  expect(button).toBeDisabled();
  vi.mocked(saveCostReview).mockRejectedValueOnce({response:{data:{error:'Stale review'}}});
  fireEvent.change(screen.getByRole('textbox'),{target:{value:'New invoice'}});
  fireEvent.click(button);
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Stale review'));
  expect(saveCostReview).toHaveBeenCalledWith('sample',{token:'version-1',action:'revoke',evidence:'New invoice'});
});
