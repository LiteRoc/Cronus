import { useFinancialAccess } from '@/hooks/useFinancialAccess';
import { workOrderTypes } from '@/types/workOrderTypes';
import WorkOrderCostReview from './components/WorkOrderCostReview';
import VendorServiceSection from './components/VendorServiceSection';
import WorkOrderCostSummary from './components/WorkOrderCostSummary';
//src/pages/EditWorkOrder/EditWorkOrderPage.tsx

import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useWorkOrderForm } from "./hooks/useWorkOrderForm";
import { useWorkOrderActions } from "./hooks/useWorkOrderActions";
import WorkOrderFormFields from "./components/WorkOrderFormFields";
import { FaArrowLeft } from "react-icons/fa";
import TimeAndTravelLogs from "./components/TimeAndTravelLogs";
import { useUser } from "@/context/UserContext";
import { Button, FormCard } from "@/components/ui";
import { showError, showSuccess } from "@/utils/toastUtils";
import AddTimeLogModal from "./modals/AddTimeLogModal";
import ProcedureTaskResults from "./components/ProcedureTaskResults";
import PerformProcedureModal from "./modals/PerformProcedureModal";
import AddProcedureModal from "./modals/AddProcedureModal";
import ViewTaskModal from "./modals/ViewTaskResutsModal";
import { useProcedures } from "./hooks/useProcedures";
import PartsUsedSection from "./components/PartsUsedSection";
import AddPartModal from "./modals/AddPartModal";
import TestEquipmentSection from "./components/TestEquipmentSection";
import AddTestEquipmentModal from "./modals/AddTestEquipmentModal";
import { useTestEquipment } from "./hooks/useTestEquipment";

const EditWorkOrderPage: React.FC = () => {
  const { id: workOrderId } = useParams<{ id: string }>();
  const { user } = useUser();
  const { canRead, canEdit } = useFinancialAccess();
  const userId = (user as any)?._id || (user as any)?.id || "";
  const navigate = useNavigate();

  const [isAddLogModalOpen, setIsAddLogModalOpen] = useState(false);
  const [isShowPerformModalOpen, setShowPerformModalOpen] = useState(false);
  const [isShowResultsModalOpen, setShowResultsModalOpen] = useState(false);
  const [showAddProcedureModal, setShowAddProcedureModal] = useState(false);
  const [selectedProcedureId, setSelectedProcedureId] = useState<string | null>(null);
  const [showAddPartModal, setShowAddPartModal] = useState(false);
  const [showAddTestEquipModal, setShowAddTestEquipModal] = useState(false);

  const {
    workOrder,
    isLoading,
    isError,
    isSaving,
    handleChange,
    updateField,
    saveWorkOrder,
    mutate
  } = useWorkOrderForm(workOrderId || "");

  const {
    addTimeLog,
    updateTimeLog,
    deleteTimeLog,
    addTravelLog,
    updateTravelLog,
    deleteTravelLog,
    deleteProcedure,
    attachProcedure,
    updateTaskResults,
    addPart,
    deletePart,
    addTestEquip,
    deleteTestEquip,
    // plus others: assignProcedureToWorkOrder, addPartUsed, etc.
  } = useWorkOrderActions(mutate);

  const { procedures } = useProcedures();
  //const { procedure: selectedProcedure } = useProcedureById(selectedProcedureId);
  const selectedProcedure = workOrder?.procedures?.find(
    (p) => p._id === selectedProcedureId
  );

  const [draft, setDraft] = useState<{ id: string; type: string } | null>(null);
  const canUseParts = user?.role === 'admin' || user?.role === 'technician';

  const { testEquip } = useTestEquipment();

  console.log("Selected Procedure's TaskResults being retrieved:", selectedProcedure?.taskResults);

  if (!workOrderId) return <p className="p-4 text-red-500">Invalid Work Order ID</p>;
  if (isLoading) return <p className="p-4">Loading work order...</p>;
  if (isError || !workOrder) return <p className="p-4 text-red-500">Failed to load work order.</p>;

  const storedType = workOrder.workOrderType || '';
  const selectedType = draft && draft.id === workOrderId ? draft.type : storedType;
  const canEditType = canUseParts && ['Open', 'Requested', 'In Progress'].includes(workOrder.status);
  const typeChanged = canEditType && selectedType !== storedType;
  const saveType = async () => {
    try {
      await saveWorkOrder({ workOrderType: selectedType });
      setDraft(null);
      showSuccess('Work order type saved');
    } catch {
      showError('Unable to save work order type');
    }
  };

  const handleCloseWorkOrder = async () => {
    try {
      await saveWorkOrder({
        status: "Completed",
        completionDate: workOrder.completionDate || new Date().toISOString(),
      });
      showSuccess("Work order completed");
    } catch (error) {
      console.error("Failed to complete work order:", error);
      showError("Failed to complete work order");
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <button className="flex items-center text-blue-600 hover:underline" onClick={() => navigate(-1)}>
          <FaArrowLeft className="mr-2" /> Back
        </button>
        <Button
          onClick={handleCloseWorkOrder}
          variant="outline"
          size="md"
          disabled={isSaving || typeChanged || workOrder.status === "Archived" || workOrder.status === "Completed" || workOrder.status === "Closed"}
        >
          {workOrder.status === "Completed" || workOrder.status === "Closed"
            ? "Work Order Completed"
            : "Complete Work Order"}
        </Button>
      </div>

      <h1 className="text-2xl font-bold mb-6">Edit Work Order</h1>

      <div className="mb-4 flex flex-wrap gap-3 items-center">
        <label htmlFor="order-type" className="font-medium">Work Order Type</label>
        {canEditType ? <>
          <select id="order-type" className="border rounded p-2" disabled={isSaving}
            value={selectedType} onChange={e => setDraft({ id: workOrderId, type: e.target.value })}>
            {!workOrderTypes.some(type => type === storedType) &&
              <option value={storedType}>{storedType || 'Not recorded'}</option>}
            {workOrderTypes.map(type => <option key={type}>{type}</option>)}
          </select>
          {typeChanged && <>
            <button type="button" className="text-blue-700 underline" disabled={isSaving} onClick={saveType}>Save type</button>
            <button type="button" disabled={isSaving} onClick={() => setDraft(null)}>Cancel</button>
            <span className="text-sm">Save or cancel before completing this work order.</span>
          </>}
        </> : <span>{storedType || 'Not recorded'}</span>}
      </div>

      <WorkOrderFormFields
        workOrder={workOrder}
        isReadOnly={false}
        handleChange={handleChange}
        updateField={updateField}
      />

      {canRead && <WorkOrderCostSummary costs={workOrder.costs} />}
      {canEdit && user?.role === 'admin' && workOrder.status === 'Completed' &&
        <WorkOrderCostReview key={workOrderId} id={workOrderId} revision={workOrder.economics?.revision ?? 0}
          onSaved={patch => mutate(current => current && ({ ...current, ...patch }), false)} />}
      <VendorServiceSection canRead={canRead} canEdit={canEdit} key={workOrderId} workOrder={workOrder}
        onSaved={patch => mutate(current => current && ({ ...current, ...patch }), false)} />
      {/* Add Time Log Button */}
      <div className="flex justify-end">
        <Button
          onClick={() => setIsAddLogModalOpen(true)}
          variant="default" // or "outline", "ghost", "destructive"
          size="md"         // or "sm", "lg"
          className="mt-4"
        >
          + Add Internal Time / Travel
        </Button>
      </div>

      {/* Time & Travel Logs */}
      <TimeAndTravelLogs
        workOrder={workOrder}
        userId={userId}
        onEditTimeLog={updateTimeLog}
        onEditTravelLog={updateTravelLog}
        onDeleteTimeLog={deleteTimeLog}
        onDeleteTravelLog={deleteTravelLog}
      />

      {/* Add Procedure */}
      <div className="flex justify-end">
        <Button
          onClick={() => setShowAddProcedureModal(true)}
          variant="default" // or "outline", "ghost", "destructive"
          size="md"         // or "sm", "lg"
          className="mt-4"
        >
          + Add Procedure
        </Button>
      </div> 
      
      {/* Task Resutls /  Add Procedure*/}
      {workOrder.procedures && workOrder.procedures.length > 0 ? (
      <ProcedureTaskResults
        workOrder={workOrder}
        onDeleteProcedure={(procedureId: string) =>
          deleteProcedure(workOrderId, procedureId)
        }
        onShowPerformModal={(procedureId: string) => {
          setSelectedProcedureId(procedureId);
          setShowPerformModalOpen(true)}
        }
        onShowResultsModal={(procedureId: string) => {
          setSelectedProcedureId(procedureId)
          setShowResultsModalOpen(true)}
        }
      />
      ) : (
        <FormCard title="Procedure">
          <div className="mb-4 p-4 border bg-gray-50 rounded text-gray-600 flex justify-between">
            <span>No procedure attached</span>
            <button
              type="button"
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
              onClick={() => setShowAddProcedureModal(true)}
            >
              + Add Procedure
            </button>
          </div>
        </FormCard>
        
      )}

      <PartsUsedSection
        workOrder={workOrder}
        canUseParts={canUseParts}
        refresh={canEdit && user?.role === 'admin' ? () => mutate() : undefined}
        onShowAddPartModal={() => setShowAddPartModal(true)}
        onDeletePart={(partId: string, usageId?: string) =>
          deletePart(workOrderId, partId, usageId)
        }
      />

      <TestEquipmentSection
        workOrder={workOrder}
        onShowAddTestEquipModal={() => setShowAddTestEquipModal(true)}
        onDeleteTestEquip={(equipmentId: string) => 
          deleteTestEquip(workOrderId, equipmentId)
        }
      />
      

      {isAddLogModalOpen && (
        <AddTimeLogModal
          onAddTime={async (log) => {
            await addTimeLog(workOrderId, { ...log, userId });
          }}
          onAddTravel={async (log) => {
            await addTravelLog(workOrderId, { ...log, userId, note: log.note || "" });
          }}

          onClose={() => setIsAddLogModalOpen(false)}
        />
      )}

      {showAddProcedureModal && (
        <AddProcedureModal
          procedures={procedures}
          onAttachProcedure={async (procedureId: string) => 
            await attachProcedure(workOrderId, procedureId)
          }
          onClose={() => setShowAddProcedureModal(false)}
        />
      )}

      {isShowPerformModalOpen && selectedProcedure && (
        <PerformProcedureModal
          procedure={selectedProcedure}
          onSubmitResults={async (results) => {
            if (!selectedProcedureId) return; 
            await updateTaskResults(workOrderId, selectedProcedureId, results)
          }}
          onClose={() => {
            setShowPerformModalOpen(false)
            setSelectedProcedureId(null); // clear selection when modal closes
          }}
          userId={userId}
          userName={user?.username || ""}
        />
      )}

      {isShowResultsModalOpen && selectedProcedure && (
        <ViewTaskModal
          onClose={() => {
            setShowResultsModalOpen(false)
            setSelectedProcedureId(null)
          }}
          taskResults={selectedProcedure.taskResults}
        />
      )}

      {canUseParts && showAddPartModal && (
        <AddPartModal
          workOrderId={workOrderId}
          onAttachPart={async (partId, quantity, source) =>
            await addPart(workOrderId, partId, quantity, source)
          }
          onClose={() => setShowAddPartModal(false)}
        />
      )}

      {showAddTestEquipModal && (
        <AddTestEquipmentModal
          equip={testEquip}
          onAttachEquip={async (equipId: string) => {
            await addTestEquip(workOrderId, equipId);
          }}
          onClose={() => setShowAddTestEquipModal(false)}
        />
      )}
    </div>
  );
};

export default EditWorkOrderPage;
