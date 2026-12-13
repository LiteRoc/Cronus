import React, {useState} from "react";
import { supplySources, type SupplySource } from "@/types/Part";
import Modal from '@/components/Modal';
import { Part } from "@/types";
import { Button } from "@/components/ui";
import { FormCard } from "@/components/ui";
import { showSuccess, showError } from "@/utils/toastUtils";

interface AddPartModalProps {
  parts: Part[];
  catalogMessage?: string;
  onAttachPart: (partId: string, quantity: number, source: SupplySource) => Promise<void>;
  onClose: () => void;
}

const AddPartModal: React.FC<AddPartModalProps> = ({ parts, catalogMessage, onAttachPart, onClose }) => {
  const [selectedId, setSelectedId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [isSaving, setIsSaving] = useState(false);

  const [source, setSource] = useState<SupplySource>('unknown');
  const price = parts.find(p => p._id === selectedId)?.price ?? 0;

  const handleSubmit = async () => {
    if (!selectedId || !Number.isSafeInteger(quantity) || quantity < 1 || isSaving) return;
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
    <Modal isOpen={true} onClose={() => { if (!isSaving) onClose(); }} title="Attach Part" className="relative max-w-lg w-full">
      {catalogMessage || !parts.length ? <div className="space-y-4">
        <p>{catalogMessage || 'No parts available. Add a part in the shared Parts catalog first.'}</p>
        <Button type="button" onClick={onClose}>Close</Button>
      </div> : (
      <FormCard title="Part">
        <div className="space-y-4">
          <div>
            <label htmlFor="partSelect">Select Part</label>
            <select
              id="partSelect"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="border p-2 rounded w-full"
              disabled={isSaving}
            >
              <option value="">-- Choose a Part --</option>
              {parts.map((part) => (
                <option key={part._id} value={part._id}>
                  {part.partNumber} - {part.description}
                </option>
              ))}
            </select>
          </div>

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
            <Button type="button" onClick={handleSubmit} disabled={!selectedId || !Number.isSafeInteger(quantity) || quantity < 1 || isSaving}>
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