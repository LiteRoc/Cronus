import type { WorkOrderCosts, EconomicPricing } from './WorkOrderCosts';
// src/types/WorkOrders.ts

export interface VendorService {
  serviceRevision?: number;
  vendorId?: string | null;
  vendorName?: string;
  vendorWorkOrderNumber?: string;
  technician?: string;
  serviceDate?: string | null;
  coverage?: string;
  partsSuppliedBy?: string;
  serviceNotes?: string;
  laborHours?: number | null;
  travelHours?: number | null;
  invoiceNumber?: string;
  poNumber?: string;
  sourceDocument?: string;
  reportedInvoiceTotal?: number | null;
}

export interface WorkOrder {
  vendorService?: VendorService | null;
  vendorReport?: { uploadedAt: string; size: number };
  costs?: WorkOrderCosts;
  economics?: { schemaVersion: number; revision: number; origin: string; changedAt?: string; changedBy?: string; unresolvedLegacyComponents?: string[] };
  _id: string;
  workOrderNumber: number;
  assetId: {
    _id: string;
    ctrlNumber: string;
    manufacturer: string;
    model: string;
    serialNumber: string;
  };
  workOrderType: string;
  description: string;
  status: 'Open'|'Requested'|'In Progress'|'Archived'|'In_Progress'|'On_Hold'|'Completed'|'Cancelled'|'Closed';
  priority: 'Low'|'Normal'|'High'|'Urgent';
  requestDate: string;
  procedures?: WorkOrderProcedure[];
  createdAt: string;
  scheduledDate: string;
  completionDate?: string;
  assignedTo: AssignedTo | string;
  timeLogs: TimeLog[];
  travelLogs: TravelLog[];
  partsUsed: PartsUsed[];
  testEquipmentUsed: TestEquipmentUsed[];
  updatedAt: string;
  dueDate: string;
  taskResults: TaskResult[]; // Store task results at the work order level
};

// NEW: payload shape for creating a WO (IDs, not objects)
export interface WorkOrderCreatePayload {
  assetId: string;
  title?: string;
  description?: string;
  scheduledDate?: string;
  workOrderType?: import('./workOrderTypes').WorkOrderType;
  priority?: 'low'|'normal'|'high'|'urgent';
  assignedTo?: string; // <- userId string
  requestedBy?: string | null; // Business requester, distinct from creator/assignee
};

export type WorkOrderFilters = {
  search?: string;
  status?: string;
  workOrderType?: string;
  priority?: string;
  assignedTo?: string;
  assetId?: string;
  facilityId?: string;
  departmentId?: string;
  manufacturer?: string;
  startDate?: string;
  endDate?: string;
};

export interface AssignedTo {
  _id: string;
  username: string;
  email: string;
};

export interface NewTimeLog {
  workDate?: string;
  timeSpent: number;
  description: string;
};

export type TimeLogCorrection = Partial<Pick<NewTimeLog, 'timeSpent' | 'description' | 'workDate'>>;

export interface NewTravelLog {
  travelTime: number;
  note?: string;
}

export interface TimeLog {
  workDate?: string | null;
  laborRate?: number | null;
  laborCost?: number | null;
  pricing?: EconomicPricing | null;
  _id: string,
  userId: {
    _id: string;
    username: string;
    email: string;
  }
  timeSpent: number;
  description: string;
  timestamp: string;
};
  
export interface TravelLog {
  workDate?: string | null;
  travelCost?: number | null;
  pricing?: EconomicPricing | null;
  userId: {
    _id: string;
    username: string;
    email: string;
  }
  travelTime: number;
  timestamp: string;
  _id: string;
};

export type PopulatedPart = {
  _id: string;
  partNumber?: string;
  description?: string;
};

export type PartsUsed = {
  unitCost?: number | null;
  extendedCost?: number | null;
  pricing?: EconomicPricing | null;
  _id?: string;
  partId: string | PopulatedPart;
  quantity: number;
  note?: string;
  usedBy?: { _id: string; name?: string };
  usedAt?: string;
};

// partial embedded version of the Procedure
export interface WorkOrderProcedure {
  _id: string;
  name: string;
  taskResults: TaskResult[];
}

// Represents the result of a task for a specific procedure
export interface TaskResult {
  taskId: string; // Reference to the associated Task
  label: string,
  type: "pass/fail" | "measurement" | "comment"; // Task type
  value: boolean | number | string | null; // Either Pass/Fail (boolean) or a measurement (number)
  unitOfMeasure?: string | null,
  measurementSnapshot?: {
    version: 1;
    type: 'measurement';
    unit: string;
    customUnitLabel: string | null;
    minValue: number | null;
    maxValue: number | null;
    required: boolean;
  };
  resultVersion?: 1;
  completed?: boolean;
  passed?: boolean | null,
  comment?: string,
  minValue?: number; // Optional minimum value (for measurement)
  maxValue?: number; // Optional maximum value (for measurement)
  submittedBy?: string | null;
  submittedAt?: string | null,
  timestamp?: string; // Legacy TaskResult timestamp
  _id?: string; // Optional MongoDB ID for the task result
};

export type PopulatedTestEquipment = {
  _id: string;
  assetTag?: string;
  model?: string;
  manufacturer?: string;
};

export type TestEquipmentUsed = {
  _id?: string;
  equipmentId: string | PopulatedTestEquipment;
  usedBy?: { _id: string; name?: string };
  usedAt?: string;
  note?: string;
};
