import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { saveVendorService, attachVendorReport } from '@/services/workOrderAPI';
import VendorServiceSection from './VendorServiceSection';

vi.mock('@/services/workOrderAPI', () => ({
  saveVendorService: vi.fn(), attachVendorReport: vi.fn(), downloadVendorReport: vi.fn()
}));

const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), {target: {value}});
const save = () => fireEvent.click(screen.getByRole('button', {name: 'Save vendor service'}));

test('enters vendor service without supplying internal logs or verified prices', async () => {
  const onSaved = vi.fn();
  const vendorService = { vendorName: 'Synthetic', laborHours: 1, travelHours: 0.5, coverage: 'contract' };
  vi.mocked(saveVendorService).mockResolvedValueOnce({vendorService, updatedAt:'2026-07-01'});
  render(<VendorServiceSection workOrder={{_id:'one'}} onSaved={onSaved} />);
  fireEvent.click(screen.getByText('Add vendor service'));
  change('Vendor', 'Synthetic');
  change('Vendor labor (hours)', '1');
  change('Vendor travel (hours)', '0.5');
  change('Service coverage', 'contract');
  save();
  await screen.findByText('Vendor service saved.');
  expect(saveVendorService).toHaveBeenCalledWith('one', {expectedRevision:0, ...vendorService});
  expect(onSaved).toHaveBeenCalledTimes(1);
});

test('sends changed fields only and keeps edits visible on conflict', async () => {
  vi.mocked(saveVendorService).mockRejectedValueOnce({response:{data:{error:'Refresh before saving'}}});
  const onSaved = vi.fn();
  const vendorService = {vendorName:'External', laborHours:1, travelHours:null, serviceRevision:3};
  render(<VendorServiceSection workOrder={{_id:'two', vendorService}} onSaved={onSaved} />);
  fireEvent.click(screen.getByText('Edit vendor service'));
  change('Vendor labor (hours)', '');
  change('Vendor travel (hours)', '0');
  save();
  expect(await screen.findByRole('alert')).toHaveTextContent('Refresh before saving');
  expect(saveVendorService).toHaveBeenCalledWith('two', {expectedRevision:3, laborHours:null, travelHours:0});
  expect(screen.getByLabelText('Vendor travel (hours)')).toHaveValue(0);
  expect(onSaved).not.toHaveBeenCalled();
});

test('attaches the selected PDF to an existing vendor service', async () => {
  const vendorReport = {uploadedAt:'2026-08-01', size:20};
  vi.mocked(attachVendorReport).mockResolvedValueOnce({vendorReport});
  const file = new File(['synthetic'], 'service.pdf', {type:'application/pdf'});
  const onSaved = vi.fn();
  render(<VendorServiceSection workOrder={{_id:'three', vendorService:{vendorName:'Demo'}}} onSaved={onSaved} />);
  fireEvent.change(screen.getByLabelText(/Service report \(PDF/), {target:{files:[file]}});
  fireEvent.click(screen.getByText('Attach PDF'));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith({vendorReport}));
  expect(attachVendorReport).toHaveBeenCalledWith('three',file);
});
