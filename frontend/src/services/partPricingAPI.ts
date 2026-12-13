import api from './apiClient';

export type Directory = 'manufacturers' | 'suppliers';
export type Company = {
  _id: string; name: string; status: 'Active' | 'Inactive';
  contactName?: string; email?: string; phone?: string;
  contactEmail?: string; contactPhone?: string; address?: string; website?: string;
};
export type Price = {
  unitCents: number | null; shippingCents: number | null; leadDays: number | null;
  condition: string; supplierSku: string; productUrl: string;
  verifiedOn: string; source: string; reference: string;
};
export type Version = Price & { recordedAt: string; recordedBy: string; supplierName: string };
export type Offer = { supplierId: string; versions: Version[]; archivedAt?: string };
export type Pricing = { revision: number; preferredSupplierId: string | null; offers: Offer[] };
export type Change = { supplierId: string } & (
  { action: 'record' } & Price | { action: 'prefer' | 'clear' | 'archive' }
);

export async function listCompanies(kind: Directory) {
  const {data} = await api.get<Company[]>('/' + kind);
  return data.sort((a,b) => a.name.localeCompare(b.name));
}
export async function saveCompany(kind: Directory, id: string | undefined, fields: Partial<Company>) {
  if (id) await api.put('/' + kind + '/' + id, fields);
  else await api.post('/' + kind, fields);
}
export async function archiveManufacturer(id: string) {
  await api.patch('/manufacturers/' + id + '/archive');
}
export async function getPricing(id: string) {
  return (await api.get<Pricing>('/parts/' + id + '/pricing')).data;
}
export async function changePricing(id: string, revision: number, change: Change) {
  return (await api.post<Pricing>('/parts/' + id + '/pricing', {revision, ...change})).data;
}
