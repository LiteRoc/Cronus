import type { BillingTotals, SigmaReport } from '../types/SigmaReport';

// Quote every cell and neutralize spreadsheet formula prefixes, including whitespace.
const cell = (value: unknown) => {
  if (typeof value === 'number' && Number.isFinite(value)) return `"${value}"`;
  const text = value == null ? '' : String(value);
  const safe = /^[\s\uFEFF]*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};
function exposureRows(review: SigmaReport['pendingExposure']): unknown[][] {
  if (!review) return [];
  const rows: unknown[][] = [[], ['Pending amendment exposure', 'Excluded from operating estimate']];
  if (!review.available) return [...rows, ['Unavailable', review.message]];
  return [...rows,
    ['Current pending additions', 'Unlinked requests in range on or after proposed effective date'],
    ['Known direct costs', review.knownSubtotal], ['Recorded exposure', review.total ?? 'Unavailable'],
    ...review.warnings.map(message => ['Review', message]),
    ['Amendment', 'Status', 'Proposed effective date', 'Annual change'],
    ...review.amendments.map(a => [a.number, a.status, a.effectiveDate, a.annualDelta]),
    ['Unlinked work orders', review.workOrders.length],
    ['Work order', 'Requested (UTC)', 'Equipment', 'Amendments', 'Type', 'Status', 'Labor minutes', 'Known cost', 'Total cost'],
    ...review.workOrders.map(w => [w.number, w.requestDate, w.equipment, w.amendments.join(', '), w.type, w.status,
      w.laborMinutes, w.knownSubtotal, w.total ?? 'Unavailable']),
  ];
}

function reconciliationRows(review: SigmaReport['reconciliation']): unknown[][] {
  if (!review) return [];
  const { rate, assets, issues, terms } = review;
  return [
    [], ['Contract reconciliation', 'Read only. Report totals unchanged.'],
    ['Vendor bills and billing variances', 'Unavailable'],
    ...issues.map(issue => ['Review', issue]),
    ...(rate ? [
      ['Annual rate as of (UTC)', rate.asOf], ['Annual base', rate.base],
      ['Included annual changes', rate.applied], ['Annual rate', rate.annual],
      ['Base minus changes', rate.difference], ['Possible duplicate baseline', rate.possibleDuplicate],
      ['Amendment', 'Effective (UTC)', 'Annual change', 'Running annual rate'],
      ...rate.changes.map(a => [a.number, a.effective, a.delta, a.annualAfter]),
    ] : [['Annual rate and vendor terms', 'No contract days in this period']]),
    ['Current equipment checks', assets.state], ['Current assets', assets.current], ['Unverified assets', assets.missing],
    ['Tag', 'Model', 'Serial', 'Current status', 'Review'],
    ...assets.rows.map(a => [a.tag, a.model, a.serial, a.status, a.issues.join(', ')]),
    ['Vendor', 'Agreement', 'Review against current membership'],
    ...terms.map(t => [t.vendor, t.number, t.reasons.join(', ')]),
  ];
}

function billingRows(review: SigmaReport['billingReconciliation']): unknown[][] {
  const heading = [[], ['Customer billing reconciliation', 'USD, current verified documents only']];
  if (!review?.available) return [...heading, ['Billing history unavailable']];
  const dollars = (cents: number) => cents / 100;
  const amounts = (t: BillingTotals | null) => t
    ? [t.recurring, t.additional, t.credits, t.recurringCredits, t.netRecurring, t.net].map(dollars)
    : Array(6).fill(null);
  const issued = review.issued;
  return [...heading,
    ['Manual history may be incomplete. Do not add issue and service totals.'],
    ['Issue date basis', 'Recurring', 'Additional', 'Credits', 'Net billed'],
    ['Issued in range', ...(issued ? [issued.recurring, issued.additional, issued.credits, issued.net].map(dollars)
      : ['No verified documents'])],
    ['Service month', 'Recurring', 'Additional', 'All credits', 'Recurring credits', 'Net recurring',
      'Net billed', 'Documents', 'Review'],
    ...review.months.map(m => [m.month, ...amounts(m.totals), m.documents.join(', '), m.flags.join(' | ')]),
    ['Allocated service total', ...amounts(review.allocated)],
    ['Unallocated lines', review.unallocated.length, 'Excluded from service totals'],
    ['Document', 'Issued', 'Service start', 'Service end', 'Category', 'Amount', 'Reason'],
    ...review.unallocated.map(l => [l.number, l.issued, l.start, l.end, l.category, dollars(l.amount), l.reason]),
  ];
}

export function sigmaReportCsv(report: SigmaReport): string {
  const estimate = report.operatingEstimate;
  const rows: unknown[][] = [
    ['Sigma internal Contract report'], ['Contract', report.contract.number, report.contract.name],
    ['Facility ID', report.contract.facilityId], ['Start date (UTC)', report.period.startDate], ['End date (inclusive UTC)', report.period.endDate],
    ['Generated at', report.generatedAt], ['Prorated contract value', report.contractValue],
    ['Contribution', 'Unavailable'], ['Margin', 'Unavailable'],
    ...(estimate ? [
      ['Estimated operating contribution before overhead', estimate.contribution ?? 'Unavailable'],
      ['Estimated operating margin (%)', estimate.marginPercent ?? 'Unavailable'],
      ['Estimate basis', 'Prorated contract value less recurring fees and current direct costs of work orders in the period by request date or, if missing, completion date. Excludes overhead and unlinked work.'],
      ...estimate.blockers.map(message => ['Estimate unavailable', message]),
      ...estimate.cautions.map(message => ['Estimate caution', message]),
    ] : []),
    ['Work orders', report.activity.total], ['Open now', report.activity.open], ['Closed now', report.activity.closed],
    ['Preventive work orders', report.activity.preventive], ['Recorded labor hours', report.activity.laborHours], ['Recorded travel hours', report.activity.travelHours],
    [], ['Cost category', 'Known subtotal', 'Complete total', 'Complete', 'Fully priced work orders', 'Work order count'],
    ...Object.entries({ ...report.costs.components, vendorDirect: report.costs.scopes.vendorDirect, directMaintenance: report.costs.scopes.directMaintenance })
      .map(([name, cost]) => [name, cost.knownSubtotal, cost.total, cost.isComplete, cost.fullyPricedCount, cost.workOrderCount]),
    ...(report.vendorFees ? [[], ['Estimated recurring vendor fees (separate)', report.vendorFees.total],
      ['Vendor','Agreement','Coverage','Days','Annual cost','Estimated fee'],
      ...report.vendorFees.lines.map(l=>[l.vendor,l.number,l.coverage,l.days,l.annualCost,l.amount])] : []),
    ...reconciliationRows(report.reconciliation),
    ...billingRows(report.billingReconciliation),
    ...exposureRows(report.pendingExposure),
    [], ['Report basis and limitations'], ...report.warnings.map(warning => [warning]), [],
    ['Work order', 'Work order ID', 'Asset ID', 'Request date (UTC)', 'Report date (UTC)', 'Date source', 'Type', 'Current status', 'Recorded labor hours', 'Recorded travel hours', 'Known direct cost', 'Complete direct cost', 'Cost complete', 'Missing cost reasons'],
    ...report.workOrders.map(row => [row.number, row.id, row.assetId, row.requestDate, row.reportingDate ?? row.requestDate, row.dateSource ?? 'request', row.type, row.status, row.laborHours, row.travelHours,
      row.cost.knownSubtotal, row.cost.total, row.cost.isComplete, row.cost.missingComponents.map(item => item.reason ?? 'unknown').join('; ')]),
  ];
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n');
}
