import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFacility } from '@/context/FacilityContext';
import { useUser } from '@/context/UserContext';
import { getVendorRenewals, type RenewalRow } from '@/services/contractAPI';

const filters = ['All','Past end date','Verify dates','Due soon','Renewed','Cancelled'];
const priority = ['Past end date','Verify dates','Cancellation scheduled','Due soon','Active','Renewed','Cancelled'];

export default function RenewalDashboard() {
  const {user} = useUser();
  const { availableFacilities, selectedFacilityId, loading } = useFacility();
  if (user?.role !== 'admin') return <p role="alert">Administrator access required.</p>;
  if (loading) return <p role="status">Loading facilities...</p>;
  if (!availableFacilities.length) return <p>No facilities available.</p>;
  const facilities = availableFacilities.map(f => ({id:String(f._id),name:f.name}));
  return <RenewalList key={JSON.stringify([user._id,selectedFacilityId,facilities])} facilities={facilities}/>;
}

function RenewalList({ facilities }: { facilities: {id:string;name:string}[] }) {
  const { setSelectedFacilityId } = useFacility();
  const navigate = useNavigate();
  const [facility,setFacility] = useState('');
  const [filter,setFilter] = useState('All');
  const [limit,setLimit] = useState(120);
  const [revision,reload] = useState(0);
  const [rows,setRows] = useState<RenewalRow[]>();
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const queue = facilities.filter(f=>!facility || f.id===facility);
    const items: RenewalRow[] = [];
    async function load() {
      while (active && queue.length) {
        const f = queue.shift()!;
        const result = await getVendorRenewals(f.id);
        if (result.some(row=>row.facilityId!==f.id)) throw new Error('Facility mismatch');
        items.push(...result);
      }
    }
    Promise.all([load(),load(),load()]).then(()=>{
      if (active) setRows(items.sort((a,b)=>priority.indexOf(a.status)-priority.indexOf(b.status) ||
        (a.days??0)-(b.days??0) || a.vendor.localeCompare(b.vendor)));
    }).catch(()=>{if(active) setFailed(true);});
    return ()=>{active=false;};
  },[facilities,facility,revision]);

  const matches = (name:string) => (rows??[]).filter(r => name==='All' ||
    (name==='Cancelled' && r.status==='Cancellation scheduled') ||
    (r.status===name && (name!=='Due soon' || (r.days??Infinity)<=limit)));
  const visible = matches(filter);
  function refresh() { setRows(undefined);setFailed(false);reload(v=>v+1); }
  function review(row:RenewalRow) {
    setSelectedFacilityId(row.facilityId);
    navigate('/contracts/'+row.contractId+'?vendorLink='+row.linkId);
  }
  return <main className="p-5 max-w-screen-2xl mx-auto space-y-5">
    <div className="flex items-center justify-between flex-wrap gap-3">
      <div><h1 className="text-2xl font-semibold">Renewal dashboard</h1>
        <p className="text-gray-600 text-sm">Vendor agreements on active and approved customer contracts · UTC dates</p></div>
      <div className="flex gap-2 flex-wrap">
        <select aria-label="Facility" className="border rounded-lg p-2" value={facility}
          onChange={e=>{setFacility(e.target.value);refresh();}}>
          <option value="">All facilities</option>
          {facilities.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <select aria-label="Upcoming window" className="border rounded-lg p-2" value={limit}
          onChange={e=>{setLimit(Number(e.target.value));setFilter('Due soon');}}>
          {[120,90,60,30].map(n=><option key={n} value={n}>Within {n} days</option>)}
        </select>
        <button onClick={refresh} className="px-3 border rounded-lg">Refresh</button>
      </div>
    </div>
    {failed ? <p role="alert">Unable to load all selected facilities. Refresh to retry.</p> :
      !rows ? <p role="status">Loading agreements...</p> : <>
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {filters.map(name=><button key={name} aria-pressed={filter===name} onClick={()=>setFilter(name)}
          className={'border p-4 rounded-xl text-left '+(filter===name?'bg-slate-900 text-white':'bg-white')}>
          {name==='Cancelled' ? 'Cancellations' : name}<span className="block font-bold text-2xl mt-1">{matches(name).length}</span>
        </button>)}
      </div>
      <div className="overflow-auto border rounded-xl bg-white">
        <table className="w-full text-sm text-left"><thead className="bg-slate-100"><tr>
          {['Vendor / agreement','Facility / contract','Recorded end','Equipment','Status',''].map(s=><th key={s} className="p-3">{s}</th>)}
        </tr></thead><tbody>
          {visible.map(r=><tr className="border-t" key={r.contractId+r.linkId}>
            <td className="p-3"><b>{r.vendor}</b><div>{r.agreementNumber}</div></td>
            <td className="p-3">{facilities.find(f=>f.id===r.facilityId)?.name}<div>{r.contractNumber}</div></td>
            <td className="p-3 whitespace-nowrap">{r.endDate || 'Unknown'}</td>
            <td className="p-3">{r.assets}</td>
            <td className="p-3"><span className={'px-2 py-1 rounded whitespace-nowrap '+(r.status==='Past end date'?'bg-red-100 text-red-900':
              ['Verify dates','Due soon'].includes(r.status)?'bg-amber-100 text-amber-900':'bg-slate-100')}>
              {r.status==='Due soon' ? r.days===0?'Ends today':r.days+' days left' : r.status}</span></td>
            <td className="p-3"><button className="text-blue-700" onClick={()=>review(r)}>Review</button></td>
          </tr>)}
        </tbody></table>
        {!visible.length && <p className="p-5">No agreements match this view.</p>}
      </div>
      <p className="text-gray-600 text-sm">Check alternate coverage before treating an expired term as a gap. Review opens the contract in its facility. No notices are sent.</p>
    </>}
  </main>;
}
