import { useState, type FormEvent } from 'react';
import useSWR from 'swr';
import api from '@/services/apiClient';
import { useFacility } from '@/context/FacilityContext';
import { useUser } from '@/context/UserContext';
import { input, link, primary, problem, useCompanies } from '@/pages/PartsDirectory';

type Props = {workId:string;usageId:string;quantity:number;revision:number; refresh:()=>Promise<unknown>};
type EventRow = {treatment:string;at:string;evidence:string;total:number|null;revision:number;actor:string;
  purchase?:{supplierName:string;reference:string;unitCents:number;shippingCents:number;taxCents:number}};
const usd=(n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
const choices:Record<string,string>={
  purchase:'Sigma purchase',hospital:'Hospital supplied / no Sigma expense',
  vendor:'Vendor covered / no separate charge',unknown:'Reopen as unresolved'
};
const cents=(value:string)=>/^\d+(\.\d{1,2})?$/.test(value)?Math.round(Number(value)*100):NaN;

function Editor({workId,usageId,quantity,revision,refresh,facility,actor,close}:Props & {
  facility:string; actor:string; close:()=>void
}) {
  const path='/workorders/'+workId+'/part-usages/'+usageId+'/expense';
  const headers={'x-facility-id':facility};
  const {data,error}=useSWR(['part-expense',path,revision,facility,actor],async()=>
    (await api.get<EventRow[]>(path,{headers})).data,{shouldRetryOnError:false});
  const suppliers=useCompanies('suppliers');
  const [choice,setChoice]=useState('');
  const [unit,setUnit]=useState('');
  const [shipping,setShipping]=useState('');
  const [tax,setTax]=useState('');
  const [busy,setBusy]=useState(false);
  const [failure,setFailure]=useState('');
  const purchase=choice==='purchase';
  const total=cents(unit)*quantity+cents(shipping)+cents(tax);
  const valid=choice && (!purchase || (Number.isSafeInteger(total) && cents(unit)>0));

  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!valid || busy || !data || error)return;
    const form=new FormData(event.currentTarget);
    const payload={revision,treatment:choice,evidence:form.get('evidence'),
      ...(purchase ? {supplierId:form.get('supplier'),reference:form.get('reference'),
        unitCents:cents(unit),shippingCents:cents(shipping),taxCents:cents(tax)}:{})};
    setBusy(true);setFailure('');
    try {
      await api.post(path,payload,{headers});
      await refresh();
      close();
    } catch(e){setFailure(problem(e));}
    finally{setBusy(false);}
  }
  return <form onSubmit={save} className="mt-3 space-y-3 rounded border bg-white p-4 text-sm">
    <h4 className="font-semibold">Reconcile part expense</h4>
    {error && <p role="alert">Unable to load expense history. Reload the work order.</p>}
    {data && data.length>0 && <details>
      <summary className="cursor-pointer">Expense history ({data.length})</summary>
      {data.slice().reverse().map(row=><div key={row.revision} className="border-b py-2">
        <strong>{choices[row.treatment]} / {row.total==null?'Unresolved':usd(row.total)}</strong>
        {row.purchase && <p>{row.purchase.supplierName} / {row.purchase.reference} / Unit {usd(row.purchase.unitCents/100)},
          shipping {usd(row.purchase.shippingCents/100)}, tax {usd(row.purchase.taxCents/100)}</p>}
        <p>{row.evidence}</p><p className="text-xs text-slate-600">{new Date(row.at).toLocaleString()} / User {row.actor}</p>
      </div>)}
    </details>}
    <fieldset disabled={busy || !data || !!error} className="space-y-3">
      <label className="block">Expense treatment<select className={input} required value={choice} onChange={e=>setChoice(e.target.value)}>
        <option value="">Choose treatment</option>
        {Object.entries(choices).map(([k,label])=><option key={k} value={k}>{label}</option>)}
      </select></label>
      {purchase && <>
        <label className="block">Supplier<select name="supplier" required className={input}>
          <option value="">Choose supplier</option>
          {suppliers.data?.map(s=><option key={s._id} value={s._id}>{s.name}{s.status==='Inactive'?' (inactive)':''}</option>)}
        </select></label>
        {suppliers.error && <p role="alert">Supplier list unavailable.</p>}
        <label className="block">Invoice or PO reference<input className={input} required name="reference" maxLength={200}/></label>
        <p>USD for {quantity} used. Allocate shipping and tax to this line only. Enter 0 for confirmed no charge.</p>
        <div className="grid gap-2 md:grid-cols-3">
          <label>Unit price<input className={input} required type="number" min="0.01" step="0.01" value={unit} onChange={e=>setUnit(e.target.value)}/></label>
          <label>Line shipping<input className={input} required type="number" min="0" step="0.01" value={shipping} onChange={e=>setShipping(e.target.value)}/></label>
          <label>Line tax<input className={input} required type="number" min="0" step="0.01" value={tax} onChange={e=>setTax(e.target.value)}/></label>
        </div>
      </>}
      {valid && <p className="font-semibold">New line cost / {purchase?usd(total/100):choice==='unknown'?'Unresolved':'$0.00'}</p>}
      <label className="block">Evidence or reason<textarea className={input} required name="evidence" maxLength={1000}/></label>
      <p>Saving recalculates costs and invalidates any previous cost approval. Review the work order separately.</p>
    </fieldset>
    {failure && <p role="alert" className="text-red-700">{failure}</p>}
    <button className={primary} disabled={!valid || busy || !data || !!error}>Save expense</button>
    <button className="ml-4" type="button" disabled={busy} onClick={close}>Cancel</button>
  </form>;
}

export default function PartExpense(props:Props) {
  const [open,setOpen]=useState(false);
  const {selectedFacilityId}=useFacility();
  const {user}=useUser();
  if(user?.role!=='admin'||!selectedFacilityId)return null;
  return open ? <Editor {...props} key={[user._id,selectedFacilityId,props.revision].join('/')}
    actor={user._id} facility={selectedFacilityId} close={()=>setOpen(false)}/> :
    <button className={link+' mt-2'} type="button" onClick={()=>setOpen(true)}>Review part expense</button>;
}
