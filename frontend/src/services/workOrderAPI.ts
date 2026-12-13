//src/services/workOrderAPI.ts

import apiClient from "./apiClient";
import { WorkOrder, WorkOrderCreatePayload, WorkOrderFilters, Procedure, TaskResult, TimeLogCorrection, TravelLog } from "@/types";

export async function fetchWorkOrders(
  facilityId: string | undefined,
  filters: WorkOrderFilters,
  page: number,
  pageSize: number
) {
  // Build query params
  const params = new URLSearchParams();
  if (page) params.set("page", String(page));
  if (pageSize) params.set("limit", String(pageSize));
  Object.entries(filters || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") params.append(k, String(v));
  });

  // GET /workorders
  const { data } = await apiClient.get(`/workorders?${params.toString()}`, {
    // facility header is injected by axios interceptor from FacilityContext
    headers: facilityId ? { "x-facility-id": facilityId } : undefined,
  });

  // Accept both top-level counts and older nested pagination.
  const items = data?.items ?? [];
  const pagination = data?.pagination ?? {};
  return {
    workOrders: items,
    currentPage: data.page ?? pagination.page ?? 1,
    totalPages: Math.max(1, data.totalPages ?? pagination.pages ?? 1),
    totalWorkOrders: data.total ?? pagination.total ?? items.length,
  };
}

export const workOrdersByStatus = async (status: string): Promise<WorkOrder[]> => {
  try {
    const response = await apiClient.get<WorkOrder[]>(`/workorders?status=${status}`);
    if (!Array.isArray(response.data)) {
      console.error("Invalid response format:", response);
      throw new Error("Expected an array of work orders");
    }
    console.log('API Resonose:', response.data);
    return response.data;
  } catch (error) {
    console.error("Error in workOrdersByStatus:", error);
    throw error;
  }
};

export const workOrderByType = async (type: string): Promise<WorkOrder[]> => {
  try {
    const response = await apiClient.get<WorkOrder[]>(`/workorders?type=${type}`);
    if (!Array.isArray(response.data)) {
      console.error("Invalide response format:", response);
      throw new Error("Expected an array of work orders");
    }
    console.log('API Resonose:', response.data);
    return response.data;
  } catch (error) {
    console.error("Error in workOrdersByType:", error);
    throw error;
  }
};

type ServiceResult = Pick<WorkOrder, 'vendorService' | 'costs' | 'economics' | 'updatedAt'>;

export async function saveVendorService(id: string, changes: Record<string, string | number | null>) {
  const response = await apiClient.patch<ServiceResult>(`/workorders/${id}/vendor-service`, changes);
  return response.data;
}

export async function attachVendorReport(id: string, file: File) {
  const response = await apiClient.put<Pick<WorkOrder, 'vendorReport'>>(
    `/workorders/${id}/vendor-service/report`, file, { headers: { 'Content-Type': 'application/pdf' } }
  );
  return response.data;
}

export async function downloadVendorReport(id: string) {
  const response = await apiClient.get<Blob>(`/workorders/${id}/vendor-service/report`, { responseType: 'blob' });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'vendor-service.pdf';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export const fetchWorkOrder = async (id: string): Promise<WorkOrder> => {
  try {
    const response = await apiClient.get<WorkOrder>(`/workorders/${id}`);
    return response.data;
  } catch (error) {
    console.error('Error in getWorkOrderById:', error);
    throw error;
  }
};

export const addWorkOrder = async (newWorkOrder: Partial<WorkOrderCreatePayload>) => {
  try {
    const response = await apiClient.post<WorkOrder>("/workorders", newWorkOrder);
    return response.data;
  } catch (err) {
    console.error("Error creating work order:", err);
    throw err;
  }
};

export const updateWorkOrder = async (id: string, updates: Partial<WorkOrder>): Promise<WorkOrder> => {
  const response = await apiClient.put<{ workOrder: WorkOrder }>(`/workorders/${id}`, updates);
  return response.data.workOrder;
};

export const removeWorkOrder = async (id: string) => apiClient.delete(`/workorders/${id}`);

export const addTimeLog = async (
  workOrderId: string,
  timeLog: { userId: string, timeSpent: number; description: string; workDate?: string }
): Promise<void> => {
  console.log('Receiving time log:', timeLog);
  await apiClient.post(`/workorders/${workOrderId}/time-logs`, {
    //userId: "YOUR_USER_ID", // Replace with actual user ID (e.g., from context)
    timeSpent: timeLog.timeSpent, description: timeLog.description, ...(timeLog.workDate ? {workDate:timeLog.workDate}:{}),
  });
};

export const addTravelLog = async (
  workOrderId: string,
  travelLog: { userId: string; travelTime: number; note?: string; workDate?: string }
) => {
  const response = await apiClient.post(`/workorders/${workOrderId}/travel-logs`, {travelTime:travelLog.travelTime,note:travelLog.note,workDate:travelLog.workDate});
  return response.data;
};

export const updateTimeLog = async (workOrderId: string, timeLogId: string, updates: TimeLogCorrection): Promise<WorkOrder> => {
  const payload = Object.fromEntries(['timeSpent', 'description', 'workDate']
    .filter(key => Object.prototype.hasOwnProperty.call(updates, key))
    .map(key => [key, updates[key as keyof TimeLogCorrection]]));
  const response = await apiClient.patch<{ message: string; workOrder: WorkOrder }>(`/workorders/${workOrderId}/time-logs/${timeLogId}`, payload);
  return response.data.workOrder;
}

export const updateTravelLog = async (workOrderId: string, travelLogId: string, updates: Partial<TravelLog>): Promise<TravelLog> => {
  const response = await apiClient.patch<TravelLog>(`/workorders/${workOrderId}/travel-logs/${travelLogId}`, updates);
  return response.data;
}

export const deleteTimeLog = async (workOrderId: string, timeLogId: string) => apiClient.delete(`/workorders/${workOrderId}/time-logs/${timeLogId}`);

export const deleteTravelLog = async (workOrderID: string, travelLogId: string) => apiClient.delete(`/workorders/${workOrderID}/travel-logs/${travelLogId}`);

export const assignProcedureToWorkOrder = async (
  workOrderId: string,
  procedureId: string
): Promise<void> => {
  const response = await apiClient.patch(`/workorders/${workOrderId}/procedure`, {
    procedureId,
  });
  return response.data;
};

export const updateProcedureResults = async (
  workOrderId: string,
  procedureId: string,
  taskResults: TaskResult[]
): Promise<void> => {
  const response = await apiClient.patch(
    `/workorders/${workOrderId}/procedure/${procedureId}/task-results`,
    { taskResults: taskResults.map(({ taskId, type, value, comment }) => ({ taskId, type, value, comment })) }
  );
  return response.data;
};

// Reuse this to assign and update a procedure on a work order
export const updateProcedureOnWorkOrder = async (
  workOrderId: string,
  taskResults: TaskResult[]
): Promise<Procedure> => {
  const response = await apiClient.put<Procedure>(
    `/workorders/${workOrderId}/procedure`,
    { taskResults }
  );
  return response.data;
};

export const removeProcedure = async (workOrderId: string, procedureId: string) => 
  (apiClient.delete(`/workorders/${workOrderId}/procedure/${procedureId}`));

export type EquipmentAcknowledgement = { message: string };

export const addTestEquipToWorkOrder = async (
  workOrderId: string,
  equipmentId: string
): Promise<EquipmentAcknowledgement> => {
  const { data } = await apiClient.post<EquipmentAcknowledgement>(
    `/workorders/${workOrderId}/test-equipment`,
    { equipmentId }
  );
  return data;
};

export const removeTestEquipFromWorkOrder = async (workOrderId: string, testEquipId: string): Promise<EquipmentAcknowledgement> => {
  const { data } = await apiClient.delete<EquipmentAcknowledgement>(`/workorders/${workOrderId}/test-equipment/${testEquipId}`);
  return data;
}

export const getWorkOrderParts = async (workOrderId: string) => {
  const { data } = await apiClient.get(`/workorders/${workOrderId}/parts`);
  return data;
};

export const addPartToWorkOrder = async (workOrderId: string, partId: string, quantity: number, supplySource?: import("@/types/Part").SupplySource) => {
  const { data } = await apiClient.post(`/workorders/${workOrderId}/parts`, { partId, quantity, supplySource });
  return data;
};

export const updatePartUsed = async (
  workOrderId: string,
  partId: string,
  update: Partial<{ quantity: number }>
) => {
  const { data } = await apiClient.put(`/workorders/${workOrderId}/parts/${partId}`, update);
  return data;
};

export const deletePartFromWorkOrder = async (workOrderId: string, partId: string, usageId?: string) => {
  const { data } = await apiClient.delete(`/workorders/${workOrderId}/${usageId ? `part-usages/${usageId}` : `parts/${partId}`}`);
  return data;
};


export type CostCategory = 'labor' | 'travel' | 'parts';
export type VendorDecision = 'none' | 'covered' | 'no_charge' | 'recorded' | 'invoice';
export interface CostReview {
  token: string;
  revision: number;
  approved: boolean;
  items: Array<{ key: CostCategory; count: number; amount: number; blockers: string[] }>;
  vendor: Partial<Record<VendorDecision, number>>;
  vendorName?: string;
  history: Array<{
    action: 'approve' | 'revoke' | 'invalidated'; revision: number; actor: string;
    at: string; evidence: string; total?: number | null; vendor?: VendorDecision;
  }>;
}

export async function getCostReview(id: string) {
  return (await apiClient.get<CostReview>(`/workorders/${id}/cost-review`)).data;
}

type ReviewDecision = { token: string; evidence: string } & (
  | { action: 'revoke' }
  | ({ action: 'approve'; vendor: VendorDecision } & Record<CostCategory, boolean>)
);

export async function saveCostReview(id: string, decision: ReviewDecision) {
  type Result = Pick<WorkOrder, 'economics' | 'costs' | 'updatedAt'> & { review: CostReview };
  return (await apiClient.post<Result>(`/workorders/${id}/cost-review`, decision)).data;
}
