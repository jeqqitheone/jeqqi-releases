import {assertLocal} from './local-records.ts';
import {ADAPTIVE_KEY,adaptiveDefaults,CATEGORIES,type AdaptiveStore,type AdaptivePreferences,type Activity,type Recurrence,type Occurrence} from './adaptive-types.ts';
import {validDate,validTime,civilSpan} from './adaptive-time.ts';
import {preferencesOnDate} from './schedule-rules.ts';
import {validateSalahPlanning} from './schedule-prayers.ts';

const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const number=(v:unknown,min=0,max=1440)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v:unknown,min=0,max=1440)=>number(v,min,max)&&Number.isInteger(v);
const text=(v:unknown,max=500)=>typeof v==='string'&&v.length>0&&v.length<=max;
const bool=(v:unknown)=>typeof v==='boolean';
const exact=(value:object,keys:string[],optional:string[]=[])=>assertLocal(object(value)&&Object.keys(value).sort().join()===[...keys,...optional.filter(key=>Object.hasOwn(value,key))].sort().join());
function validateAttention(v:import('./adaptive-types.ts').ActivityAttention):void {exact(v,['mode','minimum','postpone','maximum','style','lockEnabled'],['warning','delay','stageMinutes']);assertLocal(['none','notify','hybrid','lock'].includes(v.mode)&&integer(v.minimum,0,120)&&bool(v.postpone)&&integer(v.maximum,0,60)&&['panel','full-window'].includes(v.style)&&v.lockEnabled===false&&(v.stageMinutes===undefined||integer(v.stageMinutes,1,30))&&(v.warning===undefined||integer(v.warning,0,60))&&(v.delay===undefined||integer(v.delay,1,30)));}
function validateSleep(s:import('./adaptive-types.ts').SleepPreferences):void {exact(s,Object.keys(adaptiveDefaults().preferences.sleep),['preferredBedtime','preferredPostFajr']);assertLocal([s.enabled,s.tahajjud,s.split].every(bool)&&integer(s.wakeBeforeFajr,0,240)&&integer(s.tahajjudMinutes,5,120)&&integer(s.minimum,420,720)&&integer(s.target,s.minimum,720)&&integer(s.latency,0,90)&&integer(s.windDown,0,120)&&validTime(s.earliestBedtime)&&validTime(s.postFajrUntil)&&(s.preferredBedtime===undefined||s.preferredBedtime===null||validTime(s.preferredBedtime))&&(s.preferredPostFajr===undefined||s.preferredPostFajr===null||validTime(s.preferredPostFajr)));}
function safe(value:unknown):void {if(value!==null&&typeof value==='object'){assertLocal(Object.keys(value).every(k=>!['__proto__','constructor','prototype'].includes(k)));Object.values(value).forEach(safe);}}
export function validateRecurrence(r:Recurrence):void {
 exact(r,['weekdays','dates','annual','hijri','from','until']);
 assertLocal(Array.isArray(r.weekdays)&&new Set(r.weekdays).size===r.weekdays.length&&r.weekdays.every(x=>integer(x,0,6)));
 assertLocal(Array.isArray(r.dates)&&r.dates.length<=1000&&new Set(r.dates).size===r.dates.length&&r.dates.every(validDate));
 assertLocal(Array.isArray(r.annual)&&r.annual.length<=366&&new Set(r.annual).size===r.annual.length&&r.annual.every(x=>typeof x==='string'&&validDate(`2028-${x}`)));
 assertLocal(Array.isArray(r.hijri)&&r.hijri.length<=360&&new Set(r.hijri.map(h=>`${h.month}:${h.day}`)).size===r.hijri.length&&r.hijri.every(x=>object(x)&&integer(x.month,1,12)&&integer(x.day,1,30)));
 assertLocal((r.from===null||validDate(r.from))&&(r.until===null||validDate(r.until))&&(r.from===null||r.until===null||r.from<=r.until));
}
export function validateActivity(a:Activity):void {
 exact(a,['id','name','category','enabled','mode','time','earliest','latest','duration','minimum','maximum','priority','preparation','travelBefore','cleanup','travelAfter','anchor','recurrence','notifications','enforcement','youtube'],['color','attention','fold','automatic','occurrenceUid']);
 assertLocal(text(a.id,80)&&/^[a-zA-Z0-9_-]+$/.test(a.id)&&text(a.name,160)&&CATEGORIES.includes(a.category)&&bool(a.enabled));
 assertLocal(['fixed','flexible','relative'].includes(a.mode)&&[a.time,a.earliest,a.latest].every(validTime));
 assertLocal([a.duration,a.minimum,a.maximum].every(v=>integer(v,1,720))&&a.minimum<=a.duration&&a.duration<=a.maximum);
 assertLocal(integer(a.priority,1,100)&&[a.preparation,a.travelBefore,a.cleanup,a.travelAfter].every(v=>integer(v,0,240)));
 exact(a.anchor,['id','edge','offset']);assertLocal(text(a.anchor.id,80)&&['start','end'].includes(a.anchor.edge)&&integer(a.anchor.offset,-1440,1440));
 validateRecurrence(a.recurrence);assertLocal(bool(a.notifications)&&['reminder','persistent','interruption','notify','none'].includes(a.enforcement)&&bool(a.youtube));
 assertLocal(a.color===undefined||/^#[\da-f]{6}$/i.test(a.color));assertLocal(a.fold===undefined||['earlier','later'].includes(a.fold));a.attention!==undefined&&validateAttention(a.attention);
 assertLocal(a.automatic===undefined||bool(a.automatic)&&(!a.automatic||a.mode==='flexible'||['sleep','wind-down'].includes(a.id)));assertLocal(a.occurrenceUid===undefined||text(a.occurrenceUid,200));
}
export function validateAdaptivePreferences(p:AdaptivePreferences):void {
 exact(p,['enabled','sleep','routines','activities','overrides','fasting','hybrid','access'],['rules','revision','grid','salah','activityLock']);assertLocal(bool(p.enabled));p.activityLock!==undefined&&(exact(p.activityLock,['enabled','defaultMinutes']),assertLocal(bool(p.activityLock.enabled)&&integer(p.activityLock.defaultMinutes,1,30)));validateSleep(p.sleep);p.salah!==undefined&&validateSalahPlanning(p.salah);
 assertLocal(Array.isArray(p.routines)&&p.routines.length===4&&p.routines.map(a=>a.id).sort().join()==='breakfast,dinner,free,lunch');p.routines.forEach(validateActivity);
 const routineCategory=(a:Activity)=>a.category===(a.id==='free'?'free':'meal');assertLocal(p.routines.every(routineCategory));
 assertLocal(Array.isArray(p.activities)&&p.activities.length<=100);p.activities.forEach(validateActivity);
 const ids=[...p.activities,...p.routines].map(a=>a.id);assertLocal(new Set(ids).size===ids.length&&p.activities.every(a=>!['wake','Fajr','Dhuhr','Asr','Maghrib','Isha','tahajjud','suhur','iftar'].includes(a.id)&&!a.id.startsWith('sleep-')&&!a.id.startsWith('prayer-')&&!a.id.startsWith('wind-down-')&&!a.id.startsWith('lock-')));
 assertLocal(p.grid===undefined||[5,10,15,30,60].includes(p.grid));assertLocal(p.revision===undefined||integer(p.revision,0,1e9));
 if(p.rules!==undefined){
  assertLocal(Array.isArray(p.rules)&&p.rules.length<=10000&&new Set(p.rules.map(r=>r.id)).size===p.rules.length);
  for(const r of p.rules){
   exact(r,['id','revision','from','until','activity'],['value','sleep']);assertLocal(integer(r.revision,1,p.revision??0)&&r.id===`revision-${r.revision}`&&validDate(r.from)&&(r.until===null||validDate(r.until)&&r.until>=r.from));assertLocal((r.value!==undefined)!==(r.sleep!==undefined));
   if(r.value!==undefined){validateActivity(r.value);assertLocal([...ids,'sleep','tahajjud','wind-down'].includes(r.activity)&&r.value.id===r.activity&&(!p.routines.some(a=>a.id===r.activity)||routineCategory(r.value)));}
   else{assertLocal(['sleep','tahajjud','wind-down'].includes(r.activity)&&object(r.sleep)&&Object.keys(r.sleep!).length>0&&Object.keys(r.sleep!).every(k=>[...Object.keys(adaptiveDefaults().preferences.sleep),'preferredBedtime','preferredPostFajr'].includes(k)));validateSleep({...p.sleep,...r.sleep});}
  }
  for(const date of new Set(p.rules.filter(r=>r.sleep!==undefined).map(r=>r.from)))validateSleep(preferencesOnDate(p,date).sleep);
 }
 assertLocal(object(p.overrides)&&Object.keys(p.overrides).length<=2000);Object.entries(p.overrides).forEach(([day,values])=>{assertLocal(validDate(day)&&object(values));Object.entries(values).forEach(([id,a])=>{assertLocal(ids.includes(id));if(a!==null){validateActivity(a);assertLocal(a.id===id&&(!p.routines.some(r=>r.id===id)||routineCategory(a)));}});});
 const f=p.fasting;exact(f,Object.keys(adaptiveDefaults().preferences.fasting));assertLocal([f.enabled,f.ramadan,f.whiteDays,f.arafah,f.dinnerAfter,f.coordinateWake].every(bool));
 assertLocal(Array.isArray(f.weekdays)&&new Set(f.weekdays).size===f.weekdays.length&&f.weekdays.every(v=>integer(v,0,6)));
 assertLocal(Array.isArray(f.ashura)&&new Set(f.ashura).size===f.ashura.length&&f.ashura.every(v=>[9,10,11].includes(v)));
 assertLocal(['selected','first-six'].includes(f.shawwal)&&Array.isArray(f.shawwalDays)&&f.shawwalDays.length<=6&&new Set(f.shawwalDays).size===f.shawwalDays.length&&f.shawwalDays.every(v=>integer(v,2,30)));
 assertLocal(Array.isArray(f.custom)&&f.custom.length<=500&&new Set(f.custom.map(c=>c.id)).size===f.custom.length);f.custom.forEach(c=>{exact(c,['id','note','recurrence','confirmed']);assertLocal(text(c.id,80)&&typeof c.note==='string'&&c.note.length<=500&&bool(c.confirmed));validateRecurrence(c.recurrence);});
 assertLocal(Array.isArray(f.confirmations)&&f.confirmations.length<=100&&new Set(f.confirmations.map(c=>c.year)).size===f.confirmations.length);f.confirmations.forEach(c=>{exact(c,['year','start','end','authority','confirmedAt']);assertLocal(integer(c.year,1300,1700)&&validDate(c.start)&&validDate(c.end)&&[28,29].includes(civilSpan(c.start,c.end))&&text(c.authority,200)&&number(c.confirmedAt,0,9e15));});
 assertLocal(object(f.overrides)&&object(f.reported));Object.entries(f.overrides).forEach(([date,value])=>assertLocal(validDate(date)&&['fasting','not-fasting'].includes(value)));Object.entries(f.reported).forEach(([date,value])=>assertLocal(validDate(date)&&['completed','not-observed'].includes(value)));
 assertLocal(integer(f.suhurPreparation,0,120)&&integer(f.suhurEating,10,90)&&integer(f.suhurCleanup,0,60)&&integer(f.iftar,1,60)&&integer(f.dinnerDelay,1,240));
 exact(p.hybrid,['warning','postpone','maximumExtension','pauseOnStart']);assertLocal(integer(p.hybrid.warning,0,60)&&integer(p.hybrid.postpone,1,30)&&integer(p.hybrid.maximumExtension,p.hybrid.postpone,60)&&bool(p.hybrid.pauseOnStart));
 exact(p.access,['meals','free']);assertLocal(bool(p.access.meals)&&bool(p.access.free));
}
export function validateOccurrence(e:Occurrence):void {
 exact(e,['id','date','timezone','activity','name','category','source','start','end','from','through','latest','fixed','priority','dependsOn','explanation','notifications','enforcement','youtube','shared','sleepOpportunity'],['color','attention','uid']);
 assertLocal(text(e.timezone,100));new Intl.DateTimeFormat('en',{timeZone:e.timezone}).format();
 assertLocal(validDate(e.date)&&text(e.activity,100)&&e.id===`${e.date}:${e.activity}`&&text(e.name,200)&&[...CATEGORIES,'sleep','salah'].includes(e.category)&&['builtin','custom','salah'].includes(e.source));
 assertLocal([e.start,e.end,e.from,e.through,e.latest].every(v=>number(v,0,9e15))&&e.from<=e.start&&e.start<e.end&&e.end<=e.through&&e.start<=e.latest);
 assertLocal(bool(e.fixed)&&integer(e.priority,1,100)&&(e.dependsOn===null||text(e.dependsOn,200))&&text(e.explanation,2000)&&bool(e.notifications)&&['reminder','persistent','interruption','notify','none'].includes(e.enforcement)&&bool(e.youtube)&&(e.shared===null||text(e.shared,200))&&number(e.sleepOpportunity,0,720));assertLocal(e.color===undefined||/^#[\da-f]{6}$/i.test(e.color));e.attention!==undefined&&validateAttention(e.attention);
 assertLocal(e.uid===undefined||text(e.uid,200));
}
export function validateAdaptive(value:AdaptiveStore):void {
 safe(value);exact(value,['version','preferences','events','records','audit','lastTick']);assertLocal(value.version===1);validateAdaptivePreferences(value.preferences);
 assertLocal(Array.isArray(value.events)&&value.events.length<=100000);const eventIds=new Set(value.events.map(e=>e.id));assertLocal(eventIds.size===value.events.length);value.events.forEach(validateOccurrence);
 assertLocal(object(value.records)&&Object.keys(value.records).every(id=>eventIds.has(id)));
 Object.values(value.records).forEach(r=>{exact(r,['state','notified','extension','started','finished','heldAt','heldMillis']);assertLocal(['planned','active','done','skipped','missed'].includes(r.state)&&Array.isArray(r.notified)&&r.notified.length<=65&&new Set(r.notified).size===r.notified.length&&r.notified.every(s=>['warning','start'].includes(s)||/^boundary:\d+$/.test(s))&&integer(r.extension,0,60)&&[r.started,r.finished,r.heldAt].every(v=>v===null||number(v,0,9e15))&&number(r.heldMillis,0,9e15));assertLocal(r.state!=='active'||r.started!==null);assertLocal(r.state!=='done'||r.started!==null&&r.finished!==null);assertLocal(r.started===null||r.finished===null||r.finished>=r.started);});
 assertLocal(Array.isArray(value.audit)&&value.audit.length<=200000&&new Set(value.audit.map(a=>a.id)).size===value.audit.length);value.audit.forEach(a=>{exact(a,['id','at','event','action','detail']);assertLocal(text(a.id,300)&&number(a.at,0,9e15)&&text(a.event,200)&&text(a.action,100)&&typeof a.detail==='string'&&a.detail.length<=2000);});
 assertLocal(value.lastTick===null||number(value.lastTick,0,9e15));
}
export function loadAdaptive():AdaptiveStore {const raw=localStorage.getItem(ADAPTIVE_KEY);const value=raw===null?adaptiveDefaults():JSON.parse(raw);validateAdaptive(value);return value;}
export function auditAdaptive(s:AdaptiveStore,event:string,action:string,at:number,detail:string):AdaptiveStore {
 const id=`${event}:${action}:${at}:${s.audit.length}`;return {...s,audit:[...s.audit,{id,at,event,action,detail}]};
}
export function commitAdaptive(value:AdaptiveStore,expected:string|null):void {
 validateAdaptive(value);assertLocal(localStorage.getItem(ADAPTIVE_KEY)===expected);
 localStorage.setItem(ADAPTIVE_KEY,JSON.stringify(value));window.dispatchEvent(new Event('jeqqi-adaptive'));
}
export async function updateAdaptive(change:(s:AdaptiveStore)=>AdaptiveStore):Promise<AdaptiveStore> {
 assertLocal(navigator.locks!==undefined);
 return navigator.locks.request(ADAPTIVE_KEY,()=>{const expected=localStorage.getItem(ADAPTIVE_KEY),next=change(loadAdaptive());commitAdaptive(next,expected);return next;});
}
