import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import type { WorkOrder } from '@/types';
import { selectedWorkOrderDate, workOrderCalendarDate, workOrderDateLabel } from '@/utils/workOrderDates';
import WorkOrderFormFields from './WorkOrderFormFields';

test.each(['2024-02-29', '2025-12-31', '2026-01-01', '2026-03-08', '2026-11-01'])(
  'calendar day %s survives storage and selection across time zones', day => {
    const iso = day + 'T00:00:00.000Z';
    const [year, month, date] = day.split('-').map(Number);
    expect(workOrderDateLabel(day)).toBe(day);
    expect(workOrderDateLabel(iso)).toBe(day);
    expect(workOrderDateLabel(iso, 'MM/dd/yyyy')).toBe(day.slice(5, 7) + '/' + day.slice(8) + '/' + year);
    expect(selectedWorkOrderDate(new Date(year, month - 1, date))).toBe(iso);
    expect(selectedWorkOrderDate(workOrderCalendarDate(iso))).toBe(iso);
  }
);

test('preserves genuine non-midnight instants, including dates close to UTC midnight', () => {
  const instant = '2026-05-05T00:00:00.001Z';
  expect(workOrderCalendarDate(instant)?.toISOString()).toBe(instant);
  expect(workOrderCalendarDate('2026-05-04T20:00:00.001-04:00')?.toISOString()).toBe(instant);
});

test('invalid and missing dates remain blank', () => {
  for (const value of [undefined, null, '', 'invalid', '2025-02-29']) {
    expect(workOrderCalendarDate(value)).toBeNull();
    expect(workOrderDateLabel(value)).toBe('');
  }
  expect(selectedWorkOrderDate(null)).toBe('');
  expect(selectedWorkOrderDate(new Date(NaN))).toBe('');
});

test('editable pickers and read-only fields agree without changing the work order', () => {
  const workOrder = { assetId: { ctrlNumber: 'Synthetic' }, status: 'Open', description: 'Test',
    scheduledDate: '2026-03-08T00:00:00.000Z', completionDate: '2026-11-01T00:00:00.000Z' } as WorkOrder;
  const props = { workOrder, handleChange: vi.fn(), updateField: vi.fn() };
  const { rerender } = render(<WorkOrderFormFields {...props} isReadOnly={false} />);
  for (const name of ['2026-03-08', '2026-11-01']) expect(screen.getByRole('button', { name })).toBeTruthy();
  rerender(<WorkOrderFormFields {...props} isReadOnly />);
  for (const day of ['2026-03-08', '2026-11-01']) expect(screen.getByDisplayValue(day)).toBeTruthy();
  expect(props.handleChange).not.toHaveBeenCalled();
  expect(props.updateField).not.toHaveBeenCalled();
});
