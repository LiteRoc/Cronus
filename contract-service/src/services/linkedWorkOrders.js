// Both customer financial views attribute costs by recorded linkage.
const id = value => String(value?._id ?? value ?? '');

export async function linkedWorkOrders(contract, coreClient, start, end) {
  if (!Number.isFinite(+start) || !Number.isFinite(+end)) throw new Error('Invalid reporting window');
  let rows = [];
  if (end > start) {
    const { data } = await coreClient.get(`/workorders/by-contract/${id(contract._id)}`, {
      params: { start: start.toISOString(), end: new Date(+end - 1).toISOString(), dateField: 'reportingDate' },
      timeout: 30000,
    });
    if (!Array.isArray(data?.workOrders)) throw new Error('Work Order report unavailable');
    rows = data.workOrders;
    const seen = new Set();
    for (const row of rows) {
      const reportingDate = new Date(row.requestDate ?? row.completionDate ?? NaN);
      if (!/^[a-f\d]{24}$/i.test(id(row._id)) || seen.has(id(row._id)) ||
          id(row.facilityId) !== id(contract.facilityId) || id(row.contractId) !== id(contract._id) ||
          !Number.isFinite(+reportingDate) || reportingDate < start || reportingDate >= end || row.status === 'Archived') {
        throw new Error('Work Order report scope could not be verified');
      }
      seen.add(id(row._id));
    }
  }
  return rows;
}
