import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { beforeEach, expect, test, vi } from 'vitest';
import IdentificationReview from './IdentificationReview';

const api = vi.hoisted(()=>({get:vi.fn(),post:vi.fn()}));
vi.mock('@/services/apiClient',()=>({default:api}));
vi.mock('@/context/FacilityContext',()=>({useFacility:()=>({selectedFacilityId:'facility'})}));
const asset = {_id:'unit',facilityId:'facility',ctrlNumber:'A',manufacturer:'Maker',model:'Pump',serialNumber:'S'};
const review = {identity:asset, history:[], token:'initial', status:'unverified'};
beforeEach(()=>{
  api.get.mockReset().mockResolvedValue({data:review});
  api.post.mockReset().mockResolvedValue({});
});
function mount(fields={}) {
  render(<SWRConfig value={{provider:()=>new Map()}}>
    <IdentificationReview actor="actor" asset={{...asset,...fields}} saving={false}/>
  </SWRConfig>);
}
test('requires physical confirmation and shows server attribution after save', async()=>{
  mount();
  fireEvent.click(await screen.findByText('Record nameplate check'));
  fireEvent.change(screen.getByLabelText('Nameplate evidence'),{target:{value:'Checked plate'}});
  expect(screen.getByText('Save review')).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  api.get.mockResolvedValue({data:{...review,status:'verified',token:'next',
    history:[{username:'Example',status:'verified',at:'2026-01-01',note:'Checked plate'}]}});
  fireEvent.click(screen.getByText('Save review'));
  await screen.findByText(/Last review by Example/);
  expect(api.post).toHaveBeenCalledWith('/assets/unit/identification',
    {token:'initial',status:'verified',checkedNameplate:true,note:'Checked plate'},
    {headers:{'x-facility-id':'facility'}});
});
test('flagging requires a reason and preserves it after a rejected save',async()=>{
  api.post.mockRejectedValueOnce(new Error());
  mount();
  fireEvent.click(await screen.findByText('Flag for verification'));
  expect(screen.getByText('Save review')).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox'),{target:{value:'Check serial'}});
  fireEvent.click(screen.getByText('Save review'));
  await screen.findByRole('alert');
  expect(screen.getByRole('textbox')).toHaveValue('Check serial');
  expect(api.post.mock.calls[0][1].status).toBe('needsVerification');
});
test('prevents verification of unsaved edits',async()=>{
  mount({model:'Draft'});
  await waitFor(()=>expect(screen.getByText('Record nameplate check')).toBeDisabled());
});
test('does not request another facility history',()=>{
  mount({facilityId:'other'});
  expect(api.get).not.toHaveBeenCalled();
});
