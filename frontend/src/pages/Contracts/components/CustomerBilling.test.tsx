import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { createRef } from 'react';
import BillingReconciliationPanel from './BillingReconciliationPanel';
import CustomerBilling, { type BillingHistoryHandle } from './CustomerBilling';
import type { BillingDocument, BillingGroup } from '../../../types/CustomerBilling';

const state = vi.hoisted(() => ({ facility: 'A', role: 'admin', get: vi.fn(), post: vi.fn() }));
vi.mock('../../../context/UserContext', () => ({ useUser: () => ({ user: { _id: 'test', role: state.role } }) }));
vi.mock('../../../context/FacilityContext', () => ({ useFacility: () => ({ selectedFacilityId: state.facility }) }));
vi.mock('../../../services/contractClient', () => ({ default: { get: state.get, post: state.post } }));

function invoice(): BillingDocument {
  return { _id: 'doc', status: 'verified', kind: 'invoice', history: [],
    data: { documentNumber: 'INV-A', documentDate: '2026-01-31', documentTotalCents: 12000,
      periodStart: '', periodEnd: '', dueDate: '', evidence: 'Test document', notes: '',
      paymentStatus: 'unknown', sourceSystem: 'manual', sourceDocumentId: '',
      lines: [{ _id: 'line', category: 'recurring', amountCents: 10000, description: 'Monthly' },
        { _id: 'extra', category: 'service', amountCents: 2000, description: 'Repair' }] } };
}
function group(...documents: BillingDocument[]): BillingGroup {
  return { _id: 'group', __v: 3, contractId: 'C', facilityId: 'A', documents };
}
const panel = <CustomerBilling contractId="C" status="active" />;
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const fill = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
async function open(...groups: BillingGroup[]) {
  state.get.mockResolvedValue({ data: { facilityId: 'A', contractId: 'C', groups } });
  const view = render(panel);
  fireEvent.click(screen.getByText('Customer billing'));
  await screen.findByText('Add invoice');
  return view;
}
beforeEach(() => {
  state.get.mockReset(); state.post.mockReset(); state.facility = 'A'; state.role = 'admin';
});
test('loads only on demand, keeps drafts out of totals and submits exact cents', async () => {
  state.post.mockResolvedValue({ data: group({ ...invoice(), status: 'draft' }) });
  await open();
  expect(state.get).toHaveBeenCalledWith('/contracts/C/customer-billing', { headers: { 'x-facility-id': 'A' } });
  click('Add invoice');
  fill('Invoice number', 'INV-A'); fill('Issue date', '2026-01-31'); fill('Printed total (USD)', '120.00');
  expect(screen.getByLabelText('Line amount')).toHaveValue('120.00');
  click('+ Add line');
  fireEvent.change(screen.getAllByLabelText('Line amount')[0], { target: { value: '100.01' } });
  fireEvent.change(screen.getAllByLabelText('Line amount')[1], { target: { value: '19.99' } });
  fireEvent.change(screen.getAllByLabelText('Description')[1], { target: { value: 'Repair' } });
  fireEvent.change(screen.getAllByLabelText('Classification')[1], { target: { value: 'service' } });
  click('Save draft');
  await screen.findByText('INV-A');
  expect(screen.getByText('No verified documents in this view.')).toBeInTheDocument();
  expect(state.post.mock.calls[0][1].data.lines.map((l: { amountCents: number }) => l.amountCents)).toEqual([10001, 1999]);
  fireEvent.click(screen.getByText('INV-A'));
  click('Verify');
  state.post.mockResolvedValue({ data: group(invoice()) });
  click('Verify document');
  await screen.findByText('verified', { selector: 'span' });
  expect(state.post.mock.calls[1][1]).toMatchObject({ action: 'verify', version: 3, documentId: 'doc' });
});
test('filters by issue date and excludes voided, superseded and draft records from net', async () => {
  const credit: BillingDocument = { ...invoice(), kind: 'credit', _id: 'memo', data: { ...invoice().data,
    documentDate: '2026-02-02', documentNumber: 'CM-A', documentTotalCents: -1500,
    lines: [{ originalLineId: 'extra', amountCents: -1500, description: 'Correction', category: 'credit' }] } };
  await open(group(invoice(), credit, ...(['draft','voided','superseded'] as const).map(status =>
    ({ ...invoice(), status, _id: status }))));
  const totals = within(screen.getByText('Net billed in view').closest('dl')!);
  for (const amount of ['$100.00', '$20.00', '-$15.00', '$105.00']) expect(totals.getByText(amount)).toBeInTheDocument();
  expect(screen.getByText('Original charge · Repair')).toBeInTheDocument();
  for (const [status, color] of Object.entries({ verified: 'emerald', draft: 'amber', voided: 'red' })) {
    expect(screen.getAllByText(status, { selector: 'span' })[0]).toHaveClass('bg-' + color + '-100');
  }
  expect(totals.getByText('-$15.00')).toHaveClass('text-red-700');
  click('Add invoice');
  expect(totals.getByText('$105.00')).toBeInTheDocument();
  click('Cancel');
  fill('Issued through', '2026-01-31');
  expect(totals.getByText('$120.00')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'draft' } });
  expect(screen.getByText('No verified documents in this view.')).toBeInTheDocument();
});
test('credit lines refer to the original charge and show conflicts without losing input', async () => {
  await open(group(invoice()));
  fireEvent.click(screen.getByText('INV-A')); click('Add credit memo');
  fill('Issue date', '2026-02-02'); fill('Credit memo number', 'CM-A'); fill('Printed total (USD)', '-21.00');
  fill('Description', 'Correction');
  fireEvent.change(screen.getByRole('combobox', { name: /Original charge/ }), { target: { value: 'extra' } });
  state.post.mockRejectedValue({ response: { status: 409, data: { error: 'Conflict' } } });
  click('Save draft');
  expect(await screen.findByRole('alert')).toHaveTextContent('Conflict');
  expect(state.post.mock.calls[0][1].data.lines[0]).toMatchObject({ amountCents: -2100, originalLineId: 'extra' });
  expect(screen.getByLabelText('Description')).toHaveValue('Correction');
});
test('denies non-admin, drops stale facility data and rejects out-of-scope responses', async () => {
  state.role = 'user';
  const view = render(panel);
  expect(screen.queryByText('Customer billing')).toBeNull();
  state.role = 'admin';
  view.rerender(<CustomerBilling contractId="C" status="active" />);
  let resolve!: (value: unknown) => void;
  state.get.mockReturnValueOnce(new Promise(r => { resolve = r; }));
  fireEvent.click(screen.getByText('Customer billing'));
  await screen.findByRole('status');
  state.facility = 'B';
  view.rerender(<CustomerBilling contractId="C" status="active" />);
  const old = { data: { contractId: 'C', facilityId: 'A', groups: [group(invoice())] } };
  await act(async () => resolve(old));
  expect(screen.queryByText('INV-A')).toBeNull();
  state.get.mockResolvedValueOnce(old);
  fireEvent.click(screen.getByText('Customer billing'));
  await screen.findByRole('alert');
  expect(screen.queryByText('INV-A')).toBeNull();
});
test('a lost save response requires a refresh before another invoice can be entered', async () => {
  await open();
  state.post.mockRejectedValueOnce(new Error('Connection interrupted'));
  click('Add invoice');
  fill('Invoice number', 'INV-A');
  fill('Issue date', '2026-01-31');
  fill('Printed total (USD)', '120.00');
  click('Save draft');
  expect(await screen.findByRole('alert')).toHaveTextContent('Refresh billing before retrying');
  expect(screen.queryByText('Add invoice')).toBeNull();
  expect(screen.queryByText('Save draft')).toBeNull();

  state.get.mockResolvedValueOnce({ data: { facilityId: 'A', contractId: 'C',
    groups: [group({ ...invoice(), status: 'draft' })] } });
  click('Refresh billing');
  await screen.findByText('INV-A');
  expect(state.post).toHaveBeenCalledTimes(1);
  expect(screen.getAllByText('—')).toHaveLength(4);
});

function linkedReport() {
  const history = createRef<BillingHistoryHandle>();
  render(<>
    <CustomerBilling historyRef={history} contractId="C" status="active" />
    <BillingReconciliationPanel onOpenBilling={n => history.current?.openDocument(n)}
      review={{ available: true, allocated: null, issued: null, unallocated: [],
        months: [[], ['Possible duplicate'], ['No verified recurring charge']].map((flags, i) =>
          ({ month: '2026-0' + (i+1), documents: i ? [] : ['INV-A'], flags, totals: null })) }} />
  </>);
}

test('review badges and report link open the verified record even with a hidden or filtered history', async () => {
  state.get.mockResolvedValue({ data: { contractId: 'C', facilityId: 'A', groups: [group(invoice())] } });
  linkedReport();
  expect(screen.getByText('No flags')).toHaveClass('bg-emerald-100');
  expect(screen.getByText('Possible duplicate')).toHaveClass('bg-red-100');
  expect(screen.getByText('No verified recurring charge')).toHaveClass('bg-amber-100');
  click('Open billing document INV-A');
  expect(await screen.findByText('Add credit memo')).toBeVisible();
  expect(screen.getByText('Customer billing').closest('details')).toHaveAttribute('open');
  fill('Issued through', '2025-12-31');
  click('Open billing document INV-A');
  expect(await screen.findByText('Add credit memo')).toBeVisible();
  expect(screen.getByLabelText('Issued through')).toHaveValue('');
  click('Add invoice');
  fill('Invoice number','keep-this');
  click('Open billing document INV-A');
  expect(screen.getByLabelText('Invoice number')).toHaveValue('keep-this');
  expect(screen.getByRole('alert')).toHaveTextContent('Finish or cancel');
  expect(state.post).not.toHaveBeenCalled();
});

test('a stale report link cannot select an unverified document', async () => {
  state.get.mockResolvedValue({ data: { contractId: 'C', facilityId: 'A',
    groups: [group({ ...invoice(), status: 'voided' })] } });
  linkedReport();
  click('Open billing document INV-A');
  expect(await screen.findByRole('alert')).toHaveTextContent('no longer verified');
  expect(screen.getByText('voided', { selector: 'span' }).closest('details')).not.toHaveAttribute('open');
});

test('financial viewer can inspect invoices without changing them', async () => {
  state.role = 'viewer';
  state.get.mockResolvedValue({data: {facilityId:'A',contractId:'C',groups:[group(invoice())]}});
  render(<CustomerBilling readOnly contractId="C" status="active" />);
  fireEvent.click(screen.getByText('Customer billing'));
  fireEvent.click(await screen.findByText('INV-A'));
  for (const name of ['Add invoice','Add credit memo','Supersede','Void']) {
    expect(screen.queryByRole('button',{name})).toBeNull();
  }
  expect(state.post).not.toHaveBeenCalled();
});
