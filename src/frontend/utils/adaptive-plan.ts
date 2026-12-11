import {assertLocal} from './local-records.ts';
import {type PrayerSettings} from './prayer-times.ts';
import {prayerPlanningDay} from './schedule-prayers.ts';
import {formatScheduleInstant} from './schedule-clock.ts';
import {formatScheduleDuration} from './schedule-duration.ts';
import type {IslamicCalendarPreferences} from './islamic-calendar.ts';
import {fastingDay} from './adaptive-fasting.ts';
import {wallTimes,shiftCivil,occurs,sleepBedDate} from './adaptive-time.ts';
import {activity,MINUTE,type AdaptivePreferences,type Activity,type Occurrence,type SchedulePlan,type Conflict} from './adaptive-types.ts';
import {preferencesOnDate,builtinStyle} from './schedule-rules.ts';

const overlaps=(a:Occurrence,b:Occurrence)=>a.id!==b.id&&a.from<b.through&&b.from<a.through&&!(a.shared!==null&&a.shared===b.shared);
export function gaps(from:number,through:number,events:Occurrence[]):Array<{from:number;through:number}> {
 assertLocal(Number.isFinite(from)&&Number.isFinite(through));
 const busy=events.filter(e=>e.through>from&&e.from<through&&e.through>e.from).sort((a,b)=>a.from-b.from||a.through-b.through);
 let cursor=from;const free:Array<{from:number;through:number}>=[];
 for(const e of busy){if(e.from>cursor)free.push({from:cursor,through:Math.min(e.from,through)});cursor=Math.max(cursor,e.through);}
 if(cursor<through)free.push({from:cursor,through});return free;
}
function makeOccurrence(a:Activity,date:string,start:number,duration=a.duration,source:Occurrence['source']='custom'):Omit<Occurrence,'timezone'> {
 const enforcement=a.attention?({none:'none',notify:'notify',hybrid:a.enforcement==='interruption'?'interruption':'persistent',lock:'notify'} as const)[a.attention.mode]:a.enforcement;
 return {id:`${date}:${a.id}`,date,activity:a.id,name:a.name,category:a.category,source,start,end:start+duration*MINUTE,from:start-(a.preparation+a.travelBefore)*MINUTE,through:start+(duration+a.cleanup+a.travelAfter)*MINUTE,latest:Infinity,fixed:a.mode!=='flexible',priority:a.priority,dependsOn:a.mode==='relative'?`${date}:${a.anchor.id}`:null,explanation:a.mode==='fixed'?'Fixed local appointment.':a.mode==='relative'?`Relative to ${a.anchor.id} (${a.anchor.edge}), ${a.anchor.offset} minutes.`:'Fits the preferred window around protected commitments.',notifications:a.attention?a.attention.mode!=='none':a.notifications,enforcement,youtube:a.youtube,shared:null,sleepOpportunity:0,...(a.attention?{attention:a.attention}:{}),...(a.color?{color:a.color}:{}),...(a.occurrenceUid?{uid:a.occurrenceUid}:{})};
}
export const activityBounds=(a:Activity,date:string,zone:string)=>({earliest:wallTimes(date,a.earliest,zone)[0],latest:wallTimes(a.latest<a.earliest?shiftCivil(date,1):date,a.latest,zone).at(-1)});
export function relativeAnchor(date:string,anchor:Activity['anchor'],anchors:ReadonlyMap<string,number>,events:ReadonlyMap<string,Occurrence>):number|undefined{
 const reference=events.get(`${date}:${anchor.id}`);return anchors.get(`${date}:${anchor.id}`)??(reference?(anchor.edge==='start'?reference.start:reference.through):undefined);
}
export function placementCost(a:Activity,e:Occurrence,preferred:number,prior:Occurrence|undefined,meals:Occurrence[],dependencyFits=true):number{
 return (dependencyFits?0:1e15)+(prior?Math.abs(e.start-prior.start)*100:0)+Math.abs(e.start-preferred)+Math.abs((e.end-e.start)/MINUTE-a.duration)*MINUTE*10+(a.category==='meal'&&a.mode==='flexible'?meals.reduce((cost,other)=>cost+Math.max(0,180*MINUTE-Math.max(e.start-other.end,other.start-e.end))*10,0):0);
}
export function planSchedule(p:AdaptivePreferences,prayer:PrayerSettings,calendar:IslamicCalendarPreferences,startDate:string,days=14,previous:Occurrence[]=[],now=Date.now(),pinned:ReadonlySet<string>=new Set()):SchedulePlan {
 assertLocal(Number.isInteger(days)&&days>=1&&days<=366&&Number.isFinite(now));
 const occurrence=(a:Activity,date:string,start:number,duration=a.duration,source:Occurrence['source']='custom'):Occurrence=>({...makeOccurrence(a,date,start,duration,source),timezone:prayer.timezone});
 const dates=Array.from({length:days},(_,i)=>shiftCivil(startDate,i)),expanded=[shiftCivil(startDate,-1),...dates,shiftCivil(dates.at(-1)!,1)];
 const frozen=new Map(previous.filter(e=>e.start<now||pinned.has(e.id)).map(e=>[e.id,e])),old=new Map(previous.map(e=>[e.id,e]));
 const from=Date.parse(`${startDate}T12:00Z`)-3*86400000,through=Date.parse(`${dates.at(-1)}T12:00Z`)+3*86400000;
 const placed=new Map<string,Occurrence>([...frozen].filter(([,e])=>e.through>=from&&e.from<=through));
 const conflicts:Conflict[]=[],dayInfo:SchedulePlan['days']=[],anchors=new Map<string,number>();
 const note=(date:string,id:string,activities:string[],message:string,recommendation:string,alternatives:string[]=[],review=true)=>conflicts.push({id:`${date}:${id}`,date,activities,message,recommendation,alternatives,review});
 const add=(e:Occurrence)=>{const value=frozen.get(e.id)??e;placed.set(value.id,value);return value;};
 const occupied=()=>[...placed.values()];
 const schedules=new Map<string,Activity[]>();
 const preferences=new Map(expanded.map(date=>[date,preferencesOnDate(p,date)]));
 for(const date of expanded){
  const effective=preferences.get(date)!,prayerPlan=prayerPlanningDay(p,prayer,date),prayers=prayerPlan.prayers,fast=fastingDay(date,p.fasting,calendar),source=effective.routines.filter(a=>!fast.planned||!['breakfast','lunch'].includes(a.id)).map(a=>fast.planned&&a.id==='dinner'&&p.fasting.dinnerAfter?{...a,mode:'relative' as const,anchor:{id:'Maghrib',edge:'start' as const,offset:p.fasting.dinnerDelay}}:a).filter(a=>!fast.planned||a.id!=='dinner'||p.fasting.dinnerAfter);
  schedules.set(date,[...source,...effective.activities].map(a=>Object.hasOwn(p.overrides[date]??{},a.id)?p.overrides[date][a.id]:a).filter((a):a is Activity=>a!==null&&a.enabled&&(Object.hasOwn(p.overrides[date]??{},a.id)||occurs(a.recurrence,date,calendar))));
  for(const prayerTime of prayers)anchors.set(`${date}:${prayerTime.name}`,prayerTime.at);
  for(const w of prayerPlan.windows)add({...occurrence({...activity(w.id,w.name,'worship'),mode:'fixed',priority:100,notifications:false,enforcement:'none'},date,w.start,(w.end-w.start)/MINUTE,'salah'),category:'salah',from:w.from,through:w.through,latest:w.start,shared:`${date}:${w.prayer}`,explanation:`Reserved ${w.name}: ${formatScheduleInstant(w.from,prayer.timezone,true)} to ${formatScheduleInstant(w.through,prayer.timezone,true)}. Actual ${w.prayer} begins at ${formatScheduleInstant(w.actual,prayer.timezone)}. Planning only; existing Salah enforcement is unchanged.`});
  for(const issue of prayerPlan.issues)note(date,'jumuah-clock',['jumuah'],issue,'Review the personal congregation timetable.');
  for(const a of schedules.get(date)!.filter(a=>a.mode==='fixed')){
   const times=wallTimes(date,a.time,prayer.timezone);
   if(times.length===0){note(date,`wall-${a.id}`,[a.id],`${a.name}: this local time does not exist after the clock change.`,'Choose a valid local time.');continue;}
   if(times.length>1)note(date,`fold-${a.id}`,[a.id],`${a.name}: this clock time occurs twice.`,`${a.fold==='later'?'The later':'The earlier'} occurrence is used; review the appointment if a different occurrence was intended.`,[],false);
   const e=occurrence(a,date,a.fold==='later'?times.at(-1)!:times[0]);e.latest=e.start;add(e);
  }
 }
 for(const date of dates){
  const sleep=preferences.get(date)!.sleep;
  const fajr=anchors.get(`${date}:Fajr`)!,maghrib=anchors.get(`${date}:Maghrib`)!,fast=fastingDay(date,p.fasting,calendar);
  const suhur=p.fasting.suhurPreparation+p.fasting.suhurEating+p.fasting.suhurCleanup,need=(sleep.tahajjud?sleep.tahajjudMinutes:0)+suhur;
  const wake=fajr-Math.max(sleep.wakeBeforeFajr,fast.planned&&p.fasting.coordinateWake?need:0)*MINUTE;
  anchors.set(`${date}:wake`,wake);
  if(fast.review)note(date,'fasting-exclusion',['fasting'],fast.review,'Review the original custom entry and consult your chosen authority. Ordinary fasting remains excluded.');
  if(sleep.tahajjud)add({...occurrence({...activity('tahajjud','Tahajjud','worship'),priority:95,...builtinStyle(p,date,'tahajjud')},date,wake,sleep.tahajjudMinutes,'builtin'),fixed:true,latest:wake,explanation:`Wake ${Math.round((fajr-wake)/MINUTE)} minutes before Fajr${fast.planned&&need>sleep.wakeBeforeFajr?' to accommodate the configured Tahajjud and Suhur durations':''}.`});
  if(fast.planned){
   const s={...activity('suhur','Suhur','meal'),preparation:p.fasting.suhurPreparation,cleanup:p.fasting.suhurCleanup,youtube:true,priority:90};
   add({...occurrence(s,date,fajr-(p.fasting.suhurEating+p.fasting.suhurCleanup)*MINUTE,p.fasting.suhurEating,'builtin'),latest:fajr-(p.fasting.suhurEating+p.fasting.suhurCleanup)*MINUTE,fixed:true,explanation:'Preparation and eating fit before Fajr. The fasting start boundary remains calculated Fajr, not an earlier invented cutoff.'});
   add({...occurrence({...activity('iftar','Iftar','meal'),youtube:true,priority:90},date,maghrib,p.fasting.iftar,'builtin'),latest:maghrib,fixed:true,shared:`${date}:Maghrib`,explanation:'Fasting ends at Maghrib. This shares the protected Maghrib window; it never bypasses Salah enforcement.'});
   if(!p.fasting.coordinateWake&&need>sleep.wakeBeforeFajr)note(date,'dawn-capacity',['tahajjud','suhur'],'Tahajjud and Suhur do not fit inside the configured pre-Fajr wake window.',`Consider waking ${formatScheduleDuration(need)} before Fajr.`,['Enable earlier fasting-day wake coordination.','Adjust preparation preferences without treating them as a religious cutoff.']);
  }
  let remaining=Math.max(0,sleep.target-occupied().filter(e=>e.date===date&&e.category==='sleep').reduce((sum,e)=>sum+e.sleepOpportunity,0)),index=0;
  if(sleep.enabled){
   const bed=wallTimes(sleep.preferredBedtime?sleepBedDate(date,sleep.preferredBedtime):shiftCivil(date,-1),sleep.preferredBedtime??sleep.earliestBedtime,prayer.timezone)[0],bedtime=bed===undefined?undefined:bed-(sleep.preferredBedtime?sleep.windDown*MINUTE:0);
   const night=bedtime===undefined?[]:gaps(bedtime,wake,occupied());sleep.preferredBedtime||night.reverse();
   const reserve=(from:number,to:number,post:boolean)=>{
    const wind=post?0:sleep.windDown,available=(to-from)/MINUTE-wind-sleep.latency;
    if(remaining<45||available<45)return;
    const minutes=Math.min(remaining,available),end=post||sleep.preferredBedtime?from+(wind+minutes+sleep.latency)*MINUTE:to,start=end-(minutes+sleep.latency)*MINUTE;
    while(placed.has(`${date}:sleep-${index}`))index++;
    const e={...occurrence({...activity(`sleep-${index++}`,post?'Post-Fajr sleep opportunity':'Sleep opportunity','personal'),priority:95,notifications:false,...builtinStyle(p,date,'sleep')},date,start,minutes+sleep.latency,'builtin'),category:'sleep' as const,latest:start,fixed:true,sleepOpportunity:minutes,explanation:`${formatScheduleDuration(Math.round(minutes))} of planned sleep opportunity plus ${formatScheduleDuration(sleep.latency)} to fall asleep; not measured sleep.`};
    if(wind>0)add({...occurrence({...activity(`wind-down-${index}`,'Wind-down','personal'),notifications:false,...builtinStyle(p,date,'wind-down')},date,start-wind*MINUTE,wind,'builtin'),latest:start-wind*MINUTE,fixed:true});
    add(e);remaining-=minutes;
   };
   for(const gap of sleep.split?night:night.slice(0,1))reserve(gap.from,gap.through,false);
   if(remaining>0&&sleep.split){const afterFajr=Math.max(fajr,...occupied().filter(e=>e.date===date&&e.source==='salah'&&['prayer-Fajr','lock-Fajr'].includes(e.activity)).map(e=>e.through))+10*MINUTE,from=sleep.preferredPostFajr?wallTimes(date,sleep.preferredPostFajr,prayer.timezone)[0]??NaN:afterFajr,to=wallTimes(date,sleep.postFajrUntil,prayer.timezone).at(-1);for(const gap of to===undefined?[]:gaps(Math.max(from,afterFajr),to,occupied()))reserve(gap.from,gap.through,true);}
   if(remaining>0)note(date,'sleep-shortfall',['sleep'],`Planned sleep opportunity is ${formatScheduleDuration(Math.round(sleep.target-remaining))}; the target is ${formatScheduleDuration(sleep.target)}${sleep.target-remaining<sleep.minimum?' and the configured adult minimum is not met':''}.`,'Review fixed commitments, evening activities or the post-Fajr boundary.',['Allow split sleep.','Move flexible evening activities earlier.','Discuss persistent sleep difficulties with a healthcare professional.']);
  }
  dayInfo.push({date,fasting:fast,wake,sleepMinutes:occupied().filter(e=>e.date===date&&e.category==='sleep').reduce((sum,e)=>sum+e.sleepOpportunity,0),targetSleep:sleep.target});
 }
 // Fixed commitments remain visible even when they conflict; no protected obligation is silently moved.
 const hard=occupied().filter(e=>e.fixed);
 for(let i=0;i<hard.length;i++)for(const other of hard.slice(i+1))if(overlaps(hard[i],other)&&dates.includes(hard[i].date)){
  const pair=[hard[i],other],reserved=pair.find(e=>e.category==='salah'),event=pair.find(e=>e!==reserved)!,name=reserved?.activity.replace(/^(prayer|lock)-/,'');
  note(hard[i].date,`fixed-${pair.map(e=>e.id).sort().join('|')}`,pair.map(e=>e.activity),reserved?`${event.name} overlaps your reserved ${name} time.`:`${hard[i].name} overlaps ${other.name}.`,reserved?`Reserved interval: ${formatScheduleInstant(reserved.from,prayer.timezone,true)} to ${formatScheduleInstant(reserved.through,prayer.timezone,true)}. Original ${event.name}: ${formatScheduleInstant(event.start,prayer.timezone)} to ${formatScheduleInstant(event.end,prayer.timezone)}. Fixed commitments remain unchanged.`:'Review the fixed commitment; neither protected event was moved.',['Choose a different appointment time.','Review the activity duration or choose another start.']);
 }
 for(const date of dates){
  const pending=schedules.get(date)!.filter(a=>a.mode!=='fixed'&&!frozen.has(`${date}:${a.id}`)).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
  const resolved=new Set<string>();let progress=true;
  const children=(id:string)=>pending.filter(a=>a.mode==='relative'&&a.anchor.id===id&&!resolved.has(a.id));
  const minimumTail=(id:string):number=>Math.max(0,...children(id).filter(a=>a.anchor.edge==='end'&&a.anchor.offset>=0).map(a=>a.anchor.offset+a.minimum+a.cleanup+a.travelAfter+minimumTail(a.id)));
  const groupFor=(root:Occurrence,context:Occurrence[]=[]):Occurrence[]|null=>{
   let group=[root];
   for(const child of children(root.activity)){
    const {earliest,latest}=activityBounds(child,date,prayer.timezone),start=(child.anchor.edge==='start'?root.start:root.through)+child.anchor.offset*MINUTE;
    let extension:Occurrence[]|null=null;
    for(const duration of [...new Set([child.duration,child.minimum,child.maximum])]){
     const e={...occurrence(child,date,start,duration,p.routines.some(r=>r.id===child.id)?'builtin':'custom'),latest:latest??0};
     if(earliest!==undefined&&latest!==undefined&&start>=earliest&&start<=latest&&![...occupied(),...context,...group].some(other=>overlaps(e,other))){extension=groupFor(e,[...context,...group]);if(extension!==null)break;}
    }
    if(extension===null)return null;group=[...group,...extension];
   }
   return group;
  };
  while(progress){
   progress=false;
   for(const a of pending.filter(a=>!resolved.has(a.id))){
    if(resolved.has(a.id))continue;
    const anchor=relativeAnchor(date,a.anchor,anchors,placed);
    if(a.mode==='relative'&&anchor===undefined)continue;
    resolved.add(a.id);progress=true;
    const window=activityBounds(a,date,prayer.timezone),wakeMinimum=({breakfast:anchors.get(`${date}:wake`)} as Record<string,number|undefined>)[a.id];
    const earliest=window.earliest===undefined?undefined:Math.max(window.earliest,wakeMinimum??window.earliest),latest=window.latest;
    if(earliest===undefined||latest===undefined){note(date,`window-${a.id}`,[a.id],`${a.name}: a window boundary does not exist on this date.`,'Choose a valid local boundary.');continue;}
    const preferred=wallTimes(date,a.time,prayer.timezone)[0]??earliest,prior=old.get(`${date}:${a.id}`),candidates:Occurrence[]=[];
    const meals=occupied().filter(e=>e.date===date&&e.category==='meal'),spacing=180*MINUTE;
    const lead=(a.preparation+a.travelBefore)*MINUTE,tail=minimumTail(a.id)*MINUTE;
    const capacities=gaps(earliest-lead,latest+(a.maximum+a.cleanup+a.travelAfter)*MINUTE,occupied()).map(gap=>Math.floor((gap.through-Math.max(earliest,gap.from+lead)-tail)/MINUTE)-a.cleanup-a.travelAfter);
    const durations=[...new Set([a.duration,a.minimum,a.maximum,...capacities.map(cap=>Math.min(a.duration,a.maximum,cap))])].filter(d=>d>=a.minimum&&d<=a.maximum);
    for(const duration of durations){
     const before=(a.preparation+a.travelBefore)*MINUTE,after=(duration+a.cleanup+a.travelAfter)*MINUTE;
     const times=a.mode==='relative'?[anchor!+a.anchor.offset*MINUTE]:[...gaps(earliest-before,latest+after+tail,occupied()).flatMap(gap=>{const low=Math.max(earliest,gap.from+before),high=Math.min(latest,gap.through-after),chainHigh=Math.min(latest,gap.through-after-tail);return low<=high?[low,high,...(chainHigh>=low?[chainHigh,Math.max(low,Math.min(chainHigh,preferred))]:[]),Math.max(low,Math.min(high,preferred)),...(prior?[Math.max(low,Math.min(high,prior.start))]:[])]:[];}),...(a.category==='meal'?meals.flatMap(e=>[e.end+spacing,e.start-spacing-duration*MINUTE]):[])];
     for(const start of times){const e={...occurrence(a,date,start,duration,p.routines.some(r=>r.id===a.id)?'builtin':'custom'),latest};if(start>=earliest&&start<=latest&&!occupied().some(other=>overlaps(e,other)))candidates.push(e);}
    }
    const groups=new Map(candidates.map(e=>[e,groupFor(e)]));
    const score=(e:Occurrence)=>placementCost(a,e,preferred,prior,meals,groups.get(e)!==null);
    candidates.sort((a,b)=>score(a)-score(b)||a.start-b.start||a.id.localeCompare(b.id));
    const requested=occurrence(a,date,a.mode==='relative'?anchor!+a.anchor.offset*MINUTE:preferred),selected=candidates[0];
    for(const reserved of occupied().filter(e=>e.category==='salah'&&overlaps(requested,e)))note(date,`prayer-${a.id}-${reserved.activity}`,[a.id,reserved.activity],`${a.name} overlaps your reserved ${reserved.activity.replace(/^(prayer|lock)-/,'')} time.`,`Original activity: ${formatScheduleInstant(requested.start,prayer.timezone)} to ${formatScheduleInstant(requested.end,prayer.timezone)}. Reserved interval: ${formatScheduleInstant(reserved.from,prayer.timezone,true)} to ${formatScheduleInstant(reserved.through,prayer.timezone,true)}. ${selected?`Recommended: ${formatScheduleInstant(selected.start,prayer.timezone)} to ${formatScheduleInstant(selected.end,prayer.timezone)}.`:'No feasible placement was found.'}`,['Review an earlier available gap.','Widen the activity window or move its anchor.','Review the activity duration or choose another start.'],selected===undefined);
    if(candidates.length)for(const e of groups.get(candidates[0])??[candidates[0]]){add(e);resolved.add(e.activity);}else note(date,`unplaced-${a.id}`,[a.id],`${a.name} could not fit within its allowed time window and reserved commitments.`,'Review its window or a conflicting fixed commitment.',['Move the activity earlier.','Select an allowed shorter duration.','Review priorities; this deterministic planner does not claim a global optimum.']);
   }
  }
  for(const a of pending.filter(a=>!resolved.has(a.id)))note(date,`dependency-${a.id}`,[a.id,a.anchor.id],`${a.name} has an unresolved dependency or dependency cycle.`,'Select an existing prayer, wake time or acyclic activity anchor.');
  const fast=dayInfo.find(d=>d.date===date)!.fasting;
  for(const e of occupied().filter(e=>e.date===date&&e.category==='exercise'&&fast.planned&&e.start>=anchors.get(`${date}:Fajr`)!&&e.start<anchors.get(`${date}:Maghrib`)!))note(date,`exercise-${e.activity}`,[e.activity],`${e.name} is planned during fasting hours.`,'Review intensity, hydration outside the fasting window and personal circumstances.',['Consider an available period after Iftar.','Keep a fixed appointment unchanged unless you choose to edit it.'],false);
 }
 const events=[...new Map([...frozen,...[...placed].filter(([,e])=>dates.includes(e.date))]).values()].sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
 return {events,days:dayInfo,conflicts:[...new Map(conflicts.map(c=>[c.id,c])).values()].filter(c=>dates.includes(c.date)),changes:events.filter(e=>old.has(e.id)&&old.get(e.id)!.start!==e.start).map(e=>({id:e.id,before:old.get(e.id)!.start,after:e.start}))};
}
