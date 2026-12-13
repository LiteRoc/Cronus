import { useState } from 'react';
import useSWR from 'swr';
import { useFacility } from '@/context/FacilityContext';
import { useUser } from '@/context/UserContext';
import { supplySources, type SupplySource } from '@/types/Part';
import api from '@/services/apiClient';
import { card, link } from './PartsDirectory';

type Usage = {quantity:number|null; loggedAt:string|null; source:SupplySource; cost:number|null; basis:string};
type History = {
  facility:{_id:string; name:string; timezone?:string};
  page:number; more:boolean;
  orders:{
    id:string; number?:number; status:string; requestDate:string|null; completionDate:string|null;
    asset:{_id:string; ctrlNumber:string; manufacturer?:string; model?:string}|null;
    usages:Usage[];
  }[];
};
const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});

function HistoryPage({partId,facilityId,identity}:{partId:string;facilityId:string;identity:string}) {
  const [page,setPage] = useState(1);
  const {data,error,mutate} = useSWR(['parts-used',identity,facilityId,partId,page], async () => {
    const result = await api.get<History>('/parts/' + partId + '/usage',{
      params:{page}, headers:{'x-facility-id':facilityId}
    });
    if (result.data.facility._id !== facilityId || result.data.page !== page) throw new Error('Unexpected usage scope');
    return result.data;
  }, {shouldRetryOnError:false,keepPreviousData:false});
  if (error) return <p role="alert">Unable to load this facility. <button className={link} onClick={()=>mutate()}>Retry</button></p>;
  if (!data) return <p>Loading work orders...</p>;
  const date = (value:string|null) => {
    if (!value || !Number.isFinite(Date.parse(value))) return 'Unknown';
    try { return new Date(value).toLocaleDateString('en-US',{timeZone:data.facility.timezone || 'UTC'}); }
    catch { return value.slice(0,10); }
  };
  return <section className={card}>
    <h2 className="text-lg font-semibold">{data.facility.name}</h2>
    <p className="text-sm text-slate-600">Showing work orders for the selected facility. Logged dates show when usage was entered. Costs reflect the recorded line, independent of current supplier prices.</p>
    {!data.orders.length ? <p>No matching work orders on this page.</p> :
      <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead className="bg-slate-100"><tr>{['Work order','Asset','Completed','Logged','Supplied by','Qty','Line cost'].map(h=>
          <th key={h} className="whitespace-nowrap p-3 font-medium">{h}</th>)}</tr></thead>
        <tbody>{data.orders.flatMap(w=>w.usages.map((u,i)=>
          <tr key={w.id+'-'+i} className="border-b">
            <td className="p-3"><a className={link} href={'/workorders/edit/'+w.id}>#{w.number ?? w.id}</a>
              <span className="block text-xs text-slate-600">{w.status}</span></td>
            <td className="p-3">{w.asset ? <>
              <a className={link} href={'/assets/edit/'+w.asset._id}>{w.asset.ctrlNumber || 'View asset'}</a>
              <span className="block text-xs text-slate-600">{w.asset.manufacturer} {w.asset.model}</span></> : 'Unavailable'}</td>
            <td className="p-3">{date(w.completionDate)}</td><td className="p-3">{date(u.loggedAt)}</td>
            <td className="p-3">{supplySources[u.source]}</td><td className="p-3">{u.quantity ?? 'Unknown'}</td>
            <td className="p-3">{u.cost == null ? <span className="text-amber-800">Unresolved</span> : <>
              {usd.format(u.cost)}<span className="block text-xs text-slate-600">{u.basis === 'catalog_default' ? 'Catalog estimate' : 'Recorded'}</span></>}</td>
          </tr>))}</tbody>
      </table></div>}
    {(page > 1 || data.more) && <div className="flex gap-4">
      <button className={link} disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>
      Page {page}
      <button className={link} disabled={!data.more} onClick={()=>setPage(page+1)}>Next</button>
    </div>}
  </section>;
}
export default function PartUsage({id}:{id:string}) {
  const {selectedFacilityId} = useFacility();
  const {user} = useUser();
  if (!selectedFacilityId) return <p>Select a facility in the sidebar to view work orders.</p>;
  if (!user || !['admin','technician'].includes(user.role)) return null;
  const identity = user._id + '/' + user.role;
  return <HistoryPage key={[identity,selectedFacilityId,id].join('/')} identity={identity} facilityId={selectedFacilityId} partId={id}/>;
}
