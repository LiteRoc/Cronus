import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import FinancialWorkspace from './FinancialWorkspace';
import { cents } from './workspace';

const state=vi.hoisted(()=>({site:'A',role:'admin',read:true,edit:true,request:vi.fn()}));
vi.mock('@/context/UserContext',()=>({useUser:()=>({user:{role:state.role}})}));
vi.mock('@/context/FacilityContext',()=>({useFacility:()=>({availableFacilities:[{_id:state.site,name:'Lab '+state.site}]})}));
vi.mock('@/hooks/useFinancialAccess',()=>({useFinancialAccess:()=>({actorId:'owner',facilityId:state.site,canEdit:state.edit,canRead:state.read})}));
vi.mock('@/services/contractClient',()=>({default:{request:state.request}}));
const app=()=> <MemoryRouter><FinancialWorkspace/></MemoryRouter>;
const fi={_id:'fi',number:'FI-2026-00001',title:'Synthetic variance',revision:0,status:'investigating',category:'Audit'};
const fif={_id:'fif',number:'FIF-2026-00001',revision:1,direction:'customer',state:'open',estimateCents:50000,investigationId:'fi'};
const snapshot={_id:'s',sourceType:'invoice',sourceId:'group',status:'current',allowedFacts:{documentNumber:'SYN1',amountCents:50000}};
const entries:Record<string,unknown>={
  '/register':{rows:[fi],total:1},'/investigations/fi':fi,
  '/investigations/fi/preliminary':{customerCents:1200,vendorCents:4000,unresolvedLines:1},
  '/investigations/fi/findings':{rows:[fif],total:1},
  '/investigations/fi/findings?limit=100':{rows:[fif],total:1},'/findings/fif':fif,
  '/findings/fif/sources':[snapshot],'/source-options':[],
  '/drafts':{draftId:'private',draftRevision:1},'/drafts/private/publish':{id:'fi',revision:0},
  '/subjects/FI/fi/journal':[{_id:'note',activityDate:'2024-02-01',recordedAt:'2026-12-27T00:00:00Z',note:'Reviewed original',category:'Billing',createdBy:'actor'}],
  '/promotions/preview':{confirmable:true,totalCents:12000,previewId:'verified',slices:[{amountCents:12000,status:'eligible'}],
    residuals:[{unpromotedCents:38000}]},
  '/promotions':{id:'case',revision:0},'/cases/case':{_id:'case',number:'CA-2026-00001',revision:0,state:'preliminary'}
};
async function click(text:string|RegExp){fireEvent.click(await screen.findByText(text));}
function fill(key:string,value:string){fireEvent.change(screen.getByLabelText(key),{target:{value}});}
beforeEach(()=>{
  Object.assign(state,{site:'A',role:'admin',edit:true,read:true});
  state.request.mockReset().mockImplementation(async ({url,headers})=>{
    const path=url.slice('/financial'.length);
    if(path==='/workspace')return {data:{actor:'owner',facilityId:headers['x-facility-id'],drafts:true,writes:true,journal:true,promotions:true,cases:true}};
    return {data:entries[path]};
  });
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  HTMLDialogElement.prototype.close=function(){this.open=false;};
});
test('no grant, no API request or register',()=>{
  state.read=false;render(app());expect(state.request).not.toHaveBeenCalled();
  expect(screen.queryByText('Investigations')).not.toBeInTheDocument();
});
test('viewer sees separate totals and activity but no private or mutation controls',async()=>{
  state.role='viewer';state.edit=false;render(app());await click(fi.title);
  expect(await screen.findByText('$12.00')).toBeVisible();
  expect(screen.getByText('$40.00')).toBeVisible();
  expect(screen.queryByText('Private drafts')).toBeNull();
  expect(screen.queryByText('Revise record')).toBeNull();
  await click('Journal');expect(await screen.findByText('Reviewed original')).toBeVisible();
  expect(screen.queryByText('Add note')).toBeNull();
});
test('facility change discards private editor and pins each request to its original facility',async()=>{
  const view=render(app());await click('New investigation');fill('Title','Private text');
  state.site='B';view.rerender(app());expect(screen.queryByDisplayValue('Private text')).toBeNull();
  expect(await screen.findByText('Lab B / Financial workspace')).toBeVisible();
  expect(state.request.mock.calls.map(([c])=>c.headers['x-facility-id'])).toContain('B');
  state.read=false;view.rerender(app());expect(screen.queryByText('Investigations')).toBeNull();
});
test('server draft precedes publication, private content does not enter browser storage',async()=>{
  render(app());await click('New investigation');fill('Title','Private alpha');fill('Category','Review');
  await click('Save private draft');expect(await screen.findByText('Private version 1 saved')).toBeVisible();
  expect(JSON.stringify(localStorage)+JSON.stringify(sessionStorage)).not.toContain('Private alpha');
  await click('Publish');
  await waitFor(()=>expect(state.request.mock.calls.some(([c])=>c.url.endsWith('/private/publish') && c.data.expectedDraftRevision===1)).toBe(true));
  expect(await screen.findByText('Record details')).toBeVisible();
});
test('promotion requires an explicit preview and carries the verified token',async()=>{
  render(app());await click(fi.title);await click('Findings');await click(fif.number);await click('Promote');
  expect(state.request.mock.calls.map(([config])=>config.url)).toContain('/financial/investigations/fi/findings?limit=100');
  expect(state.request.mock.calls.some(([config])=>config.url.includes('/findings?investigationId='))).toBe(false);
  await screen.findByText('Case reason');fill('Case reason','Invoice review');
  fireEvent.change(screen.getByRole('combobox',{name:/Line 1 source/}),{target:{value:'s'}});
  fill('Amount (USD)','120.00');fill('Covered portion','Part A');await click('Preview promotion');
  expect(await screen.findByText(/Unpromoted balance/)).toHaveTextContent('$380.00');
  expect(state.request.mock.calls.some(([c])=>c.url.endsWith('/promotions'))).toBe(false);
  await click('Confirm preliminary case');expect(await screen.findByText(/CA-2026/)).toBeVisible();
  const confirmed=state.request.mock.calls.find(([c])=>c.url.endsWith('/promotions'))![0].data;
  expect(confirmed.previewId).toBe('verified');expect(confirmed.proposal.lines[0].amountCents).toBe(12000);
});
test('USD entry preserves zero, unknown and exact cents',()=>{
  expect(cents('')).toBeNull();expect(cents('0')).toBe(0);expect(cents('102.09')).toBe(10209);
  expect(()=>cents('1.005')).toThrow();expect(()=>cents('-7')).toThrow();
});

test('case lists keep their separate side filters and investigation scope',async()=>{
  entries['/cases?investigationId=fi&side=vendor']={rows:[{_id:'vr',number:'VR-2026-00001',state:'preliminary'}],total:1};
  entries['/cases?investigationId=fi&side=customer']={rows:[],total:0};
  render(app());await click(fi.title);await click('Cases');
  expect(await screen.findByRole('heading',{name:'Vendor recoveries 1'})).toBeVisible();
  expect(await screen.findByRole('heading',{name:'Customer adjustments 0'})).toBeVisible();
  expect(screen.getByText('VR-2026-00001')).toBeVisible();
});

test('viewer can inspect a cited snapshot and return from the finding to the same line',async()=>{
  state.role='viewer';state.edit=false;
  const vr={_id:'vr',number:'VR-2026-00001',state:'preliminary',revision:0};
  entries['/cases?investigationId=fi&side=vendor']={rows:[vr],total:1};
  entries['/cases?investigationId=fi&side=customer']={rows:[],total:0};
  entries['/cases/vr']={...vr,lines:[{_id:'line',component:'workOrder',amountCents:25000,eligibility:'eligible',
    citationCount:2,origin:{id:'fif',number:fif.number,revision:1}}]};
  entries['/cases/vr/lines/line/snapshot']={sourceType:'workOrder',status:'replaced',
    capturedAt:'2026-12-01T00:00:00Z',allowedFacts:{reference:'8102'},currentFacts:{reference:'9999'}};
  render(app());await click(fi.title);await click('Cases');await click(vr.number);
  await click('View source snapshot');
  expect(await screen.findByText('8102')).toBeVisible();
  expect(screen.getByText('9999')).toBeVisible();
  await click('Open finding '+fif.number);
  expect(await screen.findByText('Sources')).toBeVisible();
  await click('Back to '+vr.number);
  expect(await screen.findByText('Open finding '+fif.number)).toHaveFocus();
  expect(screen.queryByText('8102')).toBeNull();
});

test('changed snapshots compare captured and current amounts without displaying hidden source details',async()=>{
  const key='/findings/fif/sources';
  const original=entries[key];
  entries[key]=[{...snapshot,status:'changed',capturedAt:'2026-12-01T00:00:00Z',currentFacts:{amountCents:41000}},
    {status:'unavailable',sourceId:'hidden-source',allowedFacts:{documentNumber:'restricted'}}];
  try{
    render(app());await click(fi.title);await click('Findings');await click(fif.number);await click('Sources');
    expect(await screen.findByText('Source unavailable')).toBeVisible();
    expect(screen.queryByText(/restricted|hidden-source/)).toBeNull();
    expect(screen.getByText('$410.00')).toBeVisible();
    await click('Captured facts');expect(screen.getByText('$500.00')).toBeVisible();
    expect(screen.getByText('Preview replacement')).toBeVisible();
  }finally{entries[key]=original;}
});

test('private stale draft blocks publication until explicit comparison and rebase',async()=>{
  const original=entries['/drafts'];
  const draft={kind:'FI',intent:'revise',draftId:'stale',draftRevision:1,subjectId:'fi',baseRevision:0,
    currentRevision:1,stale:true,fields:{title:'Earlier',category:'Review'},savedAt:'2026-12-01T00:00:00Z'};
  entries['/drafts']=[draft];entries['/drafts/stale']=draft;entries['/investigations/fi']={...fi,revision:1};
  try{
    render(app());await click('Private drafts');await click('Resume');
    expect(await screen.findByText('Publish')).toBeDisabled();
    await click('Compare current record');
    expect(await screen.findByText('Current revision 1')).toBeVisible();
    expect(screen.getByDisplayValue('Earlier')).toBeVisible();
    expect(screen.getByText('Publish')).toBeDisabled();
  }finally{entries['/drafts']=original;entries['/investigations/fi']=fi;}
});

test('a revoked grant immediately clears the protected page on the next request',async()=>{
  render(app());await screen.findByText(fi.title);
  state.request.mockRejectedValueOnce({isAxiosError:true,response:{status:403}});
  await click(fi.title);
  expect(await screen.findByText(/Access changed/)).toBeVisible();
  expect(screen.queryByText(fi.title)).toBeNull();
});
