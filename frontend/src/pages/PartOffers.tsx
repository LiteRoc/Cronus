import { useState, type FormEvent } from 'react';
import useSWR from 'swr';
import type { Part } from '@/types/Part';
import { updatePart } from '@/services/partAPI';
import { changePricing, getPricing, type Change, type Offer, type Version } from '@/services/partPricingAPI';
import { card, input, link, primary, problem, useCompanies } from './PartsDirectory';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = (n: number | null) => n == null ? 'Unknown' : usd.format(n / 100);
const dollars = (n?: number | null) => n == null ? '' : (n / 100).toFixed(2);
const latest = (o: Offer) => o.versions[o.versions.length - 1];

function Details({v}: {v: Version}) {
  return <div className="space-y-1 text-sm text-slate-600">
    <p>{v.supplierName} / {v.supplierSku || 'No supplier SKU'} / {v.condition} condition</p>
    <p>Shipping {money(v.shippingCents)} / {v.leadDays == null ? 'Lead time unknown' : v.leadDays + ' days lead time'}</p>
    <p>{v.source} {v.verifiedOn} {v.reference}</p>
    {v.productUrl && /^https?:\/\//i.test(v.productUrl) &&
      <a className={link} href={v.productUrl} target="_blank" rel="noopener noreferrer">Product listing</a>}
  </div>;
}

type Props = { part: Part; admin: boolean; refresh: () => Promise<unknown> };
export default function PartOffers({part, admin, refresh}: Props) {
  const makers = useCompanies('manufacturers');
  const sellers = useCompanies('suppliers');
  const {data, error, mutate} = useSWR(['part-pricing', part._id], () => getPricing(part._id));
  const [draft, setDraft] = useState<{revision: number; offer?: Offer}>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [message, setMessage] = useState('');
  if (error || makers.error || sellers.error) return <button className={link}
    onClick={() => {mutate(); makers.mutate(); sellers.mutate();}}>Reload pricing and directories</button>;
  if (!data || !sellers.data || !makers.data) return <p>Loading offers...</p>;
  const supplier = (id: string) => sellers.data?.find(s => s._id === id);
  const options = sellers.data.filter(s => s.status === 'Active' &&
    !data.offers.some(o => o.supplierId === s._id && (!o.archivedAt || !admin)));
  const prices = draft?.offer && latest(draft.offer);
  const activeMaker = makers.data.find(m => m._id === part.manufacturerId);
  const legacy = part.supplierId && supplier(part.supplierId);
  const start = (offer?: Offer) => {
    setMessage(''); setFailure(''); setDraft({offer, revision:data.revision});
  };

  async function save(change: Change, revision: number) {
    if (busy) return;
    setBusy(true); setFailure(''); setMessage('');
    try {
      const saved = await changePricing(part._id, revision, change);
      setDraft(undefined);
      await mutate(saved, false);
      setMessage('Supplier pricing saved.');
    } catch (e) { setFailure(problem(e)); await mutate(); }
    finally { setBusy(false); }
  }

  function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const form = new FormData(event.currentTarget);
    const field = (key: string) => String(form.get(key) ?? '').trim();
    const cents = (key: string) => field(key) === '' ? null : Math.round(Number(field(key)) * 100);
    const unitCents = cents('unit');
    if ((field('source') === 'unpriced') !== (unitCents === null)) {
      setFailure('Choose Unpriced for a blank price, or enter a price and its source.');
      return;
    }
    void save({action:'record', supplierId:field('supplierId'), source:field('source'), unitCents,
      shippingCents:cents('shipping'), condition:field('condition'), supplierSku:field('sku'),
      productUrl:field('url'), verifiedOn:field('date'), reference:field('reference'),
      leadDays:field('days') === '' ? null : Number(field('days'))}, draft.revision);
  }

  async function associate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const maker = String(new FormData(event.currentTarget).get('maker') || '') || null;
    if (busy || maker === (part.manufacturerId ?? null)) return;
    setBusy(true); setFailure(''); setMessage('');
    try {
      await updatePart(part._id, {manufacturerId: maker});
      await refresh();
      setMessage('Manufacturer saved.');
    } catch (e) { setFailure(problem(e)); }
    finally { setBusy(false); }
  }

  return <>
    <section className={card}>
      <h2 className="text-xl font-semibold">{part.partNumber} / {part.description}</h2>
      <p className="text-sm text-slate-600">Catalog unit cost {part.price > 0 ? usd.format(part.price) : 'unknown'}.
        Supplier prices are for comparison only. Saving one leaves catalog and work-order costs unchanged.</p>
      <form onSubmit={associate} className="flex flex-wrap items-end gap-3">
        <label className="min-w-48 flex-1 text-sm">Manufacturer
          <select key={part.manufacturerId || 'none'} name="maker" defaultValue={part.manufacturerId || ''}
            disabled={busy || !!draft} className={input}>
            <option value="">Unassigned</option>
            {part.manufacturerId && !activeMaker && <option value={part.manufacturerId}>Previously linked manufacturer (unavailable)</option>}
            {makers.data.filter(m => m.status === 'Active' || m === activeMaker).map(m =>
              <option key={m._id} value={m._id}>{m.name}{m.status === 'Inactive' ? ' (inactive)' : ''}</option>)}
          </select>
        </label>
        <button disabled={busy || !!draft} className={link + ' py-2'}>Save manufacturer</button>
      </form>
      {part.supplierId && <p className="text-sm">Original supplier link / {legacy ? legacy.name : 'Unavailable'}</p>}
    </section>
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Supplier offers</h2>
        {!draft && options.length > 0 && <button className={primary} disabled={busy} onClick={() => start()}>Add offer</button>}
      </div>
      {message && <p role="status" className="text-emerald-800">{message}</p>}
      {failure && <p role="alert" className="text-red-700">{failure}</p>}
      {draft ? <form className="space-y-4" onSubmit={record}>
        <fieldset disabled={busy} className="grid gap-4 text-sm sm:grid-cols-2 md:grid-cols-3">
          <label>Supplier<select name="supplierId" required className={input} defaultValue={draft.offer?.supplierId || ''}>
            {draft.offer ? <option value={draft.offer.supplierId}>{supplier(draft.offer.supplierId)?.name}</option> : <>
              <option value="">Choose supplier</option>
              {options.map(s => <option key={s._id} value={s._id}>{s.name}
                {data.offers.some(o => o.supplierId === s._id) ? ' (reopen)' : ''}</option>)}
            </>}
          </select></label>
          <label>Supplier SKU<input className={input} name="sku" maxLength={200} defaultValue={prices?.supplierSku}/></label>
          <label>Condition<select className={input} name="condition" defaultValue={prices?.condition || 'unknown'}>
            <option value="unknown">Unknown</option><option value="new">New</option>
            <option value="refurbished">Refurbished</option><option value="used">Used</option>
          </select></label>
          <label>Unit price (USD)<input className={input} type="number" name="unit" min="0" step="0.01" defaultValue={dollars(prices?.unitCents)}/></label>
          <label>Shipping (USD)<input className={input} type="number" name="shipping" min="0" step="0.01" defaultValue={dollars(prices?.shippingCents)}/></label>
          <label>Lead time (days)<input className={input} type="number" name="days" min="0" max="3650" defaultValue={prices?.leadDays ?? ''}/></label>
          <label>Price source<select className={input} name="source" defaultValue={prices?.source || 'listing'}>
            <option value="listing">Website listing</option><option value="quote">Quote</option>
            <option value="invoice">Invoice</option><option value="unpriced">Unpriced</option>
          </select></label>
          <label>Verified on<input className={input} name="date" type="date"/></label>
          <label>Reference<input className={input} name="reference" maxLength={500} placeholder="Quote or invoice number"/></label>
          <label className="sm:col-span-2">Product URL<input className={input} name="url" type="url" defaultValue={prices?.productUrl}/></label>
        </fieldset>
        <p className="text-sm text-slate-600">Enter a verification date for a known price. Leave unknown shipping or lead time blank. Each save adds a history entry.</p>
        <button disabled={busy || draft.revision !== data.revision} className={primary}>Save offer</button>
        <button type="button" disabled={busy} className="ml-4" onClick={() => {setDraft(undefined); setFailure('');}}>Cancel</button>
        {draft.revision !== data.revision && <p role="alert">Offers changed. Cancel and reopen to use the latest prices.</p>}
      </form> : <>
        {!data.offers.length && <p className="text-slate-600">No offers recorded. {options.length === 0 && 'Add an active supplier in Suppliers first.'}</p>}
        {data.offers.map(o => {
          const company = supplier(o.supplierId);
          const v = latest(o);
          const preferred = data.preferredSupplierId === o.supplierId;
          const available = company?.status === 'Active' && !o.archivedAt;
          return <article key={o.supplierId} className="space-y-3 border-t pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-semibold">{company?.name || v.supplierName}</h3>
              {preferred && available && <span className="rounded bg-emerald-50 px-2 text-sm text-emerald-800">Preferred</span>}
              {!available && <span className="text-sm">{o.archivedAt ? 'Archived' : 'Inactive supplier'}</span>}
              <strong className="ml-auto tabular-nums">{money(v.unitCents)}</strong>
            </div>
            <Details v={v}/>
            <div className="flex flex-wrap gap-4">
              {available && <button disabled={busy} className={link} onClick={() => start(o)}>Record new price</button>}
              {(available || preferred) && <button disabled={busy} className={link}
                onClick={() => save({action:preferred ? 'clear' : 'prefer', supplierId:o.supplierId}, data.revision)}>
                {preferred ? 'Clear preference' : 'Make preferred'}</button>}
              {admin && !o.archivedAt && <button disabled={busy} className="text-sm text-red-700" onClick={() => {
                if (window.confirm('Archive this offer and keep its price history?')) {
                  void save({action:'archive', supplierId:o.supplierId},data.revision);
                }
              }}>Archive offer</button>}
            </div>
            <details><summary className="cursor-pointer text-sm font-medium">Price history ({o.versions.length})</summary>
              {[...o.versions].reverse().map((row,i) => <div className="mt-3 border-l-2 pl-3" key={i}>
                <p className="text-sm font-semibold">{money(row.unitCents)} / Recorded {new Date(row.recordedAt).toLocaleString()}</p>
                <Details v={row}/>
              </div>)}
            </details>
          </article>;
        })}
      </>}
    </section>
  </>;
}
