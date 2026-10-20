import {invoke,isTauri} from "@tauri-apps/api/core";
import {listen} from "@tauri-apps/api/event";
import {validateSalah,type SalahState} from "./salah.ts";

export interface NativeSalahRecord {version:1;salah:SalahState;simulated:boolean;clock_offset:number}
export interface NativeSalahView {record:NativeSalahRecord|null;now:number;closeBlocked:boolean;recovery:string|null;dev:boolean;fresh:boolean;revision:number}
export const nativeSalahGet=():Promise<NativeSalahView>=>invoke("salah_guard_get");
export const nativeSalahBegin=(salah:SalahState,simulatedAt:number|null=null):Promise<NativeSalahView>=>{validateSalah(salah);return invoke("salah_guard_begin",{salah,simulatedAt});};
export const nativeSalahComplete=(salah:SalahState):Promise<NativeSalahView>=>{validateSalah(salah);return invoke("salah_guard_complete",{salah});};
export const nativeSalahAcknowledge=():Promise<void>=>invoke("salah_guard_request_ack");
export const nativeSalahDev=(action:"reset"|"minimum"|"close"|"quit"|"tray-exit"):Promise<NativeSalahView>=>invoke("salah_guard_dev",{action});

export function nativeSalahListen<T>(name:string,callback:(value:T)=>void,onError:()=>void):()=>void {
  if(!isTauri())return()=>{};
  let disposed=false;
  const pending=listen<T>(name,event=>{!disposed&&callback(event.payload);}).catch(()=>{!disposed&&onError();return null;});
  return()=>{disposed=true;void pending.then(unlisten=>unlisten?.());};
}
