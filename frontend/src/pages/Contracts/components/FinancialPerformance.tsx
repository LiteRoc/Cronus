import { useEffect, useState } from 'react';
import type { VendorLink } from '@/types/Contract';
import type { SigmaReport } from '@/types/SigmaReport';
import { money } from '@/types/CustomerBilling';
import { getSigmaContractReport, saveCoverageDecision } from '@/services/contractAPI';
import type { ReviewInput } from '@/types/SigmaReport';
import { bases, cents, isCompared, performanceFor } from './performanceSummary';
import CoverageReview from './CoverageReview';

type Props = {
  readOnly?: boolean;
  vendorLinks?: VendorLink[];
  contractId: string; facilityId: string; initialMonth: string; showing: boolean;
  openMonth: (month: string) => void; openInvoice: (number: string) => void;
  navigate: (tab: string) => void;
};
const usd = (n?: number | null) => n == null ? '\u2014' : money(n);
const card = 'rounded-xl border bg-white p-4 space-y-3 min-w-0';
const link = 'text-blue-800 font-semibold hover:underline bg-transparent px-0 py-1';
const table = 'w-full text-right whitespace-nowrap [&_th]:p-2 [&_td]:p-2 [&_tr]:border-b [&_th:first-child]:text-left [&_td:first-child]:text-left';
const field = 'rounded-md bg-white border px-3 py-2';
const endOfMonth = (month: string) => {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return date.toISOString().slice(0, 10);
};

export default function FinancialPerformance(props: Props) {
  const [start, setStart] = useState(props.initialMonth);
  const [end, setEnd] = useState(props.initialMonth);
  const [revision, refresh] = useState(0);
  const [basis, select] = useState(0);
  const valid = [start, end].every(m => /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(m)) && start <= end &&
    Date.parse(endOfMonth(end)) - Date.parse(start + '-01') <= 366 * 5 * 86400000;
  return <section aria-label="Financial performance" className="space-y-4 text-sm tabular-nums text-slate-900">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="font-semibold text-xl">Financial performance</h2>
        <p className="text-slate-600">Service months &middot; UTC &middot; Before direct costs and overhead</p></div>
      <div className="flex flex-wrap items-end gap-2">
        <label>From<input type="month" className={'block ' + field} value={start} onChange={e => setStart(e.target.value)}/></label>
        <label>Through<input type="month" className={'block ' + field} value={end} onChange={e => setEnd(e.target.value)}/></label>
        <button className={field} disabled={!valid} onClick={() => refresh(n => n + 1)}>Refresh performance</button>
      </div>
    </div>
    <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 w-fit">
      {bases.map((name, i) => <button key={name} aria-pressed={basis === i} onClick={() => select(i)}
        className={'rounded-md px-3 py-2 font-medium ' + (basis === i ? 'bg-white shadow-sm text-blue-800' : 'bg-transparent')}>{name}</button>)}
    </div>
    {!valid ? <p role="alert">Choose consecutive months in order, up to five years.</p> : props.showing &&
      <Period key={[props.contractId,props.facilityId,start,end,revision].join('/')} {...props}
        from={start + '-01'} through={endOfMonth(end)} basis={basis}/>}
  </section>;
}

function Period(props: Props & { from: string; through: string; basis: number }) {
  const { contractId, facilityId, from, through } = props;
  const [report, setReport] = useState<SigmaReport>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let current = true;
    getSigmaContractReport(contractId, from, through, facilityId, true).then(data => {
      if (!current) return;
      if (data.contract.id !== contractId || data.contract.facilityId !== facilityId ||
          data.period.startDate !== from || data.period.endDate !== through) fail(true);
      else setReport(data);
    }).catch(() => { if (current) fail(true); });
    return () => { current = false; };
  }, [contractId, facilityId, from, through]);
  if (failed) return <p role="alert">Unable to verify this report. Check the selected facility and refresh.</p>;
  if (!report) return <p role="status">Loading financial performance&hellip;</p>;
  async function save(input:ReviewInput) {
    await saveCoverageDecision(contractId, from, through, facilityId, input);
    try {
      const data = await getSigmaContractReport(contractId, from, through, facilityId, true);
      if (data.contract.id !== contractId || data.contract.facilityId !== facilityId ||
          data.period.startDate !== from || data.period.endDate !== through) throw new Error();
      setReport(data);
    } catch { fail(true); }
  }
  return <Dashboard {...props} report={report} save={save}/>;
}

function Dashboard({ readOnly, report, vendorLinks = [], basis, navigate, openMonth, openInvoice, save }: Props & {report: SigmaReport; basis: number; save:(input:ReviewInput)=>Promise<void>}) {
  const { views, fees, available, compared, complete, confirmed } = performanceFor(report);
  const { amount, contribution, margin } = views[basis];
  const max = Math.max(1, fees ?? 0, ...views.map(v => v.amount ?? 0));
  const allocated = available?.allocated;
  const labels = [bases[basis], 'Estimated vendor fees', 'Est. contribution', 'Est. margin'];
  const hints = [
    ['Net recurring charges', confirmed ? 'Confirmed schedule' : 'Unconfirmed schedule', 'Prorated value'][basis],
    'Annual fees prorated over 365 days', 'Revenue basis less vendor fees', 'Preliminary \u00b7 before overhead'
  ];
  const values = [usd(amount), usd(fees), usd(contribution), margin];
  const { components, scopes } = report.costs;
  const costs = { Labor: components.internalLabor, Travel: components.internalTravel, Parts: components.internalParts,
    'Direct vendor expenses': scopes.vendorDirect };
  const [filter, setFilter] = useState('All topics');
  const issues: [string, string, string][] = [];
  if (!complete) issues.push(['Billing','Comparison unavailable','Check the monthly report before relying on period totals.']);
  if (available?.unallocated.length) issues.push(['Billing','Unallocated lines',String(available.unallocated.length) + ' lines need review.']);
  for (const m of available?.months ?? []) {
    const reasons = new Set(m.flags);
    if (isCompared(m)) {
      m.blockers.forEach(b => reasons.add(b));
      if (m.varianceCents) reasons.add('Confirmed variance ' + money(m.varianceCents));
      if (m.preliminaryCents != null) reasons.add('Preliminary difference ' + money(m.preliminaryCents));
    }
    if (reasons.size) issues.push(['Billing', m.month, [...reasons].join(' \u00b7 ')]);
  }
  for (const t of report.reconciliation?.terms ?? []) issues.push(['Vendors', t.vendor, t.reasons.join(' \u00b7 ')]);
  for (const term of vendorLinks) {
    const end = term.endDate?.slice(0, 10);
    if (term.datesUnverified || !end || term.cancelled || end < report.period.startDate ||
        end > report.period.endDate || end >= report.generatedAt.slice(0, 10)) continue;
    issues.push(['Vendors', term.nameSnapshot || 'Vendor agreement',
      'Recorded end ' + end + '. Check renewals or alternate coverage before assuming a gap.']);
  }
  if (fees == null || !report.vendorFees?.lines.length) issues.push(['Vendors','Check vendor coverage','Verify the dates and annual rates.']);
  for (const msg of report.reconciliation?.issues ?? []) issues.push(['Billing','Contract review',msg]);
  const estimate = report.operatingEstimate;
  for (const msg of [...(estimate?.blockers ?? []), ...(estimate?.cautions ?? [])])
    issues.push(['Costs','Operating estimate',msg]);
  const shown = issues.filter(([topic]) => filter === 'All topics' || topic === filter);
  return <>
    <div aria-live="polite" className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {labels.map((name,i) => <div key={name} className={'rounded-xl border p-4 ' + (i === 3 ? 'bg-slate-900 text-white' : 'bg-white')}>
        {name}<strong className="block text-xl sm:text-2xl my-2 break-words">{values[i]}</strong>
        <span className="text-xs">{hints[i]}</span>
      </div>)}
    </div>
    <p className="text-slate-600">These estimates exclude work-order costs and one-time charges. Actual net margin is unknown.
      {issues.length > 0 && <strong className="text-amber-900"> Review the items below before relying on these figures.</strong>}</p>
    <CoverageReview readOnly={readOnly} review={report.coverageReview} openMonth={openMonth} navigate={navigate} save={save}/>
    <div className="grid xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,1fr)] gap-4">
      <div className="space-y-4 min-w-0">
        <article className={card}>
          <h3 className="font-semibold text-base">Compare revenue bases</h3>
          <ul aria-label="Chart legend" className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-blue-600"/>Vendor fees</li>
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-emerald-600"/>Contribution</li>
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-rose-600"/>Shortfall</li>
          </ul>
          {views.map((v,i) => <div key={i} className="flex gap-3 items-center" aria-hidden="true">
            <span className="w-28 sm:w-40">{bases[i]}</span>
            <div className="flex bg-slate-100 h-5 rounded overflow-hidden flex-1">
              {fees != null && v.amount != null && v.amount >= 0 && v.contribution != null &&
                <><span className="bg-blue-600" style={{width: Math.min(fees,v.amount)/max*100+'%'}}/>
                <span className={v.contribution >= 0 ? 'bg-emerald-600' : 'bg-rose-600'} style={{width: Math.abs(v.contribution)/max*100+'%'}}/></>}
            </div><b className="text-right min-w-16">{v.margin}</b></div>)}
          <div className="overflow-auto"><table className={table} aria-label="Revenue comparison">
            <thead className="bg-slate-50"><tr><th>USD</th>{bases.map(b => <th key={b}>{b}</th>)}</tr></thead>
            <tbody>{['Revenue basis','Vendor fees','Contribution','Margin'].map((name,i) => <tr key={name}><td>{name}</td>
              {views.map((v,j) => <td key={j} className={basis === j ? 'bg-blue-50 text-blue-900 font-semibold' : ''}>
                {[usd(v.amount),usd(fees),usd(v.contribution),v.margin][i]}</td>)}</tr>)}</tbody>
          </table></div>
          <p className="bg-blue-50 text-blue-950 rounded-lg p-3">{[
            'Verified recurring charges include adjustments and recurring credits. Invoice history may be incomplete.',
            'Schedule subtotals depend on equipment decisions. Confirmation is a separate step.',
            'Prorated value follows the applied amendment timeline. Differences alone do not establish underbilling.'
          ][basis]} A dash indicates an unavailable measure.</p>
        </article>
        <article className={card}>
          <h3 className="font-semibold text-base">Recurring charges by service month</h3>
          <div className="overflow-auto"><table className={table}>
            <thead><tr>{['Month','Schedule','Billed','Preliminary','Variance','Documents'].map(h => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{compared.map(m => <tr key={m.month}>
              <td><button className={link} onClick={() => openMonth(m.month)}>{m.month}</button></td>
              <td>{usd(m.subtotalCents)}</td><td>{usd(m.actualCents)}</td>
              <td>{usd(m.preliminaryCents)}</td><td>{usd(m.varianceCents)}</td>
              <td>{m.documents.map(n => <button key={n} className={link+' ml-2'} onClick={() => openInvoice(n)}>#{n}</button>)}</td>
            </tr>)}</tbody>
          </table></div>
          {!complete && <p>Monthly comparison unavailable for this range.</p>}
          {complete && compared.some(m => m.varianceCents == null) &&
            <p className="text-amber-900">Only confirmed comparisons show a variance. Expand the monthly review items for details.</p>}
          <button className={link} onClick={() => navigate('Reconciliation')}>Open reconciliation &rarr;</button>
        </article>
        <article className={card}>
          <h3 className="font-semibold text-base">One-time and other charges</h3>
          <p>Allocated additional charges <b>{usd(allocated?.additional)}</b> &middot; Other credits <b>{usd(allocated ? allocated.credits - allocated.recurringCredits : null)}</b></p>
          <p>Net billed including additional charges <b>{usd(allocated?.net)}</b></p>
          <p className="text-slate-600">Includes any unclassified charges. Related expenses are unverified.</p>
        </article>
      </div>
      <div className="space-y-4 min-w-0">
        <article className={card}>
          <div className="flex justify-between items-center flex-wrap gap-2">
            <h3 className="font-semibold text-base">Items to review &middot; {shown.length}</h3>
            <select className={field} aria-label="Filter review topics" value={filter} onChange={e => setFilter(e.target.value)}>
              {['All topics','Billing','Vendors','Costs'].map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          {!shown.length && <p>No matching flags in this report.</p>}
          <div className="max-h-80 overflow-auto">{shown.map(([topic,title,text],i) =>
            <details key={topic+title+i} className="border-t py-3" open={shown.length === 1 || undefined}>
              <summary className="cursor-pointer font-medium">{title} <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-900 text-xs">{topic}</span></summary>
              <p className="mt-2 text-slate-600">{text}</p>
            </details>)}</div>
        </article>
        <article className={card}>
          <h3 className="font-semibold text-base">Vendor fee estimate &middot; {usd(fees)}</h3>
          {report.vendorFees?.lines.map((line,i) => <details key={i} className="border-t pt-2">
            <summary className="cursor-pointer"><b className="float-right">{usd(cents(line.amount))}</b>{line.vendor} &middot; {line.coverage}</summary>
            <p>{line.number} {line.days} days &middot; {usd(cents(line.annualCost))} annually</p>
          </details>)}
          <button className={link} onClick={() => navigate('Vendor agreements')}>Review agreements and history &rarr;</button>
        </article>
        <article className={card}>
          <h3 className="font-semibold text-base">Recorded costs &middot; {report.activity.total} linked work orders</h3>
          {Object.entries(costs).map(([label,cost]) => <div className="flex justify-between" key={label}>{label}
            <b>{report.activity.total && cost?.isComplete ? usd(cents(cost.total)) : 'Unknown'}</b></div>)}
          <p className="text-slate-600">Work orders are grouped by request date, or completion date when the request date is missing. Unlinked costs are excluded. Check for overlap with vendor agreements.</p>
        </article>
      </div>
    </div>
  </>;
}
