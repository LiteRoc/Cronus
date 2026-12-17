import { useState } from 'react';

export type ResponsibilityAsset = {
  _id: string;
  ctrlNumber?: string;
  serialNumber?: string;
  manufacturer?: string;
  model?: string;
  modelNumber?: string;
};
export function contractResponsibilityOptions(assets: ResponsibilityAsset[], coverage: string[]) {
  const members = new Set(coverage),
    seen = new Set<string>();
  return assets.filter(asset => {
    if (!members.has(asset._id) || seen.has(asset._id)) return false;
    seen.add(asset._id);
    return true;
  });
}
export default function VendorResponsibilityPicker({
  assets,
  coverage,
  selected,
  onChange
}: {
  assets: ResponsibilityAsset[];
  coverage: string[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [selectedOnly, setSelectedOnly] = useState(false);
  const options = contractResponsibilityOptions(assets, coverage);
  const members = new Set(coverage),
    available = new Set(options.map(asset => asset._id));
  const chosen = new Set(selected);
  const selectedCount = [...chosen].filter(id => members.has(id)).length;
  const unavailable = [...chosen].filter(id => !available.has(id));
  const visible = selectedOnly ? options.filter(asset => chosen.has(asset._id)) : options;
  return <div>
    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
      <span role="status" className="font-medium text-emerald-800">
        {selectedCount} of {members.size} contract assets selected
      </span>
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" checked={selectedOnly} onChange={event => setSelectedOnly(event.target.checked)} />
        Show selected only
      </label>
    </div>
    <div className="mt-2 max-h-56 overflow-auto rounded border divide-y text-sm">
      {visible.map(asset => {
        const checked = chosen.has(asset._id);
        const equipment = [asset.manufacturer?.trim(), asset.model?.trim() || asset.modelNumber?.trim()]
          .filter(Boolean).join(' ');
        const serial = asset.serialNumber?.trim();
        return <label key={asset._id} className={`flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-gray-100 ${checked ? 'bg-emerald-50' : ''}`}>
          <input type="checkbox" className="shrink-0 accent-emerald-700" checked={checked}
            onChange={event => onChange(event.target.checked
              ? [...chosen, asset._id]
              : selected.filter(id => id !== asset._id))} />
          <span className="min-w-0 break-words">
            <span className="font-semibold">{asset.ctrlNumber?.trim() || 'No asset tag'}</span>
            {equipment && <span className="ml-2">{equipment}</span>}
            {serial && <span className="block text-xs text-gray-600">Serial: {serial}</span>}
            {!asset.ctrlNumber?.trim() && !serial && <span className="block text-xs text-gray-600">ID: {asset._id}</span>}
          </span>
        </label>;
      })}
      {options.length > 0 && selectedOnly && !chosen.size && <p className="p-3">No assets selected. Clear the filter to see all contract assets.</p>}
      {!options.length && <p className="p-3">No current Contract Assets available.</p>}
      {unavailable.map(id => <div key={id} role="alert" className="p-3 text-amber-800 text-sm">{members.has(id) ? 'Assigned Asset is unavailable for selection' : 'Assignment is outside current Contract coverage'}: {id}. Retained until explicitly removed. <button type="button" onClick={() => onChange(selected.filter(item => item !== id))}>Remove assignment</button></div>)}
    </div>
  </div>;
}
