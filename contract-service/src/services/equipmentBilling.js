import { createHash } from 'node:crypto';
import { BillingError, validId } from './customerBilling.js';
import { monthPattern, validDecision } from './expectedBilling.js';
import { resolveCurrentContractCoverage } from './currentContractCoverage.js';
import { reportPeriod } from './sigmaReportService.js';

export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const applies = (item, month) => item.from <= month && (!item.until || month < item.until);
export function servicePeriod(month) {
  if (typeof month !== 'string' || !monthPattern.test(month)) throw new BillingError('Invalid service month.');
  const first = new Date(month + '-01T00:00:00Z');
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  return reportPeriod(month + '-01', last.toISOString().slice(0, 10));
}

// Historical amendments supply references, never automatic customer prices.
export async function billingInventory(contract, items, core) {
  const coverage = resolveCurrentContractCoverage(contract);
  const ids = new Set(coverage.assetIds);
  const sources = new Map();
  for (const change of contract.amendments ?? []) {
    if (change.status !== 'applied' || change.excludeFromFinancials) continue;
    for (const line of change.items ?? []) {
      const id = String(line.assetId);
      ids.add(id);
      if (!sources.has(id)) sources.set(id, []);
      sources.get(id).push({ number: change.amendmentNumber, delta: line.deltaValue });
    }
  }
  for (const item of items) ids.add(String(item.assetId));
  const list = [...ids].sort();
  if (list.length > 1000 || list.some(id => !validId(id)) || coverage.invalidReferenceCount) {
    throw new BillingError('Verify the contract equipment references.', 409);
  }
  const assets = new Map(), counts = new Map();
  for (let i = 0; i < list.length; i += 100) {
    const assetIds = list.slice(i, i + 100);
    const { data } = await core.post('/assets/batch', { assetIds }, { timeout: 5000 });
    if (!Array.isArray(data?.assets)) throw new Error('Inventory unavailable');
    for (const a of data.assets) {
      const id = String(a._id);
      if (!assetIds.includes(id) || assets.has(id) || a.deletedAt ||
          String(a.facilityId?._id ?? a.facilityId) !== String(contract.facilityId)) {
        throw new BillingError('Unable to verify equipment in this facility.', 409);
      }
      const serial = String(a.serialNumber ?? '').trim().toUpperCase();
      counts.set(serial, (counts.get(serial) ?? 0) + 1);
      assets.set(id, { id, model: a.model, manufacturer: a.manufacturer, tag: a.ctrlNumber,
        status: a.status, serial, sources: sources.get(id) ?? [], current: coverage.assetIds.includes(id) });
    }
  }
  return list.map(id => {
    const asset = assets.get(id);
    if (!asset) throw new BillingError('Some equipment could not be verified in this facility.', 409);
    const flags = [];
    if (!asset.current) flags.push('Historical only');
    if (!asset.serial) flags.push('Missing serial');
    else if (counts.get(asset.serial) > 1) flags.push('Shared serial');
    if (/^(retired|inactive)$/i.test(asset.status)) flags.push('Check cutoff');
    return { ...asset, flags };
  });
}

// A first addition supplies a lower bound only. It cannot establish a price,
// a removal cutoff, or the start of billing within the effective month.
export function monthlyInventory(contract, assets, items, month) {
  const first = new Map();
  const uncertain = new Set();
  for (const change of contract.amendments ?? []) {
    if (change.status !== 'applied') continue;
    for (const line of change.items ?? []) {
      const id = String(line.assetId);
      const date = change.date;
      if (change.excludeFromFinancials || !(date instanceof Date) || !Number.isFinite(+date) ||
          date < contract.startDate || date > contract.endDate) {
        uncertain.add(id);
        continue;
      }
      const previous = first.get(id);
      if (!previous || date < previous.date) first.set(id, change);
      else if (+date === +previous.date) uncertain.add(id);
    }
  }
  // Preserve earlier billing evidence even when that decision has since ended.
  for (const item of items) {
    const id = String(item.assetId);
    const event = first.get(id);
    if (event && item.from < event.date.toISOString().slice(0, 7)) uncertain.add(id);
  }
  return assets.map(asset => {
    const event = first.get(asset.id);
    if (uncertain.has(asset.id) || event?.changeType !== 'add') return asset;
    const coverageStart = event.date.toISOString().slice(0, 10);
    return coverageStart.slice(0, 7) > month ? { ...asset, coverageStart } : asset;
  });
}

// Use the same completeness test for read-only previews and confirmation.
export function decisionsComplete(assets, items, month) {
  const required = new Set(assets.filter(a => !a.coverageStart).map(a => a.id));
  if (!required.size) return false;
  for (const item of items) {
    if (!applies(item, month)) continue;
    if (item.state === 'review' || !validDecision(item) || !required.delete(String(item.assetId))) return false;
  }
  return !required.size;
}

export function nextRevision({ prior, body, month, assets, inventoryKey, fingerprint, actor, now, comparison }) {
  const { action, evidence, assetId, reason, state, annualCents, invoiceStatus } = body;
  const allowed = ['action','evidence','token', ...(action === 'confirm'
    ? ['invoiceStatus'] : ['assetId','reason','state','annualCents'])];
  const validText = s => typeof s === 'string' && s.trim() && s.length <= 300;
  if (Object.keys(body).some(k => !allowed.includes(k)) || !validText(evidence)) {
    throw new BillingError('Provide a valid evidence reference and only supported fields.');
  }
  const items = prior?.items ?? [];
  const confirmed = prior?.inventoryKey === inventoryKey ? prior.confirmedMonths : [];
  const checks = (prior?.invoiceChecks ?? []).filter(x => x.month !== month && x.fingerprint === fingerprint);
  const revision = { approvedBy: actor, approvedAt: now, evidence: evidence.trim(), inventoryKey,
    effectiveMonth: month, action, items, confirmedMonths: confirmed, invoiceChecks: checks };
  if (action === 'confirm') {
    if (!decisionsComplete(assets, items, month)) {
      throw new BillingError('Review every equipment decision before confirming this month.', 409);
    }
    if (comparison.blockers.includes('Opening baseline unresolved')) {
      throw new BillingError('Resolve the opening balance before confirming this schedule.', 409);
    }
    if (invoiceStatus === 'pending') {
      return { ...revision, confirmedMonths: [...new Set([...confirmed, month])] };
    }
    if (!['complete','no-recurring'].includes(invoiceStatus) ||
      comparison.blockers.some(b => !['Schedule incomplete','Invoice history unconfirmed','Missing recurring invoice'].includes(b)) ||
      (invoiceStatus === 'no-recurring' ? comparison.actualCents !== null : comparison.blockers.includes('Missing recurring invoice'))) {
      throw new BillingError('Resolve the baseline, invoice or period checks before confirmation.', 409);
    }
    return { ...revision, confirmedMonths: [...new Set([...confirmed, month])],
      invoiceChecks: [...checks, { month, status: invoiceStatus, evidence, fingerprint }] };
  }
  if (action !== 'decision' || !assets.some(a => a.id === assetId) || !validText(reason)) {
    throw new BillingError('Choose contract equipment and enter a decision reason.');
  }
  if (assets.some(a => a.id === assetId && a.coverageStart)) {
    throw new BillingError('This equipment is not yet covered in the selected month.', 409);
  }
  const same = x => String(x.assetId) === assetId;
  const until = items.filter(x => same(x) && x.from > month).map(x => x.from).sort()[0] ?? null;
  const decision = { assetId, from: month, until, state, annualCents, evidence,
    reason: reason.trim(), decidedAt: now, decidedBy: actor };
  if (!validDecision(decision)) throw new BillingError('Check the decision and annual price in cents.');
  const retained = items.filter(x => !same(x) || x.from !== month).map(x =>
    same(x) && applies(x, month) ? { ...x, until: month } : x);
  return { ...revision, items: [...retained, decision], changedAsset: assetId,
    confirmedMonths: confirmed.filter(m => !applies(decision, m)) };
}
