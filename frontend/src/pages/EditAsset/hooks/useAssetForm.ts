import useSWR from "swr";
import type { Asset } from "@/types";
import { getAssetById, getAssetLifecycle, updateAsset } from "@/services";
import { showError, showSuccess } from "@/utils/toastUtils";
import { updateNestedField } from "@/utils/updateNestedField";
import { useEffect, useState } from "react";

const editorOnly = new Set(["attributes", "purchaseCost", "budgetValue", "contractValue", "documents", "images"]);

export const useAssetForm = (assetId: string, canEditFinancial = false) => {
  const [isSaving, setIsSaving] = useState(false);
  const { data: original, error, isLoading, mutate } = useSWR(
    assetId ? ['asset', assetId] : null,
    ([, id]) => getAssetById(id)
  );
  const {
    data: lifecycle,
    error: lifecycleError,
    isLoading: isLifecycleLoading,
    mutate: mutateLifecycle,
  } = useSWR(
    assetId ? ["asset-lifecycle", assetId] : null,
    ([, id]) => getAssetLifecycle(id)
  );

  // Keep edits out of the shared SWR snapshot. A projected GET is never a PUT payload.
  const [draft, setDraft] = useState<{ id: string; financial: boolean; patch: Partial<Asset> }>();
  useEffect(() => { setDraft(undefined); }, [assetId, canEditFinancial]);
  const changes = draft?.id === assetId && draft.financial === canEditFinancial ? draft.patch : {};
  const asset = original && { ...original, ...changes };

  const updateField = (fieldPath: string, value: any) => {
    if (!original || isSaving) return;
    const field = fieldPath.split(".")[0] as keyof Asset;
    if (!canEditFinancial && editorOnly.has(field)) return;
    setDraft(previous => {
      const patch = previous?.id === assetId && previous.financial === canEditFinancial
        ? { ...previous.patch } : {};
      // The API replaces the schedule as one subdocument. Keep its untouched siblings.
      const current = { ...original, ...patch };
      if (field === "maintenanceSchedule") current.maintenanceSchedule ??= {};
      const next = updateNestedField(current, fieldPath, value)[field];
      if (JSON.stringify(next) === JSON.stringify(original[field])) delete patch[field];
      else Object.assign(patch, { [field]: next });
      return { id: assetId, financial: canEditFinancial, patch };
    });
  };
  const handleChange = (field: keyof Asset, value: any) => updateField(field, value);

  /** Save asset back to the server */
  const saveAsset = async (): Promise<boolean> => {
    if (!asset || isSaving) return false;
    if (!Object.keys(changes).length) return true;
    setIsSaving(true);
    try {
      await updateAsset(asset._id, changes);
      setDraft(undefined);
      await Promise.all([mutate(), mutateLifecycle()]); // revalidate from server
      showSuccess("Asset updated successfully!");
      return true;
    } catch (err) {
      console.error("Error saving asset:", err);
      showError("Failed to save asset.");
      return false;
    }
  };

  return {
    asset,
    isLoading,
    isSaving,
    isError: !!error,
    error,
    lifecycle,
    lifecycleError,
    isLifecycleLoading,
    handleChange,
    updateField,
    saveAsset,
  };
};
