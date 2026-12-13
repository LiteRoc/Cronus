import { useState, type FormEvent } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { isAxiosError } from 'axios';
import { useFacility } from '@/context/FacilityContext';
import IdentificationBadge from '@/components/IdentificationBadge';
import api from '@/services/apiClient';
import type { Asset, IdentificationStatus } from '@/types/Asset';

type Props = { asset: Asset; actor: string; saving: boolean };
type Entry = { status: IdentificationStatus; username: string; at: string; note: string };
type Review = {
  status: IdentificationStatus;
  identity: Record<string, string | null>;
  token: string;
  history: Entry[];
};

export default function IdentificationReview(props: Props) {
  const { selectedFacilityId } = useFacility();
  if (!selectedFacilityId || selectedFacilityId !== props.asset.facilityId) return null;
  return <Panel {...props} key={[props.actor, selectedFacilityId, props.asset._id].join('/')} />;
}

function Panel({asset, actor, saving}: Props) {
  const {mutate: invalidate} = useSWRConfig();
  const path = '/assets/' + asset._id + '/identification';
  const headers = {'x-facility-id': asset.facilityId};
  const fields = {
    facilityId: asset.facilityId, ctrlNumber: asset.ctrlNumber, manufacturer: asset.manufacturer,
    model: asset.model, modelNumber: asset.modelNumber, serialNumber: asset.serialNumber,
    revisionNumber: asset.revisionNumber,
    templateId: typeof asset.templateId === 'string' ? asset.templateId : asset.templateId?._id
  };
  const {data, error, mutate} = useSWR(['identification', actor, asset.facilityId, path, asset.updatedAt],
    async () => (await api.get<Review>(path,{headers})).data, {shouldRetryOnError:false});
  const [choice, setChoice] = useState('');
  const [note, setNote] = useState('');
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [token, setToken] = useState('');
  const verifying = choice === 'verified';
  const changed = data && Object.entries(fields).some(([k,v]) => (v ?? '') !== (data.identity[k] ?? ''));
  const stale = !!choice && token !== data?.token;
  const ready = choice && note.trim() && (!verifying || checked) && !busy && !saving && !changed && !stale;
  function start(action: string) {
    setChoice(action);
    setToken(data?.token ?? '');
    setNote('');
    setChecked(false);
    setFailure('');
    setMessage('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!ready || !data || error) return;
    setBusy(true);
    setFailure('');
    try {
      await api.post(path, {token, status:choice, note:note.trim(), checkedNameplate:checked}, {headers});
      start('');
      setMessage('Identification review saved.');
      await Promise.all([mutate(), invalidate(key => Array.isArray(key) && key[0] === 'assets' &&
        key[1] === asset.facilityId, undefined, {revalidate:true})]);
    } catch (err) {
      setFailure(isAxiosError(err) && typeof err.response?.data?.error === 'string'
        ? err.response.data.error : 'Unable to confirm the save. Reload before retrying.');
    } finally { setBusy(false); }
  }

  if (error) return <button type="button" onClick={()=>mutate()}>Unable to load identification. Retry</button>;
  if (!data) return <p>Loading identification...</p>;
  const latest = data.history[0];
  const button = 'rounded border px-3 py-2 text-sm font-medium disabled:opacity-50';
  return <section aria-label="Identification review" className="mb-4 space-y-3 rounded-lg border bg-white p-4 text-sm shadow-sm">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="font-semibold">Asset identification</h2>
      {changed ? <span>Review pending refresh</span> : <IdentificationBadge status={data.status}/>}
    </div>
    {latest && <p>Last review by {latest.username} on {new Date(latest.at).toLocaleString()} &mdash; {latest.note}</p>}
    {latest?.status === 'verified' && data.status === 'needsVerification' &&
      <p className="text-amber-900">Identification changed since the last nameplate check.</p>}
    {changed && <p role="alert">Identification differs from the saved record. Save your changes or reload before reviewing.</p>}
    {stale && <p role="alert">A newer review is available. Cancel and start again.</p>}
    {message && <p role="status">{message}</p>}
    {!choice ? <div className="flex flex-wrap gap-2">
      <button className={button} disabled={saving || busy || changed} onClick={()=>start('needsVerification')}>Flag for verification</button>
      <button className={button} disabled={saving || busy || changed} onClick={()=>start('verified')}>Record nameplate check</button>
      {changed && <button className={button} onClick={()=>mutate()}>Refresh review</button>}
    </div> : <form onSubmit={save} className="space-y-3">
      <p className="font-medium">{[asset.ctrlNumber,asset.manufacturer,asset.model,asset.modelNumber,
        asset.revisionNumber,asset.serialNumber && 'S/N ' + asset.serialNumber].filter(Boolean).join(' / ')}</p>
      {verifying && <label className="block"><input type="checkbox" required checked={checked}
        onChange={e=>setChecked(e.target.checked)}/> I checked the physical asset tag and nameplate and confirmed the saved identification.</label>}
      <label className="block">{verifying ? 'Nameplate evidence' : 'What needs checking?'}
        <textarea required maxLength={500} className="block w-full rounded border p-2" value={note}
          onChange={e=>setNote(e.target.value)}/>
      </label>
      {failure && <p role="alert">{failure}</p>}
      <button disabled={!ready} className={button+' bg-blue-700 text-white'}>Save review</button>
      <button type="button" className="ml-4" disabled={busy} onClick={()=>start('')}>Cancel</button>
    </form>}
    {data.history.length > 0 && <details><summary className="cursor-pointer">Review history ({data.history.length})</summary>
      {data.history.map((e,i)=><p className="mt-2" key={i}><IdentificationBadge status={e.status}/> {e.username} &middot; {new Date(e.at).toLocaleString()} &mdash; {e.note}</p>)}
    </details>}
  </section>;
}
