// Match stored labels exactly so ambiguous historical descriptions never count as PM.
const PM_TYPES = ['Planned Maintenance', 'Preventive Maintenance', 'PM'];
const CORRECTIVE_TYPES = ['Corrective Maintenance', 'CM'];

function validType(value) {
  return typeof value === 'string' && value.length <= 120 && value.trim().length > 0;
}

module.exports = { PM_TYPES, CORRECTIVE_TYPES, validType };
