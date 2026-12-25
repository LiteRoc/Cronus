import { sigmaReportCsv } from '../../../utils/sigmaReportCsv';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import type { SigmaReport } from '../../../types/SigmaReport';
import SigmaContractReport from './SigmaContractReport';

const state = vi.hoisted(() => ({ role: 'admin' as string | null, facility: 'facility-a' as string | null, get: vi.fn() }));
const reviewApi = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../../../services/apiClient', () => ({ default: reviewApi }));
vi.mock('../../../context/UserContext', () => ({ useUser: () => ({ user: state.role ? { role: state.role } : null }) }));
vi.mock('../../../context/FacilityContext', () => ({ useFacility: () => ({ selectedFacilityId: state.facility, availableFacilities: [{ _id: 'facility-a', name: 'Synthetic Hospital' }] }) }));
vi.mock('../../../services/contractAPI', () => ({ getSigmaContractReport: state.get }));

function report(): SigmaReport {
  const cost = { knownSubtotal: 50, total: null, isComplete: false, missingComponents: [{ reason: 'labor_unknown' }], fullyPricedCount: 0, workOrderCount: 1 };
  return {
    schemaVersion: 'sigma-contract-report-v1', generatedAt: '2026-11-15T12:00:00.000Z',
    contract: { id: 'contract-a', facilityId: 'facility-a', name: 'Synthetic Contract', number: 'TEST-1', status: 'active' },
    period: { startDate: '2026-10-01', endDate: '2026-10-31', timeZone: 'UTC', effectiveStart: null, effectiveEndExclusive: null },
    contractValue: 310, costs: { scopes: { directMaintenance: cost, vendorDirect: cost }, components: { internalLabor: cost, internalTravel: cost, internalParts: cost } },
    activity: { total: 1, closed: 1, open: 0, preventive: 1, laborHours: 2, travelHours: 0.5 },
    contribution: null, marginPercent: null, warnings: ['Current whole-Work-Order totals; not period expenses.'],
    workOrders: [{ id: 'workorder-a', number: 'WO-TEST', assetId: 'asset-a', requestDate: '2026-10-15T12:00:00.000Z', type: 'PM', status: 'Completed', laborHours: 2, travelHours: 0.5, cost }],
  };
}
const panel = (contractId = 'contract-a') => <MemoryRouter><SigmaContractReport contractId={contractId} contractType="customer" /></MemoryRouter>;
function dates() {
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-10-01' } });
  fireEvent.change(screen.getByLabelText('End date (inclusive)'), { target: { value: '2026-10-31' } });
}
beforeEach(() => { state.role = 'admin'; state.facility = 'facility-a'; state.get.mockReset(); state.get.mockResolvedValue(report()); });

async function openReview(blockers: string[] = []) {
  const linked = vi.fn();
  const row = { orderId: 'order', number: 12, amendmentId: 'addition', amendmentNumber: 'TEST-1.2',
    equipment: 'Pump', serviceDates: ['2026-10-02'], laborMinutes: 90, directCost: 100, revision: 'version', blockers };
  reviewApi.get.mockReset().mockResolvedValueOnce({ data: { rows: [row], history: [] } });
  reviewApi.post.mockReset().mockResolvedValue({});
  render(<MemoryRouter><SigmaContractReport contractId="contract-a" contractType="customer" active onLinked={linked} /></MemoryRouter>);
  fireEvent.click(screen.getByText('Check for work orders'));
  fireEvent.click(await screen.findByText('Review #12'));
  return linked;
}
test('link requires confirmation and updates history and the displayed period', async () => {
  const linked = await openReview();
  dates();
  fireEvent.click(screen.getByText('Generate report'));
  await screen.findByText('Download CSV for Excel');
  fireEvent.click(screen.getByText('Link to contract'));
  expect(screen.getByText('Confirm link')).toBeDisabled();
  expect(reviewApi.post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Reason for decision'), { target: { value: ' Verified ' } });
  reviewApi.get.mockResolvedValueOnce({ data: { rows: [], history: [{ decision: 'link', reason: 'Verified' }] } });
  fireEvent.click(screen.getByText('Confirm link'));
  await screen.findByText('Decision history (1)');
  expect(reviewApi.post).toHaveBeenCalledWith('/workorders/amendment-review/contract-a/order',
    { decision: 'link', reason: 'Verified', amendmentId: 'addition', revision: 'version' },
    { headers: { 'x-facility-id': 'facility-a' } });
  expect(linked).toHaveBeenCalledOnce();
  expect(state.get).toHaveBeenCalledTimes(2);
});
test('blocked matches allow deferral or exclusion without changing profitability', async () => {
  const linked = await openReview(['Check dates']);
  expect(screen.getByText('Link to contract')).toBeDisabled();
  fireEvent.click(screen.getByText('Review later'));
  expect(reviewApi.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Review #12'));
  fireEvent.click(screen.getByText('Exclude from amendment'));
  fireEvent.change(screen.getByLabelText('Reason for decision'), { target: { value: 'Separate purchase' } });
  reviewApi.get.mockResolvedValueOnce({ data: { rows: [], history: [] } });
  fireEvent.click(screen.getByText('Confirm exclusion'));
  await screen.findByText(/The order remains unlinked/);
  expect(reviewApi.post.mock.calls[0][1].decision).toBe('exclude');
  expect(linked).not.toHaveBeenCalled();
});

test.each(['technician', 'customer', 'viewer', null])('role %s cannot see or request internal report', role => {
  state.role = role;
  render(panel());
  expect(screen.queryByRole('button', { name: 'Generate report' })).not.toBeInTheDocument();
  expect(state.get).not.toHaveBeenCalled();
});
test('admin can inspect baseline, equipment and term warnings until the facility changes', async () => {
  const value = report();
  value.reconciliation = {
    rate: { asOf: '2026-10-31T23:59:59.999Z', base: 1000, applied: 999.99, annual: 1999.99, difference: 0.01,
      possibleDuplicate: true, changes: [{ number: 'A1', effective: '2026-10-01', delta: 999.99, annualAfter: 1999.99 }] },
    issues: ['Possible duplicate baseline'],
    assets: { state: 'complete', current: 2, missing: 0, rows: [
      { tag: 'TEST-9', model: 'Test', serial: 'S', status: 'Inactive', issues: ['Still listed on contract'] },
    ] },
    terms: [{ vendor: 'Example', number: 'B2', reasons: ['Incomplete dates'] }],
  };
  state.get.mockResolvedValue(value);
  const view = render(panel()); dates();
  fireEvent.click(screen.getByText('Generate report'));
  await screen.findByText('Possible duplicate baseline');
  expect(screen.getByText(/Base minus changes is 0.01/)).toBeVisible();
  expect(screen.getByText(/Customer invoices, vendor bills/)).toBeVisible();
  fireEvent.click(screen.getByText('Included amendments (1)'));
  fireEvent.click(screen.getByText('Equipment to verify (1)'));
  fireEvent.click(screen.getByText('Vendor terms to verify (1)'));
  expect(screen.getByText('A1')).toBeVisible();
  expect(screen.getByText('TEST-9')).toBeVisible();
  expect(screen.getByText(/Incomplete dates/)).toBeVisible();
  state.facility = 'facility-b'; view.rerender(panel());
  expect(screen.queryByText('TEST-9')).not.toBeInTheDocument();
  expect(screen.queryByText('Download CSV for Excel')).not.toBeInTheDocument();
});
test('missing Facility prevents report generation', () => {
  state.facility = null; render(panel());
  expect(screen.getByRole('button', { name: 'Generate report' })).toBeDisabled();
  expect(state.get).not.toHaveBeenCalled();
});
test('selected dates and Facility are requested; partial costs and Work Order link remain explicit', async () => {
  render(panel()); dates();
  fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  await screen.findByRole('button', { name: 'Download CSV for Excel' });
  expect(state.get).toHaveBeenCalledWith('contract-a', '2026-10-01', '2026-10-31', 'facility-a');
  expect(screen.getByText('Synthetic Hospital', { exact: false })).toBeInTheDocument();
  expect(screen.getByText('Current whole-Work-Order totals; not period expenses.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'WO-TEST' })).toHaveAttribute('href', '/workorders/edit/workorder-a');
  expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(1);
  fireEvent.change(screen.getByLabelText('End date (inclusive)'), { target: { value: '2026-11-01' } });
  expect(screen.queryByRole('button', { name: 'Download CSV for Excel' })).not.toBeInTheDocument();
});
test('pending review is separate, navigable and cleared on a facility switch', async () => {
  state.get.mockResolvedValue({ ...report(), pendingExposure: {
    available: true, knownSubtotal: 150, total: null, warnings: ['Some costs are missing.'],
    amendments: [{ number: 'A1', status: 'submitted', effectiveDate: '2026-10-02', annualDelta: 900 }],
    workOrders: [{ id: 'order-b', number: 42, equipment: 'TEST-42', requestDate: '2026-10-12',
      status: 'Completed', type: 'PM', amendments: ['A1'], laborMinutes: 90, knownSubtotal: 150, total: null }]
  } });
  const view = render(panel()); dates();
  fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  const review = await screen.findByRole('region', { name: 'Pending amendment exposure' });
  expect(review).toHaveTextContent('Recorded exposure Unavailable');
  expect(review).toHaveTextContent('150.00');
  expect(review).toHaveTextContent('1.50');
  expect(review).toHaveTextContent('TEST-42');
  expect(screen.getByRole('link', { name: '#42' })).toHaveAttribute('href', '/workorders/edit/order-b');
  state.facility = 'other';
  view.rerender(panel());
  expect(review).not.toBeInTheDocument();
});
test('failed pending lookup does not imply zero exposure', async () => {
  state.get.mockResolvedValue({ ...report(), pendingExposure: { available: false, message: 'Lookup unavailable' } });
  render(panel()); dates();
  fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Lookup unavailable');
  expect(screen.queryByText('Recorded exposure')).not.toBeInTheDocument();
});
test('upstream failure displays an error and offers no download', async () => {
  state.get.mockRejectedValue({ response: { data: { error: 'Report unavailable' } } });
  render(panel()); dates(); fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Report unavailable');
  expect(screen.queryByRole('button', { name: 'Download CSV for Excel' })).not.toBeInTheDocument();
});
test('shows the operating estimate separately from actual margin and clears it on date change', async () => {
  const data = report();
  data.operatingEstimate = { contribution: -31, marginPercent: -10, blockers: [], cautions: ['Open orders may change.'] };
  data.vendorFees = { total: 291, lines: [] };
  Object.assign(data.costs.scopes.directMaintenance, { total: 50, isComplete: true, missingComponents: [] });
  state.get.mockResolvedValue(data);
  render(panel()); dates();
  fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  const estimate = await screen.findByRole('region', { name: 'Operating estimate' });
  expect(estimate).toHaveTextContent('-31.00');
  expect(estimate).toHaveTextContent('-10.00%');
  expect(estimate).toHaveTextContent('Open orders may change.');
  expect(estimate).toHaveTextContent('Actual period contribution and margin remain unavailable');
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-10-02' } });
  expect(estimate).not.toBeInTheDocument();
});
test('reports why an estimate is blocked without substituting a zero margin', async () => {
  state.get.mockResolvedValue({ ...report(), operatingEstimate: {
    contribution: null, marginPercent: null, blockers: ['Missing work-order costs.'], cautions: []
  } });
  render(panel()); dates();
  fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  const estimate = await screen.findByRole('region', { name: 'Operating estimate' });
  expect(estimate).toHaveTextContent('Missing work-order costs.');
  expect(estimate).not.toHaveTextContent('0.00%');
});
test('late response after Facility switch cannot display or export the previous report', async () => {
  let resolve!: (value: SigmaReport) => void;
  state.get.mockReturnValue(new Promise<SigmaReport>(done => { resolve = done; }));
  const view = render(panel()); dates(); fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  state.facility = 'facility-b'; view.rerender(panel());
  await act(async () => resolve(report()));
  expect(screen.queryByRole('link', { name: 'WO-TEST' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Download CSV for Excel' })).not.toBeInTheDocument();
});
test('Contract switch clears a completed report', async () => {
  const view = render(panel()); dates(); fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  await screen.findByRole('button', { name: 'Download CSV for Excel' });
  view.rerender(panel('contract-b'));
  await waitFor(() => expect(screen.queryByRole('link', { name: 'WO-TEST' })).not.toBeInTheDocument());
});

test('service totals, review flags and excluded lines follow the selected report scope', async () => {
  const totals = { recurring: 10000, additional: 2500, credits: -1000, recurringCredits: -1000,
    netRecurring: 9000, net: 11500, lines: 3 };
  state.get.mockResolvedValue({ ...report(), billingReconciliation: {
    available: true, issued: null, allocated: totals,
    months: [{ month: '2026-10', totals, documents: ['INV-A', 'CM-B'], flags: ['Later credit'] }],
    unallocated: [{ number: 'PENDING', issued: '2026-10-05', category: 'parts', amount: 555, reason: 'Missing service dates' }],
  } });
  const openBilling = vi.fn();
  const view = render(<MemoryRouter><SigmaContractReport contractId="contract-a" contractType="customer"
    onOpenBilling={openBilling} /></MemoryRouter>);
  dates();
  fireEvent.click(screen.getByText('Generate report'));
  await screen.findByText('Later credit');
  fireEvent.click(screen.getByRole('button', { name: 'Open billing document INV-A' }));
  expect(openBilling).toHaveBeenCalledWith('INV-A');
  expect(screen.getByText('Recurring credits')).toBeVisible();
  expect(screen.getByText('No verified documents issued in this range.')).toBeVisible();
  expect(screen.getAllByText('$115.00')).toHaveLength(2);
  expect(screen.getAllByText('$90.00')).toHaveLength(2);
  fireEvent.click(screen.getByText('Unallocated lines (1)'));
  expect(screen.getByText(/Missing service dates/)).toHaveTextContent('$5.55');
  state.facility = 'facility-b'; view.rerender(panel());
  expect(screen.queryByText('INV-A')).toBeNull();
});

test.each([undefined, { available: false }])('absent or unavailable billing never invents zero totals (%j)', async billingReconciliation => {
  state.get.mockResolvedValue({ ...report(), billingReconciliation });
  render(panel()); dates(); fireEvent.click(screen.getByText('Generate report'));
  expect(await screen.findByText(/Billing history unavailable/)).toBeVisible();
  expect(screen.queryByText('Allocated service total')).toBeNull();
});

test('preliminary zero remains pending and drill-down refreshes the same range and filter', async () => {
  const openMonth = vi.fn(), openInvoice = vi.fn();
  const comparison = { ...report(), billingReconciliation: {
    available:true, issued:null, allocated:null, unallocated:[], comparableCount:0, summary:null,
    months:[{month:'2026-10',status:'pending',blockers:['Schedule incomplete'],flags:[],documents:['DEMO'],
      actualCents:10000,expectedCents:null,subtotalCents:10000,preliminaryCents:0,varianceCents:null,
      adjustmentCents:0,recurringChargeCents:10000,totals:null}] } };
  state.get.mockResolvedValue(comparison);
  const dashboard = (showing:boolean) => <MemoryRouter><SigmaContractReport contractId="contract-a"
    contractType="customer" showing={showing} onOpenMonth={openMonth} onOpenBilling={openInvoice}/></MemoryRouter>;
  const view=render(dashboard(true)); dates();
  fireEvent.click(screen.getByText('Generate report'));
  const filter=await screen.findByLabelText('Filter service months');
  expect(screen.getByText('0 of 1')).toBeVisible();
  expect(screen.getByText('Above schedule').nextElementSibling).toHaveTextContent('—');
  fireEvent.change(filter,{target:{value:'matched'}});
  expect(screen.getByText('No months match this filter.')).toBeVisible();
  fireEvent.change(filter,{target:{value:'pending'}});
  const row=screen.getByText('Oct 2026').closest('summary')!;
  expect(row).toHaveTextContent('$0.00');
  fireEvent.click(row);
  expect(screen.getByText(/Schedule unconfirmed/)).toBeVisible();
  fireEvent.click(screen.getByText('#DEMO'));
  expect(openInvoice).toHaveBeenCalledWith('DEMO');
  fireEvent.click(screen.getByText('Equipment billing · Oct 2026'));
  expect(openMonth).toHaveBeenCalledWith('2026-10');
  view.rerender(dashboard(false)); view.rerender(dashboard(true));
  expect(await screen.findByLabelText('Filter service months')).toHaveValue('pending');
  expect(state.get).toHaveBeenCalledTimes(2);
  expect(state.get.mock.calls[1]).toEqual(state.get.mock.calls[0]);
  expect(reviewApi.post).not.toHaveBeenCalled();
});

test('comparison failure still shows verified document links',async()=>{
  state.get.mockResolvedValue({...report(),billingReconciliation:{available:true,comparisonUnavailable:true,
    issued:null,allocated:null,unallocated:[],months:[{month:'2026-10',documents:['SAMPLE'],flags:[],totals:null}]}});
  render(panel()); dates(); fireEvent.click(screen.getByText('Generate report'));
  expect(await screen.findByText(/Schedule comparison unavailable/)).toBeVisible();
  expect(screen.getByText('SAMPLE')).toBeVisible();
  expect(screen.queryByText('Net variance')).toBeNull();
});

test('a late response cannot reappear after leaving and restoring a range',async()=>{
  let finish!: (data:SigmaReport)=>void;
  state.get.mockReturnValueOnce(new Promise<SigmaReport>(resolve=>{finish=resolve;}));
  render(panel()); dates();
  fireEvent.click(screen.getByText('Generate report'));
  fireEvent.change(screen.getByLabelText('Start date'),{target:{value:'2026-10-02'}});
  dates();
  await act(async()=>finish(report()));
  expect(screen.queryByText('Download CSV for Excel')).toBeNull();
});
test('completion-based rows show their date source without inventing a request', async () => {
  const data = report();
  Object.assign(data.workOrders[0], { requestDate: null, reportingDate: '2026-10-09T00:00:00.000Z', dateSource: 'completion' });
  expect(sigmaReportCsv(data)).toContain('"asset-a","","2026-10-09T00:00:00.000Z","completion"');
  state.get.mockResolvedValueOnce(data);
  render(panel()); dates();
  fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  expect(await screen.findByText('2026-10-09 (completed)')).toBeInTheDocument();
});
