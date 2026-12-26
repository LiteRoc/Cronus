import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { test, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
vi.mock('@/context/UserContext', () => ({ useUser: () => ({ user: { role: 'admin' } }) }));
vi.mock('@/context/FacilityContext', () => ({ useFacility: () => ({ selectedFacilityId: 'F' }) }));
vi.mock('../components/OpeningInventory', () => ({ default: () => <div>Opening review panel</div> }));
vi.mock('../components/EquipmentBilling', () => ({
  default: ({month}: {month:string}) => <span data-testid="billing-month">{month}</span>
}));
const state = vi.hoisted(() => ({
  permission: 'editor',
  preview: vi.fn(), record: vi.fn(), history: vi.fn(),
  overview: null as any,
  mutate: vi.fn(),
  add: vi.fn(),
  patch: vi.fn(),
  assets: vi.fn(),
  apply: vi.fn(),
  error: vi.fn()
}));
vi.mock('@/hooks/useContractOverview', () => ({
  useContractOverview: () => ({
    overview: state.overview,
    isLoading: false,
    isError: false,
    mutate: state.mutate
  })
}));
vi.mock('@/hooks/useFacilityAssetsForSelect', () => ({
  useFacilityAssetsForSelect: () => ({
    assets: [{
      _id: 'A',
      ctrlNumber: 'Member A'
    }, {
      _id: 'B',
      ctrlNumber: 'Nonmember B'
    }]
  })
}));
vi.mock('@/hooks/useContractValue', () => ({
  useContractValue: () => ({
    canRead: state.permission !== 'none', canEdit: state.permission === 'editor',
    value: null,
    isLoading: false,
    isError: false
  })
}));
vi.mock('@/hooks/useVendors', () => ({
  useVendors: () => ({
    vendors: [{
      _id: 'V',
      name: 'Synthetic Vendor'
    }]
  })
}));
vi.mock('../components/ContractProfitabilityPanel', () => ({ default: () => null }));
vi.mock('swr', () => ({
  useSWRConfig: () => ({ mutate: vi.fn() }),
  default: () => ({
    data: null,
    isLoading: false,
    error: null
  })
}));
vi.mock('@/utils/toastUtils', () => ({
  showSuccess: vi.fn(),
  showError: state.error
}));
vi.mock('@/services/contractAPI', () => ({
  getSigmaContractReport: vi.fn(() => new Promise(() => {})),
  createDraftAmendment: vi.fn(),
  getContractLifecycleIntelligence: vi.fn(),
  previewApplyAmendment: vi.fn(),
  applyApprovedAmendment: state.apply,
  submitAmendment: vi.fn(),
  approveAmendment: vi.fn(),
  declineAmendment: vi.fn(),
  voidAmendment: vi.fn(),
  previewVendorChange: state.preview, recordVendorChange: state.record, getVendorHistory: state.history,
  addVendorLink: state.add,
  updateVendorLink: state.patch,
  updateVendorLinkAssets: state.assets,
  getVendorLinkOverview: vi.fn()
}));
vi.mock('../components/ContractValuePanel', () => ({
  ContractValuePanel: () => null
}));
vi.mock('../components/ContractValueChart', () => ({
  ContractValueChart: () => null
}));
vi.mock('../components/ContractTimelineTable', () => ({
  ContractTimelineTable: () => null
}));
vi.mock('../components/ContractLifecycleIntelligenceCard', () => ({
  default: () => null
}));
vi.mock('../components/CustomerBilling', () => ({ default: () => null }));
vi.mock('../components/SigmaContractReport', () => ({
  default: () => null
}));
import Page from './ContractDetailPage';
const renderPage = () => render(<MemoryRouter initialEntries={['/contracts/C']}><Routes><Route path="/contracts/:id" element={<Page />} /></Routes></MemoryRouter>);
beforeEach(() => {
  state.permission = 'editor';
  vi.clearAllMocks();
  state.overview = {
    contract: {
      _id: 'C',
      name: 'Synthetic Contract',
      type: 'customer',
      status: 'active',
      coveredAssets: ['A'],
      startDate: '2026-01-01',
      endDate: '2027-01-01',
      totalValue: 1000,
      vendorLinks: [],
      amendments: []
    },
    assets: [{
      _id: 'A',
      ctrlNumber: 'Member A'
    }],
    workOrders: {
      totalYTD: 0,
      avgResponseTimeHours: 0,
      openCount: 0,
      closedCount: 0
    },
    pmSummary: {
      compliancePercent: 100,
      dueThisYear: 0,
      completedThisYear: 0,
      overdue: 0
    },
    parts: {
      totalUsed: 0,
      totalPartCost: 0
    },
    performance: {},
    risk: {
      score: 0,
      label: 'Good',
      reasons: []
    }
  };
  state.add.mockResolvedValue({});
  state.patch.mockResolvedValue({});
  state.assets.mockResolvedValue({});
});
test('customer workspace opens on Overview and all nine sections are reachable', () => {
  renderPage();
  expect(screen.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-current','page');
  for (const name of ['Equipment','Amendments','Vendor agreements','Equipment billing',
    'Customer invoices','Reconciliation','Financials','History','Overview']) {
    const tab = screen.getByRole('button', { name });
    fireEvent.click(tab);
    if (name === 'Financials') expect(screen.getByRole('region', {name:'Financial performance'})).toBeVisible();
    if (name === 'Amendments') expect(screen.getByText('Opening review panel')).toBeVisible();
    expect(tab).toHaveAttribute('aria-current','page');
  }
});
test('vendor contracts omit customer billing controls', () => {
  state.overview.contract.type = 'vendor';
  renderPage();
  expect(screen.queryByRole('button',{ name:'Equipment billing' })).toBeNull();
  expect(screen.queryByRole('button',{ name:'Customer invoices' })).toBeNull();
});
test('Contract detail vendor modal does not offer unrelated Facility Asset', () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Vendor agreements' }));
  fireEvent.click(screen.getByRole('button', {
    name: 'Add Vendor Link'
  }));
  expect(screen.getByLabelText('Member A')).toBeInTheDocument();
  expect(screen.queryByLabelText('Nonmember B')).not.toBeInTheDocument();
});
test('Contract detail surfaces backend containment rejection', async () => {
  state.add.mockRejectedValue({
    response: {
      data: {
        error: 'Vendor responsibility must remain within current Contract coverage'
      }
    }
  });
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Vendor agreements' }));
  fireEvent.click(screen.getByRole('button', {
    name: 'Add Vendor Link'
  }));
  const selects = screen.getAllByRole('combobox');
  fireEvent.change(selects[0], {
    target: {
      value: 'V'
    }
  });
  fireEvent.click(screen.getByRole('button', {
    name: 'Add Vendor'
  }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('within current Contract coverage'));
  expect(state.patch).not.toHaveBeenCalled();
});
test('explicit anomaly removal precedes commercial edit; no silent discard', async () => {
  state.overview.contract.vendorLinks = [{
    _id: 'L',
    vendorId: 'V',
    nameSnapshot: 'Synthetic Vendor',
    coverageType: 'full',
    annualCost: 0,
    coveredAssetIds: ['A', 'B'],
    coveredAssetsCount: 1,
    responsibility: {
      assetIds: ['A'],
      outOfCoverageAssetIds: ['B']
    }
  }];
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Vendor agreements' }));
  expect(screen.getByText('Out-of-coverage assignments retained; review required.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {
    name: 'Edit'
  }));
  expect(state.assets).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', {
    name: 'Remove assignment'
  }));
  fireEvent.click(screen.getByRole('button', {
    name: 'Save Changes'
  }));
  await waitFor(() => expect(state.patch).toHaveBeenCalled());
  expect(state.assets).toHaveBeenCalledWith('C', 'L', {
    add: [],
    remove: ['B']
  });
  expect(state.assets.mock.invocationCallOrder[0]).toBeLessThan(state.patch.mock.invocationCallOrder[0]);
});
test('amendment disposition conflict displayed without reporting success', async () => {
  state.overview.contract.amendments = [{
    amendmentNumber: 'C.1',
    status: 'approved',
    changeType: 'remove',
    date: '2026-01-01',
    items: []
  }];
  state.apply.mockRejectedValue({
    response: {
      data: {
        error: 'Coverage change requires explicit vendor responsibility disposition first'
      }
    }
  });
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Amendments' }));
  fireEvent.click(screen.getByRole('button', {
    name: 'Apply'
  }));
  await waitFor(() => expect(state.error).toHaveBeenCalledWith('Coverage change requires explicit vendor responsibility disposition first'));
});

test('renew starts the next UTC day and creates a separate term with the selected assets', async () => {
  state.overview.contract.coveredAssets.push('C2');
  state.overview.assets.push({ _id: 'C2', ctrlNumber: 'Overview only', manufacturer: 'Example', model: 'M1', serialNumber: 'S2' });
  state.overview.contract.vendorLinks = [{
    _id:'old', vendorId:'V', nameSnapshot:'Synthetic Vendor', agreementNumber:'First',
    coverageType:'full', startDate:'2025-01-01', endDate:'2025-12-31T00:00:00.000Z',
    annualCost:100, coveredAssetIds:['A']
  }];
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Vendor agreements' }));
  fireEvent.click(screen.getByRole('button',{name:'Renew'}));
  expect(screen.getByText('1 of 2 contract assets selected')).toBeInTheDocument();
  expect(screen.getByRole('checkbox', {name: /Overview only.*Example M1.*S2/})).not.toBeChecked();
  fireEvent.click(screen.getByLabelText('Show selected only'));
  expect(screen.queryByRole('checkbox', {name: /Overview only/})).not.toBeInTheDocument();
  expect(screen.getByLabelText('Member A')).toBeChecked();
  expect(screen.getByLabelText('Start date')).toHaveValue('2026-01-01');
  expect(screen.getByLabelText('Agreement number')).toHaveValue('');
  fireEvent.change(screen.getByLabelText('Agreement number'),{target:{value:'Second'}});
  fireEvent.change(screen.getByLabelText('End date'),{target:{value:'2026-12-31'}});
  fireEvent.change(screen.getByLabelText('Annual cost'),{target:{value:'150'}});
  fireEvent.click(screen.getByRole('button',{name:'Save renewal'}));
  await waitFor(()=>expect(state.add).toHaveBeenCalledWith('C',expect.objectContaining({
    renewedFrom:'old', agreementNumber:'Second', annualCost:150, coveredAssetIds:['A'], vendorId:'V'
  })));
  expect(state.patch).not.toHaveBeenCalled();
  expect(state.assets).not.toHaveBeenCalled();
});

function openChangePreview() {
  // jsdom does not implement the native dialog lifecycle.
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
  }
  state.overview.contract.coveredAssets.push('D');
  state.overview.assets.push({ _id:'D', ctrlNumber:'Demo D' });
  state.overview.contract.vendorLinks = [{
    _id:'L', vendorId:'V', nameSnapshot:'Synthetic Vendor', coverageType:'full',
    startDate:'2026-01-01', endDate:'2026-12-31', annualCost:7300, coveredAssetIds:['A','D']
  }];
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Vendor agreements' }));
  fireEvent.click(screen.getByRole('button', { name: 'Record change' }));
  fireEvent.click(screen.getByLabelText('Demo D'));
  fireEvent.change(screen.getByLabelText('First day of new terms'), { target:{value:'2026-07-01'} });
  fireEvent.change(screen.getByLabelText('New annual total ($)'), { target:{value:'3650'} });
  fireEvent.change(screen.getByLabelText('Reason'), { target:{value:'Scope change'} });
  fireEvent.change(screen.getByLabelText('Evidence reference'), { target:{value:'Sample amendment'} });
  fireEvent.click(screen.getByRole('button',{name:'Review impact'}));
}

test('preview presents the dated impact without editing the vendor agreement', async () => {
  state.preview.mockResolvedValueOnce({
    previewId:'checked', recordedStart:'2026-01-01', effectiveDate:'2026-07-01', unchangedThrough:'2026-06-30', endDate:'2026-12-31',
    before:{annualCost:7300,coveredAssetIds:['A','D'],remainingEstimate:3680},
    after:{annualCost:3650,coveredAssetIds:['A'],remainingEstimate:1840},
    annualChange:-3650, monthlyChange:-304.17, add:[], remove:['D'],
    reason:'Scope change', evidence:'Sample amendment'
  });
  openChangePreview();
  expect(await screen.findByText('$1,840.00')).toBeVisible();
  expect(state.preview).toHaveBeenCalledWith('C','L','F',{
    effectiveDate:'2026-07-01', annualCost:'3650', add:[], remove:['D'],
    reason:'Scope change', evidence:'Sample amendment'
  });
  expect(screen.getByText(/Terms through 2026-06-30/)).toBeVisible();
  expect(state.record).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Back to draft'}));
  expect(screen.getByLabelText('Demo D')).not.toBeChecked();
  expect(screen.getByLabelText('Reason')).toHaveValue('Scope change');
  fireEvent.click(screen.getByRole('button',{name:'Close'}));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  for (const write of [state.patch,state.assets,state.add]) expect(write).not.toHaveBeenCalled();
});

test('a stale agreement requires a refresh before showing results', async () => {
  state.preview.mockResolvedValueOnce({recordedStart:'2026-01-01',before:{annualCost:8000}});
  openChangePreview();
  expect(await screen.findByText(/The agreement changed/)).toBeVisible();
  expect(screen.queryByText('Period estimate')).not.toBeInTheDocument();
});

test('saves the reviewed draft once and shows dated equipment and evidence', async () => {
  const before = {annualCost:7300,coveredAssetIds:['A','D'],startDate:'2026-01-01',endDate:'2026-06-30'};
  const after = {annualCost:3650,coveredAssetIds:['A'],startDate:'2026-07-01',endDate:'2026-12-31',revisionId:'rev'};
  state.preview.mockResolvedValueOnce({previewId:'checked', recordedStart:before.startDate, effectiveDate:after.startDate,
    endDate:after.endDate, before,after,add:[],remove:['D']});
  openChangePreview();
  fireEvent.click(await screen.findByRole('button',{name:'Save change'}));
  await screen.findByText('Change recorded.');
  expect(state.record).toHaveBeenCalledTimes(1);
  expect(state.record).toHaveBeenCalledWith('C','L','F',state.preview.mock.calls.slice(-1)[0][3],'checked');
  state.history.mockResolvedValueOnce({periods:[before,after],revisions:[
    {...after,_id:'rev',effectiveDate:after.startDate,reason:'Scope change',evidence:'Example file',recordedBy:'Test admin',recordedAt:after.startDate}
  ]});
  fireEvent.click(screen.getByRole('button',{name:'Agreement history'}));
  expect(await screen.findByText(/Test admin/)).toBeVisible();
  expect(screen.queryByText('Demo D')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:/2026-01-01 to/}));
  expect(screen.getByText('Demo D')).toBeVisible();
  expect(screen.getByText(/Opening terms as recorded/)).toBeVisible();
});

test('a customer term ending on the first includes that month in the billing view', () => {
  state.overview.contract.startDate = '2020-01-01';
  state.overview.contract.endDate = '2020-03-01';
  renderPage();
  fireEvent.click(screen.getByRole('button', {name:'Equipment billing'}));
  expect(screen.getByTestId('billing-month')).toHaveTextContent('2020-03');
});

test('operational coverage shows an assigned provider without financial navigation or actions', () => {
  state.permission = 'none';
  state.overview.contract.vendorLinks = [{ _id:'L', vendorId:'V', nameSnapshot:'Service team',
    coverageType:'parts-only', coveredAssetIds:['A'], startDate:'2026-01-01', endDate:'2026-12-31' }];
  renderPage();
  fireEvent.click(screen.getByRole('button',{name:'Equipment'}));
  expect(screen.getByText(/Service team.*2026-01-01/)).toBeVisible();
  for (const name of ['Financials','History','Equipment billing','Amendments','Customer invoices','Reconciliation']) {
    expect(screen.queryByRole('button',{name})).toBeNull();
  }
  fireEvent.click(screen.getByRole('button',{name:'Vendor agreements'}));
  expect(screen.queryByText('Annual Cost')).toBeNull();
  expect(screen.queryByRole('button',{name:'Add Vendor Link'})).toBeNull();
});
