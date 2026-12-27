import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Plus, RefreshCw, Search } from 'lucide-react';
import { useFinancialAccess } from '@/hooks/useFinancialAccess';
import { useFacility } from '@/context/FacilityContext';
import { useUser } from '@/context/UserContext';
import { client, Context, endpoint, findingsPath, label, names, usd, useLoad, useWorkspace } from './workspace';
import type { Edit, Fields, Flags, Kind, Note, Page, Row } from './workspace';
import { Editor, DraftList } from './Editor';
import { Sources, Promote } from './Sources';
import { Disposition } from './Disposition';
import './workspace.css';

export default function FinancialWorkspace() {
  const { actorId,facilityId,canRead,canEdit } = useFinancialAccess();
  const { user } = useUser();
  const { availableFacilities } = useFacility();
  if (!actorId || !facilityId || !canRead || !user || user.role==='qa')
    return <p role="status">Select an authorized facility to view this workspace.</p>;
  const site = availableFacilities.find(f=>f._id===facilityId)?.name ?? 'Selected facility';
  return <Session key={[actorId,facilityId,user.role,canEdit].join('/')} actor={actorId} site={site}
    facility={facilityId} editor={canEdit && user.role==='admin'}/>;
}

function Session({actor,site,facility,editor}:{actor:string;site:string;facility:string;editor:boolean}) {
  const [blocked,block] = useState(false);
  const [refresh,tick] = useState(0);
  const [record,select] = useState<{kind:Kind;id:string}>();
  const [parent,setParent] = useState('');
  const [edit,setEdit] = useState<Edit>();
  const [drafts,showDrafts] = useState(false);
  const call = useMemo(()=>client(facility,()=>block(true)),[facility]);
  const reload = ()=>tick(v=>v+1);
  function open(kind:Kind,id:string) {
    if (kind==='FI') setParent(id);
    else if (drafts) setParent(edit?.parentId || '');
    select({kind,id}); showDrafts(false);
  }
  const register = ()=>{select(undefined);setParent('');showDrafts(false);};
  const initial = {actor,facilityId:facility,writes:false,drafts:false,journal:false,cases:false,promotions:false};
  if (blocked) return <p role="alert">Access changed. Reopen the workspace to verify your permissions.</p>;
  return <Context.Provider value={{call,flags:initial,editor,refresh,reload,edit:setEdit,open,register}}>
    <Gate site={site}>
      <header className="fw-top"><div><small>{site} / Financial workspace</small>
        <h1>{drafts?'Private drafts':'Investigations'}</h1></div>
        <div className="fw-actions">
          <button onClick={reload}><RefreshCw size={15}/>Refresh</button>
          <DraftButton active={drafts} toggle={()=>showDrafts(!drafts)}/>
        </div>
      </header>
      {drafts ? <DraftList/> : record ? <Detail key={record.kind+record.id} {...record} parent={parent}/> : <Register/>}
      {edit && <Editor initial={edit} close={()=>setEdit(undefined)}/>}
    </Gate>
  </Context.Provider>;
}

function Gate({children,site}:{children:React.ReactNode;site:string}) {
  const ctx = useWorkspace();
  const {data,error} = useLoad<Flags>('/workspace');
  if (!data || data.actor!==ctx.flags.actor || data.facilityId!==ctx.flags.facilityId)
    return <p role="status">{error || 'Verifying access for '+site+'…'} {error && <button onClick={ctx.reload}>Retry</button>}</p>;
  const editor = ctx.editor && data.writes;
  return <Context.Provider value={{...ctx,editor,flags:data}}>
    <section className="fw">{!editor && <div className="fw-info">Read-only access</div>}{children}</section>
  </Context.Provider>;
}

function DraftButton({active,toggle}:{active:boolean;toggle:()=>void}) {
  const {editor,flags}=useWorkspace();
  return editor && flags.drafts ? <button onClick={toggle}><LockKeyhole size={15}/>{active?'Back to workspace':'Private drafts'}</button>:null;
}

function Register() {
  const {editor,edit} = useWorkspace();
  const [search,setSearch]=useState('');
  return <section className="fw-panel">
    <div className="fw-bar"><div className="fw-search"><Search size={17}/><input aria-label="Search investigations"
      placeholder="Search by number or title" maxLength={100} value={search} onChange={e=>setSearch(e.target.value)}/></div>
      {editor && <button className="primary" onClick={()=>edit({kind:'FI',intent:'create',fields:{}})}><Plus size={16}/>New investigation</button>}
    </div>
    <Rows key={search} kind="FI" search={search}/>
  </section>;
}

function Rows({kind,parent,search}:{kind:Kind;parent?:string;search?:string}) {
  const {open} = useWorkspace();
  const [pages,set]=useState<string[]>([]);
  const after=pages[pages.length-1];
  const params=new URLSearchParams();
  if (parent && kind!=='FIF') params.set('investigationId',parent);
  if (kind==='CA'||kind==='VR') params.set('side',kind==='CA'?'customer':'vendor');
  if (after) params.set('after',after);
  const listPath=kind==='FIF' && parent?findingsPath(parent):endpoint(kind);
  const {data,error}=useLoad<Page>(kind==='FI'?'/register':listPath+(params.toString()?'?'+params:''),
    kind==='FI'?{search,after}:undefined);
  if (!data) return <p role="status">{error || 'Loading records…'}</p>;
  return <><div className="fw-bar"><h3>{kind==='VR'?'Vendor recoveries':names[kind]+'s'} <span className="fw-count">{data.total}</span></h3></div>
    {!data.rows.length && <p className="fw-empty">{search?'No matching records.':'No records yet.'}</p>}
    {data.rows.map(row=><button className="fw-row" key={row._id} onClick={()=>open(kind,row._id)}>
      <span className="fw-id">{row.number}</span>
      <strong>{row.title || (row.direction ? label(row.direction)+' · '+row.discoveryDate : names[kind])}</strong>
      <span>{row.priority || row.confidence}</span><span className="fw-badge">{label(row.status||row.state||'')}</span>
      <span>{row.reviewOn?'Review '+row.reviewOn:''}</span><ArrowRight size={16}/>
    </button>)}
    <div className="fw-actions">{after && <button onClick={()=>set(pages.slice(0,-1))}>Previous</button>}
      {data.rows.length>0 && pages.length*50+data.rows.length<data.total &&
        <button onClick={()=>set([...pages,data.rows[data.rows.length-1]._id])}>Next</button>}</div>
  </>;
}

type Line = {_id:string;component:string;amountCents:number|null;eligibility:string;explanation:string;
  citationCount:number;serviceFrom?:string;serviceThrough?:string;origin?:{id:string;number:string;revision:number}};
type DetailRow = Row & {description?:string;lines?:Line[]};

function CitedSnapshot({path}:{path:string}) {
  const {data,error}=useLoad<{sourceType:string;capturedAt:string;status:string;allowedFacts:Fields;
    effectiveFrom?:string;effectiveThrough?:string;currentFacts?:Fields}>(path);
  if(!data) return <p role="status">{error || 'Checking source access…'}</p>;
  return <section aria-label="Cited source snapshot" className="fw-evidence">
    <div className="fw-bar"><h3>{label(data.sourceType)} · Captured facts</h3>
      <span className="fw-badge">{label(data.status)}</span></div>
    <p>Captured {new Date(data.capturedAt).toLocaleString()}</p>
    {data.effectiveFrom && <p>Service period · {data.effectiveFrom} – {data.effectiveThrough || 'Open'}</p>}
    <Facts fields={data.allowedFacts}/>
    {data.currentFacts && <><h3>Current facts</h3><Facts fields={data.currentFacts}/></>}
  </section>;
}

function CaseLine({line,index,path,focus,visit}:{line:Line;index:number;path:string;focus:boolean;visit:()=>void}) {
  const [show,toggle]=useState(false);
  const button=useRef<HTMLButtonElement>(null);
  useEffect(()=>{if(focus) button.current?.focus();},[focus]);
  return <article><b>Line {index+1} · {label(line.component)} · {usd(line.amountCents)}</b>
    <p>{line.explanation}</p>
    <small>{[line.serviceFrom,line.serviceThrough,label(line.eligibility),
      line.citationCount+(line.citationCount===1?' citation':' citations')].filter(Boolean).join(' · ')}</small>
    {line.origin ? <>
      <div className="fw-actions">
        <button ref={button} onClick={visit}>Open finding {line.origin.number}</button>
        <button aria-expanded={show} onClick={()=>toggle(!show)}>{show?'Hide source snapshot':'View source snapshot'}</button>
      </div>
      <small>Originating finding at revision {line.origin.revision}</small>
      {show && <CitedSnapshot path={path+'/lines/'+line._id+'/snapshot'}/>}
    </>:<small>Origin unavailable</small>}
  </article>;
}
function Detail({kind,id,parent:origin}:{kind:Kind;id:string;parent:string}) {
  const {register,open,editor,flags,edit}=useWorkspace();
  const [tab,choose]=useState('Overview');
  const [visiting,visit]=useState<Line>();
  const [returnLine,focus]=useState('');
  const path=endpoint(kind)+'/'+id;
  const {data:row,error}=useLoad<DetailRow & {investigationId?:string}>(path);
  const parent=row?.investigationId || origin;
  const summary=useLoad<{customerCents:number;vendorCents:number;unresolvedLines:number}>(
    parent && flags.cases ? '/investigations/'+parent+'/preliminary':'');
  const back = kind!=='FI' && parent;
  const tabs=['Overview',...(kind==='FI'?['Findings',...(flags.cases?['Cases']:[])]:[]),
    ...(kind==='FIF'?['Sources',...(editor && flags.promotions && flags.cases?['Promote']:[])]:[]),
    ...(flags.journal?['Journal']:[]),'History'];
  const nav=<button onClick={()=>back?open('FI',parent):register()}><ArrowLeft size={15}/>{back?'Parent investigation':'Register'}</button>;
  if (!row) return <>{nav}<p role="status">{error||'Loading…'}</p></>;
  if (visiting?.origin && row.lines?.some(l=>l._id===visiting._id && l.origin?.id===visiting.origin?.id)) {
    return <><button onClick={()=>{focus(visiting._id);visit(undefined);}}>
      <ArrowLeft size={15}/>Back to {row.number}</button>
      <Detail key={visiting.origin.id} kind="FIF" id={visiting.origin.id} parent={parent}/></>;
  }
  const fields = Object.fromEntries(Object.entries(row).filter(([k,v])=>
    !['_id','number','investigationId','revision','journalSequence'].includes(k) &&
    (typeof v==='string'||typeof v==='number'))) as Fields;
  return <>{nav}
    <div className="fw-summary"><div><small>{row.number} · Revision {row.revision}</small>
      <h2>{row.title||names[kind]}</h2><span className="fw-badge">{label(row.status||row.state||'')}</span></div>
      {summary.data ? <><div><small>Customer adjustments</small><strong>{usd(summary.data.customerCents)}</strong></div>
        <div><small>Vendor recoveries</small><strong>{usd(summary.data.vendorCents)}</strong></div>
        <div><small>Unpriced lines</small><strong>{summary.data.unresolvedLines}</strong></div></> : <span>{summary.error}</span>}
      <small className="fw-wide">Preliminary amounts only · No accounting entries</small>
    </div>
    <nav className="fw-tabs" aria-label="Record sections">{tabs.map(name=><button key={name}
      aria-pressed={name===tab} onClick={()=>choose(name)}>{name}</button>)}</nav>
    <section className="fw-panel" key={tab}>
      {tab==='Overview' && <>
        <div className="fw-bar"><h3>Record details</h3>
          {editor && (kind==='FI'||kind==='FIF') && <button onClick={()=>edit({kind,intent:'revise',subjectId:id,
            baseRevision:row.revision,fields})}>Revise record</button>}</div>
        <Facts fields={fields}/>
        {kind==='FIF' && row.estimateCents==null && <p>Estimate · Unpriced</p>}
        {(kind==='FI'||kind==='FIF') && <Disposition key={row.revision} row={row} kind={kind} parent={parent}/>}
        {row.lines?.map((line,index)=><CaseLine key={line._id} line={line} index={index} path={path}
          focus={returnLine===line._id} visit={()=>visit(line)}/> )}
      </>}
      {tab==='Findings' && <>{editor && row.status!=='explained' && <button className="primary"
        onClick={()=>edit({kind:'FIF',intent:'create',parentId:id,baseRevision:row.revision,fields:{}})}>Add finding</button>}
        <Rows kind="FIF" parent={id}/></>}
      {tab==='Cases' && <><Rows kind="CA" parent={id}/><Rows kind="VR" parent={id}/></>}
      {tab==='Journal' && <Journal row={row} kind={kind}/>}
      {tab==='History' && <History path={path}/>}
      {tab==='Sources' && <Sources row={row}/>}
      {tab==='Promote' && <Promote row={row} parent={parent}/>}
    </section></>;
}

export function Facts({fields}:{fields:Fields}) {
  return <dl className="fw-grid">{Object.entries(fields).filter(([k,v])=>k!=='_id' && k!=='revision' && typeof v!=='object' && v!==undefined)
    .map(([key,value])=><div key={key}><dt>{label(key.replace(/Cents$/,''))}</dt>
      <dd>{key.endsWith('Cents')?usd(Number(value)):String(value)}</dd></div>)}</dl>;
}

function Journal({row,kind}:{row:Row;kind:Kind}) {
  const {editor,edit}=useWorkspace();
  const {data,error}=useLoad<Note[]>('/subjects/'+kind+'/'+row._id+'/journal');
  const start=(note?:Note)=>edit({kind,intent:'journal',subjectId:row._id,baseRevision:row.revision,
    fields:note?{category:note.category,note:note.note,activityDate:note.activityDate,correctsId:note._id}:{}});
  return <><div className="fw-bar"><h3>Activity journal</h3>{editor && <button className="primary" onClick={()=>start()}>Add note</button>}</div>
    {!data?.length && <p>{error || (data?'No activity recorded.':'Loading…')}</p>}
    {data?.map(item=>{
      const corrected=data.some(n=>n.correctsId===item._id);
      return <article key={item._id}><b>{item.activityDate} · {item.category}</b>
        {corrected && <span className="fw-badge">Corrected</span>}
        <p>{item.note}</p>{item.correctionReason && <p>Correction · {item.correctionReason}</p>}
        <small>Entered {new Date(item.recordedAt).toLocaleString()} by {item.createdBy}</small>
        {editor && !corrected && <button onClick={()=>start(item)}>Correct note</button>}</article>;
    })}</>;
}

function History({path}:{path:string}) {
  const {data,error}=useLoad<{command:string;recordedAt:string;resultingRevision:number;createdBy:string;reason?:string;publishedFacts?:Fields}[]>(path+'/history');
  return <><h3>Revision history</h3>{!data && <p>{error || 'Loading…'}</p>}
    {data?.slice().reverse().map(e=><article key={e.resultingRevision}>
      <b>Revision {e.resultingRevision} · {e.command}</b><p>{e.reason}</p>
      <small>{new Date(e.recordedAt).toLocaleString()} · {e.createdBy}</small>
      {e.publishedFacts && <details><summary>Recorded values</summary><Facts fields={e.publishedFacts}/></details>}</article>)}</>;
}
