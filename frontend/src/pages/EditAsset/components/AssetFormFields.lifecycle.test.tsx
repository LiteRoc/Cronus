import {render,screen,fireEvent} from '@testing-library/react';
import {test,expect,vi} from 'vitest';
import Fields from './AssetFormFields';
import type {Asset} from '@/types';
vi.mock('@/hooks/useFacilityDepartmentData',()=>({useFacilityDepartmentData:()=>({availableFacilities:[],departments:[]})}));
const asset:Asset={_id:'synthetic',ctrlNumber:'A',manufacturer:'Synthetic',model:'Pump',facilityId:'synthetic'};
test('confirmed date edits use explicit service field',()=>{const change=vi.fn();render(<Fields asset={asset} isReadOnly={false} handleChange={change} updateField={vi.fn()} />);fireEvent.change(screen.getByLabelText('Confirmed In-Service Date'),{target:{value:'2025-01-01'}});expect(change).toHaveBeenCalledWith('serviceStartDate','2025-01-01');});
test('clearing confirmed date uses null, not zero',()=>{const change=vi.fn();render(<Fields asset={{...asset,serviceStartDate:'2025-01-01'}} isReadOnly={false} handleChange={change} updateField={vi.fn()} />);fireEvent.change(screen.getByLabelText('Confirmed In-Service Date'),{target:{value:''}});expect(change).toHaveBeenCalledWith('serviceStartDate',null);});
test('read-only Asset cannot edit confirmed start',()=>{render(<Fields asset={asset} isReadOnly handleChange={vi.fn()} updateField={vi.fn()} />);expect(screen.getByLabelText('Confirmed In-Service Date')).toBeDisabled();});

test.each([
  [null, null], ['2019-08-22', null], [null, '2020-01-15'], ['2019-08-22', '2020-01-15']
])('manufacture %s and service start %s are independent', (manufactureDate, serviceStartDate) => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-11-21T12:00:00Z'));
    const change = vi.fn();
    render(<Fields asset={{...asset, manufactureDate, serviceStartDate}} isReadOnly={false} handleChange={change} updateField={vi.fn()} />);
    expect(screen.getByLabelText('Manufacture Date')).toHaveValue(manufactureDate ?? '');
    expect(screen.getByLabelText('Confirmed In-Service Date')).toHaveValue(serviceStartDate ?? '');
    expect(screen.getByText(/Equipment age from manufacture/)).toHaveTextContent(manufactureDate ? '7 years, 2 months' : 'Unknown');
    fireEvent.change(screen.getByLabelText('Manufacture Date'), {target: {value: manufactureDate ? '' : '2019-08-22'}});
    expect(change).toHaveBeenCalledWith('manufactureDate', manufactureDate ? null : '2019-08-22');
    expect(change).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
