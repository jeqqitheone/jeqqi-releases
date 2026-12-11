import {assertLocal} from './local-records.ts';
import {auditAdaptive} from './adaptive-store.ts';
import {MINUTE,type AdaptiveStore,type ActivityRecord,type SchedulePlan,type Occurrence} from './adaptive-types.ts';
import type {TimerState} from '../../shared/types.ts';
export const activityRecord=():ActivityRecord=>({state:'planned',notified:[],extension:0,started:null,finished:null,heldAt:null,heldMillis:0});
const eligible=(e:Occurrence)=>e.category!=='salah'&&(e.category!=='sleep'||e.attention!==undefined);
export function reconcileAdaptive(s:AdaptiveStore,plan:SchedulePlan,now:number):AdaptiveStore {
 const existing=new Set(s.events.map(e=>e.id)),events=plan.events.filter(e=>e.through>now||existing.has(e.id));
 const ids=new Set(events.map(e=>e.id)),dates=new Set(plan.days.map(d=>d.date)),retained=s.events.filter(e=>!ids.has(e.id)&&(s.records[e.id]!==undefined||e.through>now&&!dates.has(e.date)));
 const records={...s.records};let next={...s,events:[...events,...retained],records};
 for(const e of retained)if(dates.has(e.date)&&records[e.id]?.state==='planned'&&e.start>=now){records[e.id]={...records[e.id],state:'skipped'};next=auditAdaptive(next,e.id,'cancelled-by-plan-edit',now,'The original occurrence is retained; the future rule was removed.');}
 return next;
}
export function tickAdaptive(s:AdaptiveStore,now:number,salah:boolean):{store:AdaptiveStore;notifications:Array<{event:Occurrence;stage:string}>} {
 assertLocal(Number.isFinite(now)&&(s.lastTick===null||now>=s.lastTick));
 if(!s.preferences.enabled)return {store:s,notifications:[]};
 let next:AdaptiveStore={...s,records:structuredClone(s.records),lastTick:now};const notifications:Array<{event:Occurrence;stage:string}>=[];
 for(const e of s.events.filter(e=>eligible(e)&&e.enforcement!=='none')){
  const r=next.records[e.id]??activityRecord();
  if(['done','skipped','missed'].includes(r.state))continue;
  if(r.state==='active'){
   if(salah&&r.heldAt===null)r.heldAt=now;
   if(!salah&&r.heldAt!==null){r.heldMillis+=now-r.heldAt;r.heldAt=null;}
   next.records[e.id]=r;
  }
  const stale=e.start<now&&(s.lastTick===null||now-s.lastTick>2*MINUTE)&&r.state!=='active';
  if(now>=e.through||stale){next.records[e.id]={...r,state:'missed'};next=auditAdaptive(next,e.id,'window-missed',now,'No completion is inferred. An expired or missed start never launches enforcement.');continue;}
  if(salah||r.state==='active')continue;
  const firm=e.start+(r.extension===0?(e.attention?.delay??s.preferences.hybrid.postpone):0)*MINUTE;
  const stage=e.enforcement==='notify'?(now>=e.start?'start':null):now>=firm?`boundary:${r.extension}`:now>=e.start?'start':now>=e.start-(e.attention?.warning??s.preferences.hybrid.warning)*MINUTE?'warning':null;
  if(stage===null||r.notified.includes(stage))continue;
  r.notified=[...r.notified,stage];next.records[e.id]=r;
  next=auditAdaptive(next,e.id,`claimed-${stage}`,now,'Delivery is claimed before attempting a notification. This is not proof of banner display.');
  if(e.notifications)notifications.push({event:e,stage});
 }
 return {store:next,notifications};
}
export interface ExtensionProposal {allowed:boolean;events:Occurrence[];changes:Array<{id:string;before:number;after:number}>;reasons:string[];minutes:number;latest:number}
export function extensionProposal(s:AdaptiveStore,id:string,now:number,exception=false,reason=''):ExtensionProposal {
 const event=s.events.find(e=>e.id===id);assertLocal(event!==undefined&&eligible(event));
 const record=s.records[id]??activityRecord(),minutes=event.attention?.delay??s.preferences.hybrid.postpone,delta=minutes*MINUTE,affected=new Set([id]);
 let changed=true;while(changed){changed=false;for(const e of s.events)if(e.dependsOn!==null&&affected.has(e.dependsOn)&&!affected.has(e.id)){affected.add(e.id);changed=true;}}
 const events=s.events.map(e=>affected.has(e.id)?{...e,start:e.start+delta,end:e.end+delta,from:e.from+delta,through:e.through+delta}:e),reasons:string[]=[];
 if(record.state!=='planned'||now>=event.through)reasons.push('This occurrence is no longer available for postponement.');
 if(record.extension>0&&!exception)reasons.push('The ordinary postponement has already been used.');
 if(exception&&reason.trim().length<5)reasons.push('Enter a specific deadline-related reason.');
 if(exception&&s.audit.some(a=>a.event===id&&a.action==='deadline-exception'))reasons.push('The one deadline exception for this occurrence has already been used.');
 if(event.attention?.postpone===false)reasons.push('Postponement is disabled for this activity.');
 if(record.extension+minutes>(event.attention?.maximum??s.preferences.hybrid.maximumExtension))reasons.push('The total extension limit would be exceeded.');
 if(event.source==='salah'||['suhur','iftar','tahajjud'].includes(event.activity))reasons.push('This religiously anchored boundary cannot be postponed by the activity scheduler.');
 for(const e of events.filter(e=>affected.has(e.id))){
  if(e.start>e.latest)reasons.push(`${e.name} would pass its latest permitted start.`);
  for(const other of events.filter(o=>!affected.has(o.id)))if(e.from<other.through&&other.from<e.through&&!(e.shared!==null&&e.shared===other.shared))reasons.push(`${e.name} would overlap ${other.name}; protected sleep and fixed commitments are not moved.`);
 }
 return {allowed:reasons.length===0,events,changes:events.filter(e=>affected.has(e.id)).map(e=>({id:e.id,before:s.events.find(old=>old.id===e.id)!.start,after:e.start})),reasons:[...new Set(reasons)],minutes,latest:event.latest};
}
export function postponeActivity(s:AdaptiveStore,id:string,now:number,exception=false,reason=''):AdaptiveStore {
 const proposal=extensionProposal(s,id,now,exception,reason);assertLocal(proposal.allowed);
 return auditAdaptive({...s,events:proposal.events,records:{...s.records,[id]:{...(s.records[id]??activityRecord()),extension:(s.records[id]?.extension??0)+proposal.minutes}}},id,exception?'deadline-exception':'postponed',now,reason||`User requested ${proposal.minutes} minutes; no protected commitment was moved.`);
}
export function reportActivity(s:AdaptiveStore,id:string,action:'start'|'done'|'skip',now:number,mode:TimerState['mode'],salah:boolean):AdaptiveStore {
 const e=s.events.find(e=>e.id===id),r=s.records[id]??activityRecord();assertLocal(e!==undefined&&eligible(e)&&!salah);
 const allowed=action==='start'?r.state==='planned'&&now>=e.start&&now<e.through&&['idle','off_duty','tracking_paused'].includes(mode):action==='done'?r.state==='active':!['done','skipped','missed'].includes(r.state);
 assertLocal(allowed);
 const record={...r,state:({start:'active',done:'done',skip:'skipped'} as const)[action],started:action==='start'?now:r.started,finished:action==='start'?null:now};
 return auditAdaptive({...s,records:{...s.records,[id]:record}},id,`user-reported-${action}`,now,'Personal activity report only; no Work, wallet, reward or task transaction.');
}
export function recoverPersonalActivities(s:AdaptiveStore,now:number,reason:string):AdaptiveStore {
 assertLocal(reason.trim().length>=5);
 const records=Object.fromEntries(Object.entries(s.records).map(([id,r])=>[id,['planned','active'].includes(r.state)?{...r,state:'skipped' as const}:r]));
 return auditAdaptive({...s,records,preferences:{...s.preferences,enabled:false}},'schedule','emergency-recovery',now,reason);
}
export function accessPreview(s:AdaptiveStore,e:Occurrence,mode:TimerState['mode'],salah:boolean,now:number) {
 const meal=['breakfast','lunch','dinner','suhur','iftar'].includes(e.activity),free=e.activity==='free',cap=free?180:90;
 const eligible=e.source==='builtin'&&e.youtube&&(meal&&s.preferences.access.meals||free&&s.preferences.access.free)&&s.records[e.id]?.state==='active'&&['idle','off_duty','tracking_paused'].includes(mode)&&!salah&&now>=e.start&&now<Math.min(e.end,e.start+cap*MINUTE);
 return {occurrence:e.id,resource:'youtube' as const,notBefore:e.start,expiresAt:Math.min(e.end,e.start+cap*MINUTE),eligible,authorized:false as const,syntheticOnly:true as const,requiresIndependentControllerAuthorization:true as const};
}
