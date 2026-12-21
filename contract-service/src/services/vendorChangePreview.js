import { commercialFields, validateAgreement, agreementEstimate } from './vendorAgreements.js';
import { CoverageError, normalizeAssetIds, assertResponsibilityContained } from './currentContractCoverage.js';

import { vendorPeriods, dayString, priorDay } from './vendorPeriods.js';

const DAY = 86400000;
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const invalid = message => { throw new CoverageError('invalid_vendor_change', message, 400); };

// A legacy link describes a single recorded term. Never infer past prices from
// asset status, responsibility edit timestamps, or customer billing decisions.
export function previewVendorChange(contract, link, input) {
  const allowed = ['cancel', 'effectiveDate', 'annualCost', 'add', 'remove', 'reason', 'evidence'];
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !allowed.includes(key))) invalid('Invalid change fields');
  for (const key of ['reason', 'evidence']) {
    if (typeof input[key] !== 'string' || !input[key].trim() || input[key].trim().length > 500)
      invalid('Enter a reason and evidence reference of up to 500 characters each');
  }
  if (link.datesUnverified || !link.startDate || !link.endDate || !Number.isFinite(+new Date(link.startDate)) ||
      !Number.isFinite(+new Date(link.endDate)) || !Number.isFinite(link.annualCost) || link.annualCost < 0)
    invalid('Verify the recorded dates and annual cost before previewing changes');
  if (typeof input.effectiveDate !== 'string' || input.annualCost === undefined)
    invalid('Enter the effective date and the new annual total');
  const { startDate, annualCost } = commercialFields({ startDate: input.effectiveDate, annualCost: input.annualCost });
  const start = Date.parse(iso(link.startDate));
  const periods = vendorPeriods(link);
  const period = periods.find(p => dayString(p.startDate) <= iso(startDate) && dayString(p.endDate) >= iso(startDate));
  if (!period) invalid('Choose a day within active vendor coverage');
  const end = Date.parse(iso(period.endDate));
  if (input.cancel !== undefined && typeof input.cancel !== 'boolean') invalid('Invalid cancellation');
  const cancel = input.cancel === true;
  if (cancel && (annualCost !== 0 || input.add?.length || input.remove?.length ||
      iso(period.endDate) !== iso(link.endDate))) invalid('Cancellation must end the final period at zero cost');
  if (+startDate <= start || +startDate > end)
    invalid('Choose a date after the first day and within this vendor term');

  const before = normalizeAssetIds(period.coveredAssetIds);
  const add = normalizeAssetIds(input.add === undefined ? [] : input.add);
  const remove = normalizeAssetIds(input.remove === undefined ? [] : input.remove);
  if (add.some(id => before.includes(id)) || remove.some(id => !before.includes(id)))
    invalid('Equipment assignments changed or are invalid. Review the current agreement');
  const after = cancel ? [] : before.filter(id => !remove.includes(id)).concat(add);
  if (!cancel && !after.length) invalid('Review cancellation before removing the last asset');
  // Past periods can contain retired equipment no longer on the active inventory.
  assertResponsibilityContained(contract, iso(end) < iso(Date.now()) ? add : after);
  if (!cancel && !add.length && !remove.length && annualCost === period.annualCost) invalid('No change to preview');

  // Only the changed interval can conflict with other agreements.
  const proposed = { ...period, startDate, annualCost, coveredAssetIds: after };
  if (!cancel) validateAgreement(contract, proposed);
  const estimate = term => agreementEstimate({ ...contract, vendorLinks: [term] }, startDate, end + DAY).total;
  const difference = Math.round(annualCost * 100) - Math.round(period.annualCost * 100);
  return {
    recordedStart: iso(start), recordedEnd: iso(link.endDate), revisionCount: link.termChanges?.length ?? 0,
    effectiveDate: iso(startDate), unchangedThrough: priorDay(iso(startDate)), endDate: iso(end),
    cancel, supersedes: !!period.revisionId && iso(period.startDate) === iso(startDate),
    before: { annualCost: period.annualCost, coveredAssetIds: before, remainingEstimate: estimate(period) },
    after: { annualCost, coveredAssetIds: after, remainingEstimate: estimate(proposed) },
    annualChange: difference / 100,
    monthlyChange: Math.sign(difference) * Math.round(Math.abs(difference) / 12) / 100,
    add, remove: cancel ? before : remove, reason: input.reason.trim(), evidence: input.evidence.trim()
  };
}
