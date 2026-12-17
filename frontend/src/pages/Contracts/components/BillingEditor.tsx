import React from 'react';
import { categories, money, type BillingGroup, type BillingTask, type BillingData, type BillingLine } from '../../../types/CustomerBilling';

const field = 'block mt-1 border border-gray-300 rounded px-2 py-2 w-full bg-white';
const titles = { create: 'Add invoice', credit: 'Add credit memo', edit: 'Edit draft',
  verify: 'Verify document', void: 'Void document', supersede: 'Verify replacement' };
type LineInput = Omit<BillingLine, 'amountCents' | '_id'> & { amount: string };
function blank(credit: boolean): LineInput {
  return { description: credit ? '' : 'CAM monthly billing', category: credit ? 'credit' : 'recurring', amount: '' };
}
function cents(input: string) {
  if (!/^-?\d+(\.\d{1,2})?$/.test(input)) return NaN;
  const [whole, fraction = ''] = input.replace('-', '').split('.');
  return (Number(whole) * 100 + Number(fraction.padEnd(2, '0'))) * (input.startsWith('-') ? -1 : 1);
}

export function BillingDetails({ data, group }: { data: BillingData; group: BillingGroup }) {
  const charges = new Map(group.documents.filter(doc => doc.kind === 'invoice')
    .flatMap(doc => doc.data.lines.map(line => [line._id, line.description] as const)));
  return <div className="space-y-2 text-sm">
    <p><strong>{data.documentNumber} &middot; {money(data.documentTotalCents)}</strong> &middot; Issued {data.documentDate}
      {data.dueDate && ' / Due ' + data.dueDate} &middot; Payment {data.paymentStatus}</p>
    <p>Service period {data.periodStart ? data.periodStart + ' to ' + data.periodEnd : 'unknown'}</p>
    <p className="break-words">{data.sourceSystem} {data.sourceDocumentId} &middot; {data.evidence || 'No evidence reference'}</p>
    {data.notes && <p className="break-words">{data.notes}</p>}
    {data.lines.map((line, index) => <div key={index} className="flex justify-between gap-4 border-t pt-1">
      <span>{index + 1}. {categories[line.category]} &middot; {line.description}
        {line.periodStart && ' (' + line.periodStart + ' to ' + line.periodEnd + ')'}
        {line.originalLineId && <small className="block">Original charge · {charges.get(line.originalLineId) || 'Description unavailable'}</small>}</span>
      <span className={line.category === 'credit' ? 'text-red-700' : undefined}>{money(line.amountCents)}</span>
    </div>)}
  </div>;
}

export default function BillingEditor({ task, busy, cancel, save }: {
  task: BillingTask; busy: boolean; cancel: () => void;
  save: (reason: string, data?: BillingData) => void;
}) {
  const { action, selection } = task;
  const credit = action === 'credit' || selection?.doc.kind === 'credit';
  const original = selection?.group.documents.find(d => d.kind === 'invoice' && d.status === 'verified');
  const editing = action !== 'verify' && action !== 'void';
  const initial = action === 'credit' ? undefined : selection?.doc.data;
  const [lines, setLines] = React.useState<LineInput[]>(() => initial?.lines.map(({ amountCents, _id, ...line }) =>
    ({ ...line, amount: (amountCents / 100).toFixed(2) })) ?? [blank(credit)]);
  const [total, setTotal] = React.useState(initial ? (initial.documentTotalCents / 100).toFixed(2) : '');
  const [reason, setReason] = React.useState('');
  const [split, setSplit] = React.useState(!!initial);
  const sum = lines.reduce((value, line) => value + cents(line.amount), 0);
  const difference = cents(total) - sum;
  function update(i: number, change: Partial<LineInput>) {
    setLines(prev => prev.map((line, n) => n === i ? { ...line, ...change } : line));
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return save(reason);
    const form = new FormData(e.currentTarget);
    const get = (name: string) => String(form.get(name) ?? '');
    save(reason, {
      documentNumber: get('documentNumber'), documentDate: get('documentDate'), dueDate: get('dueDate'),
      periodStart: get('periodStart'), periodEnd: get('periodEnd'), sourceSystem: get('sourceSystem'),
      sourceDocumentId: get('sourceDocumentId'), evidence: get('evidence'), notes: get('notes'),
      paymentStatus: get('paymentStatus'), documentTotalCents: cents(total),
      lines: lines.map(({ amount, ...line }) => ({ ...line, amountCents: cents(amount) })),
    });
  }
  function input(label: string, name: Exclude<keyof BillingData, 'lines' | 'documentTotalCents'>,
    type = 'text', required = false, max = 100) {
    return <label>{label}<input className={field} name={name} type={type} required={required}
      defaultValue={initial?.[name]} maxLength={max} /></label>;
  }
  return <form onSubmit={submit} className="rounded-lg border bg-slate-50 p-4 text-sm">
    <fieldset disabled={busy} className="space-y-4">
      <legend className="font-semibold text-base pb-2">{titles[action]} {selection && ' / ' + selection.doc.data.documentNumber}</legend>
      {editing ? <>
        {credit && <p>Use negative USD amounts. Each line applies to a charge on invoice {original?.data.documentNumber}.</p>}
        {action === 'supersede' && <p>Saving verifies this replacement immediately and preserves the original in history.</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {input(credit ? 'Credit memo number' : 'Invoice number', 'documentNumber', 'text', true, 80)}
          {input('Issue date', 'documentDate', 'date', true)}
          {input('Due date', 'dueDate', 'date')}
          <label>Printed total (USD)<input required className={field} inputMode="decimal" value={total}
            pattern="-?[0-9]+([.][0-9]{1,2})?" onChange={e => {
              setTotal(e.target.value);
              if (!split) update(0, { amount: e.target.value });
            }} /></label>
          {input('Service start', 'periodStart', 'date')}
          {input('Service end (inclusive)', 'periodEnd', 'date')}
          <label>Source<select className={field} name="sourceSystem" defaultValue={initial?.sourceSystem}>
            <option>QuickBooks</option><option value="manual">Manual</option></select></label>
          {input('Source document ID', 'sourceDocumentId')}
          <label>Payment status<select className={field} name="paymentStatus" defaultValue={initial?.paymentStatus}>
            {['unknown', 'open', 'partial', 'paid'].map(s => <option key={s}>{s}</option>)}</select></label>
          {input('Evidence reference', 'evidence', 'text', false, 500)}
          <label className="sm:col-span-2">Notes<input className={field} name="notes" maxLength={1500} defaultValue={initial?.notes} /></label>
        </div>
        <p>Leave both service dates blank when unknown. Line dates can override the document period.</p>
        {lines.map((line, i) => <div key={i} className="grid gap-2 border-t pt-3 sm:grid-cols-2 lg:grid-cols-6">
          {credit ? <label>Original charge<select className={field} required value={line.originalLineId ?? ''}
            onChange={e => update(i, { originalLineId: e.target.value })}>
            <option value="">Select charge</option>
            {original?.data.lines.map((l, n) => l.amountCents > 0 && <option key={l._id} value={l._id}>
              {n + 1}. {l.description} ({money(l.amountCents)})</option>)}</select></label> :
            <label>Classification<select className={field} value={line.category}
              onChange={e => update(i, { category: e.target.value as BillingLine['category'] })}>
              {Object.entries(categories).map(([k, name]) => k !== 'credit' && <option key={k} value={k}>{name}</option>)}
            </select></label>}
          <label className="sm:col-span-2">Description<input className={field} required maxLength={300}
            value={line.description} onChange={e => update(i, { description: e.target.value })} /></label>
          <label>Line amount<input className={field} required inputMode="decimal" pattern="-?[0-9]+([.][0-9]{1,2})?"
            value={line.amount} onChange={e => { setSplit(true); update(i, { amount: e.target.value }); }} /></label>
          <label>Line start<input type="date" className={field} value={line.periodStart ?? ''}
            onChange={e => update(i, { periodStart: e.target.value })} /></label>
          <label>Line end<input type="date" className={field} value={line.periodEnd ?? ''}
            onChange={e => update(i, { periodEnd: e.target.value })} /></label>
          {lines.length > 1 && <button type="button" className="text-red-700 text-left"
            onClick={() => setLines(lines.filter((_, n) => n !== i))}>Remove line {i + 1}</button>}
        </div>)}
        <div className="flex gap-5">
          <button type="button" disabled={lines.length >= 100} className="font-semibold text-blue-800"
            onClick={() => { setSplit(true); setLines([...lines, { ...blank(credit), description: '' }]); }}>+ Add line</button>
          {Number.isFinite(difference) && <span className={difference ? 'text-amber-900' : 'text-emerald-800'}>
            Lines {money(sum)} &middot; Difference {money(difference)}</span>}
        </div>
      </> : initial && selection && <>
        <BillingDetails group={selection.group} data={initial} />
        {action === 'verify' && !initial.periodStart && <p>Service period unknown. This cannot establish monthly billing.</p>}
        <p>{action === 'verify' ? 'Verification locks these amounts. Check the source before continuing.' :
          'Voiding excludes this entry from verified totals and preserves its history.'}</p>
      </>}
      {(action === 'void' || action === 'supersede') && <label className="block">Reason
        <input className={field} required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>}
      <div className="flex gap-4">
        <button className="rounded bg-emerald-700 px-4 py-2 text-white disabled:opacity-50" type="submit"
          disabled={editing && (!Number.isFinite(difference) || (action === 'supersede' && difference !== 0))}>
          {editing && action !== 'supersede' ? 'Save draft' : titles[action]}</button>
        <button type="button" onClick={cancel}>Cancel</button>
      </div>
    </fieldset>
  </form>;
}
