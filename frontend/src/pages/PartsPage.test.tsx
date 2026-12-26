vi.mock('@/hooks/useFinancialAccess', () => ({ useFinancialAccess: () => ({canEdit:true,canRead:true}) }));
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { SWRConfig } from 'swr';
import PartsPage from './PartsPage';
import AddPartModal from './EditWorkOrder/modals/AddPartModal';
import { getParts, createPart, updatePart, deletePart } from '@/services/partAPI';

const session = vi.hoisted(() => ({ role: 'admin' }));
vi.mock('@/context/UserContext', () => ({ useUser: () => ({user: session}) }));
vi.mock('@/services/partAPI', () => ({
  getParts: vi.fn(), createPart: vi.fn(), updatePart: vi.fn(), deletePart: vi.fn()
}));
vi.mock('@/utils/toastUtils', () => ({showSuccess: vi.fn(), showError: vi.fn()}));

const part = { _id:'a', partNumber:'X-1', description:'Bearing', price:40, quantityOnHand:2,
  location:'Bay 1', status:'Active', createdBy:'', updatedBy:'' };
beforeEach(() => {
  session.role = 'admin';
  vi.mocked(getParts).mockResolvedValue([part]);
});
async function mount() {
  render(<SWRConfig value={{provider: () => new Map()}}><PartsPage/></SWRConfig>);
  await screen.findByText('Bearing');
}
const click = (name: string) => fireEvent.click(screen.getByRole('button',{name}));
const enter = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label),{target:{value}});

test('search and edit send only the changed fields', async () => {
  await mount();
  enter('Search parts','other');
  expect(screen.getByText('No matching parts.')).toBeInTheDocument();
  enter('Search parts','BAY');
  click('Edit');
  enter('On hand','5');
  click('Save part');
  await screen.findByText('Saved X-1.');
  expect(updatePart).toHaveBeenCalledWith('a',{quantityOnHand:5});
});
test('blank price uses the unverified sentinel and errors retain the draft', async () => {
  vi.mocked(createPart).mockRejectedValueOnce(new Error('offline'));
  await mount();
  click('Add part');
  enter('Part number','X-2');
  enter('Description','Gasket');
  click('Save part');
  await screen.findByRole('alert');
  expect(screen.getByLabelText('Part number')).toHaveValue('X-2');
  click('Save part');
  await screen.findByText('Saved X-2.');
  expect(createPart).toHaveBeenCalledWith({partNumber:'X-2',description:'Gasket',quantityOnHand:0,price:0,location:''});
});
test('archive requires confirmation', async () => {
  await mount();
  click('Archive');
  click('Cancel');
  expect(deletePart).not.toHaveBeenCalled();
  click('Archive');
  click('Confirm archive');
  await screen.findByText('Archived X-1.');
  expect(deletePart).toHaveBeenCalledWith('a');
});
test.each(['technician','customer'])('limits %s controls', async role => {
  session.role = role;
  await mount();
  expect(screen.queryByText('Archive')).toBeNull();
  expect(Boolean(screen.queryByText('Edit'))).toBe(role === 'technician');
  expect(Boolean(screen.queryByText('Add part'))).toBe(role === 'technician');
});
test('part attachment defaults to unknown even if the catalog carries a price', async () => {
  const attach = vi.fn();
  render(<AddPartModal parts={[part]} onAttachPart={attach} onClose={vi.fn()}/>);
  enter('Select Part','a');
  expect(screen.getByText(/Cost will remain unresolved/)).toBeInTheDocument();
  click('Add');
  await waitFor(() => expect(attach).toHaveBeenCalledWith('a',1,'unknown'));
});
