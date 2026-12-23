import { useState } from 'react';
import type { CoverageFinding, ReviewEvent, ReviewInput, ReviewStatus } from '@/types/SigmaReport';

export const statuses = {
  open:'Open', investigating:'Investigating', waiting:'Awaiting vendor',
  pendingCredit:'Pending customer credit review',
  resolved:'Resolved — documented', accepted:'Responsibility accepted',
};
export const isClosed = (r:CoverageFinding) => r.status==='resolved'||r.status==='accepted';
const field = 'block w-full mt-1 border rounded-md p-2 bg-white font-normal';
const dates = (r:CoverageFinding) => r.from + (r.through===r.from ? '' : ' – '+r.through);
export function Audit({events}:{events:ReviewEvent[]}) {
  return <details className="rounded-lg border p-3">
    <summary className="cursor-pointer font-semibold">Decision history · {events.length} updates</summary>
    <p className="text-slate-600 my-2">All service periods, including prior findings that no longer appear.</p>
    <div className="max-h-80 overflow-y-auto break-words">
      {events.slice().reverse().map(event=><div key={event.requestId} className="border-t py-3 space-y-1">
        <strong>{statuses[event.status]}</strong> · {new Date(event.at).toLocaleString()} · Reviewer {event.actor}
        {event.items.map(i=><div key={i.issue}>{i.equipment} · {i.kind} · {dates(i)} · {statuses[i.prior]} → {statuses[event.status]}
          <p className="text-xs">{i.serial} · {i.state} · {i.agreements.join(', ')}</p></div>)}
        <p className="whitespace-pre-wrap">{event.reason}</p>
        <p className="whitespace-pre-wrap">Evidence · {event.evidence}</p>
        {event.duties && <p>{event.duties}</p>}
        {event.due && <p>{event.owner} · Review by {event.due}</p>}
      </div>)}
    </div>
  </details>;
}

// randomUUID is unavailable on the lab's HTTP origin.
function requestId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
}
type Props = { rows:CoverageFinding[]; version:number; events:ReviewEvent[];
  save:(input:ReviewInput)=>Promise<void>; label:(r:CoverageFinding)=>string; };
export default function CoverageDecision({rows,version,events,save,label}:Props) {
  const first = rows[0];
  const reopen = isClosed(first);
  const [selected,select] = useState([first.key!]);
  const chosen = rows.filter(r=>selected.includes(r.key!));
  const recent = events.slice().reverse().find(e=>e.items.some(i=>i.issue===first.issue));
  const ongoing = recent && !first.changed && !reopen ? recent : undefined;
  const [status,setStatus] = useState<ReviewStatus>(reopen?'open':
    ongoing?.status==='pendingCredit'?'pendingCredit':ongoing?.status==='waiting'?'waiting':'investigating');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [attempt,setAttempt] = useState({body:'',id:''});
  const [verified,verify] = useState(false);
  const closing = status==='resolved'||status==='accepted';
  const canAccept = chosen.every(r=>r.kind==='responsibility');
  const refs = [...new Set(chosen.flatMap(r=>r.source?.map(s=>s.evidence).filter(Boolean)??[]))].join('\n');
  const pending = chosen.length===0 || chosen.length>50 || (status==='accepted' && !canAccept) ||
    new Set(chosen.map(r=>r.issue)).size!==chosen.length;
  return <div className="space-y-3">
    {first.changed && <p className="rounded-md bg-amber-50 p-2">Evidence or period changed. Review the earlier decision before closing.</p>}
    {recent && <div className="rounded-lg bg-slate-50 p-3">
      <b>Last update · {statuses[recent.status]}</b><p>{recent.reason}</p><p>{recent.evidence}</p>
      {recent.due && <p>{recent.owner} · Review by {recent.due}</p>}
    </div>}
    <form className="border-t pt-3" onSubmit={async e=>{
      e.preventDefault();
      if (busy || pending) return;
      const data=new FormData(e.currentTarget);
      const value=(key:string)=>String(data.get(key)??'').trim();
      const input={keys:selected,version,status,reason:value('reason'),evidence:value('evidence'),
        ...(closing?{verified}:{owner:value('owner'),due:value('due')}),
        ...(status==='accepted'?{duties:value('duties')}:{})};
      const body=JSON.stringify(input);
      const id=body===attempt.body?attempt.id:requestId();
      setAttempt({body,id}); setBusy(true); setError('');
      try { await save({...input,requestId:id}); }
      catch (err) {
        const result=(err as {response?:{status:number;data?:{error?:string}}}).response;
        setError(result && [400,409].includes(result.status) && result.data?.error ||
          'Unable to confirm save. Refresh to check history before retrying.');
      } finally { setBusy(false); }
    }}>
      <fieldset disabled={busy} className="space-y-3 min-w-0">
        <legend className="font-semibold">Apply to selected findings · {chosen.length}</legend>
        {rows.map(r=><label key={r.key} className="block border-b pb-2">
          <input type="checkbox" checked={selected.includes(r.key!)} onChange={e=>{
            select(e.target.checked?[...selected,r.key!]:selected.filter(k=>k!==r.key));
            verify(false);
          }}/> {r.equipment} · {label(r)} · {dates(r)} · {statuses[r.status!]}
          <span className="block text-xs text-slate-600">{r.serial && 'SN '+r.serial+' · '}{r.state} · {r.charge ? 'Documents '+r.charge.documents.join(', ') : r.agreements.join(', ')||'No matching terms'}</span>
          {r.source?.map((s,i)=><span className="block text-sm mt-1" key={i}>Removal {s.date} · {s.reason} {s.evidence}</span>)}
        </label>)}
        {first.charge && <p className="font-medium">Selected for review {new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(
          chosen.reduce((sum,r)=>sum+(r.charge?.amountCents??0),0)/100)} · No credit issued by this review</p>}
        <label className="block font-medium">Decision
          <select value={status} className={field} onChange={e=>{setStatus(e.target.value as ReviewStatus);verify(false);}}>
            {first.charge && !reopen && <option value="pendingCredit">{statuses.pendingCredit}</option>}
            {reopen?<option value="open">Reopen for review</option>:
              (['investigating','waiting','resolved','accepted'] as const).map(s=>
                <option key={s} value={s} disabled={s==='accepted'&&!canAccept}>{statuses[s]}</option>)}
          </select>
        </label>
        <label className="block font-medium">{reopen?'Reason for reopening':'Reason and next step'}
          <textarea required maxLength={1500} className={field} name="reason"/></label>
        <label className="block font-medium">Evidence or reference
          <textarea required maxLength={2000} className={field} name="evidence" defaultValue={refs||ongoing?.evidence}/></label>
        {status==='accepted' && <label className="block">Responsible team, duties and verified dates
          <textarea required name="duties" className={field} maxLength={500}/></label>}
        {closing?<label className="block"><input type="checkbox" required checked={verified}
          onChange={e=>verify(e.target.checked)}/> I verified the evidence for each selected finding and period.</label>:
          <div className="grid gap-2 sm:grid-cols-2">
            <label>Owner<input className={field} name="owner" required maxLength={120} defaultValue={ongoing?.owner}/></label>
            <label>Review by<input className={field} type="date" name="due" required defaultValue={ongoing?.due}/></label>
          </div>}
        {pending && <p role="alert">Select 1–50 distinct issues compatible with this decision.</p>}
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <p className="text-xs text-slate-600">Internal review only. No billing, agreement, credit or assignment changes. No reminders sent.</p>
        <button type="submit" disabled={pending||busy} className="bg-blue-700 text-white rounded-lg px-4 py-2 disabled:opacity-50">
          {busy?'Saving…':reopen?'Reopen':closing?'Resolve':'Save update'} · {chosen.length}
        </button>
      </fieldset>
    </form>
  </div>;
}
