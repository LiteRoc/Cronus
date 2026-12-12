import { useState, type FormEvent } from 'react';
import type { WorkOrder } from '@/types/WorkOrder';
import { fmtMoney } from '@/utils/format';
import { getCostReview, saveCostReview, type CostReview, type VendorDecision } from '@/services/workOrderAPI';

const categories = { labor: 'Internal labor', travel: 'Separate travel costs', parts: 'Parts' };
const vendorChoices = {
  none: 'No vendor expenses',
  recorded: 'Use verified vendor cost',
  covered: 'Covered by contract or warranty',
  no_charge: 'Vendor confirmed no charge',
  invoice: 'Confirm reported invoice total'
};
const reasons: Record<string, string> = {
  unverified_snapshot: 'Verify the entry price.',
  no_applicable_rate: 'A labor rate is missing.',
  work_date_unknown: 'The work date is missing.',
  snapshot_amount_conflict: 'The recorded price and amount disagree.',
  travel_policy_unapproved: 'Travel pricing is unresolved. Keep the travel log until priced.'
};
const button = 'rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50';
type Props = { id: string; revision: number; onSaved: (patch: Partial<WorkOrder>) => Promise<unknown> };

export default function WorkOrderCostReview({ id, revision, onSaved }: Props) {
  const [review, setReview] = useState<CostReview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [vendor, setVendor] = useState<VendorDecision | ''>('');
  const [evidence, setEvidence] = useState('');
  const [checked, setChecked] = useState({labor:false, travel:false, parts:false});

  function reset(next: CostReview) {
    setReview(next);
    setChecked({labor:false, travel:false, parts:false});
    setVendor('');
    setEvidence('');
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await task(); }
    catch (e) {
      setError((e as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not complete the review. Check the selected facility and reload.');
    } finally { setBusy(false); }
  }

  const stale = review && review.revision !== revision;
  const blocked = review && (review.items.some(item => item.blockers.length) || !Object.keys(review.vendor).length);
  const ready = review && !stale && evidence.trim() && (review.approved ||
    (!blocked && vendor && checked.labor && checked.travel && checked.parts));
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || !review || busy) return;
    const base = { token: review.token, evidence: evidence.trim() };
    void run(async () => {
      const {review: next, ...patch} = await saveCostReview(id, review.approved
        ? {...base, action:'revoke'} : {...base, action:'approve', ...checked, vendor: vendor as VendorDecision});
      reset(next);
      await onSaved(patch);
    });
  }

  return <section className="my-4 rounded-xl border border-slate-200 bg-white p-4" aria-label="Work order cost review">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Work Order Cost Review</h2>
      <button type="button" className="text-sm font-medium text-blue-700" disabled={busy}
        onClick={() => run(async () => reset(await getCostReview(id)))}>
        {review ? 'Reload review' : 'Review costs'}
      </button>
    </div>
    {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
    {stale && <p role="alert">Costs changed. Refresh the work order and reload the review.</p>}
    {review && !stale && <>
      <p role="status" className="my-3 text-sm">{review.approved
        ? 'Costs verified. Changes to cost entries reopen this review.'
        : 'Confirm every category against the service report and invoices. Leave missing information unresolved.'}</p>
      <form onSubmit={submit}>
        <fieldset className="space-y-3" disabled={busy}>
          {!review.approved && <>
            {review.items.map(({key,count,amount,blockers}) => <div key={key}>
              <label className="flex flex-wrap items-center gap-2">
                <input type="checkbox" checked={checked[key]} disabled={!!blockers.length}
                  onChange={e => setChecked({...checked, [key]:e.target.checked})} />
                <span className="font-medium">{categories[key]}</span>
                <span className="text-sm">{count ? count + (count === 1 ? ' entry' : ' entries') : 'None incurred'}
                  {' · '}{blockers.length ? 'Known subtotal ' : ''}{fmtMoney(amount)}</span>
              </label>
              {blockers.map(reason => <p key={reason} className="ml-5 text-sm text-amber-800">
                {reasons[reason] || reason.replace(/_/g, ' ')}</p>)}
            </div>)}
            <label className="block text-sm font-medium">Vendor expenses{review.vendorName ? ' · ' + review.vendorName : ''}
              <select className="mt-1 block w-full rounded border p-2" value={vendor}
                onChange={e => setVendor(e.target.value as VendorDecision | '')}>
                <option value="">Choose a treatment</option>
                {(Object.keys(review.vendor) as VendorDecision[]).map(key =>
                  <option value={key} key={key}>{vendorChoices[key]} · {fmtMoney(review.vendor[key])}</option>)}
              </select>
            </label>
            {!Object.keys(review.vendor).length && <p className="text-amber-800">Resolve the pending or conflicting vendor charges before approval.</p>}
            {vendor && !blocked && <p className="font-semibold">Proposed direct cost {fmtMoney(
              review.items.reduce((sum,item) => sum + item.amount, review.vendor[vendor] ?? 0))}</p>}
          </>}
          <label className="block text-sm font-medium">{review.approved ? 'Reason for reopening' : 'Evidence and review notes'}
            <textarea className="mt-1 block w-full rounded border p-2" value={evidence}
              onChange={e => setEvidence(e.target.value)} maxLength={1000} required rows={2}
              placeholder={review.approved ? 'Explain what changed' : 'Identify the service report, invoice or coverage evidence'} />
          </label>
          <button className={button} disabled={!ready} type="submit">{review.approved ? 'Reopen cost review' : 'Approve costs'}</button>
        </fieldset>
      </form>
      {!!review.history.length && <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium">Review history ({review.history.length})</summary>
        {[...review.history].reverse().map(event => <div className="border-t py-2" key={event.revision}>
          <strong>{{approve:'Approved',revoke:'Reopened',invalidated:'Reopened after edit'}[event.action]}</strong>
          {event.total != null && ' · ' + fmtMoney(event.total)} · {new Date(event.at).toLocaleString()}
          <p>Revision {event.revision} · User {event.actor}</p>
          {event.vendor && <p>{vendorChoices[event.vendor]}</p>}
          <p className="whitespace-pre-wrap break-words">{event.evidence}</p>
        </div>)}
      </details>}
    </>}
  </section>;
}
