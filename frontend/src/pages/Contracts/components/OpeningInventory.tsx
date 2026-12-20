import React from 'react';
import client from '@/services/contractClient';
import { money } from '@/types/CustomerBilling';

type Review = {
  baseCents:number; ledgerCents:number; currentCents:number; difference:number;
  duplicate:boolean; blocked:string; token:string;
  rows:{id:string; number:string; date:string; amount:number}[];
  lines:{id:string; tag?:string; model?:string; serial?:string; amount:number}[];
};
type Snapshot = { contractId:string; facilityId:string; review?:Review;
  approval?:{actor:string; at:string; evidence:string; rationale:string; number:string;
    previousBaseCents:number; openingCents:number; ledgerCents:number} };
type Props = { contractId:string; facilityId:string; onApproved:()=>void };
const field = 'block w-full rounded-md border p-2 mt-1';
const panel = 'rounded-xl border bg-white p-5 space-y-4 text-sm';
const link = 'text-blue-700 font-medium hover:underline';

export default function OpeningInventory({contractId,facilityId,onApproved}:Props) {
  const [snapshot,setSnapshot] = React.useState<Snapshot>();
  const [reload,setReload] = React.useState(0);
  const [error,setError] = React.useState('');
  const [busy,setBusy] = React.useState(false);
  const [confirmed,setConfirmed] = React.useState(false);
  const [evidence,setEvidence] = React.useState('');
  const [rationale,setRationale] = React.useState('');
  const path = '/contracts/' + contractId + '/opening-inventory';
  React.useEffect(() => {
    let current = true;
    setSnapshot(undefined);
    setError('');
    setConfirmed(false);
    setEvidence('');
    setRationale('');
    client.get<Snapshot>(path,{headers:{'x-facility-id':facilityId}}).then(({data}) => {
      if (!current) return;
      if (data.contractId !== contractId || data.facilityId !== facilityId || (!data.review && !data.approval)) throw Error();
      setSnapshot(data);
    }).catch(() => { if (current) setError('Could not verify opening inventory. Check the selected facility and equipment references.'); });
    return () => { current = false; };
  },[contractId,facilityId,path,reload]);

  if (error) return <div role="alert" className={panel}>{error}{' '}
    <button className={link} onClick={()=>setReload(x=>x+1)}>Reload review</button></div>;
  if (!snapshot || snapshot.contractId !== contractId || snapshot.facilityId !== facilityId)
    return <p role="status">Checking opening inventory…</p>;
  const {approval,review} = snapshot;
  if (approval) return <section className={panel}>
    <h2 className="font-semibold text-emerald-800">Opening inventory approved · {approval.number}</h2>
    <p>Annual base changed from {money(approval.previousBaseCents)} to {money(approval.openingCents)}.
      Annual value after applied changes at approval was {money(approval.ledgerCents)}.</p>
    <p className="break-words">{approval.rationale}</p>
    <p className="break-words">Evidence · {approval.evidence}</p>
    <p className="text-xs text-slate-600">Approved {new Date(approval.at).toLocaleString()} by {approval.actor}</p>
  </section>;
  if (!review) return null;
  const opening = review.rows[0];
  const ready = !review.blocked && confirmed && evidence.trim() && rationale.trim() && !busy;
  async function approve() {
    if (!review || !ready) return;
    setBusy(true);
    try {
      const {data} = await client.post(path,{token:review.token,confirmed,evidence,rationale},
        {headers:{'x-facility-id':facilityId}});
      if (!data.saved || data.contractId !== contractId || data.facilityId !== facilityId) throw Error();
      setReload(x=>x+1);
      onApproved();
    } catch {
      setError('Approval could not be verified. Reload and check the saved status before retrying.');
    } finally { setBusy(false); }
  }
  return <details className={panel} open={review.duplicate}>
    <summary className="cursor-pointer font-semibold text-base">Review opening inventory</summary>
    <dl className="grid gap-3 sm:grid-cols-3">
      {([['Stored annual base',review.baseCents],['Applied amendments',review.ledgerCents],
        ['Base less amendments',review.difference]] as const).map(([label,n])=>
        <div key={label} className="bg-slate-50 rounded-lg p-3"><dt>{label}</dt>
          <dd className="text-lg font-semibold tabular-nums">{money(n)}</dd></div>)}
    </dl>
    {review.blocked ? <p role="status">{review.blocked}</p> : <>
      <p>Check the original signed schedule. Approval sets the annual base to {money(opening.amount)} and
        counts {opening.number} once. Later changes keep their effective dates.</p>
      <div className="bg-slate-900 text-white rounded-lg p-4">
        <p>Annual contract value including all applied amendments</p>
        <p className="text-lg font-semibold">{money(review.currentCents)} → {money(review.ledgerCents)}</p>
      </div>
      <dl className="space-y-1">
        <div className="flex justify-between gap-2"><dt>Opening inventory · {opening.number}</dt><dd>{money(opening.amount)}</dd></div>
        <div className="flex justify-between gap-2"><dt>Later amendments · {review.rows.length - 1}</dt><dd>{money(review.ledgerCents-opening.amount)}</dd></div>
      </dl>
      <details><summary className={link+' cursor-pointer'}>Opening equipment · {review.lines.length} items · {opening.date}</summary>
        <ul className="divide-y">{review.lines.map(l=><li key={l.id} className="flex justify-between gap-3 py-2">
          <span>{l.tag || l.id} · {l.model} {l.serial}</span><strong>{money(l.amount)}</strong></li>)}</ul>
      </details>
      <p className="rounded-lg bg-amber-50 p-3 text-amber-950">This one-time correction recalculates historical contract values.
        Invoices and equipment decisions stay unchanged. Previously confirmed months require a new review.</p>
      <label className="block">Evidence reference<input className={field} value={evidence} disabled={busy}
        maxLength={300} onChange={e=>setEvidence(e.target.value)}/></label>
      <label className="block">Reason for correction, including any cent difference<textarea className={field}
        value={rationale} disabled={busy} maxLength={300} onChange={e=>setRationale(e.target.value)}/></label>
      <label className="block"><input type="checkbox" checked={confirmed} disabled={busy}
        onChange={e=>setConfirmed(e.target.checked)}/> I verified the original equipment, annual prices and the difference against the source documents.</label>
      <button type="button" disabled={!ready} onClick={approve}
        className="rounded-md bg-emerald-700 px-4 py-2 text-white font-semibold disabled:opacity-50">
        {busy ? 'Approving…' : 'Approve opening inventory'}</button>
    </>}
  </details>;
}
