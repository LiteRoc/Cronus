import { useState, type FormEvent } from 'react';
import type { WorkOrder, VendorService } from '@/types/WorkOrder';
import { attachVendorReport, downloadVendorReport, saveVendorService } from '@/services/workOrderAPI';

const allFields = [
  ['vendorName', 'Vendor'], ['vendorWorkOrderNumber', 'Vendor WO number'],
  ['technician', 'Vendor technician'], ['serviceDate', 'Service date'],
  ['laborHours', 'Vendor labor (hours)'], ['travelHours', 'Vendor travel (hours)'],
  ['coverage', 'Service coverage'], ['partsSuppliedBy', 'Parts supplied by'],
  ['poNumber', 'PO number'], ['invoiceNumber', 'Invoice number'],
  ['reportedInvoiceTotal', 'Reported invoice total (USD)'], ['sourceDocument', 'Report reference'],
  ['serviceNotes', 'Service notes']
] as const;

const coverage: Record<string, string> = {
  contract: 'Under contract', warranty: 'Under warranty', time_materials: 'Time and materials',
  no_charge: 'No charge', pending_invoice: 'Pending invoice'
};
const numeric = new Set(['laborHours', 'travelHours', 'reportedInvoiceTotal']);
const control = 'mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm disabled:bg-gray-100';
const action = 'rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50';
type Props = { canRead?: boolean; canEdit?: boolean; workOrder: Pick<WorkOrder, '_id' | 'vendorService' | 'vendorReport'>;
  onSaved: (patch: Partial<WorkOrder>) => Promise<unknown> };

export default function VendorServiceSection({ workOrder, onSaved, canRead=true, canEdit=true }: Props) {
  const fields = allFields.filter(([key]) => (draftAccess(key)));
  function draftAccess(key: string) {
    return canRead || !['invoiceNumber','reportedInvoiceTotal','sourceDocument','poNumber'].includes(key);
  }
  const { _id, vendorService: service, vendorReport } = workOrder;
  const [draft, setDraft] = useState<VendorService | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [file, setFile] = useState<File | null>(null);

  async function run(task: () => Promise<void>, message: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
      setNotice(message);
    } catch (e) {
      const response = (e as { response?: { data?: { error?: string }; status?: number } })?.response;
      setError(response?.data?.error || (response?.status === 413 ? 'PDF exceeds the upload limit.' :
        'Unable to complete this request. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy) return;
    const data = new FormData(event.currentTarget);
    const changes: Record<string, string | number | null> = { expectedRevision: draft.serviceRevision ?? 0 };
    for (const [key] of fields) {
      if (!canEdit && ['invoiceNumber','reportedInvoiceTotal','sourceDocument','poNumber'].includes(key)) continue;
      if (!data.has(key)) continue;
      const value = String(data.get(key)).trim();
      if (value === String(draft[key] ?? '')) continue;
      changes[key] = numeric.has(key) ? (value === '' ? null : Number(value))
        : key === 'serviceDate' && !value ? null : value;
    }
    if (Object.keys(changes).length === 1) { setDraft(null); setError(''); return; }
    void run(async () => {
      await onSaved(await saveVendorService(_id, changes));
      setDraft(null);
    }, 'Vendor service saved.');
  }

  return <section aria-label="Vendor Service" className="my-5 space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow">
      <h2 className="text-lg font-semibold text-gray-800">Vendor Service</h2>
      <p className="text-sm text-gray-600">Vendor hours appear separately in reports. The internal labor rate applies only to internal logs.</p>
      {draft ? <form onSubmit={save}>
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(([key, label]) => {
            if (!canEdit && ['invoiceNumber','reportedInvoiceTotal','sourceDocument','poNumber'].includes(key)) return null;
            const props = { name: key, defaultValue: draft[key] ?? '', className: control };
            return <label key={key} className={'text-sm font-medium text-gray-800 ' + (key === 'serviceNotes' ? 'col-span-full' : '')}>
              {label}
              {key === 'coverage' ? <select {...props}>
                <option value="">Unknown</option>
                {Object.entries(coverage).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select> : key === 'serviceNotes' ? <textarea {...props} rows={3} maxLength={4000} /> :
                <input {...props} type={numeric.has(key) ? 'number' : key === 'serviceDate' ? 'date' : 'text'}
                  min={numeric.has(key) ? 0 : undefined} step={key === 'reportedInvoiceTotal' ? '0.01' : numeric.has(key) ? 'any' : undefined}
                  required={key === 'vendorName' && !draft.vendorId} disabled={key === 'vendorName' && !!draft.vendorId} />}
            </label>;
          })}
          <p className="col-span-full text-sm text-gray-600">Use decimal hours (0.5 = 30 minutes). Leave unknown values blank. Coverage and reported amounts do not verify costs. You can attach a PDF after saving.</p>
          <div className="col-span-full flex gap-4">
            <button type="submit" className={action}>Save vendor service</button>
            <button type="button" onClick={() => { setDraft(null); setError(''); }}>Cancel</button>
          </div>
        </fieldset>
      </form> : <>
        {service && <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(([key, label]) => {
            const value = service[key];
            if ((value == null || value === '') && !['laborHours', 'travelHours', 'coverage'].includes(key)) return null;
            return <div key={key} className={key === 'serviceNotes' ? 'col-span-full' : ''}>
              <dt className="text-xs text-gray-500">{label}</dt>
              <dd className="whitespace-pre-wrap break-words font-medium">{key === 'coverage' ? coverage[String(value)] || 'Unknown'
                : key === 'reportedInvoiceTotal' ? '$' + Number(value).toFixed(2) : value ?? 'Unknown'}</dd>
            </div>;
          })}
        </dl>}
        <button className={action} type="button" disabled={busy} onClick={() => {
          setFile(null); setDraft(service || {}); setError(''); setNotice('');
        }}>{service ? 'Edit vendor service' : 'Add vendor service'}</button>
        {service && canRead && (vendorReport || canEdit) && <div className="flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
          {vendorReport ? <button type="button" disabled={busy} className="text-blue-700 underline"
            onClick={() => run(() => downloadVendorReport(_id), 'Download started.')}>Download service report (PDF)</button>
          : <>
            <label>Service report (PDF, up to 5 MB, one attachment per order)
              <input className="block mt-1" type="file" accept="application/pdf" disabled={busy}
                onChange={event => { setFile(event.target.files?.[0] ?? null); setError(''); }} />
            </label>
            <button type="button" className={action} disabled={busy || !file} onClick={() => {
              if (!file) return;
              if (file.size > 5 * 1024 * 1024) { setError('Select a PDF up to 5 MB.'); return; }
              void run(async () => { await onSaved(await attachVendorReport(_id, file)); setFile(null); }, 'Report attached.');
            }}>Attach PDF</button>
          </>}
        </div>}
      </>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
  </section>;
}
