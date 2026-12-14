import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import api from '../services/apiClient';
import contracts from '../services/contractClient';
import { logoutUser } from '../services/authAPI';
import { getFacilities } from '../services/facilityAPI';
import { isAxiosError } from 'axios';

type Site = { _id: string; name: string };
type Account = { _id: string; username: string; role: string; facilities: string[] };
type Result = { more: boolean; rows: Record<string, string | number | null>[] };
const field = 'rounded border border-slate-300 bg-white px-3 py-2 text-slate-900';
const primary = 'rounded bg-blue-700 px-4 py-2 font-medium text-white disabled:opacity-50';
const sections = [
  ['assets', 'Assets'], ['templates', 'Templates'], ['workorders', 'Work orders'],
  ['contracts', 'Contracts & amendments'], ['parts', 'Parts & pricing'], ['reports', 'Cost report']
];

function Results({ section, site, page, change }: {
  section: string; site: string; page: number; change: (page: number) => void;
}) {
  const [result, setResult] = useState<Result>();
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const client = section === 'contracts' ? contracts : api;
    client.get<Result>('/qa/' + section, {
      params: { page }, headers: { 'x-facility-id': site }, signal: controller.signal
    }).then(({ data }) => {
      if (!controller.signal.aborted) setResult(data);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [section, page, site]);

  if (failed) return <p role="alert">Unable to load records. Check facility access or sign in again.</p>;
  if (!result) return <p role="status">Loading records…</p>;
  const columns = Object.keys(Object.assign({}, ...result.rows));
  const rows = result.rows.filter(row => Object.values(row).some(v =>
    String(v ?? '').toLowerCase().includes(search.trim().toLowerCase())));
  return <>
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <input type="search" aria-label="Filter this page" placeholder="Filter this page" className={field}
        value={search} onChange={e => setSearch(e.target.value)} />
      <span className="text-sm">{rows.length} rows shown</span>
      <button className={field} disabled={page === 1} onClick={() => change(page - 1)}>Previous</button>
      Page {page}
      <button className={field} disabled={!result.more} onClick={() => change(page + 1)}>Next</button>
    </div>
    {!rows.length ? <p>No matching records.</p> :
      <div className="overflow-auto rounded-lg border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100"><tr>{columns.map(c =>
            <th className="whitespace-nowrap p-3" scope="col" key={c}>{c}</th>)}</tr></thead>
          <tbody>{rows.map((row, i) => <tr key={i} className="border-t hover:bg-blue-50">
            {columns.map(c => <td className="p-3 align-top" key={c}>{row[c] ?? '—'}</td>)}
          </tr>)}</tbody>
        </table>
      </div>}
  </>;
}

export function QaPage() {
  const { user } = useUser();
  const sites = (user?.facilities ?? []).map((s: Site & { id?: string }) => ({ ...s, _id: s._id || s.id || '' }));
  const [chosen, choose] = useState('');
  const site = sites.find(s => s._id === chosen)?._id || sites[0]?._id;
  const [section, select] = useState('assets');
  const [page, change] = useState(1);
  const [version, refresh] = useState(0);
  if (!user) return <p>Loading account…</p>;
  if (user.role !== 'qa') return <Link to="/dashboard">Return to dashboard</Link>;
  return <main className="min-h-screen bg-slate-50 p-5 text-slate-900 md:p-10">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm font-semibold text-blue-700">CRONUS · READ ONLY</p>
        <h1 className="text-2xl font-bold">Facility review</h1></div>
      <select className={field} aria-label="Facility" value={site}
        onChange={e => { choose(e.target.value); change(1); }}>
        {sites.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
      </select>
      <button className={field} onClick={() => refresh(v => v + 1)}>Refresh</button>
      <button onClick={() => { logoutUser(); window.location.assign('/signin'); }}>Sign out</button>
    </header>
    <nav className="my-6 flex flex-wrap gap-2">{sections.map(([id, label]) =>
      <button key={id} aria-pressed={id === section} className={id === section ? primary : field}
        onClick={() => { select(id); change(1); }}>{label}</button>)}</nav>
    {['parts', 'templates'].includes(section) &&
      <p className="mb-4">Shared catalog across facilities. Supplier prices include historical offers.</p>}
    {section === 'reports' && <p className="mb-4">All work orders by type. Incomplete counts orders with missing costs. The priced subtotal includes only fully costed orders.</p>}
    {site ? <Results key={[site, section, page, version].join(':')} {...{ section, site, page, change }} /> :
      <p>No assigned facilities.</p>}
  </main>;
}

export function QaAdmin() {
  const { user } = useUser();
  const [sites, setSites] = useState<Site[]>([]);
  const [users, setUsers] = useState<Account[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [id, setId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, reload] = useState(0);
  useEffect(() => {
    if (user?.role !== 'admin') return;
    let current = true;
    Promise.all([getFacilities(), api.get<Account[]>('/users')]).then(([facilities, response]) => {
      if (!current) return;
      setSites(facilities);
      setUsers(response.data.filter(u => u.role === 'qa'));
    }).catch(() => { if (current) setMessage('Could not load accounts or facilities.'); });
    return () => { current = false; };
  }, [user?.role, revision]);
  if (!user) return <p>Loading account…</p>;
  if (user.role !== 'admin') return <p>Administrator access required.</p>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setMessage('');
    try {
      if (id) await api.put('/users/' + id + '/qa-facilities', { facilities: selected });
      else await api.post('/users', {
        username: fields.get('username'), email: fields.get('email'), password: fields.get('password'),
        role: 'qa', facilities: selected
      });
      form.reset();
      setMessage(id ? 'Assignments saved. Sign in again for newly added facilities.' : 'Read-only QA account created.');
      setSelected([]);
      setId('');
      reload(v => v + 1);
    } catch (error) {
      setMessage(isAxiosError(error) && error.response?.data?.error || 'Unable to save QA access.');
    } finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-xl space-y-5 p-6">
    <Link className="text-blue-700" to="/dashboard">← Dashboard</Link>
    <h1 className="text-2xl font-bold">Read-only QA access</h1>
    <p>Assign only approved test facilities. QA users can also see shared templates and supplier prices.</p>
    <form onSubmit={submit}><fieldset disabled={busy} className="grid gap-4">
      <select className={field} aria-label="QA account" value={id} onChange={e => {
        setId(e.target.value);
        setSelected(users.find(u => u._id === e.target.value)?.facilities ?? []);
        setMessage('');
      }}>
        <option value="">Create a QA account</option>
        {users.map(u => <option key={u._id} value={u._id}>{u.username}</option>)}
      </select>
      {!id && <>
        <input aria-label="Username" name="username" placeholder="Username" className={field} required />
        <input aria-label="Email" name="email" type="email" placeholder="Email" className={field} required />
        <input aria-label="Password" name="password" type="password" autoComplete="new-password"
          placeholder="Password (12+ characters)" minLength={12} className={field} required />
      </>}
      <legend className="font-semibold">Account and assigned facilities</legend>
      {sites.map(s => <label key={s._id}><input type="checkbox" checked={selected.includes(s._id)}
        onChange={e => setSelected(e.target.checked ? [...selected, s._id] : selected.filter(v => v !== s._id))} /> {s.name}</label>)}
      <button className={primary} disabled={!sites.length || (!id && !selected.length)}>
        {!id ? 'Create read-only account' : selected.length ? 'Save assignments' : 'Revoke all facility access'}
      </button>
    </fieldset></form>
    <p role="status">{message}</p>
  </main>;
}
