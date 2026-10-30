import {assertLocal} from "./local-records.ts";
import type {PrayerNotificationStatus} from "./prayer-alerts.ts";

export const PRAYER_DIAGNOSTICS_KEY="jeqqi.prayer-notification-diagnostics.v1";
export interface PrayerDiagnostic {
 id:string;at:number;source:"manual"|"scheduled";prayer:string;automaticEnabled:boolean;permission:boolean|null;nativeInvoked:boolean;nativeAccepted:boolean;error:string|null;status:PrayerNotificationStatus|null;history:PrayerNotificationStatus|null;
}
export function prayerDiagnostics():PrayerDiagnostic[] {
 const value=JSON.parse(localStorage.getItem(PRAYER_DIAGNOSTICS_KEY)??'{"version":1,"records":[]}');
 assertLocal(value?.version===1&&Array.isArray(value.records)&&value.records.length<=20);
 assertLocal(value.records.every((r:PrayerDiagnostic)=>typeof r.id==="string"&&Number.isFinite(r.at)&&typeof r.nativeInvoked==="boolean"&&typeof r.nativeAccepted==="boolean"));
 return value.records;
}
export async function recordPrayerDiagnostic(record:PrayerDiagnostic):Promise<void> {
 await navigator.locks.request(PRAYER_DIAGNOSTICS_KEY,()=>{
  const records=[...prayerDiagnostics().filter(r=>r.id!==record.id),record].sort((a,b)=>a.at-b.at).slice(-20);
  localStorage.setItem(PRAYER_DIAGNOSTICS_KEY,JSON.stringify({version:1,records}));
  globalThis.window?.dispatchEvent?.(new Event("jeqqi-prayer-diagnostics"));
 });
}
