import { usePartSearch } from '@/hooks/usePartSearch';
import { useState, type FormEvent } from 'react';
import useSWR from 'swr';
import api from '@/services/apiClient';
import { card,input,link,primary,problem } from './PartsDirectory';

type Template = {_id:string; manufacturer:string; model:string; versionOrModel?:string; catalogNumber?:string; di?:string; description?:string; unavailable?:boolean};
type Model = {manufacturer:string;model:string;modelNumber:string};
type Links = {templates:Template[]; models:Model[]};
const title = (t:Template) => t.unavailable ? 'Unavailable template ' + t._id :
  [t.manufacturer,t.model,t.versionOrModel,t.catalogNumber,t.di,t.description].filter(Boolean).join(' / ');
export default function PartCompatibility({id,admin}:{id:string;admin:boolean}) {
  const url='/parts/matching/'+id;
  const {data,error,mutate}=useSWR(url,async()=> (await api.get<Links>(url)).data);
  const [term,setTerm]=useState('');
  const [busy,setBusy]=useState(false);
  const [failure,setFailure]=useState('');
  const query=usePartSearch(term);
  const matches=useSWR(admin && query.trim() ? ['template-options',query] : null,async()=>
    (await api.get<{templates:Template[];more:boolean}>('/parts/matching/templates',{params:{q:query}})).data);
  async function save(action:'add'|'remove',target:Model|{templateId:string}) {
    if (!admin || busy) return;
    setBusy(true);setFailure('');
    try {
      await api.post(url,{action,...target});
      await mutate();
      if(action==='add')setTerm('');
    } catch(e){setFailure(problem(e));}
    finally{setBusy(false);}
  }
  async function addModel(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    await save('add',{manufacturer:String(form.get('manufacturer')),model:String(form.get('model')),modelNumber:String(form.get('modelNumber'))});
  }
  if(error)return <button className={link} onClick={()=>mutate()}>Reload compatibility</button>;
  if(!data)return <p>Loading compatibility...</p>;
  return <section className={card}>
    <h2 className="font-semibold text-lg">Compatible equipment</h2>
    <p className="text-sm text-slate-600">These shared assignments put the part first on matching work orders across facilities. Technicians can still choose any catalog part.</p>
    {failure && <p role="alert" className="text-red-700">{failure}</p>}
    <h3 className="font-semibold">Equipment templates</h3>
    {!data.templates.length && <p>No linked templates.</p>}
    {data.templates.map(t=><div className="flex justify-between gap-3" key={t._id}>
      {title(t)}{admin && <button className={link} disabled={busy} onClick={()=>save('remove',{templateId:t._id})}>Unlink</button>}
    </div>)}
    {admin && <div>
      <label className="text-sm">Find template<input className={input} type="search" maxLength={100} value={term}
        placeholder="Equipment manufacturer, model, catalog number or DI" onChange={e=>setTerm(e.target.value)}/></label>
      {term.trim() && query===term && <div className="max-h-60 overflow-y-auto divide-y">
        {matches.error ? <p role="alert">Unable to search templates.</p> : matches.isLoading ? <p>Searching...</p> :
          !matches.data?.templates.length ? <p>No matching templates.</p> :
          matches.data.templates.map(t=>{
            const linked=data.templates.some(l=>l._id===t._id);
            return <div key={t._id} className="flex justify-between gap-4 py-2 text-sm">
              {title(t)}<button disabled={linked||busy} className={link} onClick={()=>save('add',{templateId:t._id})}>{linked?'Linked':'Link template'}</button>
            </div>;
          })}
        {matches.data?.more && <p>Showing 25 templates. Narrow the search for more.</p>}
      </div>}
    </div>}
    <h3 className="border-t pt-4 font-semibold">Equipment models</h3>
    {!data.models.length && <p>No linked models.</p>}
    {data.models.map(m=><div className="flex justify-between gap-3" key={JSON.stringify(m)}>
      {[m.manufacturer,m.model,m.modelNumber || 'All model numbers'].join(' / ')}
      {admin && <button disabled={busy} className={link} onClick={()=>save('remove',m)}>Unlink</button>}
    </div>)}
    {admin && <form className="space-y-3" onSubmit={addModel}>
      <p className="text-sm text-slate-600">Use the equipment manufacturer and model as recorded on the asset. Capitalization and extra spaces are ignored. Leave model number blank to include all variants.</p>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-3 text-sm">
        <label>Equipment manufacturer<input className={input} required maxLength={250} name="manufacturer"/></label>
        <label>Model<input className={input} required maxLength={250} name="model"/></label>
        <label>Model number (optional)<input className={input} maxLength={250} name="modelNumber"/></label>
      </fieldset>
      <button className={primary} disabled={busy}>Link model</button>
    </form>}
  </section>;
}
