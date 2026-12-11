import {activityBounds,gaps,relativeAnchor,placementCost} from './adaptive-plan.ts';
import {previewScheduleEdit,canApplySchedulePreview,builtinKey,specialActivity,type ScheduleEdit,type SchedulePreview} from './schedule-edits.ts';
import {dayTimeline} from './schedule-canvas.ts';
import {localParts,wallTimes} from './adaptive-time.ts';
import {prayerDay,type PrayerSettings} from './prayer-times.ts';
import {MINUTE,type AdaptiveStore,type Conflict} from './adaptive-types.ts';
import type {IslamicCalendarPreferences} from './islamic-calendar.ts';
export interface ScheduleOption {id:string;edit:ScheduleEdit;preview:SchedulePreview;start:number;end:number;direction:'earlier'|'later';cost:number;otherChanges:number;reason:string;tied:boolean}
export function requestedScheduleStart(p:SchedulePreview,prayer:PrayerSettings):number|undefined{
 const d=p.edit,a=d.rule,anchors=new Map(prayerDay(prayer,d.date).map(e=>[`${d.date}:${e.name}`,e.at])),wake=p.before.days.find(day=>day.date===d.date)?.wake;wake!==undefined&&anchors.set(`${d.date}:wake`,wake);
 return a.mode==='relative'?relativeAnchor(d.date,a.anchor,anchors,new Map(p.before.events.map(e=>[e.id,e])))!+a.anchor.offset*MINUTE:wallTimes(d.date,a.time,prayer.timezone)[a.fold==='later'?1:0]??wallTimes(d.date,a.time,prayer.timezone)[0];
}
export function scheduleRecommendations(s:AdaptiveStore,p:SchedulePreview,prayer:PrayerSettings,calendar:IslamicCalendarPreferences,now:number):ScheduleOption[]{
 const edit=p.edit,a=edit.rule,requested=requestedScheduleStart(p,prayer),actual=p.plan.events.find(e=>e.date===edit.date&&e.activity===a.id);
 if(edit.operation==='remove'||specialActivity(a.id)||a.id==='iftar'||requested===undefined||!Number.isFinite(requested)||p.errors.some(e=>e.includes('366-day'))||canApplySchedulePreview(p)&&actual?.start===requested)return [];
 const axis=dayTimeline(edit.date,prayer.timezone),window=activityBounds(a,edit.date,prayer.timezone),earliest=a.mode==='fixed'?axis.start:window.earliest,latest=a.mode==='fixed'?axis.end-MINUTE:window.latest;
 if(earliest===undefined||latest===undefined)return [];
 const chain=new Set([a.id]);for(let pass=0;pass<s.preferences.activities.length+s.preferences.routines.length;pass++)p.before.events.filter(e=>e.dependsOn!==null&&chain.has(e.dependsOn.slice(e.date.length+1))).forEach(e=>chain.add(e.activity));
 const protectedEvents=p.before.events.filter(e=>e.fixed&&!chain.has(e.activity)),lead=(a.preparation+a.travelBefore)*MINUTE,tail=(a.duration+a.cleanup+a.travelAfter)*MINUTE;
 const anchor=a.mode==='relative'?requested-a.anchor.offset*MINUTE:0,snap=(at:number,up:boolean)=>anchor+(up?Math.ceil((at-anchor)/MINUTE):Math.floor((at-anchor)/MINUTE))*MINUTE;
 const free=gaps(earliest-lead,latest+tail,protectedEvents),candidates=free.flatMap(g=>{const low=snap(Math.max(earliest,g.from+lead),true),high=snap(Math.min(latest,g.through-tail),false);return low<=high?[low,high,Math.max(low,Math.min(high,snap(requested,true)))]:[];});
 const probes:number[]=[],probe=(from:number,to:number)=>{
  if(from>to)return;
  const draft={...edit,rule:{...a,mode:'flexible' as const,automatic:true,earliest:localParts(from,prayer.timezone).time,latest:localParts(to,prayer.timezone).time}};
  const result=previewScheduleEdit(s,draft,prayer,calendar,now).plan.events.find(e=>e.date===edit.date&&e.activity===a.id);result&&probes.push(snap(result.start,true));
 };
 probe(earliest,latest);probe(earliest,Math.min(latest,requested-MINUTE));probe(Math.max(earliest,requested+MINUTE),latest);
 // Recurring fixed proposals also consider boundary clocks from every reviewed date.
 const edges=protectedEvents.flatMap(e=>[e.from-tail,e.through+lead]).flatMap(at=>wallTimes(edit.date,localParts(at,prayer.timezone).time,prayer.timezone));
 const unique=[...new Set([...candidates,...edges.map(at=>snap(at,true)),...edges.map(at=>snap(at,false))])].filter(at=>at>=earliest&&at<=latest&&at>=now&&at!==requested).sort((x,y)=>Math.abs(x-requested)-Math.abs(y-requested)||x-y);
 const core=[...new Set(candidates)].filter(at=>at>=earliest&&at<=latest&&at>=now&&at!==requested).sort((x,y)=>Math.abs(x-requested)-Math.abs(y-requested)||x-y);
 const sampled=[...new Set([...probes,...core.filter(at=>at<requested).slice(0,3),...core.filter(at=>at>requested).slice(0,3),...unique.filter(at=>at<requested).slice(0,2),...unique.filter(at=>at>requested).slice(0,2)])].filter(at=>at>=earliest&&at<=latest&&at>=now&&at!==requested);
 const results:ScheduleOption[]=[];
 for(const at of sampled){
  const rule={...a,time:localParts(at,prayer.timezone).time,automatic:false,...(a.mode==='relative'?{anchor:{...a.anchor,offset:(at-anchor)/MINUTE}}:{})},candidateEdit={...edit,rule},preview=previewScheduleEdit(s,candidateEdit,prayer,calendar,now),event=preview.plan.events.find(e=>e.date===edit.date&&e.activity===a.id);
  if(!event||event.start!==at||!canApplySchedulePreview(preview))continue;
  const unresolved=preview.plan.conflicts.filter(c=>c.review);if(unresolved.length>0)continue;
  const other=preview.changes.filter(c=>(c.after??c.before)!.source!=='salah'&&builtinKey((c.after??c.before)!.activity)!==builtinKey(a.id));
  if(other.some(c=>c.before?.fixed&&!chain.has(c.before.activity)&&c.before.category!=='sleep'&&!c.before.activity.startsWith('wind-down-')))continue;
  const sleepPreserved=preview.plan.days.every(day=>day.sleepMinutes>=(p.before.days.find(d=>d.date===day.date)?.sleepMinutes??day.sleepMinutes));if(!sleepPreserved)continue;
  const otherIds=new Set(other.map(c=>(c.after??c.before)!.activity)),cost=placementCost(a,event,requested,undefined,p.before.events.filter(e=>e.date===edit.date&&e.category==='meal'&&e.activity!==a.id));
  results.push({id:String(at),edit:candidateEdit,preview,start:event.start,end:event.end,direction:at<requested?'earlier':'later',cost,otherChanges:otherIds.size,reason:otherIds.size===0?'Verified fit without moving your other activities.':`Preserves fixed commitments and planned sleep; ${otherIds.size} other ${otherIds.size===1?'activity changes':'activities change'}.`,tied:false});
 }
 const ranked=results.sort((x,y)=>x.cost-y.cost||x.otherChanges-y.otherChanges||x.start-y.start),best=ranked[0];
 return best?[best,...(['earlier','later'] as const).flatMap(direction=>{const option=ranked.find(r=>r.direction===direction&&r.start!==best.start);return option?[option]:[];})].map((r,i)=>({...r,tied:i===0&&ranked.some(other=>other!==r&&other.cost===r.cost&&other.otherChanges===r.otherChanges),reason:i===0&&ranked.some(other=>other!==r&&other.cost===r.cost&&other.otherChanges===r.otherChanges)?'Equally close verified options are available; this one is shown first.':r.reason})):[];
}
export interface ConflictGroup {key:string;message:string;conflicts:Conflict[];review:boolean}
export function groupScheduleConflicts(conflicts:Conflict[]):ConflictGroup[]{
 const groups=new Map<string,ConflictGroup>();for(const c of conflicts){const key=JSON.stringify([c.message,[...c.activities].sort(),c.review]),g=groups.get(key)??{key,message:c.message,conflicts:[],review:c.review};g.conflicts.push(c);groups.set(key,g);}return [...groups.values()].sort((a,b)=>Number(b.review)-Number(a.review)||a.conflicts[0].date.localeCompare(b.conflicts[0].date));
}
