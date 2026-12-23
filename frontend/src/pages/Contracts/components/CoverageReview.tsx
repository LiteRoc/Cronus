import { useState } from 'react';
import type { CoverageFinding, SigmaReport } from '@/types/SigmaReport';

const guidance: Record<CoverageFinding['kind'], [string, string]> = {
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
  review: SigmaReport['coverageReview'];
  openMonth: (month: string) => void;
  navigate: (tab: string) => void;
};
const action = 'text-blue-800 font-semibold hover:underline';

export default function CoverageReview({review, openMonth, navigate}: Props) {
  const [filter, setFilter] = useState('');
  const [selection, select] = useState(0);
  if (!review) return <p className="rounded-lg bg-amber-50 p-3">Coverage review unavailable. Verify the equipment schedule and facility inventory.</p>;
  const {rows, warnings, revisionAt} = review;
  const matches = rows.filter(row => !filter || row.kind === filter);
  const row = matches[selection] ?? matches[0];
  return <article aria-label="Billing and coverage exceptions" className="rounded-xl border bg-white p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold text-base">Billing &amp; coverage exceptions &middot; {matches.length}</h3>
      <select aria-label="Filter coverage findings" className="rounded-md border p-2" value={filter}
        onChange={e => { setFilter(e.target.value); select(0); }}>
        <option value="">All findings</option>
        {[...new Set(rows.map(r => r.kind))].map(kind => <option key={kind} value={kind}>{guidance[kind][0]}</option>)}
      </select>
    </div>
    <p className="text-slate-600">Read-only review of scheduled billing and recorded terms. Check replacements, internal assignments and credits separately. No loss is inferred.</p>
    {warnings.length > 0 && <details className="rounded-md bg-amber-50 p-3 text-amber-950">
      <summary className="cursor-pointer">Incomplete evidence ({warnings.length}) &middot; {warnings[0]}</summary>
      <ul className="max-h-40 overflow-auto">{warnings.slice(1).map(w => <li key={w}>{w}</li>)}</ul>
      <button className={action} onClick={() => navigate('Equipment billing')}>Check equipment billing</button>
      <button className={action + ' ml-3'} onClick={() => navigate('Vendor agreements')}>Check vendor terms</button>
    </details>}
    {!row ? <p>{warnings.length ? 'No additional findings from the available evidence.' : 'No matching findings in this period.'}</p> :
      <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="max-h-72 overflow-auto rounded-lg border">
          {matches.map((item,i) => <button key={i} aria-pressed={row === item} onClick={() => select(i)}
            className={'block w-full p-3 text-left border-b break-words ' + (row === item ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50')}>
            <strong className="block">{item.equipment}</strong>{guidance[item.kind][0]} &middot; {item.from}
          </button>)}
        </div>
        <div aria-live="polite" className="space-y-3 break-words">
          <h4 className="font-semibold">{row.equipment} &middot; {guidance[row.kind][0]}</h4>
          <p>{row.from}{row.through !== row.from && ' through ' + row.through} &middot; UTC</p>
          <div className="grid sm:grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-50 p-3"><b>Customer schedule</b><p>{row.state}</p>
              {revisionAt && <p className="text-xs">Revision {revisionAt.slice(0,10)}</p>}</div>
            <div className="rounded-lg bg-slate-50 p-3"><b>Vendor agreements</b>
              {row.agreements.length ? row.agreements.map((v,i) => <p key={i}>{v}</p>) : <p>No matching terms found</p>}</div>
          </div>
          <p>{guidance[row.kind][1]}</p>
          <div className="flex flex-wrap gap-4">
            <button className={action} onClick={() => openMonth(row.from.slice(0,7))}>Open billing month &rarr;</button>
            <button className={action} onClick={() => navigate('Vendor agreements')}>Open vendor agreements &rarr;</button>
          </div>
        </div>
      </div>}
  </article>;
}
