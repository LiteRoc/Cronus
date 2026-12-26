import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { beforeEach, expect, test, vi } from 'vitest';
import Page from './FilteredAssetPage';

const api = vi.hoisted(() => ({ get: vi.fn(), facility: 'hospital-a' }));
vi.mock('@/hooks/useFinancialAccess', () => ({useFinancialAccess:()=>({canRead:true})}));
vi.mock('@/services', () => ({ fetchAssets: api.get, fetchManufacturers: async () => [], fetchModels: async () => [] }));
vi.mock('@/context/FacilityContext', () => ({ useFacility: () => ({ selectedFacilityId: api.facility }) }));
vi.mock('../AddAsset/modals/CreateAssetModal', () => ({ default: () => null }));

function View() {
  const navigate = useNavigate();
  const location = useLocation();
  return <><output aria-label="Location">{location.search}</output>
    <button onClick={() => navigate(-1)}>Back</button><button onClick={() => navigate(1)}>Forward</button><Page /></>;
}
const app = (url: string) => <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
  <MemoryRouter initialEntries={[url]}><View /></MemoryRouter></SWRConfig>;
const location = () => screen.getByLabelText('Location').textContent;
beforeEach(() => {
  api.facility = 'hospital-a';
  api.get.mockReset().mockImplementation(async (facility, _filters, page) => ({
    assets: [{ _id: '1', ctrlNumber: facility + '-' + page }], currentPage: page, totalAssets: 52, totalPages: 3
  }));
});
test('bookmarked filters apply on the first request and survive edits, history and reload', async () => {
  const url = '/assets?search=pump&ageExceeded=true&replacementRecommended=false&highMaintenance=true&lifecycleCacheState=fresh&page=2&limit=25';
  const view = render(app(url));
  await screen.findByText('hospital-a-2');
  expect(api.get.mock.calls[0]).toEqual(['hospital-a', { search: 'pump', ageExceeded: 'true', replacementRecommended: 'false',
    highMaintenance: 'true', lifecycleCacheState: 'fresh' }, 2, 25]);
  expect(screen.getByText('Page 2 of 3 (52 total)')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Adopted Expected Life Reached' }));
  await screen.findByText('hospital-a-1');
  expect(location()).not.toContain('ageExceeded');
  expect(location()).toContain('search=pump');
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByText('hospital-a-2')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
  await screen.findByText('hospital-a-1');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('hospital-a-2');
  const bookmark = '/assets' + location();
  view.unmount();
  render(app(bookmark));
  expect(await screen.findByText('hospital-a-2')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Reset All' }));
  await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('hospital-a', {}, 1, 25));
  expect(location()).toBe('?limit=25');
});
test('facility switch fetches the selected facility and clamps an out-of-range bookmarked page', async () => {
  const url = '/assets?ageExceeded=true&page=2&limit=25';
  const view = render(app(url));
  await screen.findByText('hospital-a-2');
  api.facility = 'hospital-b';
  api.get.mockImplementation(async (_facility, _filters, page) => ({
    assets: page === 1 ? [{ _id: '2', ctrlNumber: 'hospital-b-1' }] : [], totalPages: 1, totalAssets: 1, currentPage: page
  }));
  view.rerender(app(url));
  expect(screen.queryByText('hospital-a-2')).toBeNull();
  expect(await screen.findByText('hospital-b-1')).toBeVisible();
  expect(location()).not.toContain('page=');
  expect(api.get).toHaveBeenLastCalledWith('hospital-b', { ageExceeded: 'true' }, 1, 25);
});

test('identification filters reset page, coexist with status and survive back navigation', async () => {
  render(app('/assets?status=Inactive&page=2'));
  await screen.findByText('hospital-a-2');
  const select = screen.getByLabelText('Identification');
  fireEvent.change(select, {target: {value: 'needsVerification'}});
  await screen.findByText('hospital-a-1');
  expect(api.get.mock.calls[api.get.mock.calls.length - 1]).toEqual(['hospital-a',
    {status:'Inactive', identification:'needsVerification'},1,10]);
  expect(location()).toContain('identification=needsVerification');
  fireEvent.change(select, {target: {value: ''}});
  expect(location()).toBe('?status=Inactive');
  fireEvent.click(screen.getByRole('button',{name:'Back'}));
  expect(screen.getByLabelText('Identification')).toHaveValue('needsVerification');
});
