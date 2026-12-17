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
export interface SigmaReport {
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
  workOrders: { id: string; number: string; assetId: string; requestDate: string; type: string; status: string; laborHours: number; travelHours: number; cost: ReportCost }[];
}
