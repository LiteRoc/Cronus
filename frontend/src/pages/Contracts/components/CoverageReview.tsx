import { useState } from 'react';
import CoverageDecision, { Audit, statuses, isClosed } from './CoverageDecision';
import type { ReviewInput } from '@/types/SigmaReport';
import type { CoverageFinding, SigmaReport } from '@/types/SigmaReport';

const guidance: Record<CoverageFinding['kind'], [string, string]> = {
  earlyBilling: ['Possible early billing', 'Compare the customer start date with the equipment list and invoiced amount.'],
  repeatCatchup: ['Possible repeated catch-up', 'Check the original catch-up period and whether the increase continued on the next invoice.'],
  expense: ['Vendor fee during nonbilling', 'Check the effective removal, vendor invoice and any credits before estimating exposure.'],
  bundle: ['Bundled agreement', 'Verify the equipment list and any price change. No portion of the fee is assigned to this unit.'],
  scope: ['Review vendor scope', 'Check removal or replacement terms even where no fee is recorded.'],
  boundary: ['Check aligned removal', 'Coverage ends the day before this decision starts. Verify the change and any remaining credits.'],
  history: ['Related agreement', 'Verify prior or future vendor responsibility and any replacement. This association alone does not establish a continuing fee.'],
  verify: ['Verify effective dates', 'Confirm the billing schedule and vendor history before drawing a financial conclusion.'],
  responsibility: ['Verify responsibility', 'Check required duties against internal assignments, warranty, shared coverage and vendor terms.'],
  overlap: ['Possible overlap', 'Compare duties, exclusions and handoff dates. Overlap alone does not establish duplicate payment.'],
  expiry: ['Check renewal', 'Verify continued service for this unit and review outstanding invoices or credits.'],
};
type Props = {
  readOnly?: boolean;
  save:(input:ReviewInput)=>Promise<void>;
  review: SigmaReport['coverageReview'];
  openMonth: (month: string) => void;
  navigate: (tab: string) => void;
};
const action = 'text-blue-800 font-semibold hover:underline';

export default function CoverageReview({readOnly, review, openMonth, navigate, save}: Props) {
  const [tab,setTab] = useState('Needs attention');
  const [notice,setNotice] = useState('');
  const [filter, setFilter] = useState('');
  const [selection, select] = useState(0);
  if (!review) return <p className="rounded-lg bg-amber-50 p-3">Coverage review unavailable. Verify the equipment schedule and facility inventory.</p>;
  const {rows, warnings, revisionAt} = review;
  const resolved = rows.filter(isClosed).length;
  const pendingCents = rows.reduce((sum,r)=>sum+(r.status==='pendingCredit' ? r.charge?.amountCents??0 : 0),0);
  const matches = rows.filter(row => (!filter || row.kind === filter) &&
    (tab==='All' || isClosed(row)===(tab==='Resolved')));
  const groups = new Map<string,CoverageFinding[]>();
  for (const [i,item] of matches.entries()) {
    const key = item.group ? item.group + '/' + isClosed(item) : String(i);
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key,list);
  }
  const entries = [...groups.values()];
  const selected = entries[selection] ?? entries[0];
  const row = selected?.[0];
  return <article aria-label="Billing and coverage exceptions" className="rounded-xl border bg-white p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold text-base">Billing &amp; coverage exceptions &middot; {matches.length}</h3>
      <select aria-label="Filter coverage findings" className="rounded-md border p-2" value={filter}
        onChange={e => { setFilter(e.target.value); select(0); }}>
        <option value="">All findings</option>
        {[...new Set(rows.map(r => r.kind))].map(kind => <option key={kind} value={kind}>{guidance[kind][0]}</option>)}
      </select>
    </div>
    {pendingCents>0 && <p className="rounded-lg bg-amber-50 p-3 font-medium">
      Pending customer credit review · {new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(pendingCents/100)}
      {' '}for selected months. Verify prior credits before posting. This review does not change invoice balances.</p>}
    {review.version!=null && <div className="flex flex-wrap gap-2">
      {['Needs attention','Resolved','All'].map((name,i)=><button key={name} aria-pressed={tab===name}
        className={'rounded-md py-2 px-3 '+(tab===name?'bg-blue-100 text-blue-900':'bg-slate-50')}
        onClick={()=>{setTab(name);select(0);setFilter('');}}>
        {name} · {[rows.length-resolved,resolved,rows.length][i]}</button>)}
    </div>}
    <p className="text-slate-600">Review scheduled billing and recorded terms. Check credits separately. No loss is inferred.</p>
    {notice && <p role="status" className="text-green-800">{notice}</p>}
    {review.events?.length ? <Audit events={review.events}/> : null}
    {warnings.length > 0 && <details className="rounded-md bg-amber-50 p-3 text-amber-950">
      <summary className="cursor-pointer">Incomplete evidence ({warnings.length}) &middot; {warnings[0]}</summary>
      <ul className="max-h-40 overflow-auto">{warnings.slice(1).map(w => <li key={w}>{w}</li>)}</ul>
      <button className={action} onClick={() => navigate('Equipment billing')}>Check equipment billing</button>
      <button className={action + ' ml-3'} onClick={() => navigate('Vendor agreements')}>Check vendor terms</button>
    </details>}
    {!row ? <p>{warnings.length ? 'No additional findings from the available evidence.' : 'No matching findings in this period.'}</p> :
      <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="max-h-72 overflow-auto rounded-lg border">
          {entries.map(([item,...others],i) => <button key={i} aria-pressed={row === item} onClick={() => select(i)}
            className={'block w-full p-3 text-left border-b break-words ' + (row === item ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50')}>
            <strong className="block">{item.equipment}</strong>{guidance[item.kind][0]} &middot; {item.from}
            {others.length>0 && <span className="block text-xs">+ {others.length} related · {[...new Set(others.map(r=>r.equipment))].join(', ')}</span>}
            {item.status && <span className="block text-xs font-medium">{[...new Set([item,...others].map(r=>statuses[r.status!]))].join(' · ')}</span>}
          </button>)}
        </div>
        <div aria-live="polite" className="space-y-3 break-words">
          <h4 className="font-semibold">{row.equipment} &middot; {guidance[row.kind][0]}</h4>
          <p>{row.from}{row.through !== row.from && ' through ' + row.through} &middot; UTC</p>
          <div className="grid sm:grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-50 p-3"><b>Customer schedule</b><p>{row.state}</p>
              {revisionAt && <p className="text-xs">Revision {revisionAt.slice(0,10)}</p>}</div>
            {row.charge ? <div className="rounded-lg bg-amber-50 p-3"><b>Customer billing review</b>
              <p>Scheduled start {row.charge.start}. Invoice amounts may be bundled. Verify the allocation and any prior credits before adjusting billing.</p>
              {selected.map(r=><p key={r.from+r.kind}>{r.from.slice(0,7)} · {r.charge?.documents.join(', ')}</p>)}</div> :
              <div className="rounded-lg bg-slate-50 p-3"><b>Vendor agreements</b>
                {row.agreements.length ? row.agreements.map((v,i) => <p key={i}>{v}</p>) : <p>No matching terms found</p>}</div>}
          </div>
          <p>{guidance[row.kind][1]}</p>
          <div className="flex flex-wrap gap-4">
            <button className={action} onClick={() => openMonth(row.from.slice(0,7))}>Open billing month &rarr;</button>
            {row.charge ? <button className={action} onClick={() => navigate('Customer invoices')}>Open customer invoices &rarr;</button> :
              <button className={action} onClick={() => navigate('Vendor agreements')}>Open vendor agreements &rarr;</button>}
          </div>
          {!readOnly && review.version!=null && !review.truncated && row.key && (selected.some(r=>r.ambiguous)
            ? <p role="alert">{row.charge ? 'Multiple equipment matches. Do not add these amounts. Verify the allocation before saving.' : 'Verify ambiguous agreement or billing records before saving.'}</p>
            : <CoverageDecision key={JSON.stringify([review.version,selected.map(r=>r.key)])}
                rows={selected} version={review.version} events={review.events??[]} label={r=>guidance[r.kind][0]}
                save={async input=>{
                  setNotice('');
                  await save(input);
                  select(0);setFilter('');setTab('Needs attention');
                  setNotice(statuses[input.status]+' · '+input.keys.length+' saved. See decision history.');
                }}/>)}
        </div>
      </div>}
  </article>;
}
