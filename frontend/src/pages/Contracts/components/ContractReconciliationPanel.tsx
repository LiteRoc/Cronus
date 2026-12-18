import type { ContractReconciliation } from '../../../types/SigmaReport';

const amount = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ContractReconciliationPanel({ review }: { review: ContractReconciliation }) {
  const { rate, assets, issues, terms } = review;
  const pending = issues.length + assets.rows.length + terms.length;
  const color = pending ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50';
  return <section aria-label="Contract reconciliation" className={'rounded-lg border p-4 text-sm space-y-3 ' + color}>
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <h3 className="font-semibold text-base">Contract reconciliation</h3>
      <span className="font-medium">{pending ? `${pending} to review` : 'No issues detected in available checks'}</span>
    </div>
    {issues.map(issue => <p key={issue} className="text-amber-950 font-medium">{issue}</p>)}
    {rate ? <>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div><dt>Annual base</dt><dd className="font-semibold">{amount(rate.base)}</dd></div>
        <div><dt>Included annual changes</dt><dd className="font-semibold">{amount(rate.applied)}</dd></div>
        <div><dt>Annual rate at {rate.asOf.slice(0, 10)}</dt><dd className="font-semibold">{amount(rate.annual)}</dd></div>
        <div><dt>Current assets checked</dt><dd className="font-semibold">{assets.current - assets.missing} of {assets.current}</dd></div>
      </dl>
      {rate.possibleDuplicate && <p>Base minus changes is {amount(rate.difference)}. The report still uses the full recorded rate.</p>}
      <details>
        <summary className="cursor-pointer font-medium">Included amendments ({rate.changes.length})</summary>
        <p className="my-2">Applied changes through the last covered instant in the period. Changes excluded from financials are omitted.</p>
        <div className="overflow-x-auto"><table className="w-full text-left tabular-nums">
          <thead><tr><th>Amendment</th><th>Effective (UTC)</th><th>Annual change</th><th>Running annual rate</th></tr></thead>
          <tbody>{rate.changes.map((row, i) => <tr key={i} className="border-t">
            <td>{row.number}</td><td>{row.effective.slice(0, 10)}</td><td>{amount(row.delta)}</td><td>{amount(row.annualAfter)}</td>
          </tr>)}</tbody>
        </table></div>
      </details>
    </> : <p>No contract days in this period. Annual rate and vendor term checks are unavailable.</p>}
    <p className="text-slate-700">Equipment checks use current membership, including when reviewing past periods. A shared serial or inactive status alone does not establish when coverage ended.</p>
    {!!assets.rows.length && <details>
      <summary className="cursor-pointer font-medium">Equipment to verify ({assets.rows.length})</summary>
      <div className="overflow-x-auto"><table className="w-full text-left mt-2">
        <thead><tr><th>Tag</th><th>Model</th><th>Serial</th><th>Status</th><th>Review</th></tr></thead>
        <tbody>{assets.rows.map((row, i) => <tr key={i} className="border-t">
          <td>{row.tag || 'Unknown'}</td><td>{row.model || 'Unknown'}</td><td>{row.serial || 'Unknown'}</td>
          <td>{row.status || 'Unknown'}</td><td>{row.issues.join(', ')}</td>
        </tr>)}</tbody>
      </table></div>
    </details>}
    {!!terms.length && <details><summary className="cursor-pointer font-medium">Vendor terms to verify ({terms.length})</summary>
      {terms.map((term, i) => <p key={i}>{term.vendor} {term.number} · {term.reasons.join(', ')}</p>)}
    </details>}
    <p className="border-t pt-2 text-slate-700">Customer invoices, vendor bills and credits are excluded from this rate calculation. Billing variance is unavailable. This review does not change coverage or report totals.</p>
  </section>;
}
