//src/pages/ListAsset/FilteredAssetPage.tsx

import React, { useEffect, useState } from "react";
import { useAssetListLocation } from "./useAssetListLocation";
import { useAssetListQuery } from "../../hooks/useAssets";
import { Button } from "@/components/ui";
import FilteredAssetControls from "./components/FilteredAssetControls";
import AssetTable from "./components/AssetTable";
import CreateAssetModal from "../AddAsset/modals/CreateAssetModal";
import Pagination from "../../components/Pagination";

const FilteredAssetPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { filters, setFilters, page, pageSize, setPage } = useAssetListLocation();
  const { data, isLoading, error, mutate: refresh } = useAssetListQuery(filters, page, pageSize);
  const lifecycleFilterCoverage = error ? undefined : data?.lifecycleFilterCoverage;
  useEffect(() => {
    if (data && !error && page > Math.max(1, data.totalPages)) setPage(Math.max(1, data.totalPages), pageSize, true);
  }, [data, error, page, pageSize, setPage]);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold mb-4">Assets</h1>

      <div className="p-6">
        <FilteredAssetControls filters={filters} setFilters={setFilters} />
      </div>

      <CreateAssetModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onCreated={() => refresh()}/>

      <div className="flex justify-end mb-4">
        <Button
          onClick={() => setIsModalOpen(true)}
          className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
        >
          + Add Asset
        </Button>
      </div>

      {lifecycleFilterCoverage&&<p role="status" className="text-sm text-amber-800 mb-3">{lifecycleFilterCoverage.freshEvaluated} of {lifecycleFilterCoverage.eligiblePopulation} Assets have current lifecycle assessments; {lifecycleFilterCoverage.filterMode==='cache_state'?'Explicit cache-state results; stale values are not current evidence.':`Results exclude ${lifecycleFilterCoverage.stale+lifecycleFilterCoverage.missing+lifecycleFilterCoverage.unsupported} stale/unavailable Assets.`} {lifecycleFilterCoverage.insufficientData??0} current assessments have insufficient replacement-review data. {!lifecycleFilterCoverage.isComplete&&'Partial lifecycle filter coverage.'}</p>}
      {error ? <p role="alert">{error.response?.status === 400 ? error.response.data?.error ?? "Invalid asset filters." : "Failed to load assets for these filters."}</p> : isLoading ? <div>Loading assets...</div> : <AssetTable assets={data?.assets ?? []} />}

      <Pagination
        page={page}
        totalPages={error ? 0 : data?.totalPages ?? 0}
        totalCount={error ? 0 : data?.totalAssets ?? 0}
        pageSize={pageSize}
        onPageChange={newPage => setPage(newPage)}
        onPageSizeChange={(newSize) =>
          setPage(1, newSize) // reset to first page when size changes
        }
      />
    </div>
  );
};

export default FilteredAssetPage;