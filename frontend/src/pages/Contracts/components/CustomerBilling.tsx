import React from 'react';
import { useFacility } from '../../../context/FacilityContext';
import { useUser } from '../../../context/UserContext';
import client from '../../../services/contractClient';
import { money, type BillingData, type BillingGroup, type BillingTask, type Selection } from '../../../types/CustomerBilling';
import BillingEditor, { BillingDetails } from './BillingEditor';

const button = 'rounded border bg-white px-3 py-1.5 text-sm font-medium disabled:opacity-50';
const verified = (row: Selection) => row.doc.status === 'verified';
const statusColors = {
  verified: 'bg-emerald-100 text-emerald-900',
  draft: 'bg-amber-100 text-amber-900',
  voided: 'bg-red-100 text-red-900',
  superseded: 'bg-slate-100 text-slate-700',
};

function summarize(rows: Selection[]) {
  const totals = { recurring: 0, additional: 0, credits: 0, net: 0 };
  for (const { doc } of rows.filter(verified)) {
    for (const line of doc.data.lines) {
      if (line.category === 'credit') totals.credits += line.amountCents;
      else if (['recurring', 'adjustment'].includes(line.category)) totals.recurring += line.amountCents;
      else totals.additional += line.amountCents;
      totals.net += line.amountCents;
    }
  }
  return totals;
}

export type BillingHistoryHandle = { openDocument: (number: string) => void };
type HistoryProps = { readOnly?: boolean; contractId: string; historyRef?: React.Ref<BillingHistoryHandle>; visible?: boolean };

export default function CustomerBilling({ readOnly, contractId, status, historyRef, visible }: HistoryProps & { status: string }) {
  const { user } = useUser() ?? {};
  const { selectedFacilityId } = useFacility();
  if (!user || (!readOnly && user.role !== 'admin') || !selectedFacilityId ||
    !['active', 'expired', 'terminated', 'superseded'].includes(status)) return null;
  return <History readOnly={readOnly} key={[contractId, selectedFacilityId, user._id].join('/')}
    historyRef={historyRef} visible={visible} contractId={contractId} facilityId={selectedFacilityId} />;
}

function History({ readOnly, contractId, facilityId, historyRef, visible }: HistoryProps & { facilityId: string }) {
  const panel = React.useRef<HTMLDetailsElement>(null);
  React.useEffect(() => {
    if (visible && panel.current) panel.current.open = true;
  }, [visible]);
  const [target, setTarget] = React.useState<string>();
  const [groups, setGroups] = React.useState<BillingGroup[]>();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [task, setTask] = React.useState<BillingTask>();
  const [status, setStatus] = React.useState('');
  const [start, setStart] = React.useState('');
  const [end, setEnd] = React.useState('');
  const path = '/contracts/' + contractId + '/customer-billing';
  const config = { headers: { 'x-facility-id': facilityId } };
  const scoped = (g: { facilityId: string; contractId: string }) =>
    g.facilityId === facilityId && g.contractId === contractId;

  React.useImperativeHandle(historyRef, () => ({
    openDocument(number) {
      if (!panel.current) return;
      panel.current.open = true;
      panel.current.querySelector('summary')?.focus();
      panel.current.scrollIntoView?.({ block: 'start' });
      if (task) {
        setError('Finish or cancel the current billing entry before opening another document.');
        return;
      }
      setStart(''); setEnd(''); setStatus('');
      setTarget(number);
      // Recheck current verification status even if the panel was already open.
      if (!busy) void load();
    },
  }));

  React.useEffect(() => {
    if (!target || busy || !panel.current) return;
    setTarget(undefined);
    if (!groups) return;
    const matches = Array.from(panel.current.querySelectorAll<HTMLDetailsElement>('details[data-verified-number]'))
      .filter(el => el.dataset.verifiedNumber === target);
    if (!matches.length) {
      setError('This document is no longer verified here. Regenerate the report.');
      return;
    }
    // Invoices and credits can share a number. Show both when ambiguous.
    for (const el of matches) el.open = true;
    if (matches.length > 1) setError('Multiple verified documents share this number. Check the document type.');
    matches[0].querySelector('summary')?.focus();
    matches[0].scrollIntoView?.({ block: 'center' });
  }, [busy, groups, target]);

  async function load() {
    setBusy(true); setError(''); setGroups(undefined);
    try {
      const { data } = await client.get<{ facilityId: string; contractId: string; groups: BillingGroup[] }>(path, config);
      if (!scoped(data) || !data.groups.every(scoped)) throw new Error();
      setGroups(data.groups);
    } catch {
      setError('Billing unavailable. Check the selected facility and contract, then refresh.');
    } finally { setBusy(false); }
  }
  function choose(next?: BillingTask) {
    setTask(next); setError('');
  }
  async function save(reason: string, data?: BillingData) {
    if (!task || busy) return;
    const { action, selection } = task;
    const group = selection?.group;
    setBusy(true); setError('');
    try {
      const response = await client.post<BillingGroup>(group ? path + '/' + group._id : path,
        { action, reason, data, version: group?.__v, documentId: selection?.doc._id }, config);
      if (!scoped(response.data) || (group && group._id !== response.data._id)) throw new Error();
      setGroups(prev => [response.data, ...(prev ?? []).filter(g => g._id !== response.data._id)]);
      setStart(''); setEnd(''); setStatus(''); setTask(undefined);
    } catch (e: unknown) {
      const response = (e as { response?: { status: number; data?: { error?: string } } })?.response;
      if (response && [400, 409].includes(response.status) && response.data?.error) {
        setError(response.data.error);
      } else {
        setGroups(undefined); setTask(undefined);
        setError('Could not confirm saved state. Refresh billing before retrying.');
      }
    } finally { setBusy(false); }
  }
  const rows = (groups ?? []).flatMap(group => group.documents.map(doc => ({ group, doc })))
    .filter(({ doc }) => (!status || doc.status === status) && (!start || doc.data.documentDate >= start) &&
      (!end || doc.data.documentDate <= end))
    .sort((a, b) => b.doc.data.documentDate.localeCompare(a.doc.data.documentDate));
  const totals = summarize(rows);
  const invalidRange = start && end && start > end;
  const hasVerified = rows.some(verified);

  return <details ref={panel} className="rounded-xl border bg-white p-4 space-y-4"
    onToggle={e => { if (e.currentTarget.open && !groups && !busy) void load(); }}>
    <summary className="cursor-pointer font-semibold">Customer billing</summary>
    <p className="text-sm text-slate-600">Manual records by issue date. Only verified entries count toward billed amounts.
      Entries do not change contract rates, payments or Sigma operating estimates.</p>
    {busy && <p role="status">Updating billing...</p>}
    {!task && <div className="flex flex-wrap items-end gap-3 text-sm">
      {groups && <>
        {!readOnly && <button className="rounded bg-emerald-700 px-3 py-2 text-white" disabled={busy}
          onClick={() => choose({ action: 'create' })}>Add invoice</button>}
        <label>Issued from<input className="block border rounded p-1" type="date" value={start}
          onChange={e => setStart(e.target.value)} /></label>
        <label>Issued through<input className="block border rounded p-1" type="date" value={end}
          onChange={e => setEnd(e.target.value)} /></label>
        <label>Document status<select className="block border rounded p-1" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {['draft', 'verified', 'voided', 'superseded'].map(s => <option key={s}>{s}</option>)}
        </select></label>
      </>}
      <button className={button} disabled={busy} onClick={load}>Refresh billing</button>
    </div>}
    {groups && !invalidRange && <section aria-label="Verified billing summary">
      {task && (start || end || status) && <p className="mb-2 text-sm text-slate-600">
        Issued {start || 'from the beginning'} through {end || 'latest'} · {status || 'All statuses'}
      </p>}
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {Object.entries(totals).map(([key, value]) => <div key={key}
          className={`rounded-lg p-3 ${key === 'net' ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-900'}`}>
          <dt className="text-sm capitalize">{key === 'net' ? 'Net billed in view' : key}</dt>
          <dd className={`mt-1 break-words text-lg font-bold tabular-nums lg:text-xl ${key === 'credits' && value < 0 ? 'text-red-700' : ''}`}>
            {hasVerified ? money(value) : '—'}
          </dd>
        </div>)}
      </dl>
      {!hasVerified && <p className="mt-2 text-sm text-slate-600">No verified documents in this view.</p>}
    </section>}
    {!readOnly && task && <BillingEditor task={task} busy={busy} cancel={() => choose()} save={save} />}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {groups && !task && (invalidRange ? <p role="alert">Check the issue date range.</p> :
      !rows.length ? <p>No documents in this view.</p> : <>
        {rows.map(row => {
          const { group, doc } = row;
          const original = group.documents.find(d => d.kind === 'invoice' &&
            (doc.kind !== 'credit' || d.data.lines.some(l => l._id === doc.data.lines[0].originalLineId)));
          const linked = doc.kind === 'invoice' && group.documents.some(d => d.kind === 'credit' &&
            ['draft', 'verified'].includes(d.status));
          const prior = group.documents.find(d => d._id === doc.supersedes);
          return <details key={doc._id} data-verified-number={verified(row) ? doc.data.documentNumber : undefined}
            className="border-t pt-3 text-sm space-y-3">
            <summary className="cursor-pointer">
              {doc.data.documentDate} &middot; {doc.kind === 'invoice' ? 'Invoice' : 'Credit memo'} <strong>{doc.data.documentNumber}</strong>
              {doc.kind === 'credit' && ' for invoice ' + original?.data.documentNumber}
              <span className={`mx-3 rounded-full px-2 py-1 text-xs font-semibold capitalize ${statusColors[doc.status]}`}>{doc.status}</span>
              <strong className={`float-right tabular-nums ${doc.kind === 'credit' ? 'text-red-700' : ''}`}>{money(doc.data.documentTotalCents)}</strong>
            </summary>
            {prior && <p>Replaces {prior.data.documentNumber}</p>}
            <BillingDetails group={group} data={doc.data} />
            {linked && <p>Resolve linked credit memos before voiding or replacing this invoice.</p>}
            {!readOnly && <div className="flex flex-wrap gap-2">
              {doc.status === 'draft' && <>
                <button className={button} onClick={() => choose({ action: 'edit', selection: row })}>Edit draft</button>
                <button className={button} onClick={() => choose({ action: 'verify', selection: row })}>Verify</button>
              </>}
              {verified(row) && doc.kind === 'invoice' &&
                <button className={button} onClick={() => choose({ action: 'credit', selection: row })}>Add credit memo</button>}
              {verified(row) && !linked &&
                <button className={button} onClick={() => choose({ action: 'supersede', selection: row })}>Supersede</button>}
              {(verified(row) || doc.status === 'draft') && !linked &&
                <button className={button} onClick={() => choose({ action: 'void', selection: row })}>Void</button>}
            </div>}
            <details><summary className="cursor-pointer">Audit history</summary>
              {doc.history.map((event, index) => <div key={index} className="py-2">
                {event.at} &middot; {event.action} by {event.actor} {event.reason}
                {event.before && <details><summary>Previous draft</summary><BillingDetails group={group} data={event.before} /></details>}
              </div>)}
            </details>
          </details>;
        })}
      </>)}
  </details>;
}
