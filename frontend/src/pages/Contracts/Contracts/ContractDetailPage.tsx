// src/pages/Contracts/Contracts/ContractDetailPage.tsx

import { useUser } from '@/context/UserContext';
import { useFacility } from '@/context/FacilityContext';
import EquipmentBilling from '../components/EquipmentBilling';
import OpeningInventory from '../components/OpeningInventory';
import React from "react";
import CustomerBilling, { type BillingHistoryHandle } from '../components/CustomerBilling';
import FinancialPerformance from '../components/FinancialPerformance';
import SigmaContractReport from '../components/SigmaContractReport';
import VendorChangePreview from '../components/VendorChangePreview';
import VendorResponsibilityPicker from '../components/VendorResponsibilityPicker';
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { createDraftAmendment, getContractLifecycleIntelligence } from "@/services/contractAPI";
import { previewApplyAmendment, applyApprovedAmendment } from "@/services/contractAPI";
import { submitAmendment, approveAmendment, declineAmendment, voidAmendment } from "@/services/contractAPI";
import { addVendorLink, updateVendorLink, updateVendorLinkAssets, getVendorLinkOverview } from "@/services/contractAPI";
import { useContractOverview } from "@/hooks/useContractOverview";
import { FormCard } from "@/components/ui";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import ErrorMessage from "@/components/ui/ErrorMessage";
import AddAmendmentModal from "../components/AddAmendmentModal";
import { useFacilityAssetsForSelect } from "@/hooks/useFacilityAssetsForSelect";
import { useContractValue } from "@/hooks/useContractValue";
import { ContractValuePanel } from "../components/ContractValuePanel";
import { ContractValueChart } from "../components/ContractValueChart";
import { ContractTimelineTable } from "../components/ContractTimelineTable";
import { TimelineEventDetailsModal } from "../Modals/TimelineEventDetailModal";
import type { ContractValueTimelineEvent } from "@/types/ContractValue";
import { fmtMoney } from "@/utils/format";
import ContractProfitabilityPanel from "../components/ContractProfitabilityPanel";
import { showSuccess, showError } from "@/utils/toastUtils";
import { useVendors } from "@/hooks/useVendors";
import ContractLifecycleIntelligenceCard from "../components/ContractLifecycleIntelligenceCard"
import useSWR, { useSWRConfig } from "swr";

const calendarDay = (value?: string) => value?.slice(0, 10) || "";
function agreementStatus(link: any) {
  const today = new Date().toISOString().slice(0, 10);
  if (link.endDate && calendarDay(link.endDate) < today) return "Expired";
  if (link.startDate && calendarDay(link.startDate) > today) return "Upcoming";
  return link.startDate && link.endDate ? "Active" : "Dates incomplete";
}

export default function ContractDetailPage() {
  const { selectedFacilityId } = useFacility();
  const { user } = useUser();
  const { id } = useParams();
  return <ContractWorkspace key={[id, selectedFacilityId, user?._id || (user as { id?: string } | null)?.id, user?.role].join('/')} />;
}

function ContractWorkspace() {
  const { mutate: refreshCache } = useSWRConfig();
  const { selectedFacilityId } = useFacility();
  const { user } = useUser();
  const location = useLocation();
  const target = new URLSearchParams(location.search).get('vendorLink');
  const [tab,setTab] = React.useState(target ? 'Vendor agreements' : 'Overview');
  const [valuationRevision, setValuationRevision] = React.useState(0);
  const more = React.useRef<HTMLDetailsElement>(null);
  const [expanded,setExpanded] = React.useState(false);
  const [requestedMonth,setMonth] = React.useState('');
  const [focusId,setFocusId] = React.useState<string>();
  const clearFocus = React.useCallback(() => setFocusId(undefined), []);
  const [search,setSearch] = React.useState('');
  const [targetInvoice,setTargetInvoice] = React.useState('');
  function navigateSection(label: string) {
    if (more.current) more.current.open = false;
    setFocusId(undefined);
    setTab(label);
  }
  function openInvoice(number: string) {
    navigateSection('Customer invoices');
    setTargetInvoice(number);
  }
  React.useEffect(() => {
    if (tab === 'Customer invoices' && targetInvoice) {
      billingHistory.current?.openDocument(targetInvoice);
      setTargetInvoice('');
    }
  }, [tab, targetInvoice]);
  const billingHistory = React.useRef<BillingHistoryHandle>(null);
  const { id: contractId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { assets: facilityAssets } = useFacilityAssetsForSelect();
  const { overview, isLoading, isError, mutate } = useContractOverview(contractId, selectedFacilityId || undefined);

  const [asOf, setAsOf] = React.useState<string>(new Date().toISOString().slice(0, 10));
  const { value, canRead, canEdit, isLoading: valueLoading, isError: valueError } = useContractValue(contractId || "", asOf);

  const [amendmentOpen, setAmendmentOpen] = React.useState(false);

  const [selectedEvent, setSelectedEvent] = React.useState<ContractValueTimelineEvent | null>(null);
  const [eventModalOpen, setEventModalOpen] = React.useState(false);

  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [previewLoading, setPreviewLoading] = React.useState(false);
  const [previewData, setPreviewData] = React.useState<any>(null);
  const [previewError, setPreviewError] = React.useState<string | null>(null);

  const { vendors } = useVendors();
  const [vendorError,setVendorError]=React.useState<string|null>(null);
  const [vendorModalOpen, setVendorModalOpen] = React.useState(false);
  const [vendorModalMode, setVendorModalMode] = React.useState<"add" | "edit">("add");
  const [vendorForm, setVendorForm] = React.useState({
    datesUnverified:false, agreementNumber: "", description: "", renewedFrom: "",
    linkId: "",
    vendorId: "",
    coverageType: "full" as "full" | "pm-only" | "parts-only" | "labor-only" | "t&m",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    annualCost: "",
    deductible: "",
    notes: "",
    coveredAssetIds: [] as string[],
    originalAssetIds: [] as string[],
  });

  const [vendorKpiOpen, setVendorKpiOpen] = React.useState(false);
  const [vendorKpiLoading, setVendorKpiLoading] = React.useState(false);
  const [vendorKpiError, setVendorKpiError] = React.useState<string | null>(null);
  const [vendorKpiData, setVendorKpiData] = React.useState<any>(null);
  const [selectedVendorLink, setSelectedVendorLink] = React.useState<any>(null);

  const assetsForLabels = overview?.assets ?? [];
  const assetLabelById = React.useMemo(() => {
    return new Map(
      assetsForLabels.map((a: any) => [
        a._id,
        a.ctrlNumber ||
          a.serialNumber ||
          `${a.manufacturer ?? ""} ${a.model ?? ""}`.trim() ||
          "Asset",
      ])
    );
  }, [assetsForLabels]);

  const {
    data: lifecycle,
    isLoading: isLifecycleLoading,
    error: lifecycleError,
  } = useSWR(
    canRead && contractId ? ["contract-lifecycle-intelligence", contractId, selectedFacilityId] : null,
    ([, id]) => getContractLifecycleIntelligence(id)
  );

  const openEvent = (row: ContractValueTimelineEvent) => {
    setSelectedEvent(row);
    setEventModalOpen(true);
  };

  const closeEvent = () => {
    setSelectedEvent(null);
    setEventModalOpen(false);
  };

  const coverageTypeLabel: Record<string, string> = {
    "full": "Full",
    "pm-only": "PM Only",
    "parts-only": "Parts Only",
    "labor-only": "Labor Only",
    "t&m": "T&M",
  };

  const openAddVendorLink = () => {
    setVendorError(null);
    setVendorModalMode("add");
    setVendorForm({
      datesUnverified:false, agreementNumber: "", description: "", renewedFrom: "",
      linkId: "",
      vendorId: "",
      coverageType: "full",
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
      annualCost: "",
      deductible: "",
      notes: "",
      coveredAssetIds: [],
      originalAssetIds: [],
    });
    setVendorModalOpen(true);
  };

  const openEditVendorLink = (link: any) => {
    setVendorError(null);
    setVendorModalMode("edit");
    setVendorForm({
      datesUnverified:!!link.datesUnverified, agreementNumber: link.agreementNumber ?? "", description: link.description ?? "", renewedFrom: "",
      linkId: link._id ?? "",
      vendorId: link.vendorId ?? "",
      coverageType: link.coverageType ?? "full",
      startDate: link.startDate ? new Date(link.startDate).toISOString().slice(0, 10) : "",
      endDate: link.endDate ? new Date(link.endDate).toISOString().slice(0, 10) : "",
      annualCost: String(link.annualCost ?? ""),
      deductible: link.deductible != null ? String(link.deductible) : "",
      notes: link.notes ?? "",
      coveredAssetIds: Array.isArray(link.coveredAssetIds) ? link.coveredAssetIds : [],
      originalAssetIds: Array.isArray(link.coveredAssetIds) ? link.coveredAssetIds : [],
    });
    setVendorModalOpen(true);
  };

  const renewAgreement = (link: any) => {
    const next = new Date(link.endDate);
    next.setUTCDate(next.getUTCDate() + 1);
    openEditVendorLink(link);
    setVendorModalMode("add");
    setVendorForm(prev => ({
      ...prev, linkId: "", renewedFrom: link._id, agreementNumber: "",
      startDate: next.toISOString().slice(0, 10), endDate: "",
      notes: "", originalAssetIds: [], annualCost: "", datesUnverified:false, coveredAssetIds:link.lastAssetIds ?? link.coveredAssetIds ?? [],
    }));
  };

  const openVendorKpis = async (link: any) => {
    if (!contractId) return;
    setSelectedVendorLink(link);
    setVendorKpiOpen(true);
    setVendorKpiLoading(true);
    setVendorKpiError(null);
    setVendorKpiData(null);
    try {
      const data = await getVendorLinkOverview(contractId, link._id);
      setVendorKpiData(data);
    } catch (e: any) {
      setVendorKpiError(e?.message ?? "Failed to load vendor KPIs.");
    } finally {
      setVendorKpiLoading(false);
    }
  };

  const administrativeEdit = vendorModalMode === 'edit' && !!overview?.contract.vendorLinks?.some(v =>
    v._id === vendorForm.linkId && (v.hasHistory || (v.startDate && v.endDate && v.annualCost != null &&
      v.coveredAssetIds?.length && !v.responsibility?.outOfCoverageAssetIds?.length && !v.responsibility?.invalidReferenceCount)));
  const handleVendorSubmit = async () => {
    if (!contractId) return;
    if (!vendorForm.vendorId) return setVendorError("Select a vendor.");
    const { startDate, endDate, renewedFrom, annualCost } = vendorForm;
    if (startDate && endDate && endDate < startDate) return setVendorError("End date precedes start date.");
    if (renewedFrom && (!startDate || !endDate || !annualCost || !vendorForm.coveredAssetIds.length))
      return setVendorError("Enter both dates, an annual cost and at least one asset for the renewal.");
    if (vendorForm.agreementNumber.trim() && (!startDate || !endDate || !annualCost))
      return setVendorError("Enter both dates and an annual cost for the agreement.");
    if (annualCost && !/^\d+(?:\.\d{1,2})?$/.test(annualCost))
      return setVendorError("Enter a nonnegative annual cost with up to two decimal places.");

    setVendorError(null);
    try {
      const selectedVendor = vendors?.find((v: any) => v._id === vendorForm.vendorId);
      const basePayload = {
        datesUnverified: vendorForm.datesUnverified,
        agreementNumber: vendorForm.agreementNumber.trim(),
        description: vendorForm.description.trim(),
        vendorId: vendorForm.vendorId,
        nameSnapshot: selectedVendor?.name,
        coverageType: vendorForm.coverageType,
        startDate: vendorForm.startDate,
        endDate: vendorForm.endDate,
        annualCost: Number(vendorForm.annualCost || 0),
        deductible: vendorForm.deductible ? Number(vendorForm.deductible) : undefined,
        notes: vendorForm.notes,
      };

      if (administrativeEdit) {
        await updateVendorLink(contractId,vendorForm.linkId,{
          notes: vendorForm.notes, description: vendorForm.description, agreementNumber: vendorForm.agreementNumber,
          datesUnverified: vendorForm.datesUnverified
        });
        showSuccess('Vendor details updated');
      } else if (vendorModalMode === "add") {
        await addVendorLink(contractId, {
          ...basePayload,
          renewedFrom: renewedFrom || undefined,
          coveredAssetIds: vendorForm.coveredAssetIds,
        });
        showSuccess("Vendor link created");
      } else {
        // Explicitly dispose anomalous assignments before a commercial PATCH.
        const prev = new Set(vendorForm.originalAssetIds || []);
        const next = new Set(vendorForm.coveredAssetIds || []);
        const add = Array.from(next).filter(id=>!prev.has(id));
        const remove = Array.from(prev).filter(id=>!next.has(id));
        if(add.length||remove.length) await updateVendorLinkAssets(contractId,vendorForm.linkId,{add,remove});
        await updateVendorLink(contractId, vendorForm.linkId, { ...basePayload, startDate: startDate || undefined, endDate: endDate || undefined, annualCost: annualCost ? Number(annualCost) : undefined });
        showSuccess("Vendor link updated");
      }

      setVendorModalOpen(false);
      await mutate();
    } catch(error:any) {
      setVendorError(`${error?.response?.data?.error ?? 'Vendor edits could not be completed'}. Reload to review saved state before retrying.`);
      await mutate();
    }
  };

  if (!contractId) return <div className="p-6 text-red-600">Missing contract ID.</div>;
  if (isLoading) return <LoadingSpinner />;
  if (isError || !overview) return <ErrorMessage message="Contract not found." />;

  const { contract, workOrders, pmSummary, parts, assets } = overview;
  const readOnly = !canEdit || user?.role !== 'admin';
  const reportAllowed = canRead && contract.type === 'customer' && contract._id === contractId;
  const billingAllowed = reportAllowed && !!selectedFacilityId &&
    ['active','expired','terminated','superseded'].includes(contract.status);
  const sections = ['Overview','Equipment',...(canRead ? ['Amendments'] : []),'Vendor agreements',
    ...(billingAllowed ? ['Equipment billing','Customer invoices'] : []),
    ...(reportAllowed ? ['Reconciliation'] : []), ...(canRead ? ['Financials','History'] : [])];
  const section = sections.includes(tab) ? tab : 'Overview';
  const now = new Date();
  const previous = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1)).toISOString().slice(0,7);
  const last = new Date(contract.endDate);
  const lastMonth = Number.isFinite(+last) ? last.toISOString().slice(0,7) : previous;
  const month = requestedMonth || [calendarDay(contract.startDate).slice(0,7), previous, lastMonth].sort()[1];
  const vendorLinks = contract.vendorLinks ?? [];
  //console.log("Current Contract Amendments:", contract.contractNumber, contract.amendments);
  const financiallyLive = ["approved", "active", "expired", "terminated", "superseded"].includes(contract.status);
  //console.log("Contract Status:", contract.status);

  const AMENDMENT_TRANSITIONS: Record<string, string[]> = {
    draft: ["submitted", "voided"],
    submitted: ["approved", "declined", "voided"],
    approved: ["applied", "voided"],
    applied: ["superseded"],
    declined: ["draft", "voided"],
    voided: [],
    superseded: [],
  };

  const handleAmendmentTransition = async (
    currentStatus: string | undefined,
    nextStatus: string,
    amendmentIndex: number
  ) => {
    if (!contractId) return;

    const status = currentStatus ?? "draft";
    const allowed = AMENDMENT_TRANSITIONS[status] ?? [];
    if (!allowed.includes(nextStatus)) return;

    try {
      switch (nextStatus) {
        case "submitted":
          await submitAmendment(contractId, amendmentIndex);
          showSuccess("Amendment submitted");
          break;
        case "approved":
          await approveAmendment(contractId, amendmentIndex);
          showSuccess("Amendment approved");
          break;
        case "applied":
          await applyApprovedAmendment(contractId, amendmentIndex);
          showSuccess("Amendment applied");
          break;
        case "declined":
          await declineAmendment(contractId, amendmentIndex);
          showSuccess("Amendment declined");
          break;
        case "voided":
          await voidAmendment(contractId, amendmentIndex);
          showSuccess("Amendment voided");
          break;
        default:
          return;
      }

      await mutate();
    } catch(error:any) {
      showError(error?.response?.data?.error ?? 'Amendment could not be applied. Reload and review responsibility assignments.');
      await mutate();
    }
  };

  function PreviewModal({
    open,
    onClose,
    data,
    loading,
    error,
  }: {
    open: boolean;
    onClose: () => void;
    data: any;
    loading: boolean;
    error: string | null;
  }) {
    if (!open) return null;

    const billing = data?.reconciliation;
    const addedAssets = data?.diff?.addedAssets ?? [];
    const removedAssets = data?.diff?.removedAssets ?? [];

    return (
      <div className="fixed inset-0 z-50">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl overflow-hidden">
            <div className="p-5 border-b flex items-start justify-between">
              <div>
                <h2 className="text-xl font-semibold">Preview Apply</h2>
                <p className="text-sm text-gray-500">
                  No changes are saved — this is an impact preview.
                </p>
              </div>
              <button onClick={onClose} className="text-gray-500 hover:text-gray-700 px-2 py-1">✕</button>
            </div>
            {billing === null && <p role="alert">Unable to verify reconciliation. Review billing before applying.</p>}
            {billing && <div className="px-5 py-2 text-sm bg-gray-50 max-h-28 overflow-auto">
              {billing.total === 0 ? "No confirmed billing months." :
                <p>{billing.comparable} of {billing.total} previously confirmed months comparable after applying.</p>}
              {billing.review.length > 0 && <p className="text-amber-800">Review required for {billing.review.join(", ")}</p>}
            </div>}
            {data?.changeType === "remove" && data.totalDelta > 0 &&
              <p role="alert">This removal increases annual value. Recreate it before applying.</p>}

            <div className="p-5">
              {loading && <p className="text-sm text-gray-600">Loading preview…</p>}
              {error && <p className="text-sm text-red-600">{error}</p>}
              {data?.coverageDisposition?.isConsistent===false&&<p role="alert" className="text-amber-800">Applying this amendment requires explicit vendor responsibility disposition first.</p>}

              {!loading && !error && data && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-lg border p-4">
                      <div className="text-sm font-semibold mb-2">Before</div>
                      <div className="text-sm text-gray-700 space-y-1">
                        <div>Total Value: <span className="font-medium">{fmtMoney(data.before?.totalValue)}</span></div>
                        <div>Assets Covered: <span className="font-medium">{data.before?.coveredAssetsCount}</span></div>
                        <div>Annual (as-of eff. date): <span className="font-medium">{fmtMoney(data.before?.annualValueAsOfEffectiveDate)}</span></div>
                        <div>Remaining Term: <span className="font-medium">{fmtMoney(data.before?.remainingTermValueFromEffectiveDate)}</span></div>
                      </div>
                    </div>

                    <div className="rounded-lg border p-4">
                      <div className="text-sm font-semibold mb-2">After</div>
                      <div className="text-sm text-gray-700 space-y-1">
                        <div>Total Value: <span className="font-medium">{fmtMoney(data.after?.totalValue)}</span></div>
                        <div>Assets Covered: <span className="font-medium">{data.after?.coveredAssetsCount}</span></div>
                        <div>Annual (as-of eff. date): <span className="font-medium">{fmtMoney(data.after?.annualValueAsOfEffectiveDate)}</span></div>
                        <div>Remaining Term: <span className="font-medium">{fmtMoney(data.after?.remainingTermValueFromEffectiveDate)}</span></div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border p-4">
                    <div className="text-sm font-semibold mb-2">Delta</div>
                    <div className="text-sm text-gray-700 space-y-1">
                      <div>Total Value Δ: <span className="font-medium">{fmtMoney(data.deltas?.totalValue)}</span></div>
                      <div>Assets Covered Δ: <span className="font-medium">{data.deltas?.coveredAssetsCount}</span></div>
                      <div>Annual Δ: <span className="font-medium">{fmtMoney(data.deltas?.annualValueAsOfEffectiveDate)}</span></div>
                      <div>Remaining Term Δ: <span className="font-medium">{fmtMoney(data.deltas?.remainingTermValueFromEffectiveDate)}</span></div>
                    </div>

                    <div className="mt-3 text-xs text-gray-500">
                      Added assets: {data.diff?.addedAssetIds?.length ?? 0} • Removed assets: {data.diff?.removedAssetIds?.length ?? 0}
                    </div>
                    {(addedAssets.length > 0 || removedAssets.length > 0) && (
                      <div className="rounded-lg border p-4 space-y-3">
                        <div className="text-sm font-semibold">Asset Changes</div>

                        {addedAssets.length > 0 && (
                          <div>
                            <div className="text-sm text-green-700 font-medium mb-1">
                              Added Assets
                            </div>
                            <ul className="text-sm text-gray-700 list-disc pl-5 space-y-1">
                              {addedAssets.map((a: any) => (
                                <li key={a._id}>
                                  {a.ctrlNumber ?? "--"} · {a.manufacturer ?? "—"} {a.model ?? ""} · SN: {a.serialNumber ?? "—"}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {removedAssets.length > 0 && (
                          <div>
                            <div className="text-sm text-red-700 font-medium mb-1">
                              Removed Assets
                            </div>
                            <ul className="text-sm text-gray-700 list-disc pl-5 space-y-1">
                              {removedAssets.map((a: any) => (
                                <li key={a._id}>
                                  {a.manufacturer ?? "—"} {a.model ?? ""} · SN: {a.serialNumber ?? "—"}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="p-5 border-t flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded border hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function VendorKpiModal({
    open,
    onClose,
    link,
    loading,
    error,
    data,
  }: {
    open: boolean;
    onClose: () => void;
    link: any;
    loading: boolean;
    error: string | null;
    data: any;
  }) {
    if (!open || !link) return null;

    const overview = data?.vendorLink ? data : data?.overview ?? data ?? {};
    const costToServeYTD = overview?.performance?.costToServeYTD ?? null;
    const woCountYTD =
      overview?.workOrders?.totalYTD ??
      overview?.metrics?.woCountYTD ??
      link.metricsCache?.woCountYTD ??
      0;
    const pmCompliance =
      overview?.pmSummary?.compliancePercent ??
      overview?.metrics?.pmCompliance ??
      link.metricsCache?.pmCompliance ??
      null;

    return (
      <div className="fixed inset-0 z-50">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl overflow-hidden">
            <div className="p-5 border-b flex items-start justify-between">
              <div>
                <h2 className="text-xl font-semibold">Vendor KPIs</h2>
                <p className="text-sm text-gray-500">
                  {link.nameSnapshot ?? "Vendor"}
                </p>
              </div>
              <button onClick={onClose} className="text-gray-500 hover:text-gray-700 px-2 py-1">✕</button>
            </div>

            <div className="p-5 space-y-4">
              {loading && <p className="text-sm text-gray-600">Loading KPIs…</p>}
              {error && <p className="text-sm text-red-600">{error}</p>}

              {!loading && !error && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="rounded-lg border p-4">
                    <div className="text-gray-500">WO Count YTD</div>
                    <div className="text-lg font-semibold">{woCountYTD}</div>
                  </div>
                  <div className="rounded-lg border p-4">
                    <div className="text-gray-500">PM Compliance</div>
                    <div className="text-lg font-semibold">
                      {pmCompliance == null ? "—" : `${pmCompliance}%`}
                    </div>
                  </div>
                  <div className="rounded-lg border p-4">
                    <div className="text-gray-500">Cost-to-Serve YTD</div>
                    <div className="text-lg font-semibold">{fmtMoney(costToServeYTD)}</div>
                  </div>
                </div>
              )}

            </div>

            <div className="p-5 border-t flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded border hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 text-slate-900 [color-scheme:light]">
      <div className="space-y-1">
        <p className="text-sm text-slate-600">{contract.contractNumber} · {contract.type} contract · <span className="capitalize">{contract.status}</span></p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{contract.name}</h1>
        <p className="text-sm text-slate-600">{calendarDay(contract.startDate)} – {calendarDay(contract.endDate)}</p>
      </div>
      <nav aria-label="Contract sections" className="relative flex gap-3 2xl:gap-5 items-center border-b border-slate-200">
        {sections.map((label,i) => <button key={label} aria-current={section === label ? 'page' : undefined}
          className={(i >= 5 ? 'hidden xl:block ' : i >= 2 ? 'hidden md:block ' : '') +
            'shrink-0 whitespace-nowrap px-0 py-3 bg-transparent rounded-none border-0 border-b-2 text-sm font-semibold ' +
            (section === label ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-600 hover:text-blue-700')}
          onClick={() => navigateSection(label)}>{label}</button>)}
        <details ref={more} className="ml-auto xl:hidden" onToggle={e => setExpanded(e.currentTarget.open)} onKeyDown={e => {
          if (e.key === 'Escape') e.currentTarget.open = false;
        }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
          <summary className="cursor-pointer text-sm text-blue-700 font-semibold">More</summary>
          <div className="absolute top-full right-0 z-20 rounded-lg border bg-white shadow-lg p-2">
            {expanded && sections.slice(2).map((label,i) => <button key={label} aria-current={section === label ? 'page' : undefined}
              className={'block w-full bg-white px-4 py-2 text-left text-sm hover:bg-slate-100 '+(i<3?'md:hidden ':'')+(section===label?'font-bold text-blue-700':'')}
              onClick={() => navigateSection(label)}>{label}</button>)}
          </div>
        </details>
      </nav>
      {billingAllowed && selectedFacilityId && <EquipmentBilling readOnly={readOnly} contractId={contractId} facilityId={selectedFacilityId}
        section={section} month={month} setMonth={setMonth} navigate={navigateSection} invoice={openInvoice}
        focusId={focusId} clearFocus={clearFocus}/>}
      <div hidden={section !== 'Customer invoices'}>
        {billingAllowed && <CustomerBilling readOnly={readOnly} visible={section === 'Customer invoices'} historyRef={billingHistory}
          contractId={contractId} status={contract.status} />}
      </div>
      <div hidden={section !== 'Reconciliation'}>
        {reportAllowed && <SigmaContractReport readOnly={readOnly} key={valuationRevision} onOpenBilling={openInvoice} showing={section === 'Reconciliation'}
          onOpenMonth={billingAllowed ? value => { setMonth(value); navigateSection('Equipment billing'); } : undefined}
          contractId={contractId} contractType={contract.type}
          active={contract.status === 'active'} onLinked={() => {
            void mutate();
            void refreshCache(key => Array.isArray(key) && key[0] === 'contract-profitability' && key[1] === contractId);
          }} />}
      </div>
      <div hidden={section !== "Overview"} className="space-y-5">
      <details open={!billingAllowed}><summary className="cursor-pointer font-semibold py-2">Service activity and work orders</summary>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        <FormCard title="PM Compliance">
          <p className="text-3xl font-bold text-blue-600">
            {pmSummary.compliancePercent}%
          </p>
        </FormCard>

        <FormCard title="Work Orders (YTD)">
          <p className="text-3xl font-bold text-blue-600">{workOrders.totalYTD}</p>
        </FormCard>

        <FormCard title="Avg Response Time">
          <p className="text-3xl font-bold text-blue-600">
            {workOrders.avgResponseTimeHours} hrs
          </p>
        </FormCard>

        <FormCard title="Parts Used">
          <p className="text-3xl font-bold text-blue-600">{parts.totalUsed}</p>
        </FormCard>
      </div>
      {/* -------------------- Work Orders -------------------- */}
      <FormCard title="Recent Work Orders">
        {overview.workOrdersList?.length ? (
          <ul className="text-sm space-y-2">
            {overview.workOrdersList.slice(0, 10).map((wo: any) => {
              const statusRaw = wo.status ?? "Open";
              const statusGroup = statusRaw === "Completed" ? "Completed" : "Open";
              const statusClasses =
                statusGroup === "Completed"
                  ? "bg-green-100 text-green-800"
                  : "bg-blue-100 text-blue-800";
              const assetLabel = wo.assetId ? assetLabelById.get(wo.assetId) ?? "Asset" : "Asset";

              return (
                <li
                  key={wo._id}
                  className="border-b pb-2 flex flex-wrap items-center justify-between gap-2 text-gray-700"
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/workorders/edit/${wo._id}`)}
                      className="font-medium text-blue-700 hover:underline"
                      title="Open work order"
                    >
                      WO #{wo.workOrderNumber ?? "—"}
                    </button>
                    <span className="text-gray-500">{wo.type ?? "—"}</span>
                  </div>

                  <div className="flex items-center gap-2 text-gray-500">
                    {wo.assetId && (
                      <button
                        type="button"
                        onClick={() => navigate(`/assets/edit/${wo.assetId}`)}
                        className="text-blue-700 hover:underline"
                        title="Open asset"
                      >
                        {assetLabel}
                      </button>
                    )}
                    <span className="text-gray-400">•</span>
                    <span>{new Date(wo.createdAt).toLocaleDateString()}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-xs ${statusClasses}`}>
                      {statusGroup}
                    </span>
                    <span className="text-xs text-gray-500 capitalize">{statusRaw}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-gray-500 italic">No recent work orders.</p>
        )}
      </FormCard>

      {/* -------------------- Parts Summary -------------------- */}
      <FormCard title="Parts Summary">
        <p>Total parts used: {parts.totalUsed}</p>
        {canRead && <p>Internal parts cost: {fmtMoney(parts.totalPartCost)}</p>}
      </FormCard>

      {/* -------------------- PM Summary -------------------- */}
      <FormCard title="PM Summary">
        <p>Total PMs this year: {pmSummary.dueThisYear}</p>
        <p>Completed: {pmSummary.completedThisYear}</p>
        <p>Overdue: {pmSummary.overdue}</p>
      </FormCard>
      </details>
      </div>
      <div hidden={section !== "Equipment"} className="space-y-5">
      <FormCard title="Covered Assets">
        <input type="search" aria-label="Search covered equipment" placeholder="Model, tag or serial" value={search}
          onChange={e => setSearch(e.target.value)} className="mb-3 rounded border px-3 py-2 text-sm"/>
        {!assets.length && <p>No assets linked to this contract.</p>}
        <ul className="divide-y text-sm">
          {assets.filter(a => [a.ctrlNumber, a.manufacturer, a.model, a.serialNumber].join(' ').toLowerCase()
            .includes(search.trim().toLowerCase())).map(a => <li key={a._id} className="flex flex-wrap gap-3 py-3">
              <b>{a.manufacturer} {a.model}</b><span>{a.ctrlNumber} · SN {a.serialNumber || 'N/A'}</span>
              {vendorLinks.filter(link => link.coveredAssetIds?.includes(a._id)).map(link =>
                <span key={link._id || link.vendorId} className="text-sm text-slate-600">
                  {link.nameSnapshot || 'Vendor'} · {coverageTypeLabel[link.coverageType] || link.coverageType}
                  {' · '}{link.datesUnverified ? 'Verify dates' : link.cancelled ? 'Cancellation recorded' : agreementStatus(link)}
                  {' · '}{calendarDay(link.startDate) || '?'} – {calendarDay(link.endDate) || '?'}
                </span>)}
              {!readOnly && billingAllowed && <button className="ml-auto text-blue-700" onClick={() => {
                setFocusId(a._id); setTab('Equipment billing');
              }}>Review billing →</button>}
            </li>)}
        </ul>
      </FormCard>
      {canRead && <ContractLifecycleIntelligenceCard
        lifecycle={lifecycle}
        isLoading={isLifecycleLoading}
        error={lifecycleError}
      />}

      </div>
      <div hidden={section !== "Amendments"} className="space-y-5">
        {!readOnly && section === 'Amendments' && billingAllowed && selectedFacilityId && (
          <OpeningInventory key={contract.amendments?.map(a => a.status).join('/')} contractId={contractId}
            facilityId={selectedFacilityId} onApproved={() => {
              setValuationRevision(n => n + 1);
              void mutate();
              void refreshCache(key => Array.isArray(key) && key[1] === contractId &&
                ['contract-profitability','contract-lifecycle-intelligence'].includes(key[0]));
            }}/>
        )}
      {canEdit && <div className="flex justify-end">
        <button
          onClick={() => setAmendmentOpen(true)}
          className="px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
        >
          Add Amendment
        </button>

        <AddAmendmentModal
          open={amendmentOpen}
          onClose={() => setAmendmentOpen(false)}
          assets={facilityAssets}
          defaultDate={new Date().toISOString().slice(0, 10)}
          onSubmit={async (payload) => {
            const draftRes = await createDraftAmendment(contractId, payload);
            console.log("Draft amendment created:", draftRes);
            await mutate();
            showSuccess("Draft amendment created");
          }}
        />
      </div>}
      {/* -------------------- Amendemnts ------------------------------ */}
      <FormCard title="Amendments">
        {(contract.amendments?.length ?? 0) === 0 ? (
          <p className="text-gray-500 italic">No amendments yet.</p>
        ) : (
          <div className="overflow-auto border rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 text-gray-700">
                <tr>
                  <th className="text-left px-3 py-2">#</th>
                  <th className="text-left px-3 py-2">Status</th>
                  <th className="text-left px-3 py-2">Effective</th>
                  <th className="text-left px-3 py-2">Type</th>
                  <th className="text-left px-3 py-2">Delta</th>
                  <th className="text-left px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                  {(contract.amendments ?? []).map((a: any, idx: number) => {
                    const currentStatus = a.status ?? "draft";
                    const canPreview = ["draft", "submitted", "approved"].includes(currentStatus);
                    const nextActions = AMENDMENT_TRANSITIONS[currentStatus] ?? [];

                    return (
                      <tr key={a._id ?? idx} className="border-t">
                        <td className="px-3 py-2 font-medium">{a.amendmentNumber ?? "—"}</td>
                        <td className="px-3 py-2">{a.status}</td>
                        <td className="px-3 py-2">
                          {a.date ? new Date(a.date).toLocaleDateString(undefined, { timeZone: "UTC" }) : "—"}
                        </td>
                        <td className="px-3 py-2">{a.changeType}</td>
                        <td className="px-3 py-2">{fmtMoney(a.totalDelta ?? 0)}</td>

                        <td className="px-3 py-2 flex gap-2">
                          <button
                            className="px-3 py-1 rounded border hover:bg-gray-50 disabled:opacity-60"
                            disabled={!canPreview}
                            title={!canPreview ? "Preview not available for this status" : "Preview impact"}
                            onClick={async () => {
                              try {
                                setPreviewError(null);
                                setPreviewData(null);
                                setPreviewOpen(true);
                                setPreviewLoading(true);
                                const data = await previewApplyAmendment(contractId, idx);
                                setPreviewData(data);
                              } catch (e: any) {
                                setPreviewError(e?.message ?? "Failed to load preview");
                              } finally {
                                setPreviewLoading(false);
                              }
                            }}
                          >
                            Preview
                          </button>

                          {!canEdit ? null : currentStatus === "applied" ? (
                            <span className="px-3 py-1 rounded bg-green-100 text-green-800 text-sm">
                              Applied
                            </span>
                          ) : (
                            <>
                              {nextActions.includes("submitted") && (
                                <button
                                  className="px-3 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                                  onClick={() =>
                                    handleAmendmentTransition(currentStatus, "submitted", idx)
                                  }
                                >
                                  Submit
                                </button>
                              )}

                              {nextActions.includes("approved") && (
                                <button
                                  className="px-3 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                                  onClick={() =>
                                    handleAmendmentTransition(currentStatus, "approved", idx)
                                  }
                                >
                                  Approve
                                </button>
                              )}

                              {nextActions.includes("applied") && (
                                <button
                                  className="px-3 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                                  onClick={() =>
                                    handleAmendmentTransition(currentStatus, "applied", idx)
                                  }
                                >
                                  Apply
                                </button>
                              )}

                              {nextActions.includes("declined") && (
                                <button
                                  className="px-3 py-1 rounded bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
                                  onClick={() =>
                                    handleAmendmentTransition(currentStatus, "declined", idx)
                                  }
                                >
                                  Decline
                                </button>
                              )}

                              {nextActions.includes("voided") && (
                                <button
                                  className="px-3 py-1 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
                                  onClick={() =>
                                    handleAmendmentTransition(currentStatus, "voided", idx)
                                  }
                                >
                                  Void
                                </button>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </FormCard>
      </div>
      <div hidden={section !== "Vendor agreements"} className="space-y-5">
      {/* -------------------- Vendor Links -------------------- */}
      <FormCard title="Vendor agreements">
        <div className="flex justify-end mb-4">
          {canEdit && <button
            onClick={openAddVendorLink}
            className="px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Add Vendor Link
          </button>}
        </div>

        {(vendorLinks?.length ?? 0) === 0 ? (
          <p className="text-gray-500 italic">No vendor links yet.</p>
        ) : (
          <div className="overflow-auto border rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 text-gray-700">
                <tr>
                  <th className="text-left px-3 py-2">Vendor</th>
                  <th className="text-left px-3 py-2">Coverage</th>
                  <th className="text-left px-3 py-2">Dates</th>
                  {canRead && <th className="text-left px-3 py-2">Annual Cost</th>}
                  <th className="text-left px-3 py-2">Assets</th>
                  <th className="text-left px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(vendorLinks ?? []).map((link: any) => (
                  <tr key={link._id ?? link.vendorId} className={target === link._id ? "border-t bg-blue-50" : "border-t"}
                    ref={row => { if (row && target === link._id && section === 'Vendor agreements' && !row.dataset.focused) {
                      row.dataset.focused = 'true';
                      row.scrollIntoView?.({block:'center'});
                    } }}>
                    <td className="px-3 py-2">
                      <div className="font-medium">{link.nameSnapshot ??
                        vendors?.find((v: any) => v._id === link.vendorId)?.name ??
                        "Vendor"}</div>
                      <div>{link.agreementNumber || "No agreement number"}</div>
                      <div className="text-gray-600 break-words">{link.description}</div>
                      {link.renewedFrom && <small>Renews {vendorLinks.find((x: any) => x._id === link.renewedFrom)?.agreementNumber ||
                        calendarDay(vendorLinks.find((x: any) => x._id === link.renewedFrom)?.endDate) || "prior agreement"}</small>}
                    </td>
                    <td className="px-3 py-2">
                      {coverageTypeLabel[link.coverageType] ?? link.coverageType ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      <span className={agreementStatus(link) === "Active" ? "font-medium text-emerald-700" : "text-gray-600"}>{link.datesUnverified ? 'Verify dates' : link.cancelled ? 'Cancellation recorded' : agreementStatus(link)}</span>
                      <div className="whitespace-nowrap">{calendarDay(link.startDate) || "—"} – {calendarDay(link.endDate) || "—"}</div>
                    </td>
                    {canRead && <td className="px-3 py-2">{link.annualCost == null ? "Unknown" : fmtMoney(link.annualCost)}</td>}
                    <td className="px-3 py-2">
                      {link.coveredAssetsCount ?? link.coveredAssetIds?.length ?? 0}
                      {(!!link.responsibility?.outOfCoverageAssetIds?.length || !!link.responsibility?.invalidReferenceCount)&&<p role="alert" className="text-amber-800">Out-of-coverage assignments retained; review required.</p>}
                    </td>
                    <td className="px-3 py-2 flex flex-wrap gap-2">{canRead && <>
                      <button
                        className="px-3 py-1 rounded border hover:bg-gray-50"
                        onClick={() => openVendorKpis(link)}
                      >
                        KPIs
                      </button>
                      <button
                        className="px-3 py-1 rounded border hover:bg-gray-50"
                        disabled={!canEdit} onClick={() => openEditVendorLink(link)}
                      >
                        Edit
                      </button>
                      {!readOnly && reportAllowed && selectedFacilityId && link.startDate && link.endDate &&
                        (link.hasHistory || calendarDay(link.startDate) < calendarDay(link.endDate)) &&
                        link.annualCost != null && link.coveredAssetIds?.length > 0 &&
                        <VendorChangePreview key={JSON.stringify([link.revisionCount,link.startDate,link.endDate,link.annualCost,link.coveredAssetIds])}
                          refresh={() => mutate()}
                          facilityId={selectedFacilityId} contractId={contractId} link={link}
                          coverage={contract.coveredAssets ?? []} assets={[...(facilityAssets ?? []), ...(assets ?? [])]} />}
                      {canEdit && link.endDate && <button className="px-3 py-1 rounded border text-emerald-800 hover:bg-emerald-50"
                        onClick={() => renewAgreement(link)}>Renew</button>}</>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </FormCard>
      {contract.coverage?.vendorResponsibility.overlaps.some(item=>item.status==='requires_review')&&<p role="alert" className="text-amber-800">Overlapping vendor responsibilities require review; exclusivity is not configured.</p>}
      </div>
      {canRead && <>
      <div hidden={section !== "Financials"} className="space-y-5">
      {billingAllowed && selectedFacilityId && <FinancialPerformance readOnly={readOnly}
        contractId={contractId} facilityId={selectedFacilityId} initialMonth={month} vendorLinks={vendorLinks}
        showing={section === 'Financials'} navigate={navigateSection} openInvoice={openInvoice}
        openMonth={value => { setMonth(value); navigateSection('Equipment billing'); }} />}
      <h2 className="font-semibold text-lg">Contract value and year-to-date results</h2>
      {valueError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Unable to calculate contract value for the selected date.
        </div>
      )}

      <ContractValuePanel asOf={asOf} setAsOf={setAsOf} value={value} loading={valueLoading} />

      {canRead && <ContractProfitabilityPanel financialViewer={canRead} contractId={contractId} contractType={contract.type} financiallyLive={financiallyLive} asOf={asOf} />}
      <FormCard title="Top Cost Assets (YTD)">
        {!value ? (
          <p className="text-gray-500 italic">Loading contract value…</p>
        ) : (
          (() => {
            const assetIndex = new Map(
              (overview.assets ?? []).map((a) => [a._id, a])
            );

            const topCosts = (overview.assetCosts ?? []).slice(0, 5);

            return (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500 border-b">
                      <th className="py-2">Asset</th>
                      <th className="py-2">WO</th>
                      <th className="py-2">Labor</th>
                      <th className="py-2">Travel</th>
                      <th className="py-2">Parts</th>
                      <th className="py-2">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topCosts.map((row) => {
                      const a = assetIndex.get(row.assetId);
                      const label = a
                        ? `${a.manufacturer ?? ""} ${a.model ?? ""} (${a.serialNumber ?? "SN?"})`
                        : row.assetId;

                      return (
                        <tr key={row.assetId} className="border-b last:border-b-0">
                          <td className="py-2 pr-4">{label}</td>
                          <td className="py-2">{row.woCount}</td>
                          <td className="py-2">{row.laborHours.toFixed(2)}h</td>
                          <td className="py-2">{row.travelHours.toFixed(2)}h</td>
                          <td className="py-2">{fmtMoney(row.partsCost)}</td>
                          <td className="py-2 font-medium">{fmtMoney(row.totalCost)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

              </div>
            );
          })()
        )}
      </FormCard>
      </div>
      <div hidden={section !== "History"} className="space-y-5">
      <div className="mt-6 space-y-6">
        <ContractValueChart rows={value?.fullTimeline || []} />
        <ContractTimelineTable
          title="Applied events (as-of)"
          rows={value?.appliedEventsAsOf || []}
          onRowClick={openEvent}
          />
        <ContractTimelineTable
          title="Full timeline"
          rows={value?.fullTimeline || []}
          onRowClick={openEvent}
          />

        <TimelineEventDetailsModal
          event={selectedEvent}
          open={eventModalOpen}
          onClose={closeEvent}
        />
      </div>
      </div>
      </>}
      <PreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        data={previewData}
        loading={previewLoading}
        error={previewError}
      />

      <VendorLinkModal locked={administrativeEdit}
        vendorError={vendorError} coverage={overview?.contract.coveredAssets ?? []}
        open={vendorModalOpen}
        onClose={() => setVendorModalOpen(false)}
        mode={vendorModalMode}
        form={vendorForm}
        setForm={setVendorForm}
        vendors={vendors ?? []}
        assets={[...(facilityAssets ?? []), ...(assets ?? [])]}
        onSubmit={handleVendorSubmit}
      />

      <VendorKpiModal
        open={vendorKpiOpen}
        onClose={() => setVendorKpiOpen(false)}
        link={selectedVendorLink}
        loading={vendorKpiLoading}
        error={vendorKpiError}
        data={vendorKpiData}
      />

    </div>
  );
}

  function VendorLinkModal({
    locked, open,
    onClose,
    mode,
    form,
    setForm,
    vendors,
    assets,
    onSubmit, vendorError, coverage,
  }: {
    locked: boolean;
    vendorError: string | null;
    coverage: string[];
    open: boolean;
    onClose: () => void;
    mode: "add" | "edit";
    form: {
      datesUnverified:boolean; agreementNumber: string; description: string; renewedFrom: string;
      linkId: string;
      vendorId: string;
      coverageType: "full" | "pm-only" | "parts-only" | "labor-only" | "t&m";
      startDate: string;
      endDate: string;
      annualCost: string;
      deductible: string;
      notes: string;
      coveredAssetIds: string[];
      originalAssetIds: string[];
    };
    setForm: React.Dispatch<
      React.SetStateAction<{
        datesUnverified:boolean; agreementNumber: string; description: string; renewedFrom: string;
        linkId: string;
        vendorId: string;
        coverageType: "full" | "pm-only" | "parts-only" | "labor-only" | "t&m";
        startDate: string;
        endDate: string;
        annualCost: string;
        deductible: string;
        notes: string;
        coveredAssetIds: string[];
        originalAssetIds: string[];
      }>
    >;
    vendors: any[];
    assets: any[];
    onSubmit: () => void;
  }) {
    if (!open) return null;

    return (
      <div className="fixed inset-0 z-50">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b flex items-start justify-between">
              <div>
                <h2 className="text-xl font-semibold">
                  {form.renewedFrom ? "Renew agreement" : mode === "add" ? "Add Vendor Link" : "Edit Vendor Link"}
                </h2>
                <p className="text-sm text-gray-500">
                  {form.renewedFrom ? "This creates a new term. Check the copied equipment and enter the new price." : "Dates include the last day. For split coverage, enter only this group’s annual cost."}
                </p>
              </div>
              <button onClick={onClose} className="text-gray-500 hover:text-gray-700 px-2 py-1">✕</button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Vendor</label>
                  <select
                    className="mt-1 w-full border rounded px-3 py-2"
                    disabled={mode === "edit" || !!form.renewedFrom}
                    value={form.vendorId}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, vendorId: e.target.value }))
                    }
                  >
                    <option value="">Select vendor…</option>
                    {vendors?.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium">Coverage Type</label>
                  <select
                    className="mt-1 w-full border rounded px-3 py-2"
                    disabled={locked} value={form.coverageType}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        coverageType: e.target.value as any,
                      }))
                    }
                  >
                    <option value="full">Full</option>
                    <option value="pm-only">PM Only</option>
                    <option value="parts-only">Parts Only</option>
                    <option value="labor-only">Labor Only</option>
                    <option value="t&m">T&M</option>
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium">Agreement number
                    <input className="mt-1 w-full border rounded px-3 py-2" maxLength={100}
                      value={form.agreementNumber} onChange={e => setForm(f => ({...f, agreementNumber:e.target.value}))}/>
                  </label>
                </div>
                <div>
                  <label className="text-sm font-medium">Description
                    <input className="mt-1 w-full border rounded px-3 py-2" maxLength={500}
                      value={form.description} onChange={e => setForm(f => ({...f, description:e.target.value}))}/>
                  </label>
                </div>
                <div>
                  <label className="text-sm font-medium">Start Date</label>
                  <input
                    type="date"
                    className="mt-1 w-full border rounded px-3 py-2"
                    disabled={locked} aria-label="Start date" value={form.startDate}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, startDate: e.target.value }))
                    }
                  />
                </div>

                <div>
                  <label className="text-sm font-medium">End Date</label>
                  <input
                    type="date"
                    className="mt-1 w-full border rounded px-3 py-2"
                    disabled={locked} aria-label="End date" value={form.endDate}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, endDate: e.target.value }))
                    }
                  />
                </div>

                <div>
                  <label className="text-sm font-medium">Annual Cost</label>
                  <input
                    type="number"
                    step="0.01"
                    className="mt-1 w-full border rounded px-3 py-2"
                    disabled={locked} aria-label="Annual cost" value={form.annualCost}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, annualCost: e.target.value }))
                    }
                  />
                </div>

                <div>
                  <label className="text-sm font-medium">Deductible (optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="mt-1 w-full border rounded px-3 py-2"
                    value={form.deductible}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, deductible: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Notes</label>
                <textarea
                  className="mt-1 w-full border rounded px-3 py-2"
                  rows={3}
                  value={form.notes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, notes: e.target.value }))
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium">Covered Assets</label>
                {locked ? <p>Use History to record a dated change to pricing or equipment.</p> :
                  <VendorResponsibilityPicker assets={assets} coverage={coverage} selected={form.coveredAssetIds} onChange={ids=>setForm(f=>({...f,coveredAssetIds:ids}))}/>}
                <label className="block my-3"><input type="checkbox" checked={form.datesUnverified}
                  onChange={e=>setForm(f=>({...f,datesUnverified:e.target.checked}))}/> Flag dates for verification on the renewal dashboard</label>
                {vendorError&&<p role="alert" className="text-red-700">{vendorError}</p>}
              </div>
            </div>

            <div className="p-5 border-t flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded border hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onSubmit}
                className="px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {form.renewedFrom ? "Save renewal" : mode === "add" ? "Add Vendor" : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
