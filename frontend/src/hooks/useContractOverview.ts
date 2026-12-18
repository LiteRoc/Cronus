// src/hooks/useContractOverview.ts

import useSWR from "swr";
import contractClient from "@/services/contractClient";
import { ContractOverview } from "@/types/Contract";

export function useContractOverview(contractId?: string, facilityId?: string) {
  
  const { data, error, isLoading, mutate } = useSWR<ContractOverview>(
    contractId ? [`/contracts/${contractId}/overview`, facilityId] : null,
    ([url]: [string, string | undefined]) => contractClient.get(url, facilityId ? { headers: { "x-facility-id": facilityId } } : {}).then((res) => res.data)
  );

  return { 
    overview: data, 
    isLoading, 
    isError: !!error, 
    mutate 
  };
}