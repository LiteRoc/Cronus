import { format, isValid, parseISO } from 'date-fns';

// Date-only values come back from Mongo as midnight UTC. Anchor that day
// locally for the picker. Other timestamps retain their actual instant.
export function workOrderCalendarDate(value?: string | null): Date | null {
  if (!value) return null;
  const parsed = parseISO(value);
  if (!isValid(parsed)) return null;
  const iso = parsed.toISOString();
  return iso.endsWith('T00:00:00.000Z') ? parseISO(iso.slice(0, 10)) : parsed;
}

export function workOrderDateLabel(value?: string | null, pattern = 'yyyy-MM-dd'): string {
  const date = workOrderCalendarDate(value);
  return date ? format(date, pattern) : '';
}

// Serialize the day selected in the browser, independent of the UTC offset.
export function selectedWorkOrderDate(date?: Date | null): string {
  return date && isValid(date) ? format(date, 'yyyy-MM-dd') + 'T00:00:00.000Z' : '';
}
