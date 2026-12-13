import type { CostScope } from "./WorkOrderCosts";
// src/types/Asset.ts

export interface MaintenanceSchedule {
  frequency?: string;
  intervalMonths?: number;
  lastMaintenance?: string;
  nextMaintenance?: string;
  procedure?: string;
}

export interface Benchmark {
  source?: string;
  reportDate?: string;
  expectedUsefulLifeYears?: number;
  averageListPrice?: number;
  averageQuotedPrice?: number;
  expectedAnnualMaintenance?: number;
  expectedCapitalCostRatio?: number;
  marketInterest?: string;
  confidence?: string;
  notes?: string;
}

export interface AssetTemplateRef {
  _id: string;
  manufacturer?: string;
  model?: string;
  description?: string;
  benchmark?: Benchmark;
}

export interface BenchmarkComparison {
  capitalValue?: number;
  actualAnnualMaintenance?: number;
  expectedAnnualMaintenance?: number;
  actualCapitalCostRatio?: number;
  expectedCapitalCostRatio?: number;
  annualMaintenanceVariance?: number;
  annualMaintenanceVariancePercent?: number;
  ccrVariance?: number;
  ccrVariancePercent?: number;
}

export interface AssetLifecycleMetrics {
  maintenanceScopes?: { lifetime: Record<string, CostScope>; last12Months: Record<string, CostScope> };
  calculationVersion?: string | null;
  costRecommendationStatus?: string;
  totalMaintenanceCost?: number | null;
  last12MonthsMaintenanceCost?: number | null;
  currentBookValue?: number | null;
  projectedAnnualMaintenance?: number | null;
  replacementRecommended?: boolean | null;
  replacementAssessmentState?: "recommended" | "not_recommended" | "insufficient_data";
  replacementReason?: string | null;
  yearsInService?: number | null;
  annualDepreciation?: number | null;
  computedAt?: string;
}

export const identificationLabels = {
  unverified: 'Unverified',
  needsVerification: 'Needs Verification',
  verified: 'Physically Verified',
} as const;
export type IdentificationStatus = keyof typeof identificationLabels;

export interface Asset {
  identification?: IdentificationStatus;
  _id: string;
  ctrlNumber: string;
  manufacturer: string;
  model: string;
  modelNumber?: string;
  serialNumber?: string;
  revisionNumber?: string;
  description?: string;

  templateId?: string | AssetTemplateRef | null;
  contractId?: string;

  facilityId: string;
  departmentId?: string;
  locationNote?: string;

  status?: "Active" | "Inactive" | "Retired" | "Pending";
  notes?: string;
  isArchived?: boolean;

  maintenanceSchedule?: MaintenanceSchedule;
  attributes?: Record<string, string>;

  parentAsset?: string;
  relationToParent?: string;
  children?: string[];

  riskLevel?: "Low" | "Medium" | "High";
  isHIPAARelevant?: boolean;
  isAlarmed?: boolean;
  isSecuritySensitive?: boolean;
  isAEMExcluded?: boolean;

  manufactureDate?: string | null;
  serviceStartDate?: string | null;
  purchaseDate?: string;
  purchaseCost?: number;
  budgetValue?: number;
  contractValue?: number;
  manufacturerRecommendedPMFrequency?: number;

  equipmentClass?: string;
  classificationName?: string;
  regulationNumber?: string;
  panel?: string;
  prescriptionRequired?: boolean;
  otc?: boolean;
  submissionNumber?: string;
  manufacturerDUNS?: string;
  gmdnDefinition?: string;

  documents?: string[];
  images?: string[];

  metrics?: AssetLifecycleMetrics;
  lifecycleCache?: {state:"fresh"|"stale"|"missing"|"unsupported";reason:string|null;calculatedAt:string|null;assessmentAsOf:string|null;validUntil:string|null;replacementAssessmentState:string|null};
  benchmarkComparison?: BenchmarkComparison;

  createdAt?: string;
  updatedAt?: string;
}

export interface AssetLifecycleResponse {
  assessment?: import("./AssetLifecycleAssessment").AssetLifecycleAssessment;
  assetId: string;
  templateId?: string | AssetTemplateRef | null;
  purchase: Record<string, string | number | boolean | null> | null;
  metrics: AssetLifecycleMetrics;
  benchmarkComparison?: BenchmarkComparison;
  template?: AssetTemplateRef | null;
}

export type AssetFilters = {
  q?: string;
  search: string,
  status?: string;
  departmentId?: string;
  facilityId?: string;
  templateId?: string;
  manufacturer?: string;
  model?: string;
  ctrlNumber?: string;
  serialNumber?: string;

  identification?: string;
  lifecycleCacheState?: string;
  replacementRecommended?: string;
  ageExceeded?: string;
  highMaintenance?: string;
  ccrAboveBenchmark?: string;
  
  select?: string;
  sortBy?: "ctrlNumber" | "manufacturer" | "model" | "serialNumber" | "status" | "createdAt" | "updatedAt";
  sortDir?: "asc" | "desc";
  start?: string;
  end?: string;
};

export interface LifecycleFilterCoverage {filterMode?:'canonical_predicate'|'cache_state';eligiblePopulation:number;freshEvaluated:number;stale:number;missing:number;unsupported:number;insufficientData?:number;isComplete:boolean;}

export interface AssetListResponse {
  lifecycleFilterCoverage?:LifecycleFilterCoverage;
  assets: Asset[];
  currentPage: number;
  totalPages: number;
  totalAssets: number;
  pageSize?: number;
}
// Minimal identity/display contract for the personally assigned equipment picker.
export type TestEquipmentOption = Pick<Asset, "_id" | "ctrlNumber" | "manufacturer" | "model">;
