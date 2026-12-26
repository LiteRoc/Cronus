//src/services/contractAPI.ts

import contractClient from "./contractClient";
import type { SigmaReport } from '../types/SigmaReport';
import { AmendmentChangeType, AmendmentItem, Contract } from "@/types/Contract";
import { ContractValueResponse } from "@/types";
import { ContractLifecycleIntelligenceResponse } from "@/types/ContractLifecycle";

export async function saveCoverageDecision(contractId:string, startDate:string, endDate:string, facilityId:string,
  body:import('@/types/SigmaReport').ReviewInput) {
  const {data} = await contractClient.post(`/contracts/${contractId}/coverage-decisions`,body,{
    params:{startDate,endDate,charges:'1'}, headers:{'x-facility-id':facilityId}
  });
  if (!data?.saved) throw new Error('Save unconfirmed');
}

export async function getSigmaContractReport(contractId: string, startDate: string, endDate: string, facilityId: string, decisions=false): Promise<SigmaReport> {
  const { data } = await contractClient.get(`/contracts/${contractId}/sigma-report`, {
    params: { startDate, endDate, ...(decisions ? {decisions:'1',charges:'1'} : {}) }, headers: { 'x-facility-id': facilityId },
  });
  return data.data;
}

const unwrap = <T,>(resp: any): T => {
  // supports both { success:true, data } and raw payloads
  return resp?.success === true ? (resp.data as T) : (resp as T);
}

const toContractsArray = (payload: unknown): Contract[] => {
  const unwrapped = unwrap<any>(payload);

  if (Array.isArray(unwrapped)) return unwrapped;
  if (Array.isArray(unwrapped?.contracts)) return unwrapped.contracts;
  if (Array.isArray(unwrapped?.items)) return unwrapped.items;

  return [];
};

export const getContracts = async (): Promise<Contract[]> => {
  const { data } = await contractClient.get("/contracts");
  return toContractsArray(data);
};

export const getContractById = async (id: string) => {
  const { data } = await contractClient.get(`/contracts/${id}`);
  return data;
};

export const getContractValue = async (contractId: string, asOf?: string, facilityId?: string) => {
  const params = asOf
    ? { asOf, rangeStart: asOf.slice(0, 4) + "-01-01", rangeEnd: asOf }
    : undefined;
  const { data } = await contractClient.get<ContractValueResponse>(
    `/contracts/${contractId}/value`,
    { params, headers: facilityId ? { "x-facility-id": facilityId } : undefined }
  );
  return data;
}

export const createDraftAmendment = async (
  contractId: string, 
  payload: { 
    date: string,
    description?: string,
    changeType: AmendmentChangeType,
    items: AmendmentItem[]
  }) => {
    const { data } = await contractClient.post(`/contracts/${contractId}/amendments/draft`, payload );
    return unwrap<any>(data); // expecting { amendmentIndex, amendment, contract } or similar
}

export const previewApplyAmendment = async (contractId: string, idx: number) => {
  const { data } = await contractClient.get(`/contracts/${contractId}/amendments/${idx}/preview`);
  return unwrap<any>(data);
};

export const applyApprovedAmendment = async (contractId: string, idx: number) => {
  const { data } = await contractClient.post(`/contracts/${contractId}/amendments/${idx}/apply`);
  return unwrap<any>(data);
};

export const submitAmendment = async (contractId: string, idx: number) => {
  const { data } = await contractClient.post(`/contracts/${contractId}/amendments/${idx}/submit`);
  return unwrap<any>(data);
};

export const approveAmendment = async (contractId: string, idx: number) => {
  const { data } = await contractClient.post(`/contracts/${contractId}/amendments/${idx}/approve`);
  return unwrap<any>(data);
};

export const declineAmendment = async (contractId: string, idx: number) => {
  const { data } = await contractClient.post(`/contracts/${contractId}/amendments/${idx}/decline`);
  return unwrap<any>(data);
};

export const voidAmendment = async (contractId: string, idx: number) => {
  const { data } = await contractClient.post(`/contracts/${contractId}/amendments/${idx}/void`);
  return unwrap<any>(data);
};

// ---------------- Vendor Links ----------------
export const addVendorLink = async (
  contractId: string,
  payload: {
    vendorId: string;
    renewedFrom?: string;
    agreementNumber?: string;
    description?: string;
    nameSnapshot?: string;
    coverageType: "full" | "pm-only" | "parts-only" | "labor-only" | "t&m";
    startDate: string;
    endDate: string;
    annualCost: number;
    deductible?: number;
    notes?: string;
    coveredAssetIds?: string[];
  }
) => {
  const { data } = await contractClient.post(
    `/contracts/${contractId}/vendor-links`,
    payload
  );
  return unwrap<any>(data);
};

export const updateVendorLink = async (
  contractId: string,
  linkId: string,
  payload: {
    vendorId?: string;
    datesUnverified?: boolean;
    agreementNumber?: string;
    description?: string;
    nameSnapshot?: string;
    coverageType?: "full" | "pm-only" | "parts-only" | "labor-only" | "t&m";
    startDate?: string;
    endDate?: string;
    annualCost?: number;
    deductible?: number;
    notes?: string;
  }
) => {
  const { data } = await contractClient.patch(
    `/contracts/${contractId}/vendor-links/${linkId}`,
    payload
  );
  return unwrap<any>(data);
};

export const updateVendorLinkAssets = async (
  contractId: string,
  linkId: string,
  payload: {
    add?: string[];
    remove?: string[];
  }
) => {
  const { data } = await contractClient.post(
    `/contracts/${contractId}/vendor-links/${linkId}/assets`,
    payload
  );
  return unwrap<any>(data);
};

export const getVendorLinkOverview = async (contractId: string, linkId: string) => {
  const { data } = await contractClient.get(
    `/contracts/${contractId}/vendor-links/${linkId}/overview`
  );
  return unwrap<any>(data);
};

export interface ContractProfitability {
  asOf: string;
  revenue: { annual: number; ytd: number };
  vendorPayout: { ytd: number | null };
  internalCostToServe: { ytd_allAssets: number | null; leakage_onVendorAssets: number | null };
  economicScopes: { directMaintenance: { total: number | null; knownSubtotal: number } };
  net: { ytd: number | null; marginPct: number | null };
  incompleteReason: string | null;
  byVendor: { linkId: string; nameSnapshot: string; agreementNumber?: string; coverageType?: string; payoutYTD: number | null }[];
}

export async function getContractProfitability(contractId: string, asOf: string, facilityId: string) {
  const { data } = await contractClient.get(`/contracts/${contractId}/profitability`, {
    params: { asOf }, headers: { 'x-facility-id': facilityId },
  });
  return unwrap<ContractProfitability>(data);
}

export const getContractLifecycleIntelligence = async (
  contractId: string
): Promise<ContractLifecycleIntelligenceResponse> => {
  const { data } = await contractClient.get(
    `/contracts/${contractId}/lifecycle-intelligence`
  );

  return data;
};

export type VendorChangeDraft = {
  cancel?: boolean;
  effectiveDate: string;
  annualCost: string;
  add: string[];
  remove: string[];
  reason: string;
  evidence: string;
};
type VendorChangeTerms = {
  annualCost: number;
  coveredAssetIds: string[];
  remainingEstimate: number | null;
};
export type VendorChangeResult = Omit<VendorChangeDraft, 'annualCost'> & {
  before: VendorChangeTerms;
  after: VendorChangeTerms;
  previewId: string;
  revisionCount: number;
  recordedEnd: string;
  supersedes: boolean;
  recordedStart: string;
  unchangedThrough: string;
  endDate: string;
  annualChange: number;
  monthlyChange: number;
};

export async function previewVendorChange(contractId: string, linkId: string, facilityId: string, draft: VendorChangeDraft) {
  const { data } = await contractClient.post(
    `/contracts/${contractId}/vendor-links/${linkId}/changes/preview`, draft,
    { headers: { 'x-facility-id': facilityId } }
  );
  return unwrap<VendorChangeResult>(data);
}

export type VendorPeriod = {
  startDate: string; endDate: string; annualCost: number; coveredAssetIds: string[]; revisionId?: string;
};
export type VendorHistory = {
  periods: VendorPeriod[];
  revisions: Array<{
    _id: string; effectiveDate: string; annualCost: number; coveredAssetIds: string[]; cancelled: boolean;
    reason: string; evidence: string; recordedAt: string; recordedBy: string;
  }>;
};
export async function getVendorHistory(contractId: string, linkId: string, facilityId: string) {
  const { data } = await contractClient.get(`/contracts/${contractId}/vendor-links/${linkId}/history`,
    { headers: { 'x-facility-id': facilityId } });
  return unwrap<VendorHistory>(data);
}
export async function recordVendorChange(contractId: string, linkId: string, facilityId: string,
  draft: VendorChangeDraft, previewId: string) {
  await contractClient.post(`/contracts/${contractId}/vendor-links/${linkId}/changes`,
    { ...draft, previewId }, { headers: { 'x-facility-id': facilityId } });
}

export type RenewalRow = {
  contractId: string; contractNumber: string; facilityId: string; linkId: string; vendor: string;
  agreementNumber?: string; endDate?: string; days: number | null; assets: number; threshold: number | null;
  status: 'Active' | 'Renewed' | 'Cancelled' | 'Verify dates' | 'Past end date' | 'Due soon' | 'Cancellation scheduled';
};
export async function getVendorRenewals(facilityId: string) {
  const { data } = await contractClient.get('/contracts/vendor-renewals', { headers: { 'x-facility-id': facilityId } });
  return unwrap<RenewalRow[]>(data);
}
