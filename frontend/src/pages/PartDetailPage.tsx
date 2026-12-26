import { useFinancialAccess } from '@/hooks/useFinancialAccess';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import useSWR, { useSWRConfig } from 'swr';
import { useUser } from '@/context/UserContext';
import { getPartById } from '@/services/partAPI';
import type { Part } from '@/types/Part';
import { card, link, useCompanies } from './PartsDirectory';
import PartComparison from './PartComparison';
import PartOffers from './PartOffers';
import PartCompatibility from './PartCompatibility';
import PartUsage from './PartUsage';

const tabs = ['Overview','Compatibility','Compare suppliers','Pricing','Where Used'] as const;
type Tab = typeof tabs[number];
type Props = {part:Part; admin:boolean; refresh:()=>Promise<unknown>; initial?:Tab};

function Overview({part}:{part:Part}) {
  const {canRead} = useFinancialAccess();
  const makers = useCompanies('manufacturers');
  const maker = makers.data?.find(m=>m._id === part.manufacturerId);
  const fields = [
    ['Manufacturer', !part.manufacturerId ? 'Unassigned' : makers.isLoading ? 'Loading...' : maker?.name || 'Unavailable'],
    ['Catalog unit cost', part.price > 0 ? part.price.toLocaleString('en-US',{style:'currency',currency:'USD'}) : 'Unverified'],
    ['On hand',part.quantityOnHand],['Storage location',part.location || 'Unassigned']
  ];
  return <section className={card}>
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {fields.filter(([label])=> canRead || label!=='Catalog unit cost').map(([label,value])=><div key={label} className="rounded-lg bg-slate-50 p-4">
        <dt className="text-sm text-slate-600">{label}</dt>
        <dd className="mt-1 break-words text-lg font-semibold">{value}</dd>
      </div>)}
    </dl>
    <p className="text-sm text-slate-600">Stock is shared and updated manually. Use Pricing to link a manufacturer or review supplier price history.</p>
  </section>;
}

export function PartDetail({part,admin,refresh,initial='Overview'}:Props) {
  const { canRead, canEdit } = useFinancialAccess();
  const [tab,setTab] = useState<Tab>(initial);
  return <>
    <header className="space-y-1">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{part.partNumber}</h1>
        <span className="rounded-md bg-slate-100 px-2 py-1 text-sm">{part.status}</span>
      </div>
      <p className="text-slate-600">{part.description}</p>
    </header>
    <nav aria-label="Part details" className="flex flex-wrap gap-2 border-b">
      {tabs.filter(name => name==='Pricing' ? canEdit : name!=='Compare suppliers' || canRead).map(name=><button key={name} aria-pressed={name===tab} onClick={()=>setTab(name)}
        className="border-b-2 border-transparent px-3 py-2 text-sm font-medium aria-pressed:border-blue-700 aria-pressed:text-blue-700">
        {name}</button>)}
    </nav>
    {tab==='Overview' && <Overview part={part}/>}
    {canRead && tab==='Compare suppliers' && <PartComparison id={part._id}/>}
    {canEdit && tab==='Pricing' && <PartOffers part={part} admin={admin} refresh={refresh}/>}
    {tab==='Compatibility' && <PartCompatibility id={part._id} admin={admin}/>}
    {tab==='Where Used' && <PartUsage id={part._id}/>}
  </>;
}

export default function PartDetailPage() {
  const {partId} = useParams();
  const {user} = useUser();

  const allowed = user?.role === 'admin' || user?.role === 'technician';
  const {mutate:invalidate} = useSWRConfig();
  const {data,error,mutate} = useSWR(allowed && partId ? ['part-detail',partId] : null,()=>getPartById(partId!));
  if (!allowed) return <p className="p-6">Part details require staff access.</p>;
  return <main className="mx-auto max-w-6xl space-y-5 p-4 text-slate-900 md:p-8">
    <a className={link} href="/parts">Back to catalog</a>
    {error ? <p role="alert">Part unavailable. <button className={link} onClick={()=>mutate()}>Retry</button></p> :
      data ? <PartDetail key={data._id} part={data} admin={user.role==='admin'}
        refresh={()=>Promise.all([mutate(),invalidate('parts')])}/> : <p>Loading part...</p>}
  </main>;
}
