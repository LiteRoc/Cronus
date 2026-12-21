import { render, screen, fireEvent } from '@testing-library/react';
import { test, expect, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import RenewalDashboard from './RenewalDashboard';

const { load, select } = vi.hoisted(() => ({load:vi.fn(),select:vi.fn()}));
vi.mock('@/services/contractAPI',()=>({getVendorRenewals:load}));
vi.mock('@/context/UserContext',()=>({useUser:()=>({user:{role:'admin'}})}));
vi.mock('@/context/FacilityContext',()=>({useFacility:()=>({
  availableFacilities:[{_id:'A',name:'North'},{_id:'B',name:'South'}],setSelectedFacilityId:select
})}));
function Location() {
  const location = useLocation();
  return <p>{location.pathname+location.search}</p>;
}

test('filters upcoming renewals and opens the agreement in its authorized facility',async()=>{
  load.mockImplementation(async (id:string)=>[{facilityId:id,vendor:'Vendor '+id,contractId:'C',linkId:'L',
    days:id==='A'?60:30,status:'Due soon'}]);
  render(<MemoryRouter><RenewalDashboard/><Location/></MemoryRouter>);
  await screen.findByText('Vendor A');
  fireEvent.change(screen.getByLabelText('Upcoming window'),{target:{value:'30'}});
  expect(screen.queryByText('Vendor A')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:/All 2/}));
  expect(screen.getByText('Vendor A')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Facility'),{target:{value:'B'}});
  await screen.findByText('Vendor B');
  expect(screen.queryByText('Vendor A')).toBeNull();
  fireEvent.click(screen.getByText('Review'));
  expect(select).toHaveBeenCalledWith('B');
  expect(screen.getByText('/contracts/C?vendorLink=L')).toBeVisible();
});

test('never presents incomplete or mismatched facility totals',async()=>{
  load.mockResolvedValue([{facilityId:'X',vendor:'Outside'}]);
  render(<MemoryRouter><RenewalDashboard/></MemoryRouter>);
  await screen.findByRole('alert');
  expect(screen.queryByText('Outside')).toBeNull();
  expect(screen.queryByRole('table')).toBeNull();
});
