import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cents, findingsPath, label, requestId, usd, useLoad, useWorkspace } from './workspace';
import type { Fields, Page, Receipt, Row } from './workspace';
import { Facts } from './FinancialWorkspace';

type Selector={sourceType:string;sourceId?:string;locator?:Record<string,string>};
type Source=Selector & {_id:string;allowedFacts:Fields;currentFacts?:Fields;status:string;reviewRequired:boolean;
  revisionAtRead:string;expectedRevision:number;capturedAt:string;effectiveFrom?:string;effectiveThrough?:string};
type Option={id:string;label:string;sourceId?:string;locator?:Record<string,string>};
const title=(s:Source)=>label(s.sourceType)+' · '+(s.allowedFacts.documentNumber || s.allowedFacts.reference ||
  s.allowedFacts.serviceMonth || s.allowedFacts.issueType || s.allowedFacts.fromMonth || s.sourceId)+
  (s.allowedFacts.amountCents!=null?' · '+usd(Number(s.allowedFacts.amountCents)):'');
const types=['invoice','credit','agreement','amendment','schedule','coverage','reconciliation','asset','workOrder','manual'];

function Picker({pick}:{pick:(s:Selector)=>void}) {
  const {flags}=useWorkspace();
  const [type,set]=useState('invoice');
  const [contract,setContract]=useState('');
  const [value,change]=useState('');
  const [page,next]=useState(1);
  const operational=type==='workOrder'||type==='asset';
  const contracts=useLoad<Option[]>(operational||type==='manual'?'':'/source-options',{});
  const items=useLoad<Option[]>(contract && type!=='reconciliation'?'/source-options':'',{contractId:contract,sourceType:type});
  type Item={_id:string;facilityId:string|{_id:string};ctrlNumber?:string;model?:string;workOrderNumber?:string;status?:string};
  const core=useLoad<{items?:Item[];assets?:Item[];totalPages?:number}>(operational?
    (type==='asset'?'/assets':'/workorders')+'?limit=50&page='+page+'&facilityId='+flags.facilityId:'',undefined,true);
  const options=operational?(core.data?.assets||core.data?.items||[])
    .filter(r=>(typeof r.facilityId==='object'?r.facilityId?._id:r.facilityId)===flags.facilityId)
    .map(r=>({label:[r.ctrlNumber||r.workOrderNumber,r.model,r.status].filter(Boolean).join(' · '),sourceId:r._id,locator:{}})):
    items.data||[];
  function preview() {
    if(type==='manual') pick({sourceType:type,locator:{reference:value.trim()}});
    else if(type==='reconciliation') pick({sourceType:type,sourceId:contract,locator:{serviceMonth:value}});
    else {
      const option=options[Number(value)];
      if(option) pick({sourceType:type,sourceId:option.sourceId,locator:option.locator});
    }
  }
  return <form className="fw-grid" onSubmit={e=>{e.preventDefault();preview();}}>
    <label>Source type<select value={type} onChange={e=>{set(e.target.value);setContract('');change('');next(1);}}>
      {types.map(t=><option value={t} key={t}>{label(t)}</option>)}</select></label>
    {!operational && type!=='manual' && <label>Contract<select required value={contract} onChange={e=>{setContract(e.target.value);change('');}}>
      <option value="">Choose contract</option>{contracts.data?.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>}
    {type==='manual'||type==='reconciliation'?<label>{type==='manual'?'Reference':'Service month'}
      <input required type={type==='manual'?'text':'month'} value={value} onChange={e=>change(e.target.value)}/></label>:
      <label className="fw-wide">Source record<select required value={value} onChange={e=>change(e.target.value)}>
        <option value="">Choose record</option>{options.map((o,i)=><option key={i} value={i}>{o.label}</option>)}</select></label>}
    {operational && <div className="fw-actions"><button type="button" disabled={page===1} onClick={()=>{next(page-1);change('');}}>Previous</button>
      Page {page}<button type="button" disabled={page>=(core.data?.totalPages??Infinity)||!options.length} onClick={()=>{next(page+1);change('');}}>Next</button></div>}
    <p>{items.error||contracts.error||core.error}</p><button className="primary">Preview source</button>
  </form>;
}

export function Sources({row}:{row:Row}) {
  const {call,editor,reload}=useWorkspace();
  const path='/findings/'+row._id+'/sources';
  const {data,error}=useLoad<Source[]>(path);
  const [preview,show]=useState<{source:Selector;snap:Source;id:string}>();
  const [reason,change]=useState('');
  const [busy,setBusy]=useState(false);
  const [problem,set]=useState('');
  async function act(source?:Selector) {
    setBusy(true);set('');
    try {
      if(source) show({source,snap:await call(path+'/preview',source),id:requestId()});
      else if(preview) {
        const {revisionAtRead,expectedRevision}=preview.snap;
        await call(path,{requestId:preview.id,reason,revisionAtRead,expectedRevision,source:preview.source});
        show(undefined);change('');reload();
      }
    } catch(e){set((e as Error).message);}
    finally{setBusy(false);}
  }
  const write=editor && row.state==='open';
  return <><h3>Source snapshots</h3>
    {(problem||error) && <p role="alert">{problem||error}</p>}
    {write && <fieldset disabled={busy}>{preview?<article>
      <b>{title(preview.snap)}</b><Facts fields={preview.snap.allowedFacts}/>
      {preview.snap.reviewRequired && <p className="fw-info">Requires review before pricing.</p>}
      <label>Reason for linking<input value={reason} onChange={e=>change(e.target.value)}/></label>
      <div className="fw-actions"><button onClick={()=>show(undefined)}>Cancel</button>
        <button className="primary" disabled={!reason.trim()} onClick={()=>act()}>Confirm link</button></div>
    </article>:<Picker pick={s=>act(s)}/>}</fieldset>}
    {data?.length===0 && <p>No sources linked.</p>}
    {data?.map((s,i)=>{
      if(s.status==='unavailable')return <article key={i}>Source unavailable</article>;
      const url=s.sourceType==='asset'?'/assets/edit/'+s.sourceId:s.sourceType==='workOrder'?'/workorders/edit/'+s.sourceId:
        s.allowedFacts.contractId?'/contracts/'+s.allowedFacts.contractId:null;
      return <article key={s._id}><div className="fw-bar"><strong>{title(s)}</strong>
        <span className="fw-badge">{label(s.status)}{s.reviewRequired?' · Review required':''}</span></div>
        <small>Captured {new Date(s.capturedAt).toLocaleString()} · {s.effectiveFrom} {s.effectiveThrough}</small>
        <details><summary>Captured facts</summary><Facts fields={s.allowedFacts}/></details>
        {s.currentFacts && <><h4>Current facts</h4><Facts fields={s.currentFacts}/>
          {write && <button disabled={busy} onClick={()=>act({sourceType:s.sourceType,sourceId:s.sourceId,locator:s.locator})}>Preview replacement</button>}</>}
        {url && <Link to={url}>Open linked record ↗</Link>}</article>;
    })}</>;
}

type Slice={amount:string;month:string;explanation:string;source:string};
type Preview={previewId:string;confirmable:boolean;totalCents:number;slices:{status:string;amountCents:number|null;month?:string}[];
  residuals:{unpromotedCents:number|null}[]};
const blank=()=>({amount:'',month:'',explanation:'',source:''});
export function Promote({row,parent}:{row:Row;parent:string}) {
  const {call,open}=useWorkspace();
  const sources=useLoad<Source[]>('/findings/'+row._id+'/sources');
  const investigation=useLoad<Row>(parent?'/investigations/'+parent:'');
  const vendor=row.direction==='vendor';
  const vendors=useLoad<{_id:string;name:string}[]>(vendor?'/vendors':'',undefined,true);
  const [vendorId,setVendor]=useState('');
  const [reason,setReason]=useState('');
  const [lines,setLines]=useState<Slice[]>([blank()]);
  const [other,choose]=useState('');
  const siblings=useLoad<Page>(parent?findingsPath(parent)+'?limit=100':'');
  const support=useLoad<Source[]>(other?'/findings/'+other+'/sources':'');
  const [supportId,select]=useState('');
  const [review,setReview]=useState<{preview:Preview;proposal:unknown;id:string}>();
  const [problem,set]=useState('');
  const [busy,setBusy]=useState(false);
  const available=sources.data?.filter(s=>s.status==='current' &&
    (s.sourceType==='manual'||(!s.reviewRequired && (s.sourceType==='workOrder'||(!vendor && ['invoice','schedule'].includes(s.sourceType))))))||[];
  function update(i:number,patch:Partial<Slice>) {
    setLines(lines.map((line,j)=>i===j?{...line,...patch}:line));
  }
  async function submit() {
    setBusy(true);set('');
    try {
      if(review) {
        const receipt=await call<Receipt>('/promotions',{requestId:review.id,proposal:review.proposal,previewId:review.preview.previewId});
        open(vendor?'VR':'CA',receipt.id);
      }else{
        const related=siblings.data?.rows.find(s=>s._id===other);
        const proposal={investigationId:parent,parentRevision:investigation.data?.revision,side:row.direction,
          ...(vendor?{vendorId}:{}),reason,lines:lines.map(l=>{
            const type=available.find(s=>s._id===l.source)?.sourceType;
            return {origin:{findingId:row._id,findingRevision:row.revision,snapshotId:l.source},
              support:related && supportId?[{findingId:other,findingRevision:related.revision,snapshotId:supportId}]:[],
              amountCents:type==='manual'?null:cents(l.amount),explanation:l.explanation,...(type==='schedule'?{month:l.month}:{})};
          })};
        setReview({proposal,preview:await call('/promotions/preview',proposal),id:requestId()});
      }
    } catch(e){set((e as Error).message);}finally{setBusy(false);}
  }
  if(!parent || !investigation.data)return <p>{investigation.error||'Open this finding from its parent investigation.'}</p>;
  if(row.direction==='unknown'||row.state!=='open')return <p>Promotion requires an open finding classified as customer or vendor.</p>;
  return <><h3>{vendor?'Vendor recovery':'Customer adjustment'} · Preliminary</h3>
    <p>{sources.error||vendors.error||support.error||siblings.error||'Only confirmed eligible portions contribute to preliminary amounts.'}</p>
    {problem && <p role="alert">{problem}</p>}
    {review?<article><h3>{usd(review.preview.totalCents)} eligible</h3>
      {review.preview.slices.map((s,i)=><p key={i}>{s.month||'Line '+(i+1)} · {usd(s.amountCents)} · {label(s.status)}</p>)}
      {review.preview.residuals.map((r,i)=><b key={i}>Unpromoted balance · {usd(r.unpromotedCents)}</b>)}
      <div className="fw-actions"><button disabled={busy} onClick={()=>setReview(undefined)}>Back to proposal</button>
        <button className="primary" disabled={busy||!review.preview.confirmable} onClick={submit}>Confirm preliminary case</button></div>
    </article>:!available.length?<p>Link a current charge, work order or manual reference in Sources first.</p>:
    <form onSubmit={e=>{e.preventDefault();void submit();}}>
      <fieldset disabled={busy}>
      {vendor && <label>Vendor<select required value={vendorId} onChange={e=>setVendor(e.target.value)}>
        <option value="">Select vendor</option>{vendors.data?.map(v=><option key={v._id} value={v._id}>{v.name}</option>)}</select></label>}
      <label>Case reason<input required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
      {lines.map((l,i)=>{
        const type=available.find(s=>s._id===l.source)?.sourceType;
        return <article key={i} className="fw-grid">
          <label>Line {i+1} source<select required value={l.source} onChange={e=>update(i,{source:e.target.value})}>
            <option value="">Select linked source</option>{available.map(s=><option key={s._id} value={s._id}>{title(s)}</option>)}</select></label>
          {type==='schedule' && <label>Service month<input required type="month" value={l.month} onChange={e=>update(i,{month:e.target.value})}/></label>}
          {type!=='manual' && <label>Amount (USD)<input required value={l.amount} onChange={e=>update(i,{amount:e.target.value})}/></label>}
          <label>Covered portion<input required maxLength={200} value={l.explanation} onChange={e=>update(i,{explanation:e.target.value})}/></label>
          {lines.length>1 && <button type="button" onClick={()=>setLines(lines.filter((_,j)=>i!==j))}>Remove line</button>}</article>;
      })}
      <button type="button" onClick={()=>setLines([...lines,blank()])}>Add line</button>
      <label>Supporting finding for all lines<select value={other} onChange={e=>{choose(e.target.value);select('');}}>
        <option value="">None</option>{siblings.data?.rows.filter(f=>f._id!==row._id && f.state==='open')
          .map(f=><option key={f._id} value={f._id}>{f.number}</option>)}</select></label>
      {other && <label>Supporting source<select value={supportId} required onChange={e=>select(e.target.value)}>
        <option value="">Select source</option>{support.data?.filter(s=>s.status==='current').map(s=><option key={s._id} value={s._id}>{title(s)}</option>)}</select></label>}
      <button className="primary">Preview promotion</button>
      </fieldset>
    </form>}</>;
}
