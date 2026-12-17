const preventiveTypes = new Set(['Planned Maintenance', 'Preventive Maintenance', 'PM']);

export function isPreventiveMaintenance(order) {
  return preventiveTypes.has(order.workOrderType ?? order.type);
}
