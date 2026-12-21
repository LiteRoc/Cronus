const DAY = 86400000;
export const dayString = value => new Date(value).toISOString().slice(0, 10);
export const priorDay = value => dayString(Date.parse(value) - DAY);

// Full snapshots prevent an insertion in the past from changing subsequent
// decisions. The last revision for a given UTC day supersedes prior ones.
export function vendorPeriods(link) {
  if (!link.termChanges?.length) return [link];
  const { termChanges, ...base } = link.toObject ? link.toObject() : link;
  const current = new Map(termChanges.map(change => [change.effectiveDate, change]));
  const dates = [...current.keys()].sort();
  const periods = [{ ...base, endDate: priorDay(dates[0]) }];
  for (const [i, startDate] of dates.entries()) {
    const change = current.get(startDate);
    if (change.cancelled) break;
    periods.push({
      ...base, startDate, endDate: dates[i+1] ? priorDay(dates[i+1]) : base.endDate,
      annualCost: change.annualCost, coveredAssetIds: change.coveredAssetIds,
      revisionId: change._id,
    });
  }
  return periods;
}

export function vendorSnapshot(link, asOf = dayString(Date.now())) {
  if (!link.termChanges?.length) return link;
  const periods = vendorPeriods(link);
  const latest = periods.at(-1);
  const active = periods.findLast(p => dayString(p.startDate) <= asOf) ?? periods[0];
  const cancelled = dayString(latest.endDate) < dayString(link.endDate);
  return { ...active, startDate: link.startDate, endDate: latest.endDate, cancelled,
    lastAssetIds: latest.coveredAssetIds, recordedEnd: link.endDate,
    hasHistory: true, revisionCount: link.termChanges.length };
}

export function renewalRows(contract, today = dayString(Date.now())) {
  const links = (contract.vendorLinks ?? []).map(link => vendorSnapshot(link, today));
  return links.map(link => {
    const validDate = value => value && Number.isFinite(+new Date(value));
    const endDate = validDate(link.endDate) ? dayString(link.endDate) : null;
    const days = endDate ? (Date.parse(endDate) - Date.parse(today)) / DAY : null;
    const successors = (contract.vendorLinks ?? []).filter(other => String(other.renewedFrom) === String(link._id));
    const renewed = endDate && (link.lastAssetIds ?? link.coveredAssetIds)?.length && successors.some(next =>
      !next.datesUnverified && validDate(next.startDate) && validDate(next.endDate) &&
      String(next.vendorId) === String(link.vendorId) && dayString(next.endDate) >= dayString(next.startDate) &&
      dayString(next.startDate) === dayString(Date.parse(endDate) + DAY) &&
      next.coverageType === link.coverageType &&
      (link.lastAssetIds ?? link.coveredAssetIds).every(id => next.coveredAssetIds?.some(asset => String(asset) === String(id))));
    const threshold = [30,60,90,120].find(limit => days <= limit);
    const status = !validDate(link.startDate) || !endDate || link.datesUnverified || dayString(link.startDate) > endDate ? 'Verify dates' :
      link.cancelled ? (days < 0 ? 'Cancelled' : 'Cancellation scheduled') :
      renewed ? 'Renewed' : days < 0 ? 'Past end date' : threshold ? 'Due soon' : 'Active';
    return {
      contractId: contract._id, contractNumber: contract.contractNumber, facilityId: contract.facilityId,
      linkId: link._id, vendor: link.nameSnapshot || 'Vendor', agreementNumber: link.agreementNumber,
      endDate, days, status, threshold: status === 'Due soon' ? threshold : null,
      assets: link.coveredAssetIds?.length ?? 0,
    };
  });
}
