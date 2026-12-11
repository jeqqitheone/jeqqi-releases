import {assertLocal} from './local-records.ts';
import {hijriDate,shiftCivil,type IslamicCalendarPreferences} from './islamic-calendar.ts';
import type {Recurrence} from './adaptive-types.ts';
export const validDate=(d:string)=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number(d.slice(0,4))>=1900&&Number(d.slice(0,4))<=2200&&Number.isFinite(Date.parse(`${d}T12:00Z`))&&new Date(`${d}T12:00Z`).toISOString().slice(0,10)===d;
export const validTime=(t:string)=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const sleepBedDate=(date:string,time:string)=>time<'12:00'?date:shiftCivil(date,-1);
const formatters=new Map<string,Intl.DateTimeFormat>();
const formatter=(zone:string)=>{const value=formatters.get(zone)??new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});formatters.set(zone,value);return value;};
export function localParts(at:number,zone:string):{date:string;time:string} {
 const p=Object.fromEntries(formatter(zone).formatToParts(at).map(x=>[x.type,x.value]));
 return {date:`${p.year}-${p.month}-${p.day}`,time:`${p.hour}:${p.minute}`};
}
// Matching all nearby UTC offsets preserves folds and rejects nonexistent wall times without shifting appointments.
export function wallTimes(date:string,time:string,zone:string):number[] {
 assertLocal(validDate(date)&&validTime(time));
 const base=Date.parse(`${date}T${time}:00Z`),offsets=new Set<number>();
 for(let hours=-36;hours<=36;hours+=6){const sample=base+hours*3600000,p=localParts(sample,zone);offsets.add(Date.parse(`${p.date}T${p.time}:00Z`)-sample);}
 return [...offsets].map(offset=>base-offset).filter(at=>{const p=localParts(at,zone);return p.date===date&&p.time===time;}).sort((a,b)=>a-b);
}
export function occurs(rule:Recurrence,date:string,calendar:Pick<IslamicCalendarPreferences,'method'|'adjustment'>):boolean {
 const h=hijriDate(date,calendar);
 return (rule.from===null||date>=rule.from)&&(rule.until===null||date<=rule.until)&&(rule.weekdays.includes(new Date(`${date}T12:00Z`).getUTCDay())||rule.dates.includes(date)||rule.annual.includes(date.slice(5))||rule.hijri.some(x=>x.month===h.month&&x.day===h.day));
}
export const civilSpan=(start:string,end:string)=>Math.round((Date.parse(`${end}T12:00Z`)-Date.parse(`${start}T12:00Z`))/86400000);
export {shiftCivil};
