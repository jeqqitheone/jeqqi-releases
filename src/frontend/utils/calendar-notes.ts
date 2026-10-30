import { assertLocal } from "./local-records.ts";
import { weekStartsOn,type WeekStart } from "./calendar.ts";

export const CALENDAR_KEY="jeqqi.calendar.v1";
export interface CalendarNote { id:string;date:string;text:string }
export interface CalendarBook { version:1;notes:CalendarNote[] }
export const calendarDefaults=():CalendarBook=>({version:1,notes:[]});
const civilDate=(date:string):Date=>{
  assertLocal(typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date));
  const value=new Date(`${date}T12:00:00Z`);
  assertLocal(Number.isFinite(+value)&&value.toISOString().slice(0,10)===date);return value;
};
export function validateCalendar(book:CalendarBook):void {
  assertLocal(book!==null&&typeof book==="object"&&book.version===1&&Array.isArray(book.notes));
  book.notes.forEach(note=>{
    assertLocal(note!==null&&typeof note==="object"&&typeof note.id==="string"&&note.id.length>0&&typeof note.text==="string"&&note.text.trim().length>0&&note.text.length<=1000);
    civilDate(note.date);
  });
  assertLocal(new Set(book.notes.map(note=>note.id)).size===book.notes.length);
}
// Keep the v1 key and backup format; project validated legacy notes onto the remaining fields.
const calendarData=(book:CalendarBook):CalendarBook=>{validateCalendar(book);return {version:1,notes:book.notes.map(({id,date,text})=>({id,date,text}))};};
export const loadCalendar=():CalendarBook=>calendarData(JSON.parse(localStorage.getItem(CALENDAR_KEY)??JSON.stringify(calendarDefaults())));
export const saveCalendar=(book:CalendarBook):void=>{localStorage.setItem(CALENDAR_KEY,JSON.stringify(calendarData(book)));globalThis.window?.dispatchEvent?.(new Event("jeqqi-calendar"));};
export function putCalendarNote(book:CalendarBook,note:CalendarNote):CalendarBook {
  validateCalendar(book);validateCalendar({version:1,notes:[note]});
  return {...book,notes:[...book.notes.filter(saved=>saved.id!==note.id),note]};
}
export function removeCalendarNote(book:CalendarBook,id:string):CalendarBook {
  validateCalendar(book);assertLocal(book.notes.some(note=>note.id===id));return {...book,notes:book.notes.filter(note=>note.id!==id)};
}
export const calendarToday=(timezone:string,at:number):string=>{
  assertLocal(Number.isFinite(at));
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-US",{calendar:"gregory",timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(at).map(part=>[part.type,part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
export function formatCalendarDate(date:string,calendar:"gregory"|"islamic-umalqura"|"islamic-civil"|"islamic-tbla"="gregory",options:Intl.DateTimeFormatOptions={day:"numeric",month:"long",year:"numeric"}):string {
  const formatter=new Intl.DateTimeFormat("en-US",{...options,calendar,timeZone:"UTC"});
  assertLocal(formatter.resolvedOptions().calendar===calendar);return formatter.format(civilDate(date));
}
const monthDate=(month:string):Date=>{assertLocal(/^\d{4}-\d{2}$/.test(month));return civilDate(`${month}-01`);};
export function moveCalendarMonth(month:string,delta:number):string {
  assertLocal(Number.isSafeInteger(delta));const date=monthDate(month);date.setUTCMonth(date.getUTCMonth()+delta);return date.toISOString().slice(0,7);
}
export function calendarMonth(month:string,start:WeekStart):string[] {
  weekStartsOn({weekStartsOn:start});const first=monthDate(month),offset=(first.getUTCDay()-start+7)%7;
  return Array.from({length:42},(_,index)=>{const date=new Date(first);date.setUTCDate(1-offset+index);return date.toISOString().slice(0,10);});
}
export const upcomingNotes=(book:CalendarBook,today:string):CalendarNote[]=>book.notes.filter(note=>note.date>=today).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
