export const categories = {
  recurring: 'Recurring CAM', adjustment: 'Recurring adjustment', service: 'One-time service',
  'pass-through': 'Pass-through', parts: 'Parts', project: 'Project', other: 'Other',
  unclassified: 'Unclassified', credit: 'Credit',
};
export type BillingLine = {
  _id?: string; description: string; amountCents: number; category: keyof typeof categories;
  originalLineId?: string; periodStart?: string; periodEnd?: string;
};
export type BillingData = {
  documentNumber: string; documentDate: string; dueDate: string; paymentStatus: string;
  periodStart: string; periodEnd: string; sourceSystem: string; sourceDocumentId: string;
  documentTotalCents: number; evidence: string; notes: string; lines: BillingLine[];
};
export type BillingDocument = {
  _id: string; kind: 'invoice' | 'credit'; status: 'draft' | 'verified' | 'voided' | 'superseded';
  data: BillingData; supersedes?: string;
  history: { actor: string; at: string; action: string; reason?: string; before?: BillingData }[];
};
export type BillingGroup = {
  _id: string; __v: number; facilityId: string; contractId: string; documents: BillingDocument[];
};
export type BillingAction = 'create' | 'edit' | 'verify' | 'void' | 'supersede' | 'credit';
export type Selection = { group: BillingGroup; doc: BillingDocument };
export type BillingTask = { action: BillingAction; selection?: Selection };
export const money = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
