import useSWR from "swr";
import { getContractValue } from "@/services/contractAPI";
import type { ContractValueResponse } from "@/types/ContractValue";
import { useFinancialAccess } from "./useFinancialAccess";

type Key = ["contractValue", string, string, string, string?];

export function useContractValue(contractId?: string, asOf?: string) {
  const { actorId, facilityId, canRead, canEdit } = useFinancialAccess();
  const key: Key | null = canRead && actorId && facilityId && contractId
    ? ["contractValue", actorId, facilityId, contractId, asOf] : null;
  const { data, error, isLoading, isValidating, mutate } = useSWR<ContractValueResponse>(
    key,
    ([, , facility, id, date]: Key) => getContractValue(id, date, facility),
    { keepPreviousData: false, shouldRetryOnError: false, dedupingInterval: 0 }
  );
  const allowed = canRead && error?.response?.status !== 403 && error?.response?.status !== 401;
  return {
    canRead: allowed,
    canEdit: allowed && canEdit,
    value: allowed && !error && !isValidating && data?.contractId === contractId ? data : undefined,
    isLoading: isLoading || isValidating,
    isError: !!error,
    error,
    mutate,
  };
}
