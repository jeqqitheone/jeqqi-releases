import {assertLocal} from "./local-records.ts";

export const ISLAMIC_CALENDAR_KEY="jeqqi.islamicCalendar.v1";
export const CALENDAR_METHODS=["islamic-umalqura","islamic-civil","islamic-tbla"] as const;
export type HijriMethod=typeof CALENDAR_METHODS[number];
export interface HijriDate {year:number;month:number;day:number}
export interface IslamicCalendarPreferences {
 version:1;show:boolean;method:HijriMethod;adjustment:number;mondayThursday:boolean;
 shawwal:Record<string,number[]>;notifications:boolean;reminders:Array<{event:string;before:0|1|3|7}>;delivered:string[];
}
export const calendarPreferences=():IslamicCalendarPreferences=>({version:1,show:true,method:"islamic-umalqura",adjustment:0,mondayThursday:false,shawwal:{},notifications:false,reminders:[],delivered:[]});
export const EVENT_NAMES={"eid-fitr":"Eid al-Fitr","eid-adha":"Eid al-Adha",ramadan:"Ramadan","ramadan-start":"Beginning of Ramadan","ramadan-end":"End of Ramadan","ramadan-last-ten":"Last ten nights of Ramadan","ramadan-odd-night":"Odd nights of the last ten","dhul-first-ten":"First ten days of Dhul Hijjah",hajj:"Hajj days",tashreeq:"Days of Tashreeq","sacred-month":"End of a sacred month",arafah:"Day of Arafah",ashura:"Day of Ashura","muharram-nine":"Ninth of Muharram","muharram-start":"Beginning of Muharram","sacred-start":"Beginning of a sacred month",tarwiyah:"Yawm al-Tarwiyah","white-days":"White Day","shawwal-six":"Six days of Shawwal","monday-thursday":"Monday/Thursday fasting reminders"} as const;
export type IslamicEventId=keyof typeof EVENT_NAMES;
export interface IslamicEvent {
 id:IslamicEventId;key:string;name:string;arabic:string;date:string;hijri:HijriDate;
 category:"Islamic Eids"|"Important Islamic periods"|"Significant Islamic dates"|"Recommended voluntary fasting";
 source:string;status:"projected";fasting:"voluntary"|"ramadan"|"prohibited"|"none";sunsetDate:string|null;selected:boolean;
 hajjProjection:string|null;periodBoundary:boolean;
}
const dayMillis=86400000;
export function civil(date:string):Date {const value=new Date(`${date}T12:00:00Z`);assertLocal(/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(+value)&&value.toISOString().slice(0,10)===date);return value;}
export const shiftCivil=(date:string,days:number)=>new Date(+civil(date)+days*dayMillis).toISOString().slice(0,10);
const formatters=new Map(CALENDAR_METHODS.map(method=>[method,new Intl.DateTimeFormat(`en-US-u-ca-${method}-nu-latn`,{timeZone:"UTC",year:"numeric",month:"numeric",day:"numeric"})]));
export function hijriDate(date:string,preferences:Pick<IslamicCalendarPreferences,"method"|"adjustment">):HijriDate {
 const parts=formatters.get(preferences.method)!.formatToParts(civil(shiftCivil(date,preferences.adjustment)));
 const value=(type:string)=>Number(parts.find(part=>part.type===type)!.value);
 return {year:value("year"),month:value("month"),day:value("day")};
}
export function validateIslamicCalendar(value:IslamicCalendarPreferences):void {
 assertLocal(value!==null&&value.version===1&&typeof value.show==="boolean"&&CALENDAR_METHODS.includes(value.method)&&Number.isInteger(value.adjustment)&&Math.abs(value.adjustment)<=2&&typeof value.mondayThursday==="boolean"&&typeof value.notifications==="boolean");
 assertLocal(value.shawwal!==null&&typeof value.shawwal==="object"&&!Array.isArray(value.shawwal));
 Object.entries(value.shawwal).forEach(([year,days])=>assertLocal(/^\d{4}$/.test(year)&&Array.isArray(days)&&days.length<=6&&new Set(days).size===days.length&&days.every(day=>Number.isInteger(day)&&day>=2&&day<=30)));
 assertLocal(Array.isArray(value.reminders)&&value.reminders.length<=80&&value.reminders.every(rule=>rule!==null&&Object.hasOwn(EVENT_NAMES,rule.event)&&[0,1,3,7].includes(rule.before))&&new Set(value.reminders.map(r=>`${r.event}:${r.before}`)).size===value.reminders.length);
 assertLocal(Array.isArray(value.delivered)&&value.delivered.every(key=>typeof key==="string"&&key.length<=150)&&new Set(value.delivered).size===value.delivered.length);
}
export function loadIslamicCalendar():IslamicCalendarPreferences {const value=JSON.parse(localStorage.getItem(ISLAMIC_CALENDAR_KEY)??JSON.stringify(calendarPreferences()));validateIslamicCalendar(value);return value;}
export function saveIslamicCalendar(value:IslamicCalendarPreferences):void {validateIslamicCalendar(value);localStorage.setItem(ISLAMIC_CALENDAR_KEY,JSON.stringify(value));globalThis.window?.dispatchEvent?.(new Event("jeqqi-islamic-calendar"));}
const reference="https://www.islamicfinder.org/specialislamicdays/";
const fastingReference="https://sunnah.com/muslim:1141a";
type Definition={id:IslamicEventId;arabic:string;category:IslamicEvent["category"];when:(h:HijriDate,next:HijriDate,date:string,p:IslamicCalendarPreferences)=>boolean;night?:boolean;voluntary?:boolean};
const definitions:Definition[]=[
 {id:"eid-fitr",arabic:"عيد الفطر",category:"Islamic Eids",when:h=>h.month===10&&h.day===1},
 {id:"eid-adha",arabic:"عيد الأضحى",category:"Islamic Eids",when:h=>h.month===12&&h.day===10},
 {id:"ramadan",arabic:"رمضان",category:"Important Islamic periods",when:h=>h.month===9},
 {id:"ramadan-start",arabic:"رمضان",category:"Important Islamic periods",when:h=>h.month===9&&h.day===1,night:true},
 {id:"ramadan-end",arabic:"رمضان",category:"Important Islamic periods",when:(h,next)=>h.month===9&&next.month===10},
 {id:"ramadan-last-ten",arabic:"العشر الأواخر",category:"Important Islamic periods",when:h=>h.month===9&&h.day>=21,night:true},
 {id:"ramadan-odd-night",arabic:"ليالي الوتر",category:"Important Islamic periods",when:h=>h.month===9&&h.day>=21&&h.day%2===1,night:true},
 {id:"dhul-first-ten",arabic:"عشر ذي الحجة",category:"Important Islamic periods",when:h=>h.month===12&&h.day<=10},
 {id:"hajj",arabic:"الحج",category:"Important Islamic periods",when:h=>h.month===12&&h.day>=8&&h.day<=13},
 {id:"tashreeq",arabic:"أيام التشريق",category:"Important Islamic periods",when:h=>h.month===12&&h.day>=11&&h.day<=13},
 {id:"sacred-month",arabic:"الأشهر الحرم",category:"Important Islamic periods",when:(h,next)=>[1,7,11,12].includes(h.month)&&next.month!==h.month},
 {id:"arafah",arabic:"يوم عرفة",category:"Significant Islamic dates",when:h=>h.month===12&&h.day===9,voluntary:true},
 {id:"tarwiyah",arabic:"يوم التروية",category:"Significant Islamic dates",when:h=>h.month===12&&h.day===8},
 {id:"ashura",arabic:"عاشوراء",category:"Significant Islamic dates",when:h=>h.month===1&&h.day===10,voluntary:true},
 {id:"muharram-nine",arabic:"تاسوعاء",category:"Significant Islamic dates",when:h=>h.month===1&&h.day===9,voluntary:true},
 {id:"sacred-start",arabic:"الأشهر الحرم",category:"Significant Islamic dates",when:h=>[1,7,11,12].includes(h.month)&&h.day===1},
 {id:"white-days",arabic:"الأيام البيض",category:"Recommended voluntary fasting",when:h=>h.day>=13&&h.day<=15,voluntary:true},
 {id:"shawwal-six",arabic:"ست من شوال",category:"Recommended voluntary fasting",when:h=>h.month===10&&h.day>=2,voluntary:true},
 {id:"monday-thursday",arabic:"الاثنين والخميس",category:"Recommended voluntary fasting",when:(_h,_n,date,p)=>p.mondayThursday&&[1,4].includes(civil(date).getUTCDay()),voluntary:true},
];
function hajjProjection(date:string,h:HijriDate):string|null {
 const range=Array.from({length:9},(_,i)=>shiftCivil(date,i-4));
 return range.find(day=>{const candidate=hijriDate(day,{method:"islamic-umalqura",adjustment:0});return candidate.year===h.year&&candidate.month===12&&candidate.day===h.day;})??null;
}
export function eventsOn(date:string,preferences:IslamicCalendarPreferences):IslamicEvent[] {
 const h=hijriDate(date,preferences),next=hijriDate(shiftCivil(date,1),preferences),previous=hijriDate(shiftCivil(date,-1),preferences),after=hijriDate(shiftCivil(date,2),preferences);
 const prohibited=h.month===10&&h.day===1||h.month===12&&h.day>=10&&h.day<=13;
 return definitions.filter(d=>d.when(h,next,date,preferences)&&!(d.id==="monday-thursday"&&prohibited)).map(d=>{
 const fasting:IslamicEvent["fasting"]=prohibited?"prohibited":h.month===9?"ramadan":d.voluntary?"voluntary":"none";
 const category=d.voluntary?({ramadan:"Important Islamic periods",prohibited:"Significant Islamic dates",voluntary:d.category,none:d.category} as const)[fasting]:d.category;
 return ({
  id:d.id,key:`${h.year}:${d.id}:${h.month}:${h.day}`,name:d.id==="sacred-start"?`Beginning of ${HIJRI_MONTHS[h.month-1]}`:d.id==="sacred-month"?`End of ${HIJRI_MONTHS[h.month-1]}`:EVENT_NAMES[d.id],arabic:d.arabic,date,hijri:h,category,status:"projected",source:d.id==="tashreeq"||d.id==="white-days"&&prohibited?fastingReference:d.id==="white-days"?"https://sunnah.com/tirmidhi:761":reference,
  periodBoundary:![d.when(previous,h,shiftCivil(date,-1),preferences),d.when(next,after,shiftCivil(date,1),preferences)].every(Boolean),
  fasting,sunsetDate:d.night?shiftCivil(date,-1):null,
  selected:d.id==="shawwal-six"&&(preferences.shawwal[String(h.year)]??[]).includes(h.day),
  hajjProjection:["hajj","arafah","eid-adha","tarwiyah","tashreeq"].includes(d.id)?hajjProjection(date,h):null,
 });});
}
export function upcomingIslamicDates(today:string,p: IslamicCalendarPreferences,days=400):IslamicEvent[] {
 const candidates=Array.from({length:days},(_,i)=>eventsOn(shiftCivil(today,i),p)).flat();
 const first=new Map<string,IslamicEvent>();candidates.forEach(e=>{const identity=["sacred-start","sacred-month"].includes(e.id)?`${e.hijri.year}:${e.hijri.month}:${e.id}`:e.id;first.has(identity)||first.set(identity,e);});return [...first.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
const matchesReminder=(rule:string,e:IslamicEvent)=>rule===e.id||rule==="muharram-start"&&e.id==="sacred-start"&&e.hijri.month===1;
export function remindersDue(today:string,p:IslamicCalendarPreferences):Array<{key:string;event:IslamicEvent}> {
 validateIslamicCalendar(p);
 const due=p.reminders.flatMap(rule=>[...eventsOn(shiftCivil(today,rule.before),p),...eventsOn(shiftCivil(today,rule.before+1),p)].filter(e=>p.notifications&&matchesReminder(rule.event,e)&&(e.sunsetDate??e.date)===shiftCivil(today,rule.before)).map(event=>({key:`${event.key}:${event.date}:${rule.before}:${p.method}:${p.adjustment}`,event}))).filter(item=>!p.delivered.includes(item.key)&&!(item.event.id==="sacred-start"&&item.event.hijri.month===1&&p.delivered.includes(item.key.replace(":sacred-start:",":muharram-start:"))));
 return [...new Map(due.map(item=>[item.key,item])).values()];
}

// Civil cells use noon UTC; every presentation delegates to the same adjusted Hijri calculation.
// TODO: human review of English calendar month, method and boundary wording.
export const HIJRI_MONTHS=["Muharram","Safar","Rabi al-Awwal","Rabi al-Thani","Jumada al-Ula","Jumada al-Thani","Rajab","Shaban","Ramadan","Shawwal","Dhul Qa'dah","Dhul Hijjah"] as const;
export const METHOD_NAMES:Record<HijriMethod,string>={"islamic-umalqura":"Umm al-Qura","islamic-civil":"Tabular (civil)","islamic-tbla":"Tabular (astronomical epoch)"};
export function formatHijriDate(date:string,p:Pick<IslamicCalendarPreferences,"method"|"adjustment">):string {
 const h=hijriDate(date,p);return `${h.day} ${HIJRI_MONTHS[h.month-1]} ${h.year} AH`;
}
export function hijriMonthRange(month:string,p:Pick<IslamicCalendarPreferences,"method"|"adjustment">):string {
 const start=civil(`${month}-01`),end=new Date(start);end.setUTCMonth(end.getUTCMonth()+1);
 const months=[...new Map(Array.from({length:(+end-+start)/dayMillis},(_,i)=>hijriDate(shiftCivil(`${month}-01`,i),p)).map(h=>[`${h.year}:${h.month}`,h])).values()];
 const years=[...new Set(months.map(h=>h.year))];
 return years.length===1?`${months.map(h=>HIJRI_MONTHS[h.month-1]).join(" \u2013 ")} ${years[0]} AH`:months.map(h=>`${HIJRI_MONTHS[h.month-1]} ${h.year}`).join(" \u2013 ")+" AH";
}
export type EventMarker="major"|"significant"|"fasting"|"boundary"|"informational";
export function eventMarker(events:IslamicEvent[]):EventMarker|null {
 const standalone=["arafah","ashura","muharram-nine","tarwiyah","tashreeq"],periods=["ramadan","ramadan-last-ten","dhul-first-ten","hajj"],boundaries=["ramadan-start","ramadan-end","sacred-start","sacred-month"];
 const candidates=events.map(e=>e.category==="Islamic Eids"?{tone:"major" as const,priority:0}:standalone.includes(e.id)?{tone:e.fasting==="voluntary"?"fasting" as const:"significant" as const,priority:1}:e.fasting==="voluntary"&&(e.id!=="shawwal-six"||e.selected)?{tone:"fasting" as const,priority:2}:boundaries.includes(e.id)||periods.includes(e.id)&&e.periodBoundary?{tone:"boundary" as const,priority:3}:e.id==="ramadan-odd-night"||e.id==="white-days"&&e.fasting!=="voluntary"?{tone:"informational" as const,priority:4}:null);
 return candidates.filter(e=>e!==null).sort((a,b)=>a.priority-b.priority)[0]?.tone??null;
}
