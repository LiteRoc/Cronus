import { useState, type FormEvent } from 'react';
import useSWR from 'swr';
import { isAxiosError } from 'axios';
import { archiveManufacturer, listCompanies, saveCompany, type Directory, type Company } from '@/services/partPricingAPI';

export const input = 'block mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-slate-900';
export const primary = 'rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50';
export const link = 'text-sm font-medium text-blue-700 hover:underline disabled:opacity-50';
export const card = 'rounded-xl border bg-white p-5 shadow-sm space-y-4';
export function problem(e: unknown) {
  const reason = isAxiosError(e) && e.response?.data?.error;
  return typeof reason === 'string' ? reason : 'Save failed. Reload before retrying.';
}
export function useCompanies(kind: Directory) {
  return useSWR(['parts-directory', kind], () => listCompanies(kind));
}

export default function PartsDirectory({kind, admin}: {kind: Directory; admin: boolean}) {
  const {data, error, mutate} = useCompanies(kind);
  const [draft, setDraft] = useState<Company | 'new'>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [filter, setFilter] = useState('');
  const maker = kind === 'manufacturers';
  const noun = maker ? 'manufacturer' : 'supplier';
  const current = draft === 'new' ? undefined : draft;
  const fields: [keyof Company, string][] = [
    ['name','Company name'], ['contactName','Contact name'], [maker ? 'email' : 'contactEmail','Email'],
    [maker ? 'phone' : 'contactPhone','Phone'], ['website','Website'], ['address','Address'],
  ];

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !draft || (!maker && !admin)) return;
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries([...form.entries()].map(([k,v]) => [k,String(v).trim()]));
    if (!values.name) return setFailure('Enter a company name.');
    setBusy(true);
    setFailure('');
    try {
      await saveCompany(kind, current?._id, values);
      setDraft(undefined);
      setFilter('');
      await mutate();
    } catch (e) { setFailure(problem(e)); }
    finally { setBusy(false); }
  }

  async function archive(company: Company) {
    if (!admin || !maker || busy || !window.confirm('Archive ' + company.name + '? Existing part links will remain.')) return;
    setBusy(true);
    setFailure('');
    try { await archiveManufacturer(company._id); await mutate(); }
    catch (e) { setFailure(problem(e)); }
    finally { setBusy(false); }
  }

  if (error) return <button className={link} onClick={() => mutate()}>Reload {kind}</button>;
  if (!data) return <p>Loading {kind}...</p>;
  const rows = data.filter(c => c.name.toLowerCase().includes(filter.trim().toLowerCase()));
  return <section className={card}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{maker ? 'Manufacturers' : 'Suppliers'}</h2>
      {!draft && (maker || admin) && <button className={primary} disabled={busy}
        onClick={() => {setFailure(''); setDraft('new');}}>Add {noun}</button>}
    </div>
    {failure && <p role="alert" className="text-red-700">{failure}</p>}
    {draft ? <form onSubmit={save} className="space-y-4">
      <h3>{current ? 'Edit' : 'New'} {noun}</h3>
      <fieldset disabled={busy} className="grid gap-4 text-sm md:grid-cols-2">
        {fields.map(([key,label]) => <label key={key}>{label}
          <input className={input} name={key} type={label === 'Email' ? 'email' : 'text'}
            required={key === 'name'} defaultValue={current?.[key] ?? ''}/>
        </label>)}
        <label>Status<select className={input} name="status" defaultValue={current?.status || 'Active'}>
          <option>Active</option><option>Inactive</option>
        </select></label>
      </fieldset>
      {!maker && <p className="text-sm text-slate-600">Inactive suppliers keep their history and cannot receive new quotes.</p>}
      <button className={primary} disabled={busy}>Save {noun}</button>
      <button type="button" className="ml-4" disabled={busy} onClick={() => {setDraft(undefined); setFailure('');}}>Cancel</button>
    </form> : <>
      <input className={input + ' max-w-md'} type="search" aria-label={'Search ' + kind}
        placeholder={'Search ' + kind} value={filter} onChange={e => setFilter(e.target.value)}/>
      {!rows.length && <p>No {kind} found.</p>}
      <ul className="divide-y">{rows.map(c => <li key={c._id} className="flex flex-wrap items-center gap-4 py-3">
        <div className="flex-1"><strong>{c.name}</strong>
          <p className="text-sm text-slate-600">{[c.contactName,c.email || c.contactEmail,c.phone || c.contactPhone,c.website,c.address].filter(Boolean).join(' / ')}</p>
        </div>
        <span className="text-sm">{c.status}</span>
        {(maker || admin) && <button className={link} disabled={busy} onClick={() => {setFailure(''); setDraft(c);}}>Edit</button>}
        {maker && admin && <button className="text-sm text-red-700" disabled={busy} onClick={() => archive(c)}>Archive</button>}
      </li>)}</ul>
    </>}
  </section>;
}
