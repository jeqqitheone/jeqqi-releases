import {planRecognition} from './plan-recognition.ts';
import {activity,daily,MINUTE,type Activity,type AdaptiveStore,type AdaptivePreferences,type Occurrence,type SleepPreferences,type SchedulePlan} from './adaptive-types.ts';
import {preferencesOnDate,builtinStyle,amendSchedule,type EditScope} from './schedule-rules.ts';
import {validateActivity,validateAdaptivePreferences,auditAdaptive} from './adaptive-store.ts';
import {planSchedule} from './adaptive-plan.ts';
import {reconcileAdaptive} from './adaptive-actions.ts';
import {pinnedActivities} from './adaptive-runtime.ts';
import {localParts,wallTimes,shiftCivil,sleepBedDate,civilSpan} from './adaptive-time.ts';
import {type PrayerSettings} from './prayer-times.ts';
import type {IslamicCalendarPreferences} from './islamic-calendar.ts';
import {formatScheduleDuration} from './schedule-duration.ts';
import {formatScheduleClock} from './schedule-clock.ts';
import {calendarMoveInstant} from './schedule-canvas.ts';
import {assertLocal} from './local-records.ts';

export const builtinKey=(id:string)=>id.startsWith('sleep-')?'sleep':id.startsWith('wind-down-')?'wind-down':id;
export const specialActivity=(id:string)=>['sleep','tahajjud','wind-down'].includes(builtinKey(id));
export interface ScheduleEdit {date:string;scope:EditScope;rule:Activity;eventId?:string;eventStart?:number;operation:'save'|'remove';isNew:boolean}
export interface ScheduleChange {id:string;name:string;before:Occurrence|null;after:Occurrence|null}
export function scheduleChanges(before:SchedulePlan,plan:SchedulePlan):ScheduleChange[]{
 const old=new Map(before.events.map(e=>[e.id,e])),next=new Map(plan.events.map(e=>[e.id,e]));
 return [...new Set([...old.keys(),...next.keys()])].filter(id=>{const a=old.get(id),b=next.get(id);return a?.start!==b?.start||a?.end!==b?.end||a?.from!==b?.from||a?.through!==b?.through;}).map(id=>({id,name:(next.get(id)??old.get(id))!.name,before:old.get(id)??null,after:next.get(id)??null}));
}
export interface SchedulePreview {edit:ScheduleEdit;expected:string;preferences:AdaptivePreferences;before:SchedulePlan;plan:SchedulePlan;changes:ScheduleChange[];warnings:SchedulePlan['conflicts'];errors:string[]}
export function ruleForEvent(p:AdaptivePreferences,e:Occurrence):Activity {
 const effective=preferencesOnDate(p,e.date),key=builtinKey(e.activity),a=(Object.hasOwn(p.overrides[e.date]??{},key)?p.overrides[e.date][key]:[...effective.routines,...effective.activities].find(a=>a.id===key));
 if(a)return structuredClone(a);
 assertLocal(specialActivity(key)||key==='iftar');
 const sleep=effective.sleep,base=activity(key,({sleep:'Sleep',tahajjud:'Tahajjud','wind-down':'Wind-down',iftar:'Iftar'} as Record<string,string>)[key],key==='tahajjud'?'worship':'personal');
 return {...base,mode:'relative',...(key==='sleep'?{automatic:!(e.name==='Post-Fajr sleep opportunity'?sleep.preferredPostFajr:sleep.preferredBedtime)}:{}),time:localParts(e.start,e.timezone).time,duration:key==='sleep'?sleep.target:key==='tahajjud'?sleep.tahajjudMinutes:key==='wind-down'?sleep.windDown:(e.end-e.start)/MINUTE,minimum:key==='sleep'?sleep.minimum:key==='tahajjud'?5:1,maximum:key==='sleep'?720:120,anchor:{id:key==='tahajjud'?'Fajr':key==='sleep'?'wake':key==='iftar'?'Maghrib':'sleep',edge:'start',offset:key==='tahajjud'?-sleep.wakeBeforeFajr:key==='wind-down'?-sleep.windDown:0},notifications:false,enforcement:'none',...builtinStyle(p,e.date,key)};
}
export function newScheduleActivity(date:string,time:string,name='Custom activity'):Activity {return {...activity(`activity-${crypto.randomUUID()}`,name),mode:'fixed',time,recurrence:{...daily(),weekdays:[],dates:[date]},notifications:true,enforcement:'notify',attention:{mode:'notify',minimum:0,postpone:true,maximum:30,style:'panel',lockEnabled:false}};}
export function duplicateScheduleActivity(rule:Activity,date:string):Activity {
 const a=structuredClone(rule),r=a.recurrence,once=r.weekdays.length===0&&r.dates.length===1&&r.annual.length===0&&r.hijri.length===0;
 delete a.occurrenceUid;return {...a,id:`activity-${crypto.randomUUID()}`,name:`${a.name} copy`,recurrence:once?{...r,dates:[date]}:r};
}
export function draftForEvent(p:AdaptivePreferences,e:Occurrence):ScheduleEdit {return {date:e.date,scope:'occurrence',rule:ruleForEvent(p,e),eventId:e.id,eventStart:e.start,operation:'save',isNew:false};}
export function moveDraft(p:AdaptivePreferences,e:Occurrence,minutes:number,days=0,resize=false):ScheduleEdit {
 const draft=draftForEvent(p,e),key=builtinKey(e.activity),part=localParts(e.start,e.timezone),wall=Date.parse(`${part.date}T${part.time}:00Z`)+minutes*MINUTE,clock=new Date(wall).toISOString().slice(11,16),dateShift=Math.round((Date.parse(new Date(wall).toISOString().slice(0,10)+'T00:00Z')-Date.parse(part.date+'T00:00Z'))/86400000)+days;
 if(resize){const delta=minutes;draft.rule.duration+=delta;draft.rule.minimum=Math.min(draft.rule.minimum,draft.rule.duration);draft.rule.maximum=Math.max(draft.rule.maximum,draft.rule.duration);}
 else{const post=key==='sleep'&&e.name==='Post-Fajr sleep opportunity';draft.date=key==='sleep'&&!post?shiftCivil(new Date(wall).toISOString().slice(0,10),days+(clock<'12:00'?0:1)):shiftCivil(draft.date,dateShift);draft.rule.time=clock;draft.rule.mode==='relative'&&!['sleep','wind-down'].includes(key)&&(draft.rule.anchor.offset+=minutes);specialActivity(key)&&(draft.rule.automatic=false);}
 key==='sleep'&&(draft.rule.minimum=preferencesOnDate(p,draft.date).sleep.minimum,draft.rule.maximum=720);
 return draft;
}
// Calendar distances measure elapsed minutes, including a skipped or repeated clock hour.
export function moveCalendarDraft(p:AdaptivePreferences,e:Occurrence,minutes:number,days=0,resize=false):ScheduleEdit {
 const part=localParts(e.start,e.timezone),target=calendarMoveInstant(e,minutes,days),next=localParts(target,e.timezone),civil=(Date.parse(`${next.date}T${next.time}:00Z`)-Date.parse(`${part.date}T${part.time}:00Z`))/MINUTE-days*1440;
 const draft=moveDraft(p,e,resize?minutes:civil,days,resize);
 !resize&&(draft.rule.fold=wallTimes(next.date,next.time,e.timezone).indexOf(target)===1?'later':'earlier');
 !resize&&draft.rule.mode==='relative'&&!['sleep','wind-down'].includes(builtinKey(e.activity))&&(draft.rule.anchor.offset=ruleForEvent(p,e).anchor.offset+minutes);
 return draft;
}
function buildPreferences(s:AdaptiveStore,edit:ScheduleEdit,before:SchedulePlan,prayer:PrayerSettings):AdaptivePreferences {
 let p=structuredClone(s.preferences),a=structuredClone(edit.rule);const key=builtinKey(a.id),original=s.events.find(e=>e.id===edit.eventId)??before.events.find(e=>e.id===edit.eventId),effective=preferencesOnDate(p,edit.date);
 assertLocal(key!=='iftar');
 if(specialActivity(key)){
  const patch:Partial<SleepPreferences>={},removed=edit.operation==='remove';
  if(key==='tahajjud'){assertLocal(a.mode==='relative'&&a.anchor.id==='Fajr');patch.tahajjud=!removed;patch.tahajjudMinutes=a.duration;patch.wakeBeforeFajr=-a.anchor.offset;}
  if(key==='sleep'){patch.enabled=!removed;patch.target=a.duration;const post=original?.name==='Post-Fajr sleep opportunity';assertLocal(a.automatic||wallTimes(post?edit.date:sleepBedDate(edit.date,a.time),a.time,prayer.timezone).length>0);if(post){patch.preferredPostFajr=a.automatic?null:a.time;}else{patch.preferredBedtime=a.automatic?null:a.time;patch.earliestBedtime=a.automatic?effective.sleep.earliestBedtime:a.time;}}
  if(key==='wind-down'){patch.windDown=removed?0:a.duration;const sleepEvent=before.events.find(e=>e.date===edit.date&&e.category==='sleep');if(sleepEvent&&!a.automatic){const start=wallTimes(sleepBedDate(edit.date,a.time),a.time,prayer.timezone)[0];assertLocal(start!==undefined);patch.preferredBedtime=localParts(start+a.duration*MINUTE,prayer.timezone).time;patch.earliestBedtime=patch.preferredBedtime;}}
  p=amendSchedule(p,{activity:key,sleep:patch},edit.date,edit.scope);p=amendSchedule(p,{activity:key,value:a},edit.date,edit.scope);return p;
 }
 a.enabled=edit.operation!=='remove';
 validateActivity(a);
 if(edit.isNew){assertLocal(![...p.routines,...p.activities].some(old=>old.id===a.id));p.activities.push(a);}
 if(original&&original.date!==edit.date){assertLocal(edit.scope==='occurrence'&&!before.events.some(e=>e.date===edit.date&&e.activity===a.id));p.overrides[original.date]={...p.overrides[original.date],[a.id]:null};a.occurrenceUid=original.uid??original.id;}
 if(edit.scope==='occurrence'){p.overrides[edit.date]={...p.overrides[edit.date],[a.id]:edit.operation==='remove'?null:a};p.revision=(p.revision??0)+1;}
 else p=amendSchedule(p,{activity:a.id,value:a},edit.date,edit.scope);
 return p;
}
export function previewScheduleEdit(s:AdaptiveStore,edit:ScheduleEdit,prayer:PrayerSettings,calendar:IslamicCalendarPreferences,now:number):SchedulePreview {
 let before=planSchedule(s.preferences,prayer,calendar,edit.date,14,s.events,now,pinnedActivities(s));const errors:string[]=[];let preferences=s.preferences,plan=before;
 try{
  const original=s.events.find(e=>e.id===edit.eventId)??before.events.find(e=>e.id===edit.eventId),r=original?s.records[original.id]:undefined;
  assertLocal(original===undefined||original.start>=now&&!['active','done','missed','skipped'].includes(r?.state??'planned')&&(r?.extension??0)===0);
  preferences=buildPreferences(s,edit,before,prayer);validateAdaptivePreferences(preferences);
  const from=edit.scope==='series'?[edit.date,...s.events.filter(e=>e.start>=now).map(e=>e.date)].sort()[0]:[edit.date,...(original?[original.date]:[])].sort()[0],dates=edit.scope==='occurrence'?[]:[...s.events.filter(e=>e.start>=now&&e.date>=from).map(e=>e.date),...[...preferences.routines,...preferences.activities,edit.rule].filter(a=>a.enabled).flatMap(a=>[...a.recurrence.dates,...(a.recurrence.from?[a.recurrence.from]:[]),...(a.recurrence.until?[a.recurrence.until]:[])]).filter(d=>d>=from),...Object.keys(preferences.overrides).filter(d=>d>=from),...(preferences.rules??[]).flatMap(r=>[r.from,...(r.until?[r.until]:[])]).filter(d=>d>=from)],until=[shiftCivil(edit.date,13),...dates].sort().at(-1)!,days=civilSpan(from,until)+1;
  if(days>366){errors.push('This scope exceeds the 366-day review limit. Review a narrower occurrence range; no changes have been saved.');return {edit,expected:JSON.stringify(s.preferences),preferences:s.preferences,before,plan:before,changes:[],warnings:[],errors};}
  before=planSchedule(s.preferences,prayer,calendar,from,days,s.events,now,pinnedActivities(s));
  const targeted=(e:Occurrence)=>builtinKey(e.activity)===builtinKey(edit.rule.id)&&(edit.scope==='series'||edit.scope==='following'&&e.date>=edit.date||e.date===edit.date)&&e.start>=now&&!pinnedActivities(s).has(e.id);
  plan=planSchedule(preferences,prayer,calendar,from,days,s.events.filter(e=>!targeted(e)),now,pinnedActivities(s));
  const target=plan.events.find(e=>e.date===edit.date&&builtinKey(e.activity)===builtinKey(edit.rule.id));
  if(edit.operation!=='remove'&&target===undefined)errors.push(`${edit.rule.name} could not be placed for ${formatScheduleDuration(edit.rule.duration)}. Review the selected time window, related event and reserved commitments.`);
  if(edit.operation!=='remove'&&target&&target.start<now)errors.push('Choose a future time. Elapsed activity history is preserved.');
 }catch{errors.push('The change cannot be applied. Review the date, duration and protected activity rules.');}
 const changes=scheduleChanges(before,plan);
 const affected=new Set([builtinKey(edit.rule.id),...changes.flatMap(c=>[c.before?.activity,c.after?.activity])]);
 const relations=[...preferences.routines,...preferences.activities,...(preferences.rules??[]).flatMap(r=>r.value?[r.value]:[]),...Object.values(preferences.overrides).flatMap(values=>Object.values(values).filter((a):a is Activity=>a!==null))];
 for(let step=0;step<new Set(relations.map(a=>a.id)).size;step++)relations.filter(a=>a.mode==='relative'&&affected.has(a.anchor.id)).forEach(a=>affected.add(a.id));
 const previousWarnings=new Set(before.conflicts.map(c=>c.id+c.message)),warnings=plan.conflicts.filter(c=>!previousWarnings.has(c.id+c.message)||c.activities.some(id=>affected.has(id)));
 const actual=plan.events.find(e=>e.date===edit.date&&e.activity===edit.rule.id);
 if(edit.operation==='save'&&edit.rule.mode==='flexible'&&!edit.rule.automatic&&actual&&localParts(actual.start,prayer.timezone).time!==edit.rule.time)warnings.push({id:`${edit.date}:preferred-time`,date:edit.date,activities:[edit.rule.id],message:`${edit.rule.name} fits at ${formatScheduleClock(localParts(actual.start,prayer.timezone).time)}, rather than the requested ${formatScheduleClock(edit.rule.time)}.`,recommendation:'Review the proposed time before confirming.',alternatives:['Change the visible allowed start window.','Choose a fixed time and review any conflicts.'],review:false});
 return {edit,expected:JSON.stringify(s.preferences),preferences,before,plan,changes,warnings,errors};
}
export const canApplySchedulePreview=(p:Pick<SchedulePreview,'errors'|'warnings'>)=>p.errors.length===0&&!p.warnings.some(c=>c.review);
export function acceptSchedulePreview(s:AdaptiveStore,proposal:SchedulePreview,prayer:PrayerSettings,calendar:IslamicCalendarPreferences,now:number):AdaptiveStore {
 assertLocal(JSON.stringify(s.preferences)===proposal.expected);const current=previewScheduleEdit(s,proposal.edit,prayer,calendar,now);assertLocal(canApplySchedulePreview(current)&&JSON.stringify(current.plan.events)===JSON.stringify(proposal.plan.events)&&JSON.stringify(current.warnings)===JSON.stringify(proposal.warnings));
 const next=reconcileAdaptive({...s,preferences:current.preferences},current.plan,now);
 return auditAdaptive(next,current.edit.eventId??current.edit.rule.id,'visual-schedule-edit',now,JSON.stringify({activity:current.edit.rule.id,date:current.edit.date,scope:current.edit.scope,operation:current.edit.operation,revision:current.preferences.revision??0,changes:current.changes.length,created:current.edit.isNew||(!current.before.events.some(e=>e.date===current.edit.date&&e.activity===current.edit.rule.id)&&current.plan.events.some(e=>e.date===current.edit.date&&e.activity===current.edit.rule.id)),...planRecognition(current.before,current.plan,current.changes,current.edit.rule.id)}));
}
