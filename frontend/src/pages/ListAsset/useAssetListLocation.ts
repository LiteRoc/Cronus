import { useSearchParams } from 'react-router-dom';
import type { AssetFilters } from '@/types/Asset';

const keys = ['identification', 'ctrlNumber', 'manufacturer', 'model', 'status', 'search', 'templateId', 'departmentId',
  'replacementRecommended', 'ageExceeded', 'highMaintenance', 'ccrAboveBenchmark', 'lifecycleCacheState'] as const;

export function useAssetListLocation() {
  const [params, navigate] = useSearchParams();
  const filters: Partial<AssetFilters> = {};
  for (const key of keys) {
    const value = params.get(key);
    if (value) filters[key] = value;
  }
  const rawPage = Number(params.get('page'));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const size = Number(params.get('limit'));
  const pageSize = [10, 25, 50, 100].includes(size) ? size : 10;

  function setFilters(next: Partial<AssetFilters>) {
    const updated = new URLSearchParams(params);
    for (const key of keys) {
      if (next[key]) updated.set(key, next[key]!);
      else updated.delete(key);
    }
    updated.delete('page');
    navigate(updated);
  }
  function setPage(nextPage: number, nextSize = pageSize, replace = false) {
    const updated = new URLSearchParams(params);
    if (nextPage === 1) updated.delete('page');
    else updated.set('page', String(nextPage));
    if (nextSize === 10) updated.delete('limit');
    else updated.set('limit', String(nextSize));
    navigate(updated, { replace });
  }
  return { filters, setFilters, page, pageSize, setPage };
}
