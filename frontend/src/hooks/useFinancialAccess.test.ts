import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { useContractValue } from './useContractValue';

const state = vi.hoisted(() => ({ actor: 'A', facility: 'F', get: vi.fn(), value: vi.fn() }));
vi.mock('@/context/UserContext', () => ({ useUser: () => ({ user: { id: state.actor, role: 'admin' } }) }));
vi.mock('@/context/FacilityContext', () => ({ useFacility: () => ({ selectedFacilityId: state.facility }) }));
vi.mock('@/services/apiClient', () => ({ default: { get: state.get } }));
vi.mock('@/services/contractAPI', () => ({ getContractValue: state.value }));

test('scopes contract values to the current user and facility and revokes on focus', async () => {
  state.get.mockResolvedValue({ data: { actorId: 'A', facilityId: 'F', access: 'viewer' } });
  state.value.mockResolvedValue({ contractId: 'C', annualBase: 120 });
  const { result, rerender } = renderHook(() => useContractValue('C'));
  expect(result.current.canRead).toBe(false);
  await waitFor(() => expect(result.current.value?.annualBase).toBe(120));
  expect(result.current.canEdit).toBe(false);
  expect(state.value).toHaveBeenCalledWith('C', undefined, 'F');
  state.facility = 'B';
  rerender();
  expect(result.current.value).toBeUndefined();
  await act(async () => { window.dispatchEvent(new Event('focus')); });
  expect(result.current.canRead).toBe(false);
  state.get.mockResolvedValue({ data: { actorId: 'A', facilityId: 'B', access: 'editor' } });
  await act(async () => { window.dispatchEvent(new Event('focus')); });
  await waitFor(() => expect(result.current.canEdit).toBe(true));
  state.get.mockRejectedValue(new Error('offline'));
  await act(async () => { window.dispatchEvent(new Event('focus')); });
  expect(result.current.canRead).toBe(false);
  expect(result.current.value).toBeUndefined();
  state.actor = 'other';
  rerender();
  expect(result.current.canEdit).toBe(false);
});
