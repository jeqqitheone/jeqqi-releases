import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {useMemo,useState} from "react";
import {isTauri} from "@tauri-apps/api/core";
import {isPermissionGranted,requestPermission} from "@tauri-apps/plugin-notification";
import {useIslamicCalendar} from "../hooks/useIslamicCalendar.ts";
import {eventMarker,CALENDAR_METHODS,METHOD_NAMES,EVENT_NAMES,eventsOn,hijriDate,formatHijriDate,loadIslamicCalendar,saveIslamicCalendar,upcomingIslamicDates,type IslamicCalendarPreferences,type IslamicEvent} from "../utils/islamic-calendar.ts";
import {formatCalendarDate} from "../utils/calendar-notes.ts";
import {CalendarSection} from "./CalendarSection.tsx";
import "./islamic-calendar.css";

// TODO: human review of English calendar and reminder wording requested in the refinement specification.
export function CalendarDates({date,p,weekday=false}:{date:string;p:IslamicCalendarPreferences;weekday?:boolean}) {
 return <time data-layout-id={layoutEditingBuild ? "islamiccalendar-time-f80bf0f4" : undefined} className="calendar-dual-date" dateTime={date}><span data-layout-id={layoutEditingBuild ? "islamiccalendar-span-10d6d18d" : undefined}>{formatCalendarDate(date,"gregory",{...(weekday?{weekday:"long" as const}:{}),month:"long",day:"numeric",year:"numeric"})}</span><small data-layout-id={layoutEditingBuild ? "islamiccalendar-small-70195323" : undefined}>{formatHijriDate(date,p)}</small></time>;
}
export function IslamicCalendarSettings({sourceParent}:{sourceParent?:string}={}) {
 const p=useIslamicCalendar(),[error,setError]=useState(false),[reminderEvent,setReminderEvent]=useState("ramadan-start");
 const save=(patch:Partial<IslamicCalendarPreferences>)=>saveIslamicCalendar({...loadIslamicCalendar(),...patch});
 const notifications=async(enabled:boolean)=>{const allowed=!enabled||!isTauri()||await isPermissionGranted()||await requestPermission()==="granted";setError(!allowed);allowed&&save({notifications:enabled});};
 const reminderIds=Object.keys(EVENT_NAMES).filter(id=>id!=="muharram-start"||p.reminders.some(r=>r.event===id));
 return <div data-layout-source-parent={layoutEditingBuild?sourceParent:undefined} data-layout-id={layoutEditingBuild ? "islamiccalendar-div-353b0af8" : undefined} className="islamic-settings">
  <label data-layout-id={layoutEditingBuild ? "islamiccalendar-label-30ea6a86" : undefined}><input data-layout-id={layoutEditingBuild ? "islamiccalendar-input-e134ba9a" : undefined} type="checkbox" checked={p.show} onChange={e=>save({show:e.target.checked})}/>Show Islamic Events</label>
  <label data-layout-id={layoutEditingBuild ? "islamiccalendar-label-8e794f8a" : undefined}>Calendar<select data-layout-id={layoutEditingBuild ? "islamiccalendar-select-484ea3e1" : undefined} aria-label="Calendar Source" value={p.method} onChange={e=>save({method:e.target.value as typeof p.method})}>{CALENDAR_METHODS.map(method=><option key={method} value={method}>{METHOD_NAMES[method]}</option>)}</select></label>
  <label data-layout-id={layoutEditingBuild ? "islamiccalendar-label-c038f19a" : undefined}>Hijri date adjustment<input data-layout-id={layoutEditingBuild ? "islamiccalendar-input-68c8e9b7" : undefined} aria-label="Date Adjustments" type="number" min={-2} max={2} step={1} value={p.adjustment} onChange={e=>Number.isInteger(e.target.valueAsNumber)&&Math.abs(e.target.valueAsNumber)<=2&&save({adjustment:e.target.valueAsNumber})}/><small data-layout-id={layoutEditingBuild ? "islamiccalendar-small-89110de3" : undefined}>days</small></label>
  <p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-859f4a7d" : undefined} className="calendar-muted">Dates are projected and subject to moon sighting. Date cells show civil days; an Islamic night begins at the preceding sunset.</p>
  <label data-layout-id={layoutEditingBuild ? "islamiccalendar-label-046a344f" : undefined}><input data-layout-id={layoutEditingBuild ? "islamiccalendar-input-80daa3b8" : undefined} type="checkbox" checked={p.mondayThursday} onChange={e=>save({mondayThursday:e.target.checked})}/>Optional Monday/Thursday fasting reminders</label>
  <label data-layout-id={layoutEditingBuild ? "islamiccalendar-label-f874ccec" : undefined}><input data-layout-id={layoutEditingBuild ? "islamiccalendar-input-52d74f76" : undefined} type="checkbox" checked={p.notifications} onChange={e=>void notifications(e.target.checked).catch(()=>setError(true))}/>Enable event notifications</label>
  <CalendarSection title="Event Reminders"><p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-dfbf7a9f" : undefined} className="calendar-muted">Notifications are sent while J.E.Q.Q.I. is open.</p>
   <label data-layout-id={layoutEditingBuild ? "islamiccalendar-label-d6e8c811" : undefined}>Event<select data-layout-id={layoutEditingBuild ? "islamiccalendar-select-10a8e1d1" : undefined} aria-label="Reminder event" value={reminderEvent} onChange={e=>setReminderEvent(e.target.value)}>{reminderIds.map(id=><option key={id} value={id}>{EVENT_NAMES[id as keyof typeof EVENT_NAMES]}</option>)}</select></label>
   <fieldset data-layout-id={layoutEditingBuild ? "islamiccalendar-fieldset-f08dc0e8" : undefined} key={reminderEvent}><legend data-layout-id={layoutEditingBuild ? "islamiccalendar-legend-669cc419" : undefined}>{EVENT_NAMES[reminderEvent as keyof typeof EVENT_NAMES]}</legend>{([7,3,1,0] as const).map(before=><label data-layout-id={layoutEditingBuild ? "islamiccalendar-label-9b44704b" : undefined} key={before}><input data-layout-id={layoutEditingBuild ? "islamiccalendar-input-2a473572" : undefined} type="checkbox" disabled={!p.notifications} checked={p.reminders.some(r=>r.event===reminderEvent&&r.before===before)} onChange={e=>{const saved=loadIslamicCalendar();save({reminders:e.target.checked?[...saved.reminders,{event:reminderEvent,before}]:saved.reminders.filter(r=>r.event!==reminderEvent||r.before!==before)});}}/>{({7:"One week before",3:"Three days before",1:"One day before",0:"On the date"})[before]}</label>)}</fieldset>
  </CalendarSection>{error&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-025017b2" : undefined} role="alert">Notifications could not be enabled. Check system notification permission.</p>}
 </div>;
}
function IslamicEventCard({event,p,dates=true}:{event:IslamicEvent;p:IslamicCalendarPreferences;dates?:boolean}) {
 return <article data-layout-instance={layoutEditingBuild ? event.key : undefined} data-layout-id={layoutEditingBuild ? "islamiccalendar-article-bbf4652c" : undefined} className="islamic-event-card" data-islamic-event={event.id} data-event-tone={eventMarker([event])??undefined}>
  <h3 data-layout-id={layoutEditingBuild ? "islamiccalendar-h3-2587cf8c" : undefined}>{event.name}<span data-layout-id={layoutEditingBuild ? "islamiccalendar-span-9ca018bb" : undefined} lang="ar" dir="rtl">{event.arabic}</span></h3>
  {dates&&<CalendarDates date={event.date} p={p}/>}
  {event.sunsetDate!==null&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-eef2e10e" : undefined}>Begins at sunset on {formatCalendarDate(event.sunsetDate)}.</p>}
  <details data-layout-id={layoutEditingBuild ? "islamiccalendar-details-e69f4b31" : undefined} className="islamic-event-details"><summary data-layout-id={layoutEditingBuild ? "islamiccalendar-summary-34954cc7" : undefined}>Event details</summary>
   {event.fasting==="prohibited"&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-284dbc2a" : undefined}>Voluntary fasting is not recommended on Eid or the Days of Tashreeq.</p>}
   {event.fasting==="ramadan"&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-b9126c8a" : undefined}>Ramadan fasting applies; this is not a voluntary White Days fast.</p>}
   {event.fasting==="voluntary"&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-e35ecdf9" : undefined}>Recommended voluntary fasting day, where applicable.</p>}
   {event.id==="arafah"&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-b2969a15" : undefined}>Fasting is recommended for non-pilgrims. Hajj dates require confirmation by the relevant authority.</p>}
   {event.id==="ramadan-odd-night"&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-43e05d3a" : undefined}>Laylat al-Qadr is not assigned to a guaranteed date.</p>}
   {event.hajjProjection!==null&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-4f9e7923" : undefined}>Hajj (Umm al-Qura projection): {formatCalendarDate(event.hajjProjection)}.{event.hajjProjection!==event.date&&" This differs from the selected local calculation."} Subject to official confirmation.</p>}
   <p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-aeec4e8c" : undefined}>Calendar: {METHOD_NAMES[p.method]}</p><a data-layout-id={layoutEditingBuild ? "islamiccalendar-a-5bbd841d" : undefined} href={event.source} target="_blank" rel="noreferrer">Read more</a>
  </details>
 </article>;
}
export function IslamicDay({date}:{date:string}) {
 const p=useIslamicCalendar(),h=hijriDate(date,p),events=useMemo(()=>eventsOn(date,p),[date,p]);
 const shawwal=events.find(e=>e.id==="shawwal-six");
 const toggleShawwal=()=>{const saved=loadIslamicCalendar(),days=saved.shawwal[String(h.year)]??[],next=days.includes(h.day)?days.filter(d=>d!==h.day):[...days,h.day];saveIslamicCalendar({...saved,shawwal:{...saved.shawwal,[h.year]:next}});};
 return <section data-layout-id={layoutEditingBuild ? "islamiccalendar-section-c803d4ca" : undefined} className="islamic-day" aria-label="Islamic Events">
  <h3 data-layout-id={layoutEditingBuild ? "islamiccalendar-h3-e8d7404d" : undefined}>Islamic Events</h3>{p.show&&events.length>0&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-f06e17de" : undefined} className="calendar-muted">Projected dates &mdash; subject to moon sighting.</p>}
  {p.show&&events.map(event=><IslamicEventCard key={event.key} event={event} p={p} dates={false}/>)}
  {(!p.show||events.length===0)&&<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-3eb05ad0" : undefined} className="calendar-muted">{p.show?"No Islamic events on this date.":"Islamic events are hidden."}</p>}
  {p.show&&shawwal&&<div data-layout-id={layoutEditingBuild ? "islamiccalendar-div-09ba907e" : undefined} className="shawwal-selection"><p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-8c044951" : undefined}>Choose any six days of Shawwal; these are not six fixed dates.</p><button data-layout-id={layoutEditingBuild ? "islamiccalendar-button-d9342a6c" : undefined} type="button" aria-pressed={shawwal.selected} disabled={!shawwal.selected&&(p.shawwal[String(h.year)]??[]).length>=6} onClick={toggleShawwal}>{shawwal.selected?"Selected for Shawwal fasting":"Select for Shawwal fasting"} ({(p.shawwal[String(h.year)]??[]).length}/6)</button></div>}
 </section>;
}
export function UpcomingIslamicDates({today}:{today:string}) {
 const p=useIslamicCalendar(),events=useMemo(()=>upcomingIslamicDates(today,p).filter(e=>!["ramadan","dhul-first-ten","hajj","ramadan-last-ten"].includes(e.id)).slice(0,6),[today,p]);
 return <CalendarSection title="Upcoming Islamic Dates" className="islamic-upcoming">
  <p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-9964947a" : undefined} className="calendar-muted">Projected Gregorian dates &mdash; subject to moon sighting.</p>
  {p.show?events.map(event=><IslamicEventCard key={event.key} event={event} p={p}/>):<p data-layout-id={layoutEditingBuild ? "islamiccalendar-p-a47170e3" : undefined}>Islamic events are hidden.</p>}
 </CalendarSection>;
}

 // TODO: human review of specification-provided labels and Latin calendar/notification guidance.
 // TODO: human review of specification-provided event names/status and Latin fasting/source explanations.
 // TODO: human review of specification-provided upcoming label and Latin countdown qualifier.
