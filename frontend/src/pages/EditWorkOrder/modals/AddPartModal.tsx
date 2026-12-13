import api from '@/services/apiClient';
import useSWR from 'swr';
import { useFacility } from '@/context/FacilityContext';
import { useUser } from '@/context/UserContext';
import { usePartSearch } from '@/hooks/usePartSearch';
import { useState } from "react";
import { supplySources, type SupplySource } from "@/types/Part";
import Modal from '@/components/Modal';
import { Part } from "@/types";
import { Button } from "@/components/ui";
import { FormCard } from "@/components/ui";
import { showSuccess, showError } from "@/utils/toastUtils";

interface AddPartModalProps {
  parts?: Ranked[];
  workOrderId?: string;
  onAttachPart: (partId: string, quantity: number, source: SupplySource) => Promise<void>;
  onClose: () => void;
}

type Ranked = Part & {rank?:number};
type Results = {facilityId:string; asset?:{manufacturer:string;model:string;modelNumber?:string};
  template?:{manufacturer:string;model:string}; parts:Ranked[]; more:boolean};
const labels = ['Assigned to this asset','Assigned to this template','Exact model number','Assigned to this model','Other catalog parts'];

function WorkOrderPicker(props:AddPartModalProps) {
  const {selectedFacilityId} = useFacility();
  const {user} = useUser();
  return <Picker {...props} key={[props.workOrderId,selectedFacilityId,user?._id].join('/')}
    facility={selectedFacilityId} actor={user?._id}/>;
}

function AddPartModal(props:AddPartModalProps) {
  return props.workOrderId ? <WorkOrderPicker {...props}/> : <Picker {...props}/>;
}

function Picker({parts:local,workOrderId,facility,actor,onAttachPart,onClose}:
  AddPartModalProps & {facility?:string|null;actor?:string}) {
  const [term,setTerm]=useState('');
  const [page,setPage]=useState(1);
  const query=usePartSearch(term);
  const {data,isLoading,error,mutate}=useSWR(workOrderId && facility && query===term ?
    ['part-picker',actor,facility,workOrderId,query,page] : null,async()=>{
      const result=await api.get<Results>('/parts/matching/work-order/'+workOrderId,{
        params:{q:query,page},headers:{'x-facility-id':facility}
      });
      if (result.data.facilityId!==facility) throw new Error('Facility changed');
      return result.data;
    },{keepPreviousData:false,shouldRetryOnError:false});
  const parts=local ?? data?.parts ?? [];
  const waiting=!!workOrderId && (isLoading || query!==term);
  const catalogMessage=workOrderId && !facility ? 'Select a facility before choosing a part.' :
    !workOrderId && !parts.length ? 'No parts available.' : '';
  const [selectedId, setSelectedId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [isSaving, setIsSaving] = useState(false);

  const [source, setSource] = useState<SupplySource>('unknown');
  const selected=parts.find(p=>p._id===selectedId);
  const price=selected?.price ?? 0;
  function resetChoice() { setSelectedId(''); setQuantity(1); setSource('unknown'); }
  const ready=selected && !error && !waiting && Number.isSafeInteger(quantity) && quantity>0 && !isSaving;

  const handleSubmit = async () => {
    if (!ready) return;
    setIsSaving(true);
    try {
      await onAttachPart(selectedId, quantity, source);
      showSuccess("Part attached successfully");
      onClose();
    } catch (err) {
      console.error("Failed to attach Part", err);
      showError("Unable to attach Part, Try again");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen={true} onClose={() => { if (!isSaving) onClose(); }} title="Attach Part" className="relative max-w-xl w-full max-h-[90vh] overflow-y-auto">
      {catalogMessage ? <div className="space-y-4">
        <p>{catalogMessage || 'No parts available. Add a part in the shared Parts catalog first.'}</p>
        <Button type="button" onClick={onClose}>Close</Button>
      </div> : (
      <FormCard title="Part">
        <div className="space-y-4">
          {workOrderId && <>
            {data?.asset && <p className="text-sm text-slate-600">
              Equipment / {[data.asset.manufacturer,data.asset.model,data.asset.modelNumber].filter(Boolean).join(' ')}
              {data.template && <span className="block">Template / {data.template.manufacturer} {data.template.model}</span>}
            </p>}
            <label className="block">Search catalog
              <input autoFocus type="search" value={term} maxLength={100} disabled={isSaving}
                placeholder="Part number, description or location" className="w-full rounded border p-2"
                onChange={e=>{setTerm(e.target.value);setPage(1);resetChoice();}}/>
            </label>
            <div className="text-sm" role="status">
              {error ? <button type="button" onClick={()=>mutate()}>Unable to load parts. Retry</button> :
                waiting ? 'Searching...' : !parts.length ? 'No parts found.' :
                page===1 && parts.every(p=>p.rank===4) ? 'No matching assignments. Showing catalog results.' :
                'Assigned parts first. Verify fit before use.'}
            </div>
          </>}
          <div>
            <label htmlFor="partSelect">Select Part</label>
            <select
              id="partSelect"
              value={selectedId}
              onChange={(e) => { resetChoice(); setSelectedId(e.target.value); }}
              className="border p-2 rounded w-full"
              disabled={isSaving}
            >
              <option value="">-- Choose a Part --</option>
              {labels.map((label,rank)=>{
                const group=parts.filter(p=>(p.rank ?? 4)===rank);
                return group.length ? <optgroup key={rank} label={label}>{group.map(part=>
                  <option key={part._id} value={part._id}>{part.partNumber} - {part.description}</option>
                )}</optgroup> : null;
              })}
            </select>
          </div>

          {(page>1 || data?.more) && <div className="flex justify-between text-sm">
            <button type="button" disabled={isSaving || page===1} onClick={()=>{resetChoice();setPage(page-1);}}>Previous</button>
            Page {page}
            <button type="button" disabled={isSaving || !data?.more} onClick={()=>{resetChoice();setPage(page+1);}}>Next</button>
          </div>}
          {selected && <p className="text-sm">{labels[selected.rank ?? 4]} / On hand {selected.quantityOnHand}</p>}
          <label className="block">Supplied by
            <select className="border rounded p-2 w-full" value={source} disabled={isSaving}
              onChange={e => setSource(e.target.value as SupplySource)}>
              {Object.entries(supplySources).map(([key, label]) =>
                <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <p className="text-sm text-slate-600">
            {source === 'sigma' && price > 0 ? 'Estimated unit cost $' + price.toFixed(2) :
              'Cost will remain unresolved.'} Stock counts are maintained separately.
          </p>
          {/* Quantity Input */}
          <div>
            <label
              htmlFor="quantity"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Quantity
            </label>
            <input
              id="quantity"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="border p-2 rounded w-full"
              disabled={isSaving}
            />
          </div>

          <div className="flex space-x-4 pt-2">
            <Button type="button" onClick={handleSubmit} disabled={!ready}>
              Add
            </Button>
            <Button type="button" onClick={onClose} variant="ghost" disabled={isSaving}>
              Cancel
            </Button>
          </div>
        </div>
      </FormCard>)}
    </Modal>
  )
};

export default AddPartModal;