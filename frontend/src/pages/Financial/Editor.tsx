import { useEffect, useRef, useState } from 'react';
import { LockKeyhole, X } from 'lucide-react';
import { cents, endpoint, label, names, requestId, useLoad, useWorkspace } from './workspace';
import type { Edit, Fields, Receipt } from './workspace';

const choices:Record<string,string[]>={
  priority:['normal','low','high','critical'],direction:['unknown','customer','vendor'],
  confidence:['undetermined','possible','probable','confirmed','unlikely'],
};
const namesFor=(draft:Edit)=>draft.intent==='journal'?['activityDate','category','note']:
  draft.kind==='FI'?['title','category','priority','description','reviewFrom','reviewThrough','nextAction','reviewOn']:
    ['discoveryDate','sourceKind','direction','confidence','estimateCents','explanation','calculation','justification','cause','prevention','reviewOn'];
const required=['title','category','activityDate','note','discoveryDate','sourceKind','explanation'];
const long=['description','note','explanation','calculation','justification','cause','prevention'];
const dates=['discoveryDate','activityDate','reviewFrom','reviewThrough','reviewOn'];
const strings=(d:Edit)=>Object.fromEntries(namesFor(d).map(key=>{
  const value=d.fields[key];
  return [key,key==='estimateCents' && typeof value==='number' ? (value/100).toFixed(2) : String(value??choices[key]?.[0]??'')];
})) as Record<string,string>;

export function DraftList() {
  const {call,edit}=useWorkspace();
  const {data,error}=useLoad<Edit[]>('/drafts');
  const [problem,set]=useState('');
  async function resume(id:string) {
    try { edit(await call<Edit>('/drafts/'+id)); } catch(e){set((e as Error).message);}
  }
  return <section className="fw-panel"><h3>Only you can see these drafts</h3>
    <p>{problem || error || (!data?'Loading…':data.length?'Select a saved version to continue.':'No unfinished drafts.')}</p>
    {data?.map(d=><button key={d.draftId} className="fw-row" onClick={()=>resume(d.draftId!)}>
      <strong>{names[d.kind]}</strong><span>{label(d.intent)} · Version {d.draftRevision}</span>
      <span>{new Date(d.savedAt!).toLocaleString()}</span><b>Resume</b></button>)}</section>;
}

export function Editor({initial,close}:{initial:Edit;close:()=>void}) {
  const {flags,call,reload,open}=useWorkspace();
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState(initial);
  const [fields,setFields]=useState(()=>strings(initial));
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false);
  const [dirty,setDirty]=useState(false);
  const [error,setError]=useState('');
  const [auto,setAuto]=useState(false);
  const [version,setVersion]=useState('');
  const [compare,setCompare]=useState<Fields>();
  const retry=useRef(new Map<string,string>());
  const {kind,intent,parentId,subjectId,draftId,draftRevision,baseRevision}=draft;
  const correcting=intent==='revise'||!!draft.fields.correctsId;
  useEffect(()=>{const el=dialog.current!;el.showModal?.();return ()=>el.close?.();},[]);
  function key(body:unknown) {
    const signature=JSON.stringify(body);
    if (!retry.current.has(signature)) retry.current.set(signature,requestId());
    return retry.current.get(signature)!;
  }
  function values() {
    const result:Fields={};
    for (const [name,value] of Object.entries(fields)) {
      if (name==='estimateCents') result[name]=cents(value);
      else if (value.trim()) result[name]=value.trim();
      else if (intent==='revise' && !required.includes(name)) result[name]=null;
    }
    if (draft.fields.correctsId) result.correctsId=draft.fields.correctsId;
    return result;
  }
  async function save(base=baseRevision) {
    const body = draftId ? {expectedDraftRevision:draftRevision,baseRevision:base,fields:values()} :
      {kind,intent,parentId,subjectId,baseRevision:base,fields:values()};
    const receipt=await call<{draftId:string;draftRevision:number}>(draftId?'/drafts/'+draftId:'/drafts',
      {...body,requestId:key(body)},draftId?'put':'post');
    const next={...draft,...receipt,baseRevision:base,fields:body.fields,stale:draft.stale && base!==draft.currentRevision};
    setDraft(next);setDirty(false);
    return next;
  }
  async function run(action:()=>Promise<unknown>) {
    setBusy(true);setError('');
    try {await action();} catch(e){setAuto(false);setError((e as Error).message);}
    finally {setBusy(false);}
  }
  useEffect(()=>{
    if (!dirty || !auto || busy) return;
    const timer=setTimeout(()=>void run(()=>save()),1800);
    return ()=>clearTimeout(timer);
  });
  async function publish() {
    let result:Receipt;
    const details=correcting?{reason:reason.trim()}:{};
    if (flags.drafts) {
      const saved=dirty||!draftId ? await save() : draft;
      const body={expectedDraftRevision:saved.draftRevision,...details};
      result=await call('/drafts/'+saved.draftId+'/publish',{...body,requestId:key(['publish',body])});
    } else {
      const path=intent==='journal'?'/subjects/'+kind+'/'+subjectId+'/journal':
        intent==='revise'?endpoint(kind)+'/'+subjectId+'/revisions':parentId?'/investigations/'+parentId+'/findings':'/investigations';
      const body={fields:values(),...details,...(intent==='create'?{parentRevision:baseRevision}:{expectedRevision:baseRevision})};
      result=await call(path,{...body,requestId:key(body)});
    }
    close();open(kind,result.id);reload();
  }
  async function review() {
    const target=parentId?'/investigations/'+parentId:endpoint(kind)+'/'+subjectId;
    const live=await call<Fields>(target);
    setCompare(live);setDraft({...draft,stale:live.revision!==baseRevision,currentRevision:Number(live.revision)});
  }
  function cancel(){
    if(!busy && (!dirty || window.confirm('Discard changes since the last save?'))) {close();if(draftId)reload();}
  }
  return <dialog ref={dialog} className="fw-dialog" onCancel={e=>{e.preventDefault();cancel();}}>
    <form autoComplete="off" onSubmit={e=>{e.preventDefault();void run(publish);}}>
      <div className="fw-bar"><div><small>{names[kind]} · {draftId?'Private version '+draftRevision:'New entry'}</small>
        <h2>{intent==='journal'?(correcting?'Correct note':'Add journal note'):intent==='create'?'New '+names[kind].toLowerCase():'Revise record'}</h2></div>
        <button type="button" aria-label="Close editor" onClick={cancel}><X size={18}/></button></div>
      {error && <p role="alert">{error}</p>}
      {draft.stale && <p role="alert">The underlying record changed. Compare the current version before publishing.</p>}
      {(parentId||subjectId) && <button type="button" disabled={busy} onClick={()=>run(review)}>Compare current record</button>}
      {compare && <article><strong>Current revision {compare.revision}</strong>
        {Object.entries(compare).filter(([,v])=>typeof v==='string'||typeof v==='number').map(([k,v])=><p key={k}>{label(k)} · {v}</p>)}
        {draft.stale && <button type="button" disabled={busy} onClick={()=>run(async()=>{
          if (flags.drafts) await save(draft.currentRevision);
          else setDraft({...draft,stale:false,baseRevision:draft.currentRevision});
          setCompare(undefined);
        })}>Use reviewed revision as base</button>}</article>}
      <fieldset className="fw-grid" disabled={busy}>
        {namesFor(draft).map(name=>{
          const props={value:fields[name],required:required.includes(name),
            onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>)=>{
              setFields({...fields,[name]:e.target.value});setDirty(true);
            }};
          return <label key={name} className={long.includes(name)?'fw-wide':''}>
            {name==='estimateCents'?'Estimated amount (USD)':label(name)}
            {choices[name]?<select {...props}>{choices[name].map(s=><option key={s} value={s}>{label(s)}</option>)}</select>:
              long.includes(name)?<textarea {...props} rows={3}/>:<input {...props} type={dates.includes(name)?'date':'text'}
                placeholder={name==='estimateCents'?'Blank means unknown':undefined}/>}</label>;
        })}
        {correcting && <label className="fw-wide">Reason for change<input required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>}
      </fieldset>
      {draftRevision && draftRevision>1 && <div className="fw-actions"><label>Saved version<input type="number" min="1" max={draftRevision}
        value={version} onChange={e=>setVersion(e.target.value)}/></label>
        <button type="button" disabled={!version||busy} onClick={()=>run(async()=>{
          const previous=await call<Edit>('/drafts/'+draftId+'/revisions/'+Number(version));
          setFields(strings(previous));setDirty(true);
        })}>Restore to editor</button></div>}
      <footer className="fw-actions">
        {flags.drafts && <><label className="fw-check"><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/>Autosave privately</label>
          <button disabled={busy} type="button" onClick={()=>run(()=>save())}><LockKeyhole size={14}/>Save private draft</button></>}
        <button className="primary" disabled={busy||draft.stale} type="submit">{busy?'Saving…':'Publish'}</button>
      </footer>
      {draftId && <small role="status">{dirty?'Unsaved changes':'Private version '+draftRevision+' saved'}</small>}
    </form>
  </dialog>;
}
