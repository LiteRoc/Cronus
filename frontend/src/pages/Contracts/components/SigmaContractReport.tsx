import React from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../../../context/UserContext';
import { useFacility } from '../../../context/FacilityContext';
import { getSigmaContractReport } from '../../../services/contractAPI';
import type { PendingExposure, SigmaReport } from '../../../types/SigmaReport';
import { sigmaReportCsv } from '../../../utils/sigmaReportCsv';
import MonthlyComparisonPanel, { type MonthFilter } from './MonthlyComparisonPanel';
import AmendmentReview from './AmendmentReview';
import BillingReconciliationPanel from './BillingReconciliationPanel';
import ContractReconciliationPanel from './ContractReconciliationPanel';

const money = (value: number | null) => value === null ? 'Unavailable' : value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function ExposureReview({ review }: { review: PendingExposure }) {
  return <section aria-label="Pending amendment exposure" className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-3 text-sm">
    <h3 className="font-semibold text-base">Pending amendment exposure</h3>
    {!review.available ? <p role="alert">{review.message}</p> : <>
      <p>These proposed changes and unlinked costs are excluded from the operating estimate.
        Matches use current amendment status and orders requested in the selected period on or after the proposed effective date.</p>
      <div className="flex flex-wrap gap-x-10 gap-y-2 tabular-nums">
        <div>Unlinked work orders <strong>{review.workOrders.length}</strong></div>
        <div>Known direct costs <strong>{money(review.knownSubtotal)}</strong></div>
        <div>Recorded exposure <strong>{money(review.total)}</strong></div>
      </div>
      {review.amendments.map((item, index) => <p key={index}>
        <strong>{item.number}</strong> · {item.status} · Proposed start {item.effectiveDate} · Annual change {money(item.annualDelta)}
      </p>)}
      {review.warnings.map(message => <p key={message} className="font-medium text-amber-950">{message}</p>)}
      {review.workOrders.length ? <div className="overflow-x-auto"><table className="w-full text-left tabular-nums">
        <caption className="sr-only">Unlinked work orders for review</caption>
        <thead><tr><th>Work order</th><th>Requested</th><th>Equipment</th><th>Amendment</th><th>Labor hours</th><th>Known cost</th><th>Total cost</th></tr></thead>
        <tbody>{review.workOrders.map(row => <tr key={row.id} className="border-t border-amber-200">
          <td className="py-2"><Link className="text-blue-800 underline" to={`/workorders/edit/${row.id}`}>#{row.number}</Link>
            <span className="block text-xs">{row.type} · {row.status}</span></td>
          <td>{row.requestDate}</td><td>{row.equipment}</td><td>{row.amendments.join(', ')}</td>
          <td>{(row.laborMinutes / 60).toFixed(2)}</td><td>{money(row.knownSubtotal)}</td><td>{money(row.total)}</td>
        </tr>)}</tbody>
      </table></div> : <p>No matching unlinked orders in this period.</p>}
    </>}
  </section>;
}

export default function SigmaContractReport({ readOnly, contractId, contractType, active, onLinked, onOpenBilling, onOpenMonth, showing = true }: {
  readOnly?: boolean; showing?: boolean;
  onOpenMonth?: (month: string) => void;
  onOpenBilling?: (number: string) => void;
  contractId: string; contractType: string; active?: boolean; onLinked?: () => void;
}) {
  const { user } = useUser() ?? {};
  const { selectedFacilityId, availableFacilities } = useFacility();
  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = React.useState(today.slice(0, 7) + '-01');
  const [endDate, setEndDate] = React.useState(today);
  const [report, setReport] = React.useState<SigmaReport | null>(null);
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [filter, setFilter] = React.useState<MonthFilter>('all');
  const request = React.useRef(0);
  const context = `${contractId}|${selectedFacilityId}|${user?.role}`;
  const range = context + '|' + startDate + '|' + endDate;
  const currentContext = React.useRef(context);
  currentContext.current = range;
  React.useEffect(() => { request.current++; setReport(null); setError(''); setLoading(false); setFilter('all'); }, [range]);
  const visible = report && report.contract.id === contractId && report.contract.facilityId === selectedFacilityId &&
    report.period.startDate === startDate && report.period.endDate === endDate ? report : null;
  const previouslyShown = React.useRef(showing);
  React.useEffect(() => {
    const returning = showing && !previouslyShown.current;
    previouslyShown.current = showing;
    if (returning && visible && user?.role === 'admin' && contractType === 'customer') void generate();
  }, [showing]);
  if (!user || (!readOnly && user.role !== 'admin') || contractType !== 'customer') return null;
  async function generate(event?: React.FormEvent) {
    event?.preventDefault();
    if (!selectedFacilityId) { setError('Select a hospital before generating a report.'); return; }
    const sequence = ++request.current, requestedContext = range;
    setLoading(true); setReport(null); setError('');
    try {
      const data = await getSigmaContractReport(contractId, startDate, endDate, selectedFacilityId);
      if (request.current === sequence && currentContext.current === requestedContext) setReport(data);
    } catch (failure: any) {
      if (request.current === sequence && currentContext.current === requestedContext) setError(failure?.response?.data?.error ?? 'Unable to generate report.');
    } finally {
      if (request.current === sequence && currentContext.current === requestedContext) setLoading(false);
    }
  }
  function download() {
    if (!visible) return;
    const url = URL.createObjectURL(new Blob([sigmaReportCsv(visible)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = `sigma-contract-${contractId}-${visible.period.startDate}-${visible.period.endDate}.csv`;
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const facility = availableFacilities.find(item => item._id === selectedFacilityId);
  const estimate = visible?.operatingEstimate;
  return <section className="rounded-xl border bg-white p-5 space-y-4" aria-label="Sigma internal Contract report">
    <div><h2 className="text-xl font-semibold">Sigma internal Contract report</h2>
      <p className="text-sm text-gray-600">Select a period to review contract value and recorded service activity. Dates use UTC.</p></div>
    {!readOnly && active && selectedFacilityId && <AmendmentReview key={context} contractId={contractId} facilityId={selectedFacilityId}
      onLinked={() => {
        if (visible || loading) void generate();
        else setReport(null);
        onLinked?.();
      }} />}
    <form onSubmit={generate} className="flex flex-wrap items-end gap-3">
      <label className="text-sm">Start date<input required type="date" value={startDate} max={endDate} onChange={event => setStartDate(event.target.value)} className="block border rounded p-2" /></label>
      <label className="text-sm">End date (inclusive)<input required type="date" value={endDate} min={startDate} onChange={event => setEndDate(event.target.value)} className="block border rounded p-2" /></label>
      <button disabled={loading || !selectedFacilityId} className="rounded bg-blue-700 text-white px-4 py-2 disabled:opacity-50">{loading ? 'Generating…' : 'Generate report'}</button>
      {visible && <button type="button" onClick={download} className="rounded border px-4 py-2">Download CSV for Excel</button>}
    </form>
    {!selectedFacilityId && <p>Select a hospital to generate this report.</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {visible && <>
      <div className="text-sm"><strong>{visible.contract.number} — {visible.contract.name}</strong><p>{facility?.name ?? visible.contract.facilityId} · {visible.period.startDate} through {visible.period.endDate} · Generated {visible.generatedAt}</p></div>
      {visible.billingReconciliation?.available && visible.billingReconciliation.summary !== undefined &&
        <MonthlyComparisonPanel review={visible.billingReconciliation} filter={filter} setFilter={setFilter}
          openMonth={onOpenMonth} openInvoice={onOpenBilling}/>}
      {visible.billingReconciliation?.available && visible.billingReconciliation.comparisonUnavailable &&
        <p role="alert">Schedule comparison unavailable. Verified billing details are shown below.</p>}
      {visible.reconciliation && <ContractReconciliationPanel review={visible.reconciliation} />}
      <BillingReconciliationPanel onOpenBilling={onOpenBilling} review={visible.billingReconciliation} />
      {estimate && <section aria-label="Operating estimate" className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
        <h3 className="font-semibold">Operating estimate before overhead</h3>
        <dl className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-sm tabular-nums">
          <div><dt>Prorated value</dt><dd className="font-semibold">{money(visible.contractValue)}</dd></div>
          <div><dt>Recurring fees</dt><dd className="font-semibold">{money(visible.vendorFees?.total ?? null)}</dd></div>
          <div><dt>Direct maintenance</dt><dd className="font-semibold">{money(visible.costs.scopes.directMaintenance.total)}</dd></div>
          <div><dt>Estimated contribution</dt>
            <dd className={`text-lg font-bold ${(estimate.contribution ?? 0) < 0 ? 'text-red-800' : 'text-slate-900'}`}>{money(estimate.contribution)}</dd></div>
          <div><dt>Estimated margin</dt><dd className="text-lg font-bold">{estimate.marginPercent === null ? 'Unavailable' : money(estimate.marginPercent) + '%'}</dd></div>
        </dl>
        {estimate.blockers.map(message => <p className="text-sm font-medium text-red-800" key={message}>{message}</p>)}
        {estimate.cautions.map(message => <p className="text-sm text-amber-900" key={message}>{message}</p>)}
        <p className="text-xs text-slate-600">Estimated contribution subtracts recurring fees and direct maintenance from prorated value.
          Direct costs include all entries on linked work orders grouped by request date, or completion date when no request date is recorded.
          Actual period contribution and margin remain unavailable.</p>
      </section>}
      {!estimate && <div className="grid sm:grid-cols-3 gap-4">
        <div><p className="text-gray-600">Prorated contract value</p><strong>{money(visible.contractValue)}</strong><p className="text-xs">Contract currency; not invoiced or collected revenue</p></div>
        <div><p className="text-gray-600">Known direct work-order costs</p><strong>{money(visible.costs.scopes.directMaintenance.knownSubtotal)}</strong><p className="text-xs">{visible.costs.scopes.directMaintenance.fullyPricedCount} of {visible.activity.total} work orders fully priced</p></div>
        <div><p className="text-gray-600">Period contribution / margin</p><strong>Unavailable</strong><p className="text-xs">Period expense attribution is not established</p></div>
      </div>}
      <p className="text-sm">{visible.activity.total} work orders · {visible.activity.preventive} preventive · {visible.activity.open} open now · {visible.activity.closed} closed now · {visible.activity.laborHours} recorded labor hours · {visible.activity.travelHours} recorded travel hours</p>
      {visible.pendingExposure && <ExposureReview review={visible.pendingExposure} />}
      <div className="overflow-x-auto"><table className="w-full text-sm"><caption className="text-left font-semibold">Recorded costs for selected work orders</caption>
        <thead><tr className="text-left border-b"><th>Category</th><th>Known subtotal</th><th>Complete total</th><th>Fully priced work orders</th></tr></thead>
        <tbody>{[['Internal labor', visible.costs.components.internalLabor], ['Internal travel', visible.costs.components.internalTravel], ['Internal parts', visible.costs.components.internalParts], ['Direct vendor expenses', visible.costs.scopes.vendorDirect], ['Total direct maintenance', visible.costs.scopes.directMaintenance]].map(([label, value]) => {
          const cost = value as SigmaReport['costs']['scopes'][string];
          return <tr key={String(label)} className="border-b"><th className="text-left py-2">{String(label)}</th><td>{money(cost.knownSubtotal)}</td><td>{money(cost.total)}</td><td>{cost.fullyPricedCount} / {visible.activity.total}</td></tr>;
        })}</tbody></table></div>
      {visible.vendorFees && <details className="rounded border p-3 text-sm">
        <summary className="font-semibold cursor-pointer">Estimated recurring vendor fees · {money(visible.vendorFees.total)}</summary>
        <p className="my-2">Annual fees prorated over 365 days, separate from direct work-order costs. Verify coverage gaps and invoice overlap.</p>
        <div className="overflow-x-auto"><table className="w-full text-left">
          <thead><tr><th>Vendor</th><th>Agreement</th><th>Coverage</th><th>Days</th><th>Annual</th><th>Estimate</th></tr></thead>
          <tbody>{visible.vendorFees.lines.map((l,i) => <tr key={i}><td>{l.vendor}</td><td>{l.number || "—"}</td>
            <td>{l.coverage}</td><td>{l.days}</td><td>{money(l.annualCost ?? null)}</td><td>{money(l.amount)}</td></tr>)}</tbody>
        </table></div>
      </details>}
      <details open className="rounded border border-amber-200 bg-amber-50 p-3 text-sm"><summary className="font-semibold">Report basis and limitations</summary><ul className="list-disc pl-5 space-y-1 mt-2">{visible.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></details>
      <div className="overflow-x-auto"><table className="w-full text-sm"><caption className="text-left font-semibold">Supporting work orders</caption>
        <thead><tr className="text-left border-b"><th>Work order</th><th>Report date (UTC)</th><th>Type / status</th><th>Labor / travel hours</th><th>Known direct cost</th><th>Cost completeness</th></tr></thead>
        <tbody>{visible.workOrders.map(row => <tr key={row.id} className="border-b"><td className="py-2"><Link className="text-blue-700 underline" to={`/workorders/edit/${row.id}`}>{row.number || row.id}</Link></td><td>{(row.reportingDate ?? row.requestDate)?.slice(0, 10)}{row.dateSource === 'completion' ? ' (completed)' : ''}</td><td>{row.type} / {row.status}</td><td>{row.laborHours} / {row.travelHours}</td><td>{money(row.cost.knownSubtotal)}</td><td>{row.cost.isComplete ? 'Complete' : row.cost.missingComponents.map(item => item.reason ?? 'Unknown cost').join(', ')}</td></tr>)}</tbody>
      </table>{!visible.workOrders.length && <p className="py-3">No linked, non-archived work orders fall in this period within the Contract term.</p>}</div>
    </>}
  </section>;
}
