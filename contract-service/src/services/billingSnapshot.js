import Billing from '../models/CustomerBillingDocument.js';
import { billingInventory, digest } from './equipmentBilling.js';

// Both screens must hash the same ordered projection, including revision
// metadata. Never return the source groups or audit data from the report.
export function billingGroups(scope) {
  return Billing.find(scope).select('facilityId contractId __v documents.kind documents.status documents.history.action documents.history.at ' +
      'documents.data.documentNumber documents.data.documentDate documents.data.periodStart documents.data.periodEnd ' +
      'documents.data.lines._id documents.data.lines.originalLineId documents.data.lines.category ' +
      'documents.data.lines.amountCents documents.data.lines.periodStart documents.data.lines.periodEnd').sort({ _id: 1 }).lean();
}

export async function billingSnapshot({ contract, scope, prior, core, groups }) {
  const inventory = await billingInventory(contract, prior?.items ?? [], core);
  const fingerprint = digest(groups);
  const inventoryKey = digest([inventory, contract.startDate, contract.endDate, contract.totalValue,
    ...(contract.openingAmendmentId ? [contract.openingAmendmentId] : []),
    contract.amendments?.map(a => [a.status, a.date, a.totalDelta, a.excludeFromFinancials])]);
  const latest = prior && prior.inventoryKey === inventoryKey ? prior :
    { ...prior, confirmedMonths: [], invoiceChecks: [] };
  const schedule = prior ? { ...scope, revisions: [latest] } : null;
  const confirmations = (latest.invoiceChecks ?? []).filter(x => x.fingerprint === fingerprint)
    .map(x => ({ ...scope, month: x.month, evidence: x.evidence, status: x.status }));
  return { inventory, inventoryKey, fingerprint, latest, schedule, confirmations };
}
