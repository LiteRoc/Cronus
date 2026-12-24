import Ledger from '../models/CoverageLedger.js';
import { digest, applies } from './equipmentBilling.js';
import { vendorPeriods, dayString } from './vendorPeriods.js';

const includes = (ids, id) => ids?.some(x => String(x) === id);
const closed = status => ['resolved','accepted'].includes(status);
const text = (v, max) => typeof v === 'string' && !!v.trim() && v.length <= max;
const fail = (status, message) => { throw Object.assign(new Error(message), { reviewStatus: status }); };

// Anchor gaps to real transitions, never the first visible report month.
// Vendor links remain identifiable after a removal or a reordered vendor list.
export function describeFinding(contract) {
  const cache = new Map();
  return (id, kind, from, terms, associations, revision, asset) => {
    if (!cache.has(id)) {
      const sources = associations.map(({ link }) => {
        const periods = link.datesUnverified || !link.startDate || !link.endDate ? [] :
          vendorPeriods(link).filter(p => includes(p.coveredAssetIds, id))
            .map(p => [dayString(p.startDate), dayString(p.endDate), p.annualCost, p.revisionId]);
        const changes = new Map(link.termChanges?.map(c => [c.effectiveDate,c]));
        const removals = periods.flatMap(([,end]) => {
          const date = dayString(Date.parse(end) + 86400000);
          const change = changes.get(date);
          if (!change || (!change.cancelled && includes(change.coveredAssetIds,id))) return [];
          const log = contract.vendorChangeLog?.find(l => String(l.linkId) === String(link._id)
            && String(l.revisionId) === String(change._id));
          return [{ date, reason: log?.reason, evidence: log?.evidence }];
        });
        return { link: String(link._id ?? ''), vendor: link.vendorId, type: link.coverageType,
          periods, removals, uncertain: !!link.datesUnverified, history: link.responsibilityHistory };
      }).sort((a,b) => a.link.localeCompare(b.link));
      cache.set(id, { sources, items: revision?.items.filter(i => String(i.assetId) === id) ?? [] });
    }
    const { sources, items } = cache.get(id);
    const active = items.filter(i => applies(i, from.slice(0,7)));
    const links = terms.map(t => String(t.link._id ?? '')).sort();
    const edges = sources.flatMap(s => s.periods.flatMap(([start,end]) =>
      [start,dayString(Date.parse(end)+86400000)])).filter(d => d <= from).sort();
    const event = ['expiry','history','boundary'].includes(kind) ? from : edges.at(-1);
    const issue = digest([id,kind,links,event,active.map(i=>i.from).sort()]);
    const selected = sources.filter(s => links.includes(s.link));
    const prior = sources.filter(s => s.periods.some(([,end]) => dayString(Date.parse(end)+86400000) === event));
    const related = links.length ? selected : prior;
    const group = related.map(s => s.link).sort();
    const distinct = new Set(sources.map(s=>s.link));
    return { issue, group: digest(group.length ? group : [id]), serial:asset.serial,
      material: digest([sources,active,asset.serial]), source: related.flatMap(s => s.removals),
      ambiguous: distinct.has('') || distinct.size !== sources.length || active.length > 1 };
  };
}

// Only a gain in confidence is compatible. Keep the original audit snapshot
// and the current row key distinct so stale submissions still fail.
function compatibleState(previous, current) {
  return previous === current ||
    (['billable', 'excluded', 'warranty'].includes(current) && previous === 'Unverified · ' + current);
}

export async function reviewQueue(scope, review) {
  const ledger = await Ledger.findOne({ _id:scope.contractId, facilityId:scope.facilityId }).lean();
  const events = ledger?.events ?? [];
  const version = ledger?.version ?? 0;
  const history = new Map();
  for (const event of events) {
    for (const item of event.items) history.set(item.issue, { ...event, item });
  }
  for (const row of review.rows) {
    row.key = digest([scope, row]);
    const last = history.get(row.issue);
    const valid = last && !row.ambiguous && last.item.material === row.material &&
      compatibleState(last.item.state, row.state) && (!closed(last.status) ||
        (last.item.from <= row.from && last.item.through >= row.through));
    row.status = valid ? last.status : 'open';
    row.changed = !!last && !valid;
  }
  return { ...review, events, version, truncated: review.warnings.some(w => w.includes('1,000 findings')) };
}

export async function appendDecision(scope, queue, body, actor, period) {
  const { requestId, keys, version, status, reason, evidence, owner, due, duties, verified } = body ?? {};
  if (!text(requestId,80) || !/^[a-zA-Z0-9-]{12,80}$/.test(requestId) ||
      !Array.isArray(keys) || !keys.length || keys.length > 50 || new Set(keys).size !== keys.length ||
      !Number.isSafeInteger(version) || !text(reason,1500) || !text(evidence,2000) ||
      !['open','investigating','waiting','pendingCredit','resolved','accepted'].includes(status)) {
    fail(400,'Select findings and provide a reason and evidence.');
  }
  const identity = digest([requestId,actor,period.startDate,period.endDate,version,keys,status,reason,evidence,owner,due,duties,verified]);
  const previous = queue.events.find(e => e.requestId === requestId);
  if (previous?.identity === identity) return;
  const rows = queue.rows.filter(r => keys.includes(r.key));
  if (previous || queue.version !== version || rows.length !== keys.length || queue.truncated ||
      rows.some(r=>r.ambiguous) || new Set(rows.map(r=>r.group)).size !== 1 ||
      new Set(rows.map(r=>r.issue)).size !== rows.length) {
    fail(409,'Review changed or ambiguous. Refresh or narrow the service period.');
  }
  if (status === 'pendingCredit' && rows.some(r=>!r.charge))
    fail(400,'Select only customer charge findings for pending credit review.');
  if (rows.some(r => closed(r.status) !== (status === 'open'))) fail(400,'Reopen closed findings separately.');
  if (closed(status)) {
    if (verified !== true) fail(400,'Verify the evidence for all selected findings.');
    if (status === 'accepted' && (!text(duties,500) || rows.some(r=>r.kind !== 'responsibility')))
      fail(400,'Specify the responsible team, duties and dates for responsibility findings.');
  } else if (!text(owner,120) || !text(due,10) || !/^\d{4}-\d\d-\d\d$/.test(due) ||
      !Number.isFinite(Date.parse(due)) || dayString(due) !== due) {
    fail(400,'Specify an owner and a valid review date.');
  }
  const event = { requestId, identity, actor, at:new Date(), status, reason:reason.trim(), evidence:evidence.trim(),
    ...(closed(status) ? { verified:true } : { owner:owner.trim(), due }),
    ...(status === 'accepted' ? { duties:duties.trim() } : {}),
    items:rows.map(({issue,material,assetId,serial,equipment,kind,from,through,state,agreements,source,charge,status:prior}) =>
      ({issue,material,assetId,serial,equipment,kind,from,through,state,agreements,source,prior,
        ...(charge ? {charge} : {})})) };
  const filter = { _id:scope.contractId, facilityId:scope.facilityId, version };
  try {
    const result = await Ledger.updateOne(filter, { $push:{events:event}, $inc:{version:1} },
      { upsert:version===0, setDefaultsOnInsert:false });
    if (result.modifiedCount || result.upsertedCount) return;
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  if (!await Ledger.exists({ _id:scope.contractId, facilityId:scope.facilityId, 'events.identity':identity }))
    fail(409,'Another reviewer saved first. Refresh before saving.');
}
