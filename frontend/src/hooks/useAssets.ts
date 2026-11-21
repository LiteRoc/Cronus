// src/pages/ListAsset/hooks/useAssets.ts
import { useEffect } from "react";
import useSWR from "swr";
import { fetchAssets } from "@/services";
import type { AssetFilters } from "@/types";
import { useFacility } from "@/context/FacilityContext";
import { useFilteredStore } from "@/hooks/useFilteredStore";

export function useAssetListQuery(filters: Partial<AssetFilters>, page: number, pageSize: number) {
  const { selectedFacilityId } = useFacility();
  return useSWR(
    ["assets", selectedFacilityId, filters, page, pageSize] as const,
    ([, facility, activeFilters, currentPage, size]) => fetchAssets(facility, activeFilters, currentPage, size),
    { dedupingInterval: 0, revalidateOnFocus: true, revalidateIfStale: true, keepPreviousData: false }
  );
}

export const useAssets = () => {
  const { filters, pagination, setPagination } = useFilteredStore();
  const { data, error, isLoading, mutate } = useAssetListQuery(filters as Partial<AssetFilters>, pagination.page, pagination.pageSize);

  // sync pagination back into store
  useEffect(() => {
    if (data) {
      const { currentPage, totalPages, totalAssets } = data;
      if (
        pagination.page !== currentPage ||
        pagination.totalPages !== totalPages ||
        pagination.totalCount !== totalAssets
      ) {
        setPagination({ page: currentPage, totalPages, totalCount: totalAssets });
      }
    }
  }, [data, pagination, setPagination]);

  return {
    lifecycleFilterCoverage:data?.lifecycleFilterCoverage,
    assets: data?.assets ?? [],
    totalPages: data?.totalPages ?? 1,
    totalCount: data?.totalAssets ?? 0,
    pagination,
    setPagination,
    isLoading,
    error,
    refresh: mutate
  };
};