export interface ReportCost {
  knownSubtotal: number;
  total: number | null;
  isComplete: boolean;
  missingComponents: { reason?: string }[];
  workOrderCount?: number;
  fullyPricedCount?: number;
}
export type PendingExposure = { available: false; message: string } | {
  available: true;
  amendments: { number: string; status: string; effectiveDate: string; annualDelta: number | null }[];
  workOrders: {
    id: string; number: string | number; amendments: string[]; equipment: string; requestDate: string;
    type: string; status: string; laborMinutes: number; knownSubtotal: number; total: number | null;
  }[];
  knownSubtotal: number;
  total: number | null;
  warnings: string[];
};
export interface ContractReconciliation {
  rate: null | {
    asOf: string; base: number; applied: number; annual: number; difference: number; possibleDuplicate: boolean;
    changes: { number: string; effective: string; delta: number; annualAfter: number }[];
  };
  issues: string[];
  assets: {
    current: number; missing: number; state: 'complete' | 'partial' | 'unavailable' | 'limit';
    rows: { tag: string; model: string; serial: string; status: string; issues: string[] }[];
  };
  terms: { vendor: string; number: string; reasons: string[] }[];
}
export type BillingTotals = {
  recurring: number; additional: number; credits: number; recurringCredits: number;
  netRecurring: number; net: number; lines: number;
};
export type ServiceMonth = { month: string; totals: BillingTotals | null; documents: string[]; flags: string[] };
export type ComparedMonth = ServiceMonth & {
  status: 'above' | 'below' | 'pending' | 'matched';
  subtotalCents: number | null; expectedCents: number | null; actualCents: number | null;
  preliminaryCents: number | null; varianceCents: number | null; blockers: string[];
  adjustmentCents: number; recurringChargeCents: number | null;
};
export type MonthlyComparison = {
  summary: { aboveCents: number; belowCents: number; netCents: number } | null;
  comparableCount: number; months: ComparedMonth[];
};
export type BillingReconciliation = { available: false } | {
  available: true;
  issued: BillingTotals | null;
  allocated: BillingTotals | null;
  comparisonUnavailable?: boolean;
  unallocated: { number: string; issued: string; start?: string; end?: string;
    category: string; amount: number; reason: string }[];
} & (MonthlyComparison | { summary?: undefined; months: ServiceMonth[] });

export type ReviewStatus = 'open'|'investigating'|'waiting'|'pendingCredit'|'resolved'|'accepted';
export type ReviewInput = {
  version:number; requestId:string; keys:string[]; status:ReviewStatus;
  reason:string; evidence:string; verified?:boolean; owner?:string; due?:string; duties?:string;
};
export type ReviewEvent = Omit<ReviewInput,'keys'|'version'> & {
  actor:string; at:string; items:(CoverageFinding & {prior:ReviewStatus})[];
};
export type CoverageFinding = {
  serial?:string;
  issue?:string; key?:string; group?:string; status?:ReviewStatus; changed?:boolean; ambiguous?:boolean;
  source?:{date:string;reason?:string;evidence?:string}[];
  kind: 'expiry' | 'responsibility' | 'boundary' | 'history' | 'verify' | 'bundle' | 'expense' | 'scope' | 'overlap' | 'earlyBilling' | 'repeatCatchup';
  charge?: { amountCents:number; start:string; documents:string[] };
  assetId: string; equipment: string; from: string; through: string; state: string; agreements: string[];
};
export interface SigmaReport {
  coverageReview?: { rows: CoverageFinding[]; warnings: string[]; revisionAt?: string;
    events?:ReviewEvent[]; version?:number; truncated?:boolean } | null;
  billingReconciliation?: BillingReconciliation;
  reconciliation?: ContractReconciliation;
  pendingExposure?: PendingExposure | null;
  schemaVersion: string;
  generatedAt: string;
  contract: { id: string; name: string; number: string; facilityId: string; status: string };
  period: { startDate: string; endDate: string; timeZone: string; effectiveStart: string | null; effectiveEndExclusive: string | null };
  contractValue: number;
  vendorFees?: { total: number | null; lines: {
    vendor: string; number: string; coverage: string; days: number; annualCost: number; amount: number | null;
  }[] };
  costs: { scopes: Record<string, ReportCost>; components: Record<string, ReportCost> };
  activity: { total: number; closed: number; open: number; preventive: number; laborHours: number; travelHours: number };
  contribution: null;
  marginPercent: null;
  operatingEstimate?: {
    contribution: number | null;
    marginPercent: number | null;
    blockers: string[];
    cautions: string[];
  };
  warnings: string[];
  workOrders: { id: string; number: string; assetId: string; requestDate: string | null; reportingDate?: string; dateSource?: 'request' | 'completion'; type: string; status: string; laborHours: number; travelHours: number; cost: ReportCost }[];
}
