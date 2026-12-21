import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  getVendorHistory, previewVendorChange, recordVendorChange,
  type VendorHistory, type VendorPeriod, type VendorChangeDraft, type VendorChangeResult
} from '@/services/contractAPI';
import VendorResponsibilityPicker, { type ResponsibilityAsset } from './VendorResponsibilityPicker';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = (value: number | null) => value == null ? 'Unavailable' : usd.format(value);
const field = 'block w-full border rounded-md px-3 py-2 mt-1';
type Props = {
  contractId: string;
  facilityId: string;
  refresh: () => Promise<unknown>;
  link: { coverageType?: string; datesUnverified?: boolean; revisionCount?: number; cancelled?: boolean; recordedEnd?: string; _id: string; nameSnapshot?: string; startDate: string; endDate: string; annualCost: number; coveredAssetIds: string[] };
  assets: ResponsibilityAsset[];
  coverage: string[];
};

function assetLabel(assets: ResponsibilityAsset[], id: string) {
  const asset = assets.find(a => a._id === id);
  return [asset?.ctrlNumber, asset?.model, asset?.serialNumber].filter(Boolean).join(' / ') || id;
}

export default function VendorChangePreview(props: Props) {
  const { link, contractId, facilityId } = props;
  const [period, setPeriod] = useState<VendorPeriod>();
  const [history, setHistory] = useState<VendorHistory>();
  const [status, setStatus] = useState('');
  async function inspect() {
    setStatus('Loading history...');
    try {
      const data = await getVendorHistory(contractId, link._id, facilityId);
      setHistory(data);
      setStatus('');
    } catch { setStatus('Unable to load history. Please try again.'); }
  }
  return <>
    <button className="px-3 py-1 rounded border text-blue-800" onClick={inspect}>Agreement history</button>
    {!link.datesUnverified && !link.revisionCount && <button className="px-3 py-1 rounded border text-emerald-800 whitespace-nowrap"
      onClick={() => setPeriod(link)}>Record change</button>}
    {status && <p role="status">{status}</p>}
    {history && <HistoryDialog {...props} history={history} close={() => setHistory(undefined)}
      change={p => { setHistory(undefined); setPeriod(p); }} />}
    {period && <ChangeDialog {...props} period={period} close={() => setPeriod(undefined)}
      saved={async () => {
        setPeriod(undefined);
        setStatus('Change recorded.');
        try { await props.refresh(); } catch { setStatus('Change recorded. Reload the contract to refresh.'); }
      }} />}
  </>;
}

function HistoryDialog({ history, assets, link, change, close }: Props & {
  history: VendorHistory; change: (period: VendorPeriod) => void; close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const [index, select] = useState(history.periods.length - 1);
  const period = history.periods[index];
  const event = history.revisions.find(r => r._id === period.revisionId);
  const active = new Set(history.periods.map(p => p.revisionId));
  return <dialog ref={ref} onCancel={close} aria-label="Agreement history"
    className="m-auto w-full max-w-4xl max-h-[92vh] overflow-auto rounded-xl p-5 text-sm backdrop:bg-black/50">
    <div className="flex justify-between items-center">
      <h2 className="font-semibold text-lg">{link.nameSnapshot} · Cost and coverage history</h2>
      <button className="border rounded px-3 py-2" onClick={close}>Close</button>
    </div>
    <p className="mt-2">Coverage type <strong>{link.coverageType || 'Unspecified'}</strong></p>
    {link.datesUnverified && <p className="text-amber-800">Verify the agreement dates in Edit before recording a change.</p>}
    <div className="grid sm:grid-cols-3 gap-3 my-4">
      <div className="bg-slate-900 text-white p-4 rounded-xl">Annual cost<strong className="block text-xl">{money(period.annualCost)}</strong></div>
      <div className="border rounded-xl p-4">Monthly equivalent<strong className="block text-xl">{money(period.annualCost/12)}</strong></div>
      <div className="border rounded-xl p-4">Annual change<strong className="block text-xl">{index ? money(period.annualCost-history.periods[index-1].annualCost) : 'Opening rate'}</strong></div>
    </div>
    <div className="grid md:grid-cols-2 gap-4">
      <div><h3 className="font-semibold mb-2">Select a period</h3>
        {history.periods.map((p,i) => <button key={p.startDate} aria-pressed={index===i}
          onClick={() => select(i)} className={'block border-b w-full text-left p-3 '+(i===index?'bg-blue-50 text-blue-900':'')}>
          {p.startDate.slice(0,10)} to {p.endDate.slice(0,10)}
          <span className="block">{p.coveredAssetIds.length} assets · {money(p.annualCost)}</span>
        </button>)}
      </div>
      <div className="break-words"><h3 className="font-semibold">Covered equipment</h3>
        {period.coveredAssetIds.map(id => <p className="border-b py-2" key={id}>{assetLabel(assets,id)}</p>)}
        <p className="my-3">{event ? event.reason+' · '+event.evidence : 'Opening terms as recorded. Earlier changes have not been reconstructed.'}</p>
        {!link.datesUnverified && (index>0 || period.startDate.slice(0,10)!==period.endDate.slice(0,10)) &&
          <button onClick={() => change(period)} className="rounded bg-emerald-700 px-4 py-2 text-white">Record change</button>}
      </div>
    </div>
    <h3 className="font-semibold mt-5">Decision history</h3>
    {!history.revisions.length && <p>No dated changes recorded.</p>}
    {[...history.revisions].reverse().map(r => <div key={r._id} className="border-t py-3 break-words">
      <b>{r.effectiveDate} · {r.cancelled ? 'Coverage cancelled' : money(r.annualCost)}
        {!active.has(r._id) && !r.cancelled && ' · Superseded'}</b>
      <p>{r.reason} · {r.evidence}</p>
      <p className="text-gray-600">{r.coveredAssetIds.map(id => assetLabel(assets,id)).join(', ')}</p>
      <small>Recorded {new Date(r.recordedAt).toLocaleString()} by {r.recordedBy}</small>
    </div>)}
  </dialog>;
}

function ChangeDialog({ contractId, facilityId, link, assets, coverage, close, period, saved }: Props & {
  close: () => void; period: VendorPeriod; saved: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const earliest = period.revisionId ? period.startDate.slice(0,10) : new Date(Date.parse(link.startDate.slice(0, 10)) + 86400000).toISOString().slice(0, 10);
  const [selected, setSelected] = useState(period.coveredAssetIds);
  const [cancel, setCancel] = useState(false);
  const draft = useRef<VendorChangeDraft>();
  const [result, setResult] = useState<VendorChangeResult>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const assetName = (id: string) => assetLabel(assets, id);
  async function save() {
    if (!draft.current || !result || pending) return;
    setPending(true);
    try {
      await recordVendorChange(contractId,link._id,facilityId,draft.current,result.previewId);
      await saved();
    } catch {
      setError('Could not confirm the save. Refresh the agreement and check history before retrying.');
      setPending(false);
    }
  }

  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    setPending(true);
    setError('');
    try {
      draft.current = {
        effectiveDate: value('effectiveDate'), annualCost: cancel ? '0' : value('annualCost'),
        reason: value('reason'), evidence: value('evidence'),
        add: cancel ? [] : selected.filter(id => !period.coveredAssetIds.includes(id)),
        remove: cancel ? [] : period.coveredAssetIds.filter(id => !selected.includes(id)),
        ...(cancel ? {cancel:true} : {}),
      };
      const data = await previewVendorChange(contractId, link._id, facilityId, draft.current);
      if (data.recordedStart !== link.startDate.slice(0, 10) ||
          (data.revisionCount ?? 0) !== (link.revisionCount ?? 0) ||
          data.before.annualCost !== period.annualCost || data.endDate !== period.endDate.slice(0, 10) ||
          data.before.coveredAssetIds.length !== period.coveredAssetIds.length ||
          data.before.coveredAssetIds.some(id => !period.coveredAssetIds.includes(id))) {
        setError('The agreement changed. Close this preview and refresh the contract.');
      } else setResult(data);
    } catch (err) {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(typeof message === 'string' ? message : 'Unable to preview the vendor change.');
    } finally {
      setPending(false);
    }
  }

  return <dialog ref={dialog} aria-label="Vendor change preview" onCancel={e => pending ? e.preventDefault() : close()}
    className="m-auto w-full max-w-xl max-h-[92vh] overflow-auto rounded-xl p-5 text-sm backdrop:bg-black/50">
    <div className="flex justify-between items-center gap-3">
      <h2 className="font-semibold text-lg">{link.nameSnapshot || 'Vendor'} · Preview change</h2>
      <button className="rounded border px-3 py-2" disabled={pending} onClick={close}>Close</button>
    </div>
    <p className="my-3 rounded bg-blue-50 p-3">Review the impact before saving. Customer billing stays unchanged.</p>
    <form onSubmit={preview} hidden={!!result}>
      <fieldset className="space-y-3" disabled={pending}>
        <p>{period.startDate.slice(0,10)} to {period.endDate.slice(0,10)} · {money(period.annualCost)} annually</p>
        {!link.cancelled && period.endDate.slice(0,10) === link.endDate.slice(0,10) &&
          <label className="block"><input type="checkbox" checked={cancel} onChange={e=>setCancel(e.target.checked)} /> Cancel agreement from effective date</label>}
        <div className="grid sm:grid-cols-2 gap-3">
          <label>First day of new terms<input className={field} type="date" name="effectiveDate" required
            min={earliest} max={period.endDate.slice(0,10)} /></label>
          <label hidden={cancel}>New annual total ($)<input className={field} name="annualCost" type="number" step="0.01"
            min="0" disabled={cancel} defaultValue={period.annualCost} required /></label>
        </div>
        <div hidden={cancel}><p className="text-gray-600">Enter the full vendor price after the change. A bundled rate may stay the same.</p>
        <VendorResponsibilityPicker assets={assets} coverage={coverage} selected={selected} onChange={setSelected} /></div>
        <label className="block">Reason<input className={field} name="reason" maxLength={500} required /></label>
        <label className="block">Evidence reference<input className={field} name="evidence" maxLength={500} required /></label>

        <button type="submit" className="rounded bg-emerald-700 px-4 py-2 text-white">{pending ? 'Checking...' : 'Review impact'}</button>
      </fieldset>
    </form>
    {result && <section aria-live="polite" className="space-y-3 break-words">
      <h3 className="font-semibold">{result.effectiveDate} to {result.endDate}</h3>
      <div className="overflow-auto"><table className="w-full text-right">
        <thead><tr><th className="text-left">Vendor cost</th><th>Recorded</th><th>Proposed</th></tr></thead>
        <tbody>
          <tr><td className="text-left">Annual</td><td>{money(result.before.annualCost)}</td><td>{money(result.after.annualCost)}</td></tr>
          <tr><td className="text-left">Assets</td><td>{result.before.coveredAssetIds.length}</td><td>{result.after.coveredAssetIds.length}</td></tr>
          <tr><td className="text-left">Period estimate</td><td>{money(result.before.remainingEstimate)}</td><td>{money(result.after.remainingEstimate)}</td></tr>
        </tbody>
      </table></div>
      <p className="font-semibold">Change of {money(result.annualChange)} annually · {money(result.monthlyChange)} monthly</p>
      {result.add.map(id => <p key={id}>Added · {assetName(id)}</p>)}
      {result.remove.map(id => <p key={id}>Removed · {assetName(id)}</p>)}
      <p>{result.reason} · {result.evidence}</p>
      <p className="text-gray-600">Terms through {result.unchangedThrough} stay unchanged. Estimates use covered days within the customer contract divided by 365.</p>
      {result.supersedes && <p className="text-amber-800">This replaces the decision on this date. The previous entry stays in history.</p>}
      {result.cancel && <strong>This ends all coverage under this agreement from {result.effectiveDate}.</strong>}
      <div className="flex justify-between gap-2">
        <button disabled={pending} className="rounded border px-4 py-2" onClick={() => {setError(''); setResult(undefined);}}>Back to draft</button>
        <button disabled={pending || !!error} className="rounded bg-emerald-700 text-white px-4 py-2" onClick={save}>
          {pending ? 'Saving...' : result.cancel ? 'Confirm cancellation' : 'Save change'}
        </button>
      </div>
    </section>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </dialog>;
}
