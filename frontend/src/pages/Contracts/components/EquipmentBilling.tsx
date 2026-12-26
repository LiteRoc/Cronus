import React from 'react';
import client from '@/services/contractClient';
import { money } from '@/types/CustomerBilling';

type State = 'billable' | 'excluded' | 'warranty' | 'review';
type Item = { assetId: string; from: string; until: string | null; state: State; annualCents?: number; reason: string; evidence: string };
type Asset = { id: string; tag?: string; manufacturer?: string; model?: string; serial?: string;
  status?: string; coverageStart?: string; flags: string[]; sources: { number?: string; delta?: number }[] };
type Event = { assetId?: string; month: string; evidence: string; actor: string; date: string; decision?: Item };
type Snapshot = {
  trend: { month: string; documents: string[]; totals: { net: number; netRecurring: number; additional: number } | null }[];
  invoiceHistory: { date: string; number: string; kind: string; action: string }[];
  token: string; facilityId: string; contractId: string; month: string; assets: Asset[];
  items: Item[]; history: Event[]; fullMonth: boolean; confirmed: boolean;
  rate: { possibleDuplicate: boolean; base: number; applied: number };
  comparison: { expectedCents: number | null; actualCents: number | null; varianceCents: number | null;
    supportedAnnualCents: number; documents: string[]; blockers: string[]; totals: { net: number; additional: number } | null };
};
const labels = { billable: 'Billable', excluded: 'Excluded', warranty: 'Under warranty', review: 'Needs review' };
const colors = {
  billable: 'bg-emerald-100 text-emerald-900', excluded: 'bg-slate-100 text-slate-800',
  warranty: 'bg-blue-100 text-blue-900', review: 'bg-amber-100 text-amber-900',
  neutral: 'bg-slate-100 text-slate-700',
};
function Badge({ tone, children }: { tone: keyof typeof colors; children: React.ReactNode }) {
  return <span className={'inline-block rounded-full whitespace-nowrap px-2 py-1 text-xs font-medium ' + colors[tone]}>{children}</span>;
}
function AssetStatus({ status }: { status?: string }) {
  return <Badge tone={status === 'Active' ? 'billable' : status === 'Retired' ? 'excluded' : 'neutral'}>{status || 'Unknown'}</Badge>;
}
function monthlyEstimate(item?: Item) {
  if (!item || item.state === 'review') return '—';
  if (item.state !== 'billable') return money(0);
  return item.annualCents == null ? '—' : money(Number((BigInt(item.annualCents) + 6n) / 12n));
}
const button = 'rounded-md border bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50';
const input = 'rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-w-0';
const link = 'bg-transparent px-0 py-1 text-blue-700 hover:underline font-medium';
const price = (amount?: number | null) => amount == null ? '—' : money(amount);
const name = (asset?: Asset) => [asset?.manufacturer, asset?.model].filter(Boolean).join(' ') || asset?.tag || 'Equipment';
const active = (items: Item[], id: string, month: string) => items.find(x =>
  x.assetId === id && x.from <= month && (!x.until || month < x.until));
const formatMonth = (month: string) => new Date(month + '-01T00:00:00Z')
  .toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function period(item: Item) {
  const start = formatMonth(item.from);
  if (!item.until) return start + ' onward';
  const end = new Date(item.until + '-01T00:00:00Z');
  end.setUTCDate(0);
  const last = formatMonth(end.toISOString().slice(0, 7));
  return last === start ? start + ' only' : start + ' – ' + last;
}

function History({ events, assets, items, single = false }: {
  events: Event[]; assets: Asset[]; items: Item[]; single?: boolean;
}) {
  if (!events.length) return <p className="py-3 text-sm">No billing decisions recorded.</p>;
  // Revisions arrive newest first. A later edit can shorten or replace an earlier interval.
  const latest = new Map(items.map(item => [item.assetId + ':' + item.from, item]));
  const entries = events.map(event => {
    const key = event.assetId + ':' + event.month;
    const current = latest.get(key);
    if (event.decision) latest.delete(key);
    return { event, current };
  });
  if (single) entries.sort((a,b) => a.event.month.localeCompare(b.event.month));
  return <ol className="ml-2 mt-4 border-l-2 border-slate-200 text-sm">
    {entries.map(({ event, current }, i) => {
      const d = event.decision;
      return <li key={i} className="relative pl-5 pb-6 last:pb-0 break-words">
        <span aria-hidden="true" className="absolute -left-2 top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-slate-500"/>
        {!single && d && <h4 className="mb-1 font-semibold">{name(assets.find(a => a.id === event.assetId))}</h4>}
        <div className="flex flex-wrap gap-2 items-center">
          <Badge tone={d?.state ?? 'neutral'}>{d ? labels[d.state] : 'Month confirmed'}</Badge>
          <strong>{!d ? formatMonth(event.month) : current ? period(current) : formatMonth(event.month) + ' · Superseded'}</strong>
        </div>
        <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
          {d?.state === 'billable' && <><dt className="text-slate-600">Annual price</dt><dd>{price(d.annualCents)}</dd></>}
          {d && <><dt className="text-slate-600">Monthly CAM (est.)</dt><dd>{monthlyEstimate(d)}</dd>
            <dt className="text-slate-600">Reason</dt><dd>{d.reason}</dd></>}
          <dt className="text-slate-600">Evidence</dt><dd>{event.evidence}</dd>
        </dl>
        <p className="mt-2 text-xs text-slate-500">Recorded <time dateTime={event.date}>{new Date(event.date).toLocaleString('en-US',
          { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' })}</time> by {event.actor}</p>
      </li>;
    })}
  </ol>;
}

type Props = { readOnly?: boolean; contractId: string; facilityId: string; section: string; month: string;
  setMonth: (m: string) => void; navigate: (section: string) => void;
  invoice: (number: string) => void; focusId?: string; clearFocus: () => void };
export default function EquipmentBilling({ readOnly, contractId, facilityId, section, month, setMonth, navigate, invoice, focusId, clearFocus }: Props) {
  const [view, setView] = React.useState<Snapshot>();
  const [query,setQuery] = React.useState('');
  const [filter,setFilter] = React.useState('all');
  const [editing,setEditing] = React.useState<Asset | 'confirm'>();
  const [busy,setBusy] = React.useState(false);
  const [error,setError] = React.useState('');
  const [revision,refresh] = React.useReducer(x => x + 1, 0);
  const path = '/contracts/' + contractId + '/equipment-billing';
  const config = { headers: { 'x-facility-id': facilityId }, params: { month } };
  const overview = section === 'Overview';
  const history = section === 'History';
  const equipment = section === 'Equipment billing';
  React.useEffect(() => {
    let current = true;
    setView(undefined); setError(''); setEditing(undefined);
    if (!overview && !equipment && !history) return;
    client.get<Snapshot>(path, config).then(({ data }) => {
      if (!current) return;
      if (data.facilityId !== facilityId || data.contractId !== contractId || data.month !== month) throw Error();
      setView(data);
    }).catch(() => { if (current) setError('Unable to verify the schedule. Check the facility, contract and equipment references.'); });
    return () => { current = false; };
  }, [contractId, facilityId, month, section, revision]);
  React.useEffect(() => {
    if (!equipment || !view || !focusId || view.month !== month) return;
    const target = view.assets.find(a => a.id === focusId);
    if (target) setEditing(target);
    else setError('Equipment is unavailable in this schedule.');
    clearFocus();
  }, [equipment, view, focusId, month, clearFocus]);
  if (!overview && !history && !equipment) return null;
  const reload = <button className={button} onClick={refresh} disabled={busy}>Refresh</button>;
  const controls = <div className="flex items-center flex-wrap gap-3">
    <h2 className="text-lg font-semibold mr-auto">{history ? 'Equipment billing history' : section}</h2>
    {!history && <label className="text-sm">Service month <input className={input} type="month" value={month}
      onChange={e => { if (e.target.value) setMonth(e.target.value); }} /></label>}{reload}</div>;
  if (!view || view.month !== month) return <>{controls}<p role="status">{error || 'Checking equipment billing…'}</p></>;
  const snapshot = view;
  const { comparison: c, items, assets } = view;
  const rows = assets.map(asset => {
    const item = active(items, asset.id, month);
    const cutoff = item?.state === 'excluded' && asset.flags.includes('Check cutoff');
    const a = cutoff ? { ...asset, flags: asset.flags.filter(flag => flag !== 'Check cutoff') } : asset;
    return { a, item, cutoff };
  })
    .sort((a,b) => b.a.flags.length - a.a.flags.length);
  const eligible = rows.filter(r => !r.a.coverageStart);
  const future = rows.length - eligible.length;
  const flags = eligible.filter(r => r.a.flags.length);
  const pending = eligible.filter(r => !r.item || r.item.state === 'review');
  const resolved = eligible.length - pending.length;
  const percent = eligible.length ? Math.min(pending.length ? 99 : 100, Math.round(100 * resolved / eligible.length)) : null;
  const filtered = rows.filter(({ a, item }) => [name(a), a.tag, a.serial].join(' ').toLowerCase().includes(query.trim().toLowerCase()) &&
    (filter === 'all' || (filter === 'future' && a.coverageStart) ||
      (filter === 'flags' && !a.coverageStart && a.flags.length) ||
      (filter === 'pending' && !a.coverageStart && (!item || item.state === 'review')) || item?.state === filter));
  async function save(payload: object, selected: Snapshot) {
    if (busy) return;
    setError(''); setBusy(true);
    try {
      const { data } = await client.post(path, { ...payload, token: selected.token }, { ...config, params: {month:selected.month} });
      if (!data.saved || data.facilityId !== facilityId || data.contractId !== contractId || data.month !== selected.month) throw Error();
      if (selected.month !== snapshot.month) setMonth(selected.month);
      setEditing(undefined); refresh();
    } catch (err) {
      setError((err as {response?: {data?: {error?: string}}}).response?.data?.error || 'Save could not be confirmed. Close and refresh before retrying.');
    } finally { setBusy(false); }
  }
  function metric(title: string, value: string, subtitle: string, dark = false, destination?: string) {
    const style = 'min-w-0 rounded-xl border p-4 ' + (dark ? 'bg-slate-900 text-white' : 'bg-white');
    const content = <>
      <span className="text-sm">{title}</span><strong className="block my-1 text-xl tabular-nums break-words">{value}</strong>
      <small className={dark ? 'text-slate-300' : 'text-slate-600'}>{subtitle}</small></>;
    if (!overview || !destination) return <div className={style}>{content}</div>;
    return <button type="button" title={'Open ' + destination}
      className={style + ' text-left font-normal hover:shadow-md focus-visible:ring-2 focus-visible:ring-blue-600'}
      onClick={() => {
        if (destination === 'Equipment billing') { setQuery(''); setFilter('pending'); }
        navigate(destination);
      }}><span aria-hidden="true" className="float-right">→</span>{content}</button>;
  }
  if (history) return <section className="rounded-xl border bg-white p-5">{controls}<History items={items} events={view.history} assets={assets}/>
    <details className="mt-4"><summary className="cursor-pointer font-semibold">Invoice and credit activity ({view.invoiceHistory.length})</summary>
      {view.invoiceHistory.map((entry,i) => <div key={i} className="border-t py-2 text-sm">
        {new Date(entry.date).toLocaleString()} · {entry.kind} #{entry.number} · {entry.action}</div>)}
    </details></section>;
  const documents = c.documents.map(no => <button key={no} className={link} onClick={() => invoice(no)}>#{no}</button>);
  const canConfirm = view.fullMonth && eligible.length > 0 && !pending.length &&
    !c.blockers.includes('Opening baseline unresolved');
  return <div className="space-y-4">
    {controls}
    {error && !editing && <p role="alert">{error}</p>}
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {overview ? metric('Equipment records', String(assets.length), flags.length + ' with review flags', false, 'Equipment') :
        metric('Expected CAM', c.expectedCents === null ? 'Pending' : money(c.expectedCents), view.confirmed ? 'Schedule confirmed' : 'Unconfirmed schedule')}
      {metric('Verified recurring', price(c.actualCents), formatMonth(month), false, 'Customer invoices')}
      {overview ? metric('Pending decisions', String(pending.length), 'Equipment to review', false, 'Equipment billing') :
        metric('Variance', price(c.varianceCents), 'Net recurring less expected')}
      {overview ? metric('Net billed', price(c.totals?.net), 'Allocated service charges', true, 'Reconciliation') :
        metric('Schedule subtotal', rows.some(r => r.item && r.item.state !== 'review') ? money(Math.round(c.supportedAnnualCents / 12)) : '—',
          resolved + ' of ' + eligible.length + ' decisions · monthly', true)}
    </div>
    {view.rate?.possibleDuplicate && <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <b>Opening inventory needs review.</b> The annual base and changes match within one cent. Verify the original prices once.{' '}
      <button className={link} onClick={() => navigate('Amendments')}>Review amendments →</button></div>}
    <div className="flex flex-wrap gap-3 text-sm items-center"><strong>Service documents</strong>{documents.length ? documents : 'None allocated'}
      <button className={link} onClick={() => navigate('Reconciliation')}>Reconciliation →</button></div>
    {overview ? <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-xl border bg-white p-5 space-y-3"><h3 className="font-semibold">Verified customer billing</h3>
        {view.trend.map(row => {
          const scale = Math.max(1,...view.trend.map(x => Math.max(0,x.totals?.netRecurring ?? 0) + Math.max(0,x.totals?.additional ?? 0)));
          return <div key={row.month}>
            <div className="flex flex-wrap justify-between"><span>{formatMonth(row.month)}</span><b>{price(row.totals?.net)}</b></div>
            {row.totals && <>
              <div className="flex h-3 bg-slate-100 rounded overflow-hidden my-1" aria-hidden="true">
                <span className="bg-blue-700" style={{width: Math.max(0,row.totals.netRecurring)*100/scale+'%'}}/>
                <span className="bg-teal-600" style={{width: Math.max(0,row.totals.additional)*100/scale+'%'}}/>
              </div>
              <small>Net recurring {price(row.totals.netRecurring)} · Additional {price(row.totals.additional)} before credits</small>
            </>}
            <div className="flex flex-wrap gap-2">{row.documents.map(no =>
              <button key={no} className={link} onClick={() => invoice(no)}>#{no}</button>)}</div>
          </div>;
        })}
        <div className="flex justify-between">Expected recurring <b>{price(c.expectedCents)}</b></div>
        <div className="flex justify-between">Variance <b>{price(c.varianceCents)}</b></div>
        <p className="text-sm text-slate-600">{c.blockers.join(' · ')}</p>
        <button className={link} onClick={() => navigate('Customer invoices')}>Customer invoices →</button></section>
      <section className="rounded-xl border bg-white p-5 space-y-3"><h3 className="font-semibold">Equipment review</h3>
        {flags.slice(0,5).map(({ a }) => <button key={a.id} className="block bg-transparent px-0 text-left text-sm hover:underline" onClick={() => {
          setQuery(a.tag || name(a)); setFilter('all'); navigate('Equipment billing');
        }}>{a.tag} · {name(a)} <ReviewFlags flags={a.flags}/></button>)}
        <button className={link} onClick={() => { setQuery(''); setFilter('all'); navigate('Equipment billing'); }}>Equipment billing →</button></section>
    </div> : <>
      <section aria-label="Monthly decision progress" className="rounded-xl border bg-white p-4 space-y-2">
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <strong>Billing schedule completion</strong>
          <span>{resolved} of {eligible.length} decided{percent !== null && ' · ' + percent + '%'}</span>
        </div>
        {eligible.length > 0 && <progress className="block h-2 w-full accent-emerald-700" aria-label="Equipment decisions"
          value={resolved} max={eligible.length}/>}
        <div className="flex flex-wrap gap-2">
          {(['billable','excluded','warranty'] as const).map(state => <Badge key={state} tone={state}>
            {rows.filter(row => row.item?.state === state).length} {labels[state]}</Badge>)}
          {future > 0 && <Badge tone="neutral">{future} Not yet covered</Badge>}
          <Badge tone="review">{pending.length} Awaiting review</Badge>
        </div>
        <p className="text-xs text-slate-600">Counts cover the entire service month. {future > 0 && 'Equipment added in a later month needs no decision here.'} Confirm the schedule separately after reviewing the evidence.</p>
      </section>
      <section className="rounded-xl border bg-white overflow-hidden">
        <div className="flex items-center gap-3 flex-wrap p-4"><h3 className="font-semibold mr-auto">Equipment schedule · {filtered.length} of {rows.length}</h3>
          <input aria-label="Search equipment" className={input} type="search" placeholder="Model, tag or serial" value={query} onChange={e => setQuery(e.target.value)}/>
          <select aria-label="Filter decisions" className={input} value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">All equipment</option><option value="future">Not yet covered</option><option value="flags">Equipment flags</option><option value="pending">Awaiting decision</option>
            {Object.entries(labels).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        <div className="overflow-auto"><table className="w-full text-sm text-left"><thead className="bg-slate-100"><tr>
          {['Equipment / tag','Asset status','Annual CAM price','Monthly CAM (est.)','Decision','Review focus',''].map(t => <th key={t} className="p-3">{t}</th>)}</tr></thead>
          <tbody>{filtered.map(({ a,item,cutoff }) => <tr key={a.id} className="border-t hover:bg-slate-50">
            <td className="p-3"><b>{name(a)}</b><div>{a.tag} · {a.serial}</div></td><td className="p-3"><AssetStatus status={a.status}/></td>
            <td className="p-3 tabular-nums">{price(item?.annualCents)}</td>
            <td className="p-3 tabular-nums">{monthlyEstimate(item)}</td>
            <td className="p-3">{a.coverageStart ?
              <><Badge tone="neutral">Not yet covered</Badge><small className="block">Added {a.coverageStart}</small></> :
              <Badge tone={item?.state ?? 'review'}>{item ? labels[item.state] : 'Unconfirmed'}</Badge>}
            {item && <small className="block mt-1">Effective {formatMonth(item.from)}</small>}</td>
            <td className="p-3">{!a.coverageStart && <>{cutoff && <Badge tone="billable">Cutoff recorded</Badge>}<ReviewFlags flags={a.flags}/></>}</td><td className="p-3">{!readOnly && !a.coverageStart && <button className={link} onClick={() => setEditing(a)}>Review →</button>}</td>
          </tr>)}</tbody></table></div>
        {!filtered.length && <button className={'m-4 '+link} onClick={() => {setFilter('all');setQuery('');}}>No matches · Clear filters</button>}
      </section>
      <div className="text-sm text-slate-600">{c.blockers.join(' · ')}</div>
      {!readOnly && <button disabled={!canConfirm} className={button} onClick={() => setEditing('confirm')}>Confirm month</button>}
      <details className="text-sm"><summary>How the monthly amount works</summary>Sum billable annual customer prices, divide by 12 and round once. Subtotals exclude unresolved items. Changes do not update invoices, vendor coverage or the contract value.</details>
      {!readOnly && editing && <DecisionDrawer target={editing} view={view} save={save} busy={busy} error={error} close={() => {setEditing(undefined);setError('');}}/>}
    </>}
  </div>;
}

function ReviewFlags({ flags }: { flags: string[] }) {
  return <>{flags.map(flag => <span key={flag} className={'ml-1 inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ' +
    (flag === 'Check cutoff' ? 'bg-orange-100 text-orange-900' : 'bg-amber-100 text-amber-900')}>{flag}</span>)}</>;
}

const reasons = ['Equipment removed from service','Equipment retired','Equipment replaced','Manufacturer warranty',
  'Customer-requested exclusion','Contract amendment','Pricing correction','Opening schedule','Other'];
function DecisionDrawer({ target, view, save, close, busy, error }: {
  target: Asset | 'confirm'; view: Snapshot; save: (payload: object, selected: Snapshot) => Promise<void>;
  close: () => void; busy: boolean; error: string;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => { const dialog = ref.current!; dialog.showModal(); return () => dialog.close(); }, []);
  const asset = target === 'confirm' ? null : target;
  const item = asset && active(view.items, asset.id, view.month);
  const [state,setState] = React.useState<State>(item?.state ?? 'review');
  const [annual,setAnnual] = React.useState(item?.annualCents == null ? '' : (item.annualCents / 100).toFixed(2));
  const [reason,setReason] = React.useState('');
  const [detail,setDetail] = React.useState('');
  const [effective,setEffective] = React.useState(view.month);
  const [loaded,setLoaded] = React.useState<Snapshot>();
  const [loadError,setLoadError] = React.useState(false);
  const selected = effective === view.month ? view : loaded?.month === effective ? loaded : undefined;
  React.useEffect(() => {
    if (!asset || !effective || effective === view.month) return;
    let current = true;
    client.get<Snapshot>('/contracts/' + view.contractId + '/equipment-billing', {
      headers: { 'x-facility-id': view.facilityId }, params: { month: effective }
    }).then(({data}) => {
      if (!current) return;
      if (data.facilityId !== view.facilityId || data.contractId !== view.contractId || data.month !== effective ||
          !data.assets.some(a => a.id === asset.id)) throw Error();
      setLoaded(data);
    }).catch(() => { if (current) setLoadError(true); });
    return () => { current = false; };
  }, [effective,view,asset]);
  const [evidence,setEvidence] = React.useState('');
  const next = selected?.items.filter(x => x.assetId === asset?.id && x.from > effective).map(x => x.from).sort()[0];
  const futureStart = selected?.assets.find(a => a.id === asset?.id)?.coverageStart;
  const existing = selected && asset && active(selected.items, asset.id, effective);
  const explanation = detail.trim() ? reason + ' — ' + detail.trim() : reason;
  const cents = Math.round(Number(annual) * 100);
  const noBilling = view.comparison.actualCents === null;
  const [confirmInvoices,setConfirmInvoices] = React.useState(false);
  const canCheckInvoices = view.comparison.blockers.every(b =>
    ['Missing recurring invoice','Invoice history unconfirmed','Schedule incomplete'].includes(b));
  return <dialog aria-label="Equipment billing review" ref={ref} onCancel={e => {e.preventDefault();if (!busy) close();}}
    className="m-0 ml-auto h-full max-h-none w-full max-w-lg p-6 text-slate-900 backdrop:bg-slate-950/40">
    <form className="space-y-4 text-sm" onSubmit={e => {
      e.preventDefault();
      if (futureStart || !selected?.fullMonth) return;
      void save(asset ? { action:'decision', assetId:asset.id, state, reason:explanation, evidence,
        ...(state === 'billable' ? { annualCents:cents } : {}) } :
        { action:'confirm', evidence, invoiceStatus:!confirmInvoices ? 'pending' : noBilling ? 'no-recurring' : 'complete' }, selected);
    }}>
      <div className="flex items-center justify-between"><b>{effective ? formatMonth(effective) : 'Select a month'}</b><button type="button" className={button} disabled={busy} onClick={close}>Close</button></div>
      {asset ? <>
        <h2 className="text-xl font-semibold">{name(asset)}</h2><p>{asset.tag} · <AssetStatus status={asset.status}/> · {asset.serial}</p>
        <div className="rounded-lg bg-slate-100 p-4"><b>Recorded amendment changes</b>
          {asset.sources.map((s,i) => <p key={i}>{s.number} · {s.delta == null ? '—' : money(Math.round(s.delta*100))}</p>)}
          <p>Verify the signed annual price. An amendment change can differ from the full price.</p></div>
        <label className="block">Billing decision<select className={input+' w-full'} value={state} onChange={e => setState(e.target.value as State)}>
          {Object.entries(labels).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {state === 'billable' && <label className="block">Annual customer price (USD)<input className={input+' w-full'} required type="number" min="0" max="1000000000" step="0.01" value={annual} onChange={e => setAnnual(e.target.value)}/></label>}
        <label className="block">{state === 'excluded' ? 'First excluded month' : state === 'billable' ? 'First billable month' : 'Effective month'}
          <input type="month" required className={input+' w-full'} value={effective} disabled={busy}
            onChange={e => { setEffective(e.target.value); setLoaded(undefined); setLoadError(false); }}/></label>
        {futureStart ? <p role="alert">Not yet covered. Equipment added {futureStart}.</p> : !selected ? <p role="status">{loadError ? 'Cannot verify this month. Select another month or reopen the panel.' : 'Checking effective month…'}</p> :
          <div aria-live="polite" className="space-y-1 rounded bg-blue-50 p-3">
            <b>Monthly CAM preview · {formatMonth(effective)}</b>
            <p>Existing decision: {existing ? labels[existing.state] + ' · ' + monthlyEstimate(existing) : 'Unconfirmed'}</p>
            <p>Proposed monthly charge: <strong>{state === 'review' || (state === 'billable' && (!annual || cents < 0 || !Number.isSafeInteger(cents)))
              ? 'Pending' : money(state === 'billable' ? Math.round(cents / 12) : 0)}</strong></p>
            <p>{next ? 'Next decision starts '+formatMonth(next)+'.' : 'Continues until changed.'} Earlier months are preserved.</p>
            <small>Item amounts are estimates. The schedule rounds once after adding annual prices.</small>
          </div>}
        <label className="block">Reason<select required className={input+' w-full'} value={reason} onChange={e => setReason(e.target.value)}>
          <option value="">Select reason</option>{reasons.map(r => <option key={r}>{r}</option>)}</select></label>
        <label className="block">Explanation {reason === 'Other' ? '(required)' : '(optional)'}
          <textarea maxLength={260} required={reason === 'Other'} className={input+' w-full'} value={detail} onChange={e => setDetail(e.target.value)}/></label>
      </> : <><h2 className="text-xl font-semibold">Confirm monthly evidence</h2>
        <label className="block"><input type="checkbox" required/> I verified the complete opening inventory, prices, equipment identities and billing dates for this month.</label>
        {canCheckInvoices && <label className="block"><input type="checkbox" checked={confirmInvoices}
          onChange={e => setConfirmInvoices(e.target.checked)}/> {noBilling ? 'Independent records confirm no recurring amount was billed.' : 'I verified all recurring invoices, adjustments and credits against independent records.'}</label>}
        {!confirmInvoices && <p>Only the expected schedule will be confirmed. Invoice verification and variance will remain pending.</p>}</>}
      <label className="block">Evidence reference<input required maxLength={300} className={input+' w-full'} value={evidence} onChange={e => setEvidence(e.target.value)}/></label>
      {selected && !selected.fullMonth && <p>Only full contract months can be scheduled.</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <button className="rounded bg-emerald-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy || !!futureStart || !selected?.fullMonth || !evidence.trim() || (!!asset && (!reason || (reason === 'Other' && !detail.trim())))}>
        {busy ? 'Saving…' : asset ? 'Save decision' : confirmInvoices ? 'Confirm month' : 'Confirm schedule only'}</button>
    </form>
    {asset && <div className="mt-6"><b>Decision history</b><History single items={view.items} assets={view.assets} events={view.history.filter(e => e.assetId === asset.id)}/></div>}
  </dialog>;
}
