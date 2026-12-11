import {isTauri,invoke} from '@tauri-apps/api/core';
import {isPermissionGranted} from '@tauri-apps/plugin-notification';
import {loadSalah} from './salah.ts';
import {loadIslamicCalendar} from './islamic-calendar.ts';
import {prayerDate} from './prayer-times.ts';
import {planSchedule} from './adaptive-plan.ts';
import {reconcileAdaptive,tickAdaptive} from './adaptive-actions.ts';
import {auditAdaptive,updateAdaptive} from './adaptive-store.ts';
import type {AdaptiveStore,SchedulePlan} from './adaptive-types.ts';

export const pinnedActivities=(s:AdaptiveStore)=>new Set(Object.entries(s.records).filter(([,r])=>r.extension>0||r.state==='active'||r.state==='done').map(([id])=>id));
export function currentPlan(s:AdaptiveStore,at:number):SchedulePlan {
 const prayer=loadSalah().settings;
 return planSchedule(s.preferences,prayer,loadIslamicCalendar(),prayerDate(prayer,at),14,s.events,at,pinnedActivities(s));
}
export async function adaptiveTick(at:number):Promise<AdaptiveStore> {
 let deliveries:ReturnType<typeof tickAdaptive>['notifications']=[];
 const next=await updateAdaptive(s=>{
  if(!s.preferences.enabled)return s;
  const plan=currentPlan(s,at),tick=tickAdaptive(reconcileAdaptive(s,plan,at),at,loadSalah().active!==null);deliveries=tick.notifications;return tick.store;
 });
 for(const delivery of deliveries){
  const title=delivery.stage==='warning'?`${delivery.event.name} begins soon`:delivery.stage==='start'?`${delivery.event.name} is scheduled now`:`${delivery.event.name}: activity boundary reached`;
  const body='Open Adaptive Schedule to start, review a bounded postponement or dismiss. Work tracking has not been changed.';
  try {
   const permitted=isTauri()?await isPermissionGranted():typeof Notification!=='undefined'&&Notification.permission==='granted';
   if(!permitted)throw Error('Notifications are not permitted on this device.');
   if(isTauri())await invoke('plugin:notification|notify',{options:{title,body,silent:true}});else new Notification(title,{body,silent:true});
  }catch(error){await updateAdaptive(s=>auditAdaptive(s,delivery.event.id,'notification-unconfirmed',at,String(error).slice(0,500)));}
 }
 return next;
}
