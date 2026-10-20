import { useSyncExternalStore } from "react";
import { assertLocal } from "./local-records.ts";

export const DEV_PRESENTATION_KEY="jeqqi.dev.presentation.v1";
export interface ToolPoint {x:number;y:number}
interface Presentation {version:1;enabled:boolean;toolbar:ToolPoint|null;testing:boolean}
const initial:Presentation={version:1,enabled:true,toolbar:null,testing:false};
const validPoint=(value:unknown):value is ToolPoint=>value!==null&&typeof value==="object"&&["x","y"].every(key=>Number.isFinite((value as Record<string,unknown>)[key])&&Number((value as Record<string,unknown>)[key])>=0);

export function toolbarPoint(point:ToolPoint,viewport:{width:number;height:number},size:{width:number;height:number}):ToolPoint {
 assertLocal([point.x,point.y,viewport.width,viewport.height,size.width,size.height].every(Number.isFinite));
 return {x:Math.max(8,Math.min(point.x,viewport.width-size.width-8)),y:Math.max(8,Math.min(point.y,viewport.height-size.height-8))};
}
export function createDevPresentation() {
 let state:Presentation={...initial},access:(()=>void)|null=null,storage:Pick<Storage,"getItem"|"setItem">|null=null;
 const listeners=new Set<()=>void>();
 const publish=(next:Presentation,persist:boolean)=>{assertLocal(access!==null);access();persist&&storage!.setItem(DEV_PRESENTATION_KEY,JSON.stringify({version:1,enabled:next.enabled,toolbar:next.toolbar}));state=next;listeners.forEach(listener=>listener());};
 return {
  get:()=>state,
  subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};},
  initialize(requireAccess:()=>void,store:Pick<Storage,"getItem"|"setItem">){
   requireAccess();const raw=store.getItem(DEV_PRESENTATION_KEY),value=raw===null?initial:JSON.parse(raw);
   assertLocal(value!==null&&typeof value==="object"&&value.version===1&&typeof value.enabled==="boolean"&&(value.toolbar===null||validPoint(value.toolbar)));
   access=requireAccess;storage=store;publish({...value,testing:false},false);
  },
  setEnabled:(enabled:boolean)=>publish({...state,enabled},true),
  toggle:()=>publish({...state,enabled:!state.enabled},true),
  move:(toolbar:ToolPoint)=>{assertLocal(validPoint(toolbar));publish({...state,toolbar},true);},
  tests:(testing:boolean)=>publish({...state,testing},false),
 };
}
export const devPresentation=createDevPresentation();
export const useDevPresentation=()=>useSyncExternalStore(devPresentation.subscribe,devPresentation.get,()=>initial);
export const useDevFeatures=()=>useDevPresentation().enabled;
