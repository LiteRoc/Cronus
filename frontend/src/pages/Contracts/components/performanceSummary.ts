import type { ComparedMonth, ServiceMonth, SigmaReport } from '@/types/SigmaReport';

type Amount = number | null;
const safe = (n: Amount): n is number => Number.isSafeInteger(n);
export function cents(value?: Amount): Amount {
  if (value == null) return null;
  const rounded = Math.round(value * 100);
  return safe(rounded) ? rounded : null;
}

function sum(values: Amount[]): Amount {
  let total = 0;
  for (const n of values) {
    if (!safe(n)) return null;
    total += n;
    if (!safe(total)) return null;
  }
  return total;
}

export const isCompared = (m: ServiceMonth): m is ComparedMonth => 'actualCents' in m;

export const bases = ['Recurring billed', 'Equipment schedule', 'Contract value'];

export function performanceFor(report: SigmaReport) {
  const billing = report.billingReconciliation;
  const available = billing?.available ? billing : null;
  const months = available?.months ?? [];
  const compared = months.filter(isCompared);
  const cursor = new Date(report.period.startDate + 'T00:00:00Z');
  const complete = !available?.comparisonUnavailable && compared.length > 0 &&
    compared.length === months.length && compared.every(m => {
      const expected = cursor.toISOString().slice(0, 7);
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      return m.month === expected;
    }) && +cursor === Date.parse(report.period.endDate) + 86400000;
  const fees = cents(report.vendorFees?.total);
  // Billing fields already use cents. A missing invoice cannot imply zero billing.
  const billed = complete ? sum(compared.map(m => m.actualCents)) : null;
  const schedule = complete ? sum(compared.map(m => m.subtotalCents)) : null;
  const amounts = [billed, schedule, report.period.effectiveStart ? cents(report.contractValue) : null];
  const views = amounts.map(amount => {
    const contribution = amount === null || fees === null ? null : sum([amount, -fees]);
    const margin = contribution !== null && amount !== null && amount > 0
      ? (100 * contribution / amount).toFixed(2) + '%' : '—';
    return { amount, contribution, margin };
  });
  return { views, fees, available, compared, complete,
    confirmed: complete && compared.every(m => m.expectedCents != null) };
}
