export const workOrderTypes = [
  'Corrective Maintenance',
  'Planned Maintenance',
  'Initial Inspection',
  'Administrative',
  'Equipment Evaluation',
  'Troubleshooting',
  'Consultation',
  'Consumable',
  'Other',
] as const;

export type WorkOrderType = typeof workOrderTypes[number];

// Filters use the exact stored value, including legacy maintenance labels.
export const workOrderTypeFilters = [...workOrderTypes, 'Preventive Maintenance', 'PM', 'CM', 'Corrective'];
