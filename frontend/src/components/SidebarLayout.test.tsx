import { render, screen, fireEvent } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import SidebarLayout from './SidebarLayout';

const state = vi.hoisted(() => ({ change: vi.fn(), logout: vi.fn(), setUser: vi.fn() }));
vi.mock('../services/authAPI', () => ({ logoutUser: state.logout }));
vi.mock('../context/UserContext', () => ({ useUser: () => ({
  user:{ role:'admin', username:'Synthetic' }, setUser:state.setUser,
}) }));
vi.mock('../context/FacilityContext', () => ({ useFacility: () => ({
  selectedFacilityId:'A', setSelectedFacilityId:state.change,
  availableFacilities:[{ _id:'A', name:'North' }, { _id:'B', name:'South' }],
}) }));
vi.mock('../hooks/useSidebarLinks', () => ({ useSidebarLinks: () => [{ to:'/contracts',label:'Contracts' }] }));
vi.mock('../pages/Contacts/ContactRoute', () => ({ canAccessContactUI: () => true }));
vi.mock('../pages/FollowUps/FollowUpRoute', () => ({ canAccessFollowUpUI: () => true }));
vi.mock('../pages/Interactions/InteractionRoute', () => ({ canAccessInteractionUI: () => true }));

test('signed-in header preserves navigation, facility selection and logout', () => {
  render(<MemoryRouter initialEntries={['/contracts/example']}><SidebarLayout>Test content</SidebarLayout></MemoryRouter>);
  expect(screen.getByRole('banner')).toHaveTextContent('CRONUS');
  expect(screen.getByRole('banner')).toHaveTextContent('Contracts');
  fireEvent.change(screen.getByLabelText('Current Facility'),{target:{value:'B'}});
  expect(state.change).toHaveBeenCalledWith('B');
  const toggle = screen.getByLabelText('Toggle navigation');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded','true');
  fireEvent.keyDown(toggle,{key:'Escape'});
  expect(toggle).toHaveAttribute('aria-expanded','false');
  fireEvent.click(screen.getByRole('button',{name:/Logout/}));
  expect(state.logout).toHaveBeenCalled();
  expect(state.setUser).toHaveBeenCalledWith(null);
});
