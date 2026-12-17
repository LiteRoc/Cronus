import React from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../../services/apiClient';

type Candidate = {
  orderId: string; number: number | string; amendmentId: string; amendmentNumber: string;
  equipment: string; type: string; status: string; requested: string; completed: string | null;
  serviceDates: string[]; effective: string; applied: string; laborMinutes: number;
  directCost: number | null; blockers: string[]; revision: string;
};
type Decision = 'link' | 'exclude';
type Review = {
  rows: Candidate[];
  history: { number: number | string; orderId: string; amendmentNumber: string; decision: Decision;
    decidedAt: string; actor: string; reason: string; directCost: number | null }[];
  skipped: number; missingAssets: number;
};

const money = (amount: number | null) => amount == null ? 'Unavailable' :
  amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = (value: string | null) => value?.slice(0, 10) ?? 'Unknown';
const button = 'rounded border bg-white px-3 py-1.5 font-medium disabled:opacity-50';

export default function AmendmentReview({ contractId, facilityId, onLinked }: {
  contractId: string; facilityId: string; onLinked: () => void;
}) {
  const [review, setReview] = React.useState<Review>();
  const [item, setItem] = React.useState<Candidate>();
  const [decision, setDecision] = React.useState<Decision>();
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const mounted = React.useRef(true);
  const linked = React.useRef(onLinked);
  linked.current = onLinked;
  React.useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const path = '/workorders/amendment-review/' + contractId;
  const config = { headers: { 'x-facility-id': facilityId } };

  function select(row?: Candidate) {
    setItem(row); setDecision(undefined); setReason(''); setNotice('');
  }
  async function refresh() {
    setBusy(true); setError(''); setItem(undefined); setReview(undefined);
    try {
      const result = await apiClient.get<Review>(path, config);
      setReview(result.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Review unavailable. Try refreshing the queue.');
    } finally { setBusy(false); }
  }
  async function confirm() {
    if (!item || busy || !decision || !reason.trim()) return;
    setBusy(true); setError('');
    try {
      await apiClient.post(path + '/' + item.orderId, {
        decision, reason: reason.trim(), amendmentId: item.amendmentId, revision: item.revision,
      }, config);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Save could not be confirmed. Check decision history before retrying.');
      setReview(undefined); setItem(undefined); setBusy(false);
      return;
    }
    if (!mounted.current) return;
    setNotice(decision === 'link' ? 'Work order linked to this contract.' : 'Excluded from this amendment. The order remains unlinked.');
    if (decision === 'link') linked.current();
    await refresh();
  }

  return <section aria-label="Post-amendment reconciliation" className="space-y-3 rounded-lg border bg-slate-50 p-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="font-semibold text-base">Post-amendment reconciliation</h3>
        <p className="text-slate-600">Review unlinked requests from the effective date through application, across all report periods.</p>
      </div>
      <button type="button" className={button} disabled={busy || !!item} onClick={() => { setNotice(''); void refresh(); }}>
        {busy ? 'Working…' : review ? 'Refresh queue' : 'Check for work orders'}
      </button>
    </div>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {notice && <p role="status" className="font-medium text-emerald-800">{notice}</p>}
    {review && <>
      {(review.skipped > 0 || review.missingAssets > 0) && <p className="text-amber-900">
        Incomplete review. {review.skipped} amendments lack usable identifiers or dates. {review.missingAssets} assets could not be verified.
      </p>}
      {!review.rows.length && <p>No matching orders awaiting review.</p>}
      {!item && review.rows.map(row => <div key={row.revision} className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <div><strong>#{row.number} · {row.equipment}</strong>
          <p>{row.amendmentNumber} · Requested {date(row.requested)} · Direct cost {money(row.directCost)}</p>
          {row.blockers.length > 0 && <span className="text-amber-900">Linking blocked</span>}
        </div>
        <button type="button" className={button} onClick={() => select(row)}>Review #{row.number}</button>
      </div>)}
      {item && <div className="rounded border bg-white p-4 space-y-3">
        <h4 className="font-semibold"><Link className="underline text-blue-800" to={`/workorders/edit/${item.orderId}`}>#{item.number}</Link> · {item.equipment}</h4>
        <p>{item.type} · {item.status} · {item.amendmentNumber}</p>
        <dl className="grid grid-cols-2 md:grid-cols-3 gap-3 tabular-nums">
          {[
            ['Effective', date(item.effective)], ['Applied', date(item.applied)], ['Requested', date(item.requested)],
            ['Service and completion dates', item.serviceDates.join(', ') || 'Unknown'],
            ['Labor hours', (item.laborMinutes / 60).toFixed(2)], ['Direct cost', money(item.directCost)],
          ].map(([label, value]) => <div key={label}><dt className="text-slate-600">{label}</dt><dd className="font-medium">{value}</dd></div>)}
        </dl>
        {item.blockers.map(message => <p key={message} className="text-amber-900">{message}</p>)}
        {!decision ? <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={!!item.blockers.length} onClick={() => setDecision('link')}>Link to contract</button>
          <button type="button" className={button} onClick={() => setDecision('exclude')}>Exclude from amendment</button>
          <button type="button" className={button} onClick={() => select()}>Review later</button>
        </div> : <>
          <p>{decision === 'link' ? 'Linking includes this order in reports for its request date. The original costs stay unchanged.' :
            'Excluding removes this match from review and leaves the order unlinked.'} This decision is recorded and cannot be undone here.</p>
          <label className="block">Reason for decision
            <textarea className="mt-1 block w-full rounded border p-2" maxLength={500} required value={reason}
              disabled={busy} onChange={event => setReason(event.target.value)} />
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={busy || !reason.trim()} onClick={confirm}
              className="rounded bg-blue-800 px-3 py-2 font-semibold text-white disabled:opacity-50">
              {decision === 'link' ? 'Confirm link' : 'Confirm exclusion'}
            </button>
            <button type="button" className={button} disabled={busy} onClick={() => select(item)}>Cancel</button>
          </div>
        </>}
      </div>}
      {!!review.history.length && <details><summary className="cursor-pointer font-semibold">Decision history ({review.history.length})</summary>
        {review.history.map(entry => <div className="mt-2 border-t pt-2 break-words" key={entry.orderId + entry.decidedAt}>
          <strong>#{entry.number} · {entry.amendmentNumber} · {entry.decision === 'link' ? 'Linked' : 'Excluded'}</strong>
          <p>{entry.reason}</p><p className="text-xs">Direct cost {money(entry.directCost)} · {entry.decidedAt} · Administrator {entry.actor}</p>
        </div>)}
      </details>}
    </>}
  </section>;
}
