import type { ComparedMonth, MonthlyComparison } from '../../../types/SigmaReport';
import { money } from '../../../types/CustomerBilling';

const filters = { all: 'All months', pending: 'Needs review', above: 'Above', below: 'Below', matched: 'Matched' };
export type MonthFilter = keyof typeof filters;
const tones = {
  above: 'bg-rose-50 text-rose-900', below: 'bg-orange-50 text-orange-900',
  matched: 'bg-emerald-50 text-emerald-900', pending: 'bg-amber-50 text-amber-900',
};
const amount = (n: number | null, signed = false) =>
  n == null ? '—' : (signed && n > 0 ? '+' : '') + money(n);
const label = (month: string) => new Date(month + '-01T00:00:00Z')
  .toLocaleString('en-US', {month:'short', year:'numeric', timeZone:'UTC'});
const link = 'text-blue-800 bg-transparent px-0 py-1 font-semibold hover:underline';
const headings = ['Schedule subtotal','Expected CAM','Net recurring','Preliminary','Variance'];

function status(row: ComparedMonth) {
  if (row.preliminaryCents !== null) return 'Preliminary';
  if (row.blockers.includes('Month not closed')) return 'Open month';
  if (row.blockers.some(b => b.startsWith('Partial ') || b === 'Outside contract')) return 'Outside comparison';
  if (row.blockers.includes('Recurring draft pending')) return 'Draft pending';
  if (row.blockers.includes('Recurring allocation unresolved')) return 'Check allocation';
  if (row.blockers.includes('Missing recurring invoice')) return 'Missing invoice';
  return filters[row.status];
}

type Props = {
  review: MonthlyComparison; filter: MonthFilter; setFilter: (value: MonthFilter) => void;
  openMonth?: (month: string) => void; openInvoice?: (number: string) => void;
};

export default function MonthlyComparisonPanel({ review, filter, setFilter, openMonth, openInvoice }: Props) {
  const { months, comparableCount, summary } = review;
  const partial = comparableCount < months.length;
  const shown = months.filter(row => filter === 'all' || row.status === filter);
  const cards = [
    ['Above schedule', amount(summary?.aboveCents ?? null)],
    ['Below schedule', amount(summary?.belowCents ?? null)],
    [partial ? 'Partial net variance' : 'Net variance', amount(summary?.netCents ?? null, true)],
    ['Comparable months', comparableCount + ' of ' + months.length],
  ];
  return <section aria-label="Monthly CAM reconciliation" className="space-y-3 text-sm text-slate-900">
    <div className="flex items-center justify-between flex-wrap gap-2">
      <h3 className="font-semibold text-lg">Monthly CAM reconciliation</h3>
      <select aria-label="Filter service months" value={filter} className="border rounded-md bg-white px-3 py-2"
        onChange={e => setFilter(e.target.value as MonthFilter)}>
        {Object.entries(filters).map(([key,value]) => <option key={key} value={key}>{value}</option>)}
      </select>
    </div>
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map(([title,value],i) => <div key={title} className={'rounded-xl border p-4 min-w-0 ' +
        (i === 2 ? 'bg-slate-900 text-white' : 'bg-slate-50')}>
        <dt>{title}</dt><dd className="mt-1 text-xl font-bold tabular-nums break-words">{value}</dd>
      </div>)}
    </dl>
    <p className="text-slate-600">Totals include all comparable months in the date range.
      {' '}{!summary ? 'No months are comparable yet.' : partial ? 'Full-period variance is pending.' : ''}
      {' '}Preliminary differences are excluded.</p>
    <div className="rounded-xl border overflow-hidden">
      <div aria-hidden="true" className="hidden lg:grid grid-cols-7 gap-2 bg-slate-100 p-3 text-xs font-semibold text-slate-700">
        {['Service month',...headings,'Status'].map((t,i) =>
          <span className={i ? 'text-right' : ''} key={t}>{t}</span>)}
      </div>
      {!shown.length && <p className="p-4">No months match this filter.</p>}
      {shown.map(row => {
        const fields = [amount(row.subtotalCents), amount(row.expectedCents), amount(row.actualCents),
          amount(row.preliminaryCents,true), amount(row.varianceCents,true)];
        return <details key={row.month} className="border-t group">
          <summary className="cursor-pointer list-none p-3 bg-white hover:bg-slate-50 grid grid-cols-2 lg:grid-cols-7 gap-2 items-center tabular-nums">
            <span className="font-semibold text-blue-800"><span aria-hidden="true" className="inline-block group-open:rotate-90">▸</span> {label(row.month)}</span>
            {fields.map((value,i) => <span className="text-left lg:text-right break-words" key={headings[i]}>
              <span className="block lg:sr-only text-xs text-slate-600">{headings[i]}</span>{value}</span>)}
            <span className={'justify-self-end row-start-1 col-start-2 lg:row-auto lg:col-auto px-2 py-1 rounded-md text-xs font-semibold ' + tones[row.status]}>{status(row)}</span>
          </summary>
          <div className="bg-slate-50 p-4 space-y-3 border-t">
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {([['Recurring charges',row.recurringChargeCents],['Adjustments',row.totals ? row.adjustmentCents : null],
                ['Recurring credits',row.totals?.recurringCredits ?? null],['One-time charges',row.totals?.additional ?? null]] as const)
                .map(([title,value])=><div key={title}><dt className="text-slate-600">{title}</dt><dd className="font-semibold">{amount(value)}</dd></div>)}
            </dl>
            {row.preliminaryCents !== null && <p>Preliminary difference = net recurring charges less the schedule subtotal.</p>}
            {!!row.blockers.length && <p className="text-amber-900">Pending review · {row.blockers.map(b =>
              b === 'Schedule incomplete' ? 'Schedule unconfirmed' : b).join(' · ')}</p>}
            {!!row.flags.length && <p>{row.flags.join(' · ')}</p>}
            <div className="flex gap-4 flex-wrap items-center">
              {openMonth && <button type="button" className={link} onClick={()=>openMonth(row.month)}>Equipment billing · {label(row.month)}</button>}
              {!row.documents.length && <span>No allocated documents</span>}
              {row.documents.map(n=>openInvoice ? <button key={n} type="button" className={link}
                onClick={()=>openInvoice(n)}>#{n}</button> : <span key={n}>#{n}</span>)}
            </div>
          </div>
        </details>;
      })}
    </div>
  </section>;
}
