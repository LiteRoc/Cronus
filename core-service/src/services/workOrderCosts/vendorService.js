const { mutate, error } = require('./mutate');
const { pick } = require('../operationalOwnership');
const { date } = require('../internalCostRates');

const limits = { vendorName: 200, vendorWorkOrderNumber: 100, technician: 150,
  partsSuppliedBy: 150, serviceNotes: 4000, invoiceNumber: 100, poNumber: 100, sourceDocument: 500 };
const coverage = ['contract', 'warranty', 'time_materials', 'no_charge', 'pending_invoice', ''];
const amounts = ['laborHours', 'travelHours', 'reportedInvoiceTotal'];

const { protectedText } = require('../financialPrivacy');
async function record(filter, body, actor, financialAccess) {
  const { expectedRevision, ...changes } = pick(body,
    ['expectedRevision', ...Object.keys(limits), 'serviceDate', 'coverage', ...amounts], true);
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || !Object.keys(changes).length)
    throw error(400, 'Supply the service revision and changes');
  for (const [key, value] of Object.entries(changes)) {
    if (amounts.includes(key)) {
      if (value !== null && (!Number.isFinite(value) || value < 0 || value > 999999999 ||
          (key === 'reportedInvoiceTotal' && Number(value.toFixed(2)) !== value)))
        throw error(400, 'Invalid vendor hours or invoice amount');
    } else if (key === 'serviceDate') {
      if (value !== null) date(value);
    } else if (key === 'coverage') {
      if (!coverage.includes(value)) throw error(400, 'Invalid service coverage');
    } else {
      if (typeof value !== 'string' || value.length > limits[key]) throw error(400, 'Invalid vendor detail');
      changes[key] = value.trim();
    }
  }
  return mutate(filter, actor, w => {
    const current = w.vendorService || {};
    if (financialAccess !== 'editor' && Object.hasOwn(changes, 'serviceNotes') &&
        protectedText('serviceNotes', current.serviceNotes)) throw error(403, 'Service notes are restricted');
    if ((current.serviceRevision ?? 0) !== expectedRevision)
      throw error(409, 'Vendor service changed. Refresh before editing again.');
    if (current.vendorId && changes.vendorName !== undefined && changes.vendorName !== current.vendorName)
      throw error(409, 'The linked vendor cannot be renamed here.');
    const next = { ...current, ...changes };
    if (!next.vendorName?.trim() && !next.vendorId) throw error(400, 'Vendor name is required');
    // Reported totals and coverage never establish invoice authority or a known zero.
    w.vendorService = { ...next, serviceRevision: expectedRevision + 1 };
  });
}

module.exports = { record };
