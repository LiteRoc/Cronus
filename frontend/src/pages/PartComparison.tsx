import { useState } from 'react';
import useSWR from 'swr';
import { getPricing, type Version } from '@/services/partPricingAPI';
import { card, input, link, useCompanies } from './PartsDirectory';

const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const price = (cents: number | null) => cents == null ? 'Unknown' : usd.format(cents/100);
function delivered(v: Version) {
  return v.unitCents == null || v.shippingCents == null ? null : v.unitCents + v.shippingCents;
}

export default function PartComparison({id}: {id:string}) {
  const suppliers = useCompanies('suppliers');
  const {data,error,mutate} = useSWR(['part-pricing',id],() => getPricing(id));
  const [order,setOrder] = useState('unit');
  if (error || suppliers.error) return <button className={link} onClick={() => {mutate(); suppliers.mutate();}}>Retry comparison</button>;
  if (!data || !suppliers.data) return <p>Loading supplier offers...</p>;
  const rows = data.offers.flatMap(o => {
    const company = suppliers.data?.find(c => c._id === o.supplierId);
    const v = o.versions[o.versions.length-1];
    if (!company || company.status !== 'Active' || o.archivedAt || !v) return [];
    const total = delivered(v);
    const sort = order === 'delivered' ? total : order === 'lead' ? v.leadDays : v.unitCents;
    return [{company,v,total,sort,preferred:data.preferredSupplierId === company._id}];
  }).sort((a,b) => (a.sort ?? Infinity) - (b.sort ?? Infinity) || a.company.name.localeCompare(b.company.name));
  return <section className={card}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Compare suppliers</h2>
      <label className="text-sm">Sort by<select value={order} className={input} onChange={e=>setOrder(e.target.value)}>
        <option value="unit">Lowest unit price</option>
        <option value="delivered">Lowest delivered price</option>
        <option value="lead">Shortest lead time</option>
      </select></label>
    </div>
    <p className="text-sm text-slate-600">Latest entry per active supplier. Delivered price covers one unit plus shipping, before tax. Unknown values sort last.</p>
    {!rows.length ? <p>No active offers. Use Pricing to record a supplier offer.</p> :
      <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead className="bg-slate-100 text-slate-600"><tr>
          {['Supplier','Condition','Unit price','Shipping','Delivered','Lead time','Source','Verified'].map(h=>
            <th key={h} className="whitespace-nowrap p-3 font-medium">{h}</th>)}
        </tr></thead>
        <tbody>{rows.map(({company,v,total,preferred})=>
          <tr key={company._id} className="border-b tabular-nums">
            <th className="p-3 font-semibold">{company.name}
              {preferred && <span className="block text-xs text-emerald-700">Preferred</span>}
              {v.supplierSku && <span className="block font-normal text-slate-600">{v.supplierSku}</span>}
            </th>
            <td className="p-3 capitalize">{v.condition}</td>
            <td className="p-3">{price(v.unitCents)}</td><td className="p-3">{price(v.shippingCents)}</td>
            <td className="p-3 font-semibold">{price(total)}</td>
            <td className="p-3">{v.leadDays == null ? 'Unknown' : v.leadDays + ' days'}</td>
            <td className="p-3 capitalize">{/^https?:\/\//i.test(v.productUrl) ?
              <a href={v.productUrl} className={link} target="_blank" rel="noopener noreferrer">{v.source}</a> : v.source}</td>
            <td className="whitespace-nowrap p-3">{v.verifiedOn || 'Unknown'}</td>
          </tr>)}</tbody>
      </table></div>}
  </section>;
}
