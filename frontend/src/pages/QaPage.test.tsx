import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { QaAdmin, QaPage } from './QaPage';

const mocks = vi.hoisted(() => ({
  user: { role: 'qa', facilities: [{ id: 'one', name: 'First' }, { id: 'two', name: 'Second' }] },
  get: vi.fn(), post: vi.fn(), put: vi.fn(), contracts: vi.fn()
}));
vi.mock('../context/UserContext', () => ({ useUser: () => ({ user: mocks.user }) }));
vi.mock('../services/apiClient', () => ({ default: mocks }));
vi.mock('../services/contractClient', () => ({ default: { get: mocks.contracts } }));
vi.mock('../services/facilityAPI', () => ({ getFacilities: async () => [{ _id: 'one', name: 'First' }] }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.role = 'qa';
});

test('facility switching clears old data and requests the right scope', async () => {
  mocks.get.mockResolvedValueOnce({ data: { rows: [{ Tag: 'old' }] } })
    .mockResolvedValueOnce({ data: { rows: [{ Tag: 'new' }] } });
  mocks.contracts.mockResolvedValue({ data: { rows: [{ Amendment: 'draft' }] } });
  render(<QaPage />);
  await screen.findByText('old');
  fireEvent.change(screen.getByLabelText('Facility'), { target: { value: 'two' } });
  expect(screen.queryByText('old')).toBeNull();
  await screen.findByText('new');
  fireEvent.click(screen.getByText('Contracts & amendments'));
  await screen.findByText('draft');
  expect(mocks.contracts).toHaveBeenCalledWith('/qa/contracts',
    expect.objectContaining({ headers: { 'x-facility-id': 'two' } }));
  expect(mocks.post).not.toHaveBeenCalled();
});

test('QA cannot open account administration', () => {
  render(<QaAdmin />);
  expect(screen.getByText('Administrator access required.')).toBeInTheDocument();
  expect(mocks.get).not.toHaveBeenCalled();
});

test('admin creates QA with explicit facility selection', async () => {
  mocks.user.role = 'admin';
  mocks.get.mockResolvedValue({ data: [] });
  mocks.post.mockResolvedValue({});
  render(<MemoryRouter><QaAdmin /></MemoryRouter>);
  const site = await screen.findByLabelText('First');
  expect(screen.getByText('Create read-only account')).toBeDisabled();
  fireEvent.click(site);
  for (const [name, value] of [['Username','qa'],['Email','qa@example.test'],['Password','test-password']]) {
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  }
  fireEvent.click(screen.getByText('Create read-only account'));
  await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/users',
    expect.objectContaining({ role: 'qa', facilities: ['one'] })));
  await screen.findByText('Read-only QA account created.');
});
