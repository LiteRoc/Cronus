import { useState } from 'react';
import { endpoint, findingsPath, label, requestId, useLoad, useWorkspace } from './workspace';
import type { Kind, Page, Row } from './workspace';

type Edge = {findingId:string;relationship:string};
export function Disposition({row,kind,parent}:{row:Row & {relatedFindingEdges?:Edge[]};kind:Kind;parent:string}) {
  const {editor,call,reload,open}=useWorkspace();
  const finding=kind==='FIF';
  const {data,error}=useLoad<Page>(finding && parent?findingsPath(parent)+'?limit=100':'');
  const [related,choose]=useState('');
  const [relation,setRelation]=useState('explains');
  const [reason,setReason]=useState('');
  const [problem,set]=useState('');
  const [busy,lock]=useState(false);
  const current=row.status||row.state;
  const [next,change]=useState(current);
  const [edges,setEdges]=useState(row.relatedFindingEdges||[]);
  const options=finding?(current==='open'?['open','explained','legitimateExpense','operationalCorrection']:[current,'open']):
    current==='explained'?['explained','investigating']:['investigating','review','explained'];
  const modified=JSON.stringify(edges)!==JSON.stringify(row.relatedFindingEdges||[]);
  async function update(){
    lock(true);set('');
    try{
      const fields={...(current!==next?{[finding?'state':'status']:next}:{}),...(modified?{relatedFindingEdges:edges}:{})};
      await call(endpoint(kind)+'/'+row._id+'/revisions',{requestId:requestId(),expectedRevision:row.revision,fields,reason});
      reload();
    }catch(e){set((e as Error).message);}finally{lock(false);}
  }
  return <article><h3>{finding?'Resolution and related findings':'Investigation status'}</h3>
    {edges.map(edge=><div className="fw-actions" key={edge.findingId}>
      {label(edge.relationship)} <button onClick={()=>open('FIF',edge.findingId)}>
        {data?.rows.find(f=>f._id===edge.findingId)?.number||'Open related finding'}</button>
      {editor && <button onClick={()=>setEdges(edges.filter(e=>e!==edge))}>Remove link</button>}
    </div>)}
    {editor && <fieldset disabled={busy}>
      <label>Change status<select value={next} onChange={e=>change(e.target.value)}>
        {options.map(s=>s && <option key={s} value={s}>{label(s)}</option>)}</select></label>
      {finding && current==='open' && <div className="fw-actions">
        <label>Relationship<select value={relation} onChange={e=>setRelation(e.target.value)}>
          {['explains','overlaps','duplicate'].map(v=><option key={v} value={v}>{label(v)}</option>)}</select></label>
        <label>Related finding<select value={related} onChange={e=>choose(e.target.value)}>
          <option value="">Choose finding</option>
          {data?.rows.filter(f=>f._id!==row._id && !edges.some(edge=>edge.findingId===f._id))
            .map(f=><option key={f._id} value={f._id}>{f.number} · {f.direction}</option>)}
        </select></label>
        <button disabled={!related} onClick={()=>{setEdges([...edges,{findingId:related,relationship:relation}]);choose('');}}>Add link</button>
      </div>}
      {(modified||current!==next) && <><label>Decision reason<textarea value={reason} maxLength={500} onChange={e=>setReason(e.target.value)}/></label>
        <button className="primary" disabled={!reason.trim()} onClick={update}>Record change</button></>}
      {(problem||error) && <p role="alert">{problem||error}</p>}
    </fieldset>}
  </article>;
}
