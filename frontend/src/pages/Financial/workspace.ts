import { createContext, useContext, useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import contractClient from '@/services/contractClient';
import apiClient from '@/services/apiClient';

export type Kind = 'FI'|'FIF'|'CA'|'VR';
export type Fields = Record<string,string | number | null>;
export interface Row {
  _id:string; number:string; title?:string; category?:string; status?:string; priority?:string;
  direction?:string; state?:string; confidence?:string; reviewOn?:string; revision:number; discoveryDate?:string;
  side?:string; ownerId?:string; explanation?:string; estimateCents?:number|null;
}
export type Page = { rows:Row[]; total:number };
export type Note = { _id:string; note:string; activityDate:string; category:string; correctsId?:string;
  recordedAt:string; createdBy:string; correctionReason?:string };
export type Edit = { kind:Kind; intent:'create'|'revise'|'journal'; parentId?:string; subjectId?:string;
  fields:Fields; baseRevision?:number; draftId?:string; draftRevision?:number; currentRevision?:number;
  stale?:boolean; savedAt?:string; publishedId?:string };
export type Receipt = { id:string; revision:number };
export type Flags = { actor:string; facilityId:string; writes:boolean; drafts:boolean; journal:boolean; cases:boolean; promotions:boolean };
export type Call = <T>(path:string, body?:unknown, method?:'put'|'post'|'get', core?:boolean)=>Promise<T>;
export interface Workspace {
  call:Call; flags:Flags; editor:boolean; refresh:number; reload:()=>void; edit:(e:Edit)=>void;
  open:(kind:Kind,id:string)=>void; register:()=>void;
}
export const Context = createContext<Workspace | null>(null);
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw Error('Missing workspace');
  return value;
}
export function client(facility:string, denied:()=>void):Call {
  return async <T>(path:string, body?:unknown, method?:'put'|'post'|'get', core=false) => {
    try {
      const response = await (core ? apiClient : contractClient).request<T>({
        method:method || (body === undefined ? 'get':'post'), url:(core ? '' : '/financial')+path,
        data:body, headers:{'x-facility-id':facility}, timeout:20000,
      });
      return response.data;
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status === 401 || status === 403) denied();
      throw Error(status === 409 ? 'This version conflicts with a newer record or existing allocation. Refresh and compare before retrying.' :
        status === 404 ? 'Record unavailable in this facility.' :
        status === 400 ? 'Check the required fields, amounts and dates.' :
        'Unable to confirm this request. Retry without changing the details.');
    }
  };
}
export function useLoad<T>(path:string, body?:unknown, core=false):{data?:T;error?:string} {
  const { call, refresh } = useWorkspace();
  const json = JSON.stringify(body);
  const [result,set] = useState<{key:string;data?:T;error?:string}>();
  const key = JSON.stringify([path,json,path==='/workspace' && !result?.error?0:refresh,core]);
  useEffect(()=>{
    let live = true;
    if (path) call<T>(path,json ? JSON.parse(json) : undefined,undefined,core)
      .then(data=>{ if (live) set({key,data}); },err=>{ if (live) set({key,error:err.message}); });
    return ()=>{live=false;};
  },[call,key,path,json,core]);
  return result?.key === key ? result : {};
}
export const usd = (value?:number|null) => value == null ? 'Unpriced' :
  new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(value/100);
export function cents(text:string) {
  if (!text.trim()) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw Error('Enter dollars with up to two decimal places.');
  const [whole,fraction=''] = text.split('.');
  const n = Number(whole+fraction.padEnd(2,'0'));
  if (!Number.isSafeInteger(n)) throw Error('Amount is too large.');
  return n;
}
export function requestId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
}
export const label = (s:string) => s.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()).trim();
export const endpoint = (kind:Kind) => kind==='FI' ? '/investigations' : kind==='FIF' ? '/findings' : '/cases';
export const findingsPath = (id:string) => '/investigations/'+encodeURIComponent(id)+'/findings';
export const names = { FI:'Investigation', FIF:'Finding', CA:'Customer adjustment', VR:'Vendor recovery' };
