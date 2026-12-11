import {SALAHS,prayerDay,type PrayerSettings,type SalahName,type PrayerOccurrence} from './prayer-times.ts';
import {lockSchedule} from './islamic-night.ts';
import {wallTimes,shiftCivil,validTime} from './adaptive-time.ts';
import {dayTimeline} from './schedule-canvas.ts';
import {assertLocal} from './local-records.ts';
import {MINUTE,type AdaptivePreferences} from './adaptive-types.ts';

export interface PrayerBuffer {preparation:number;duration:number;travelBefore:number;travelAfter:number;congregationBefore:number;congregationAfter:number}
export interface SalahPlanning {enabled:boolean;showTimes:boolean;showWindows:boolean;showDelayedLock:boolean;ishaTiming:'entry'|'lock';prayers:Record<SalahName,PrayerBuffer>;jumuah:{enabled:boolean;time:string|null;offset:number;duration:number;preparation:number;travelBefore:number;travelAfter:number}}
export const salahPlanningDefaults=():SalahPlanning=>({enabled:true,showTimes:true,showWindows:false,showDelayedLock:true,ishaTiming:'entry',prayers:Object.fromEntries(SALAHS.map(name=>[name,{preparation:0,duration:15,travelBefore:0,travelAfter:0,congregationBefore:0,congregationAfter:0}])) as Record<SalahName,PrayerBuffer>,jumuah:{enabled:false,time:null,offset:0,duration:45,preparation:0,travelBefore:0,travelAfter:0}});
export const salahPlanning=(p:AdaptivePreferences)=>p.salah===undefined?salahPlanningDefaults():p.salah;
const exact=(value:object,keys:string[])=>assertLocal(value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===keys.sort().join());
const minutes=(value:unknown,min=0,max=180)=>assertLocal(typeof value==='number'&&Number.isInteger(value)&&value>=min&&value<=max);
export function validateSalahPlanning(s:SalahPlanning):void{
 exact(s,['enabled','showTimes','showWindows','showDelayedLock','ishaTiming','prayers','jumuah']);
 assertLocal([s.enabled,s.showTimes,s.showWindows,s.showDelayedLock].every(v=>typeof v==='boolean')&&['entry','lock'].includes(s.ishaTiming));exact(s.prayers,[...SALAHS]);
 for(const rule of Object.values(s.prayers)){exact(rule,['preparation','duration','travelBefore','travelAfter','congregationBefore','congregationAfter']);minutes(rule.duration,1,240);for(const key of ['preparation','travelBefore','travelAfter','congregationBefore','congregationAfter'] as const)minutes(rule[key]);}
 const j=s.jumuah;exact(j,['enabled','time','offset','duration','preparation','travelBefore','travelAfter']);assertLocal(typeof j.enabled==='boolean'&&(j.time===null||validTime(j.time)));minutes(j.offset,0,240);minutes(j.duration,1,240);for(const key of ['preparation','travelBefore','travelAfter'] as const)minutes(j[key]);
}
export interface PrayerWindow {id:string;name:string;prayer:SalahName;kind:'prayer'|'lock'|'jumuah';start:number;end:number;from:number;through:number;actual:number}
export interface PrayerPlanningDay {prayers:PrayerOccurrence[];windows:PrayerWindow[];delayed:PrayerOccurrence|null;issues:string[]}
export function prayerPlanningDay(p:AdaptivePreferences,settings:PrayerSettings,date:string):PrayerPlanningDay{
 const s=salahPlanning(p);validateSalahPlanning(s);const prayers=prayerDay(settings,date),triggers=settings.enabled?lockSchedule(settings,date):[],issues:string[]=[];
 const windows=prayers.flatMap(prayer=>{
  const rule=s.prayers[prayer.name],trigger=triggers.find(t=>t.occurrence.name===prayer.name),start=s.ishaTiming==='lock'&&prayer.name==='Isha'&&trigger?trigger.at:prayer.at;
  const performance:PrayerWindow={id:'prayer-'+prayer.name,name:prayer.name,prayer:prayer.name,kind:'prayer',actual:prayer.at,start,end:start+rule.duration*MINUTE,from:start-(rule.preparation+rule.travelBefore+rule.congregationBefore)*MINUTE,through:Math.max(start+(rule.duration+rule.travelAfter+rule.congregationAfter)*MINUTE,trigger?.at===start?start+settings.minimumMinutes*MINUTE:0)};
  const locks=trigger&&(!s.enabled||trigger.at!==start)?[{id:'lock-'+prayer.name,name:prayer.name+' enforced pause',prayer:prayer.name,kind:'lock' as const,actual:prayer.at,start:trigger.at,end:trigger.at+settings.minimumMinutes*MINUTE,from:trigger.at,through:trigger.at+settings.minimumMinutes*MINUTE}]:[];
  return [...(s.enabled?[performance]:[]),...locks];
 });
 const j=s.jumuah,friday=new Date(date+'T12:00Z').getUTCDay()===5,dhuhr=prayers.find(e=>e.name==='Dhuhr')!,starts=j.time===null?[dhuhr.at+j.offset*MINUTE]:wallTimes(date,j.time,settings.timezone);
 s.enabled&&j.enabled&&friday&&starts.length===0&&issues.push("Jumu'ah: the configured local congregation time does not exist on this date. Choose a valid local time.");
 s.enabled&&j.enabled&&friday&&starts.length>1&&issues.push("Jumu'ah: this congregation clock time occurs twice. Review the venue timetable and select an unambiguous time or follow calculated Dhuhr.");
 const congregation=s.enabled&&j.enabled&&friday&&starts.length>0?[{id:'jumuah',name:"Jumu'ah commitment",prayer:'Dhuhr' as const,kind:'jumuah' as const,actual:dhuhr.at,start:starts[0],end:starts[0]+j.duration*MINUTE,from:starts[0]-(j.preparation+j.travelBefore)*MINUTE,through:starts[0]+(j.duration+j.travelAfter)*MINUTE}]:[];
 const delayed=triggers.find(t=>t.occurrence.name==='Isha'&&t.at>t.occurrence.at);
 return {prayers,windows:[...windows,...congregation],delayed:delayed?{...delayed.occurrence,at:delayed.at}:null,issues};
}
export interface PrayerPoint {name:SalahName;at:number;top:number;date:string}
export interface PrayerBand extends PrayerWindow {top:number;height:number;date:string}
export function prayerCalendarGeometry(p:AdaptivePreferences,settings:PrayerSettings,date:string):{markers:PrayerPoint[];delayed:PrayerPoint[];windows:PrayerBand[]}{
 const s=salahPlanning(p),axis=dayTimeline(date,settings.timezone),days=[shiftCivil(date,-1),date,shiftCivil(date,1)].map(day=>({date:day,...prayerPlanningDay(p,settings,day)}));
 return {
  markers:s.showTimes?days.flatMap(d=>d.prayers.filter(e=>e.at>=axis.start&&e.at<axis.end).map(e=>({...e,top:(e.at-axis.start)/MINUTE}))):[],
  delayed:s.showTimes&&s.showDelayedLock?days.flatMap(d=>d.delayed&&d.delayed.at>=axis.start&&d.delayed.at<axis.end?[{...d.delayed,date:d.date,top:(d.delayed.at-axis.start)/MINUTE}]:[]):[],
  windows:s.showWindows?days.flatMap(d=>d.windows.filter(w=>w.from<axis.end&&w.through>axis.start).map(w=>({...w,date:d.date,top:(Math.max(axis.start,w.from)-axis.start)/MINUTE,height:(Math.min(axis.end,w.through)-Math.max(axis.start,w.from))/MINUTE}))):[],
 };
}
