import type { BillingReconciliation, BillingTotals } from '../../../types/SigmaReport';
import { money } from '../../../types/CustomerBilling';

function Amounts({ totals }: { totals: BillingTotals | null }) {
  if (!totals) return <td colSpan={6} className="p-2 text-center text-slate-500">No allocated lines</td>;
  return <>{[totals.recurring, totals.additional, totals.credits, totals.recurringCredits,
    totals.netRecurring, totals.net].map((amount, i) => (
    <td key={i} className={'p-2 text-right tabular-nums ' + (amount < 0 ? 'text-red-700' : '')}>{money(amount)}</td>
  ))}</>;
}

function ReviewFlags({ flags }: { flags: string[] }) {
  if (!flags.length) return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-900">
    <span aria-hidden="true">&#10003;</span> No flags
  </span>;
  return <div className="flex flex-wrap gap-1">{flags.map(flag => {
    const color = flag === 'Possible duplicate' ? 'bg-red-100 text-red-900'
      : ['Later credit', 'Issued outside range'].includes(flag) ? 'bg-blue-100 text-blue-900'
      : 'bg-amber-100 text-amber-900';
    return <span key={flag} className={`rounded-md px-2 py-1 text-xs font-semibold ${color}`}>{flag}</span>;
  })}</div>;
}

export default function BillingReconciliationPanel({ review, onOpenBilling }: {
  review?: BillingReconciliation;
  onOpenBilling?: (number: string) => void;
}) {
  const issued = review?.available && review.issued;
  function documentLink(number: string) {
    return onOpenBilling ? <button key={number} type="button" aria-label={'Open billing document ' + number}
      className="text-blue-800 font-semibold underline underline-offset-2 break-all focus-visible:ring-2"
      onClick={() => onOpenBilling(number)}>{number}</button> : <span key={number}>{number}</span>;
  }
  return <section aria-label="Customer billing reconciliation" className="rounded-lg border p-4 space-y-3 text-sm">
    <h3 className="font-semibold text-base">Customer billing reconciliation</h3>
    {!review?.available ? <p>Billing history unavailable. Regenerate the report to retry.</p> : <>
      <p className="text-slate-600">Verified documents only. Manual history may be incomplete.
        The two views below cover the same charges. Do not add their totals.</p>
      <h4 className="font-semibold">Issued in range</h4>
      {issued ? <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {(['recurring', 'additional', 'credits', 'net'] as const).map(key =>
          <div key={key} className={`rounded-lg p-3 ${key === 'net' ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-900'}`}>
            <dt className="capitalize">{key === 'net' ? 'Net billed' : key}</dt>
            <dd className={`mt-1 break-words text-lg font-bold tabular-nums lg:text-xl ${key !== 'net' && issued[key] < 0 ? 'text-red-700' : ''}`}>
              {money(issued[key])}
            </dd>
          </div>)}
      </dl> : <p>No verified documents issued in this range.</p>}
      <h4 className="font-semibold">By service month</h4>
      <p className="text-slate-600">Credits follow the original charge. Recurring credits are included in all credits.
        Possible duplicates remain in totals.</p>
      <div className="overflow-x-auto">
        <table aria-label="Verified service months" className="w-full text-left">
          <thead className="bg-slate-100 text-slate-800"><tr>
            {['Month', 'Recurring', 'Additional', 'All credits', 'Recurring credits', 'Net recurring',
              'Net billed', 'Documents', 'Review'].map((label, i) =>
              <th key={label} className={i > 0 && i < 7 ? 'p-2 text-right' : 'p-2'}>{label}</th>)}
          </tr></thead>
          <tbody>{review.months.map(row => <tr key={row.month} className="border-b">
            <th scope="row" className="p-2 whitespace-nowrap">{row.month}</th>
            <Amounts totals={row.totals} />
            <td className="p-2"><div className="flex flex-wrap gap-2">{row.documents.map(documentLink)}</div></td>
            <td className="p-2"><ReviewFlags flags={row.flags} /></td>
          </tr>)}</tbody>
          <tfoot><tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
            <th scope="row" className="p-2">Allocated service total</th>
            <Amounts totals={review.allocated} /><td colSpan={2} />
          </tr></tfoot>
        </table>
      </div>
      <p className="text-xs text-slate-600">Review flags identify records to check. Missing entries alone do not establish underbilling.</p>
      {review.unallocated.length > 0 && <details className="rounded border border-amber-300 p-3">
        <summary className="cursor-pointer font-semibold">Unallocated lines ({review.unallocated.length})</summary>
        <p>Excluded from service totals. Undated lines may be from outside this range.</p>
        <ul>{review.unallocated.map((line, i) => <li key={i} className="py-1 border-t">
          {documentLink(line.number)} &middot; issued {line.issued} &middot; {line.category} {money(line.amount)}
          {line.start && ' / ' + line.start + ' through ' + line.end} &middot; {line.reason}
        </li>)}</ul>
      </details>}
    </>}
  </section>;
}
