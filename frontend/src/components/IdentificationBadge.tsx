import { identificationLabels, type IdentificationStatus } from '@/types/Asset';

const colors = {
  unverified: 'bg-slate-100 text-slate-700',
  needsVerification: 'bg-amber-100 text-amber-900',
  verified: 'bg-emerald-100 text-emerald-900',
};

export default function IdentificationBadge({status = 'unverified'}: {status?: IdentificationStatus}) {
  return <span className={'inline-block rounded-md px-2 py-1 text-xs font-semibold ' + colors[status]}>
    {identificationLabels[status]}
  </span>;
}
