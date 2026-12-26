import { useFinancialAccess } from '@/hooks/useFinancialAccess';
import { useState, type FormEvent } from 'react';
import useSWR from 'swr';
import { isAxiosError } from 'axios';
import { useUser } from '@/context/UserContext';
import { getParts, createPart, updatePart, deletePart } from '@/services/partAPI';
import PartsDirectory from './PartsDirectory';
import { PartDetail } from './PartDetailPage';
import type { Directory } from '@/services/partPricingAPI';
import type { Part } from '@/types/Part';

const field = 'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900';
const primary = 'rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50';
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
type Editor = { mode: 'create' } | { mode: 'edit' | 'archive', part: Part };

export default function PartsPage() {
  const { user } = useUser();
  const { canRead, canEdit } = useFinancialAccess();
  const admin = user?.role === 'admin';
  const writable = admin || user?.role === 'technician';
  const { data, error, isLoading, mutate } = useSWR<Part[]>('parts', getParts);
  const [directory, setDirectory] = useState<Directory>();
  const [pricingId, setPricingId] = useState<string>();
  const selected = data?.find(p => p._id === pricingId);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Editor>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const current = editor && editor.mode !== 'create' ? editor.part : undefined;
  const matches = (data ?? []).filter(p =>
    [p.partNumber, p.description, p.location].some(v => v?.toLowerCase().includes(query.trim().toLowerCase()))
  ).sort((a, b) => a.partNumber.localeCompare(b.partNumber, 'en', {numeric: true}));

  function open(next?: Editor) {
    setMessage('');
    setFailure('');
    setEditor(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || !writable || busy) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    setFailure('');
    setBusy(true);
    try {
      if (editor.mode === 'archive') {
        if (!admin) return;
        await deletePart(editor.part._id);
        setMessage('Archived ' + editor.part.partNumber + '.');
      } else {
        const item = {
          partNumber: value('partNumber'), description: value('description'), location: value('location'),
          ...(canEdit ? {price: Number(value('price'))} : {}), quantityOnHand: Number(value('quantityOnHand')),
        };
        if (!item.partNumber || !item.description) {
          setFailure('Enter a part number and description.');
          return;
        }
        if (editor.mode === 'edit') {
          const changes = Object.fromEntries(Object.entries(item).filter(([key, v]) =>
            editor.part[key as keyof typeof item] !== v));
          if (Object.keys(changes).length) await updatePart(editor.part._id, changes);
        } else {
          await createPart(item);
        }
        setQuery('');
        setMessage('Saved ' + item.partNumber + '.');
      }
      setEditor(undefined);
      await mutate();
    } catch (err) {
      const detail = isAxiosError(err) && err.response?.data?.error;
      setFailure(typeof detail === 'string' ? detail : 'Unable to save. Refresh the catalog and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-6xl space-y-5 p-4 text-slate-900 md:p-8">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Parts</h1>
        <p className="mt-1 text-sm text-slate-600">Shared catalog across facilities. Update stock counts manually.</p>
      </div>
      {writable && !directory && !pricingId && !editor && <button className={primary} disabled={busy} onClick={() => open({mode:'create'})}>Add part</button>}
    </header>
    {writable && !editor && <nav className="flex flex-wrap gap-4 border-b text-sm" aria-label="Part management">
      {(['catalog','manufacturers','suppliers'] as const).map(tab =>
        <button key={tab} aria-pressed={tab === (directory || 'catalog')}
          className="border-b-2 border-transparent px-2 pb-2 capitalize aria-pressed:border-blue-700 aria-pressed:text-blue-700"
          onClick={() => {open(); setPricingId(undefined); setDirectory(tab === 'catalog' ? undefined : tab);}}>
          {tab === 'catalog' && pricingId ? 'Back to catalog' : tab}
        </button>)}
    </nav>}
    {writable && directory ? <PartsDirectory key={directory} kind={directory} admin={admin}/> :
      canEdit && writable && pricingId ? selected && !error ?
        <PartDetail initial="Pricing" key={pricingId} part={selected} admin={admin} refresh={() => mutate()}/> :
        <p>Part unavailable. Return to the catalog to refresh.</p> : <>
    {message && <p role="status" className="text-emerald-800">{message}</p>}
    {editor && writable && <form key={current?._id ?? 'new'} onSubmit={submit}
      className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
      {editor.mode === 'archive' ? <>
        <h2 className="text-lg font-semibold">Archive {editor.part.partNumber}?</h2>
        <p>This removes the part from the shared catalog. Existing work orders keep their records. The part number stays reserved.</p>
      </> : <>
        <h2 className="text-lg font-semibold">{current ? 'Edit part' : 'New part'}</h2>
        <fieldset disabled={busy} className="grid gap-4 text-sm sm:grid-cols-3">
          <label>Part number<input autoFocus required name="partNumber" defaultValue={current?.partNumber} className={field}/></label>
          <label className="sm:col-span-2">Description<input required name="description" defaultValue={current?.description} className={field}/></label>
          {canEdit && <label>Unit cost (USD)<input type="number" min="0" max="1000000000000" step="0.01" name="price"
            placeholder="Unknown" defaultValue={current?.price || ''} className={field}/></label>}
          <label>On hand<input required type="number" min="0" step="1" name="quantityOnHand"
            defaultValue={current?.quantityOnHand ?? 0} className={field}/></label>
          <label>Storage location<input name="location" defaultValue={current?.location} className={field}/></label>
        </fieldset>
        {canEdit && <p className="text-sm text-slate-600">Blank or zero cost means unverified. Price edits apply only to future uses.</p>}
      </>}
      {failure && <p role="alert" className="text-red-700">{failure}</p>}
      <div className="flex gap-4">
        <button disabled={busy} className={editor.mode === 'archive' ? 'rounded-md bg-red-700 px-4 py-2 text-white' : primary}>
          {busy ? 'Saving...' : editor.mode === 'archive' ? 'Confirm archive' : 'Save part'}
        </button>
        <button type="button" disabled={busy} onClick={() => open()}>Cancel</button>
      </div>
    </form>}
    <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
      <div className="flex items-center justify-between gap-4 p-4">
        <input type="search" aria-label="Search parts" placeholder="Search number, description or location"
          className={field + ' max-w-md'} value={query} onChange={e => setQuery(e.target.value)}/>
        <span className="whitespace-nowrap text-sm text-slate-500">{matches.length} of {data?.length ?? 0}</span>
      </div>
      {error ? <p role="alert" className="p-5">Unable to load parts. <button onClick={() => mutate()} className="text-blue-700">Retry</button></p>
        : isLoading ? <p className="p-5">Loading parts...</p>
        : !matches.length ? <p className="border-t p-8 text-center text-slate-600">{data?.length ? 'No matching parts.' : 'The parts catalog is empty.'}</p>
        : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>
            {['Part number','Description','Location',...(canRead ? ['Unit cost'] : []),'On hand','Status', ...(writable ? ['Actions'] : [])].map(t =>
              <th key={t} className="whitespace-nowrap px-4 py-3 font-medium">{t}</th>)}
          </tr></thead>
          <tbody>{matches.map(part => <tr key={part._id} className="border-t hover:bg-slate-50">
            <th className="px-4 py-4 font-semibold">{writable && !editor ?
              <a className="text-blue-700 hover:underline" href={'/parts/'+part._id}>{part.partNumber}</a> : part.partNumber}</th>
            <td className="px-4">{part.description}</td><td className="px-4">{part.location || '-'}</td>
            {canRead && <td className="px-4 tabular-nums">{part.price > 0 ? money.format(part.price) : 'Unknown'}</td>}
            <td className="px-4 tabular-nums">{part.quantityOnHand}</td><td className="px-4">{part.status}</td>
            {writable && <td className="whitespace-nowrap px-4">
              {canEdit && <button disabled={busy || !!editor} className="mr-4 text-blue-700 disabled:opacity-40"
                onClick={() => {open(); setPricingId(part._id);}}>Pricing</button>}
              <button disabled={busy || !!editor} className="text-blue-700 disabled:opacity-40" onClick={() => open({mode:'edit', part})}>Edit</button>
              {admin && <button disabled={busy || !!editor} className="ml-4 text-red-700 disabled:opacity-40" onClick={() => open({mode:'archive', part})}>Archive</button>}
            </td>}
          </tr>)}</tbody>
        </table></div>}
    </section>
    </>}
  </main>;
}
