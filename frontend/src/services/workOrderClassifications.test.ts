import { expect, test, vi } from 'vitest';
import { addWorkOrder, fetchWorkOrders, updateWorkOrder } from './workOrderAPI';
import { workOrderTypes, workOrderTypeFilters } from '@/types/workOrderTypes';
import apiClient from './apiClient';

vi.mock('./apiClient', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

test.each(workOrderTypes)('creates and filters %s with server pagination', async workOrderType => {
  const row = { assetId: 'synthetic', workOrderType };
  vi.mocked(apiClient.post).mockResolvedValue({ data: row });
  await addWorkOrder(row);
  expect(apiClient.post).toHaveBeenLastCalledWith('/workorders', row);
  expect(workOrderTypeFilters).toContain(workOrderType);
  vi.mocked(apiClient.get).mockResolvedValue({ data: { items: [row], page: 2, totalPages: 3, total: 21 } });
  await expect(fetchWorkOrders('f', { workOrderType }, 2, 10)).resolves.toEqual({
    workOrders: [row], currentPage: 2, totalPages: 3, totalWorkOrders: 21,
  });
  const calls = vi.mocked(apiClient.get).mock.calls;
  const [url, config] = calls[calls.length - 1];
  expect(new URLSearchParams(url.split('?')[1]).get('workOrderType')).toBe(workOrderType);
  expect(config?.headers?.['x-facility-id']).toBe('f');
});

test('legacy labels remain searchable and type edits send no status or costs', async () => {
  expect(workOrderTypeFilters).toEqual(expect.arrayContaining(['PM', 'CM', 'Preventive Maintenance']));
  const patch = { workOrderType: 'Consultation' };
  const workOrder = { ...patch, status: 'Open' };
  vi.mocked(apiClient.put).mockResolvedValue({ data: { workOrder } });
  await expect(updateWorkOrder('synthetic', patch)).resolves.toEqual(workOrder);
  expect(apiClient.put).toHaveBeenCalledWith('/workorders/synthetic', patch);
});
