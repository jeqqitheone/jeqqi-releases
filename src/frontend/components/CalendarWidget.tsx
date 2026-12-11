import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { memo,useEffect,useMemo,useState } from "react";
import { createPortal } from "react-dom";
import { calendarMonth,calendarToday,formatCalendarDate,loadCalendar,moveCalendarMonth,putCalendarNote,removeCalendarNote,saveCalendar,upcomingNotes,type CalendarNote } from "../utils/calendar-notes.ts";
import type { WeekStart } from "../utils/calendar.ts";
import { usePrayerSettings } from "../hooks/usePrayerSettings.ts";
import { WorkspaceOverlay } from "./WorkspaceOverlay.tsx";
import "./header-utilities.css";
import {CalendarDates,IslamicCalendarSettings,IslamicDay,UpcomingIslamicDates} from "./IslamicCalendar.tsx";
import {useIslamicCalendar,useIslamicNotifications} from "../hooks/useIslamicCalendar.ts";
import {eventsOn,hijriDate,formatHijriDate,hijriMonthRange,METHOD_NAMES,eventMarker,upcomingIslamicDates} from "../utils/islamic-calendar.ts";

import {CalendarSection} from "./CalendarSection.tsx";
function useCalendarNotes() {
 const [book,setBook]=useState(loadCalendar);
 useEffect(()=>{const refresh=()=>setBook(loadCalendar());window.addEventListener?.("jeqqi-calendar",refresh);window.addEventListener?.("storage",refresh);return()=>{window.removeEventListener?.("jeqqi-calendar",refresh);window.removeEventListener?.("storage",refresh);};},[]);
 return book;
}
function DayNotes({date}:{date:string}) {
 const p=useIslamicCalendar(),book=useCalendarNotes(),fresh=():CalendarNote=>({id:crypto.randomUUID(),date,text:""}),[draft,setDraft]=useState(fresh);
 return <section data-layout-id={layoutEditingBuild ? "calendarwidget-section-1458a6a2" : undefined} className="calendar-selected-day" aria-label="Selected Day">
  <h3 data-layout-id={layoutEditingBuild ? "calendarwidget-h3-80e23f48" : undefined}>Selected Day</h3><CalendarDates date={date} p={p} weekday/>
  <IslamicDay date={date}/>
  <ul className="calendar-day-notes" data-layout-id={layoutEditingBuild ? "day-notes-calendar-day-not-97d6c8" : undefined}>{book.notes.filter(note=>note.date===date).map(note=><li data-layout-id={layoutEditingBuild ? "calendarwidget-li-117db3ac" : undefined} data-layout-instance={layoutEditingBuild ? note.id : undefined} key={note.id}><button data-layout-id={layoutEditingBuild ? "calendarwidget-button-fbf3e01a" : undefined} type="button" aria-label={`Edit reminder: ${note.text}`} aria-pressed={note.id===draft.id} onClick={()=>setDraft(note)}>{note.text}</button></li>)}</ul>
  <form data-layout-id={layoutEditingBuild ? "day-notes-calendar-note-fo-400fe2" : undefined} className="calendar-note-form" onSubmit={event=>{event.preventDefault();saveCalendar(putCalendarNote(loadCalendar(),draft));setDraft(fresh());}}>
   <label data-layout-id={layoutEditingBuild ? "calendarwidget-label-93d8fd8f" : undefined}>Reminder / Note<textarea data-layout-id={layoutEditingBuild ? "calendarwidget-textarea-2bfb9812" : undefined} aria-label="Reminder note" rows={3} maxLength={1000} required value={draft.text} onChange={event=>setDraft({...draft,text:event.currentTarget.value})}/></label>
   <div data-layout-id={layoutEditingBuild ? "calendarwidget-div-e46a3f89" : undefined} className="calendar-note-actions"><button data-layout-id={layoutEditingBuild ? "calendarwidget-button-236fa2d1" : undefined} type="submit" disabled={draft.text.trim().length===0}>Save reminder</button><button data-layout-id={layoutEditingBuild ? "calendarwidget-button-367f86ae" : undefined} type="button" disabled={!book.notes.some(note=>note.id===draft.id)} onClick={()=>{saveCalendar(removeCalendarNote(loadCalendar(),draft.id));setDraft(fresh());}}>Delete reminder</button><button data-layout-id={layoutEditingBuild ? "calendarwidget-button-996bc306" : undefined} type="button" onClick={()=>setDraft(fresh())}>New reminder</button></div>
  </form>
 </section>;
}
export const CalendarWidget=memo(function CalendarWidget({today,weekStart,notificationError=null}:{today:string;weekStart:WeekStart;notificationError?:string|null}) {
 const book=useCalendarNotes(),[expanded,setExpanded]=useState(false),[browseMonth,setMonth]=useState<string|null>(null),[selected,setSelected]=useState<string|null>(today);
 const month=browseMonth??today.slice(0,7),days=calendarMonth(month,weekStart),upcoming=upcomingNotes(book,today);
 const islamic=useIslamicCalendar(),eventDays=useMemo(()=>new Map(days.map(date=>[date,eventsOn(date,islamic)])),[month,weekStart,islamic]);
 const approaching=useMemo(()=>islamic.show&&upcomingIslamicDates(today,islamic,8).some(e=>["ramadan-start","eid-fitr","eid-adha","arafah","ashura"].includes(e.id)),[today,islamic]);
 const navigation=<div data-layout-id={layoutEditingBuild ? "calendarwidget-div-f60e11a1" : undefined} className="calendar-navigation">
  <div className="calendar-month-heading" data-layout-id={layoutEditingBuild ? "calendar-widget-calendar-month-h-7474de" : undefined}><button data-layout-id={layoutEditingBuild ? "calendarwidget-button-986628db" : undefined} type="button" aria-label="Previous month" onClick={()=>setMonth(moveCalendarMonth(month,-1))}>‹</button><div data-layout-id={layoutEditingBuild ? "calendarwidget-div-c49f5391" : undefined} className="calendar-month-labels"><strong data-layout-id={layoutEditingBuild ? "calendarwidget-strong-f93a17b4" : undefined}>{formatCalendarDate(`${month}-01`,"gregory",{month:"long",year:"numeric"})}</strong><span data-layout-id={layoutEditingBuild ? "calendarwidget-span-f2890406" : undefined} className="calendar-month-hijri">{hijriMonthRange(month,islamic)}</span></div><button data-layout-id={layoutEditingBuild ? "calendarwidget-button-75af0024" : undefined} type="button" aria-label="Next month" onClick={()=>setMonth(moveCalendarMonth(month,1))}>›</button><button data-layout-id={layoutEditingBuild ? "calendarwidget-button-d34477c9" : undefined} type="button" onClick={()=>{setMonth(null);setSelected(today);}}>Today</button></div>
 </div>;
 return <section className="calendar-widget" aria-label="Calendar and reminders" data-islamic-upcoming={approaching} data-layout-id={layoutEditingBuild ? "calendar-widget-calendar-and-rem-6390e2" : undefined}>
  <button className="calendar-expand" type="button" aria-label="Open monthly calendar" aria-expanded={expanded} aria-haspopup="dialog" onClick={()=>{setMonth(null);setExpanded(true);}} data-layout-id={layoutEditingBuild ? "calendar-widget-open-monthly-cal-1b2cfb" : undefined}>↗</button>
  <time className="calendar-date-tile" dateTime={today} aria-label={formatCalendarDate(today)} data-layout-id={layoutEditingBuild ? "calendar-widget-calendar-date-ti-a62c0f" : undefined}><span data-layout-id={layoutEditingBuild ? "calendarwidget-span-08cd2e17" : undefined} className="calendar-tile-month">{formatCalendarDate(today,"gregory",{month:"short",year:"numeric"})}</span><strong data-layout-id={layoutEditingBuild ? "calendarwidget-strong-cfbf4805" : undefined}>{Number(today.slice(8))}</strong><span data-layout-id={layoutEditingBuild ? "calendarwidget-span-bb0c7613" : undefined} className="calendar-tile-weekday">{formatCalendarDate(today,"gregory",{weekday:"long"})}</span></time>
  <span className="calendar-hijri" title={`Calendar: ${METHOD_NAMES[islamic.method]}`} data-layout-id={layoutEditingBuild ? "calendar-widget-calendar-hijri-fc4511" : undefined}>{formatHijriDate(today,islamic)}</span>
  {expanded&&createPortal(<div className="calendar-month-overlay" onPointerDown={event=>event.target===event.currentTarget.querySelector('.workspace-overlay')&&setExpanded(false)} data-layout-id={layoutEditingBuild ? "calendar-widget-calendar-month-o-81be80" : undefined}><WorkspaceOverlay layoutId={layoutEditingBuild ? "calendar-widget-workspace-overla-8c22f5" : undefined} title="Calendar and reminders" onClose={()=>setExpanded(false)} headerContent={navigation}>
   <div className="calendar-month" data-layout-id={layoutEditingBuild ? "calendar-widget-calendar-month-c35b5c" : undefined}>
    <div className="calendar-grid" role="group" aria-label={formatCalendarDate(`${month}-01`,"gregory",{month:"long",year:"numeric"})} data-layout-id={layoutEditingBuild ? "calendar-widget-calendar-grid-15af5a" : undefined}>
     {Array.from({length:7},(_,i)=>(weekStart+i)%7).map(day=><abbr data-layout-context={layoutEditingBuild ? day : undefined} data-layout-id={layoutEditingBuild ? "calendarwidget-abbr-a79379c2" : undefined} key={day} title={["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][day]}>{["Su","Mo","Tu","We","Th","Fr","Sa"][day]}</abbr>)}
     {days.map(date=>{const notes=book.notes.filter(note=>note.date===date),events=islamic.show?eventDays.get(date)!:[],hijri=hijriDate(date,islamic),marker=eventMarker(events),label=`${formatCalendarDate(date)}; ${formatHijriDate(date,islamic)}${events.length?`; ${events.map(e=>e.name).join(", ")}`:""}${notes.length?`; reminders: ${notes.length}`:""}`;return <button type="button" key={date} data-layout-instance={layoutEditingBuild ? date : undefined} data-date={date} data-islamic-tone={marker??undefined} data-reminders={notes.length} data-outside={date.slice(0,7)!==month} aria-current={date===today?"date":undefined} aria-pressed={date===selected} aria-label={label} title={label} onClick={()=>setSelected(date)} data-layout-id={layoutEditingBuild ? "calendar-widget-button-b4dcea" : undefined}><span data-layout-id={layoutEditingBuild ? "calendarwidget-span-4ccf3d61" : undefined}>{Number(date.slice(8))}</span><span data-layout-id={layoutEditingBuild ? "calendarwidget-span-5891ffd2" : undefined} className="calendar-cell-hijri">{hijri.day}/{hijri.month}</span><span data-layout-id={layoutEditingBuild ? "calendarwidget-span-aac2067d" : undefined} className="calendar-indicators" aria-hidden="true"><span data-layout-id={layoutEditingBuild ? "calendarwidget-span-60ce089d" : undefined} className="calendar-marker">{notes.length>0?"\u2022":""}</span></span></button>;})}
    </div>
   </div>
   <CalendarSection title="Calendar Colors"><ul data-layout-id={layoutEditingBuild ? "calendarwidget-ul-8f2c4085" : undefined} className="calendar-legend"><li data-layout-id={layoutEditingBuild ? "calendarwidget-li-1c045f4c" : undefined}><i data-layout-id={layoutEditingBuild ? "calendarwidget-i-19f29a17" : undefined} data-color-swatch="fasting" aria-hidden="true"/>Fasting</li><li data-layout-id={layoutEditingBuild ? "calendarwidget-li-ff18dcc8" : undefined}><i data-layout-id={layoutEditingBuild ? "calendarwidget-i-b56a74f6" : undefined} data-color-swatch="major" aria-hidden="true"/>Major event</li><li data-layout-id={layoutEditingBuild ? "calendarwidget-li-9e247ddd" : undefined}><i data-layout-id={layoutEditingBuild ? "calendarwidget-i-d647b6f7" : undefined} data-color-swatch="boundary" aria-hidden="true"/>Period boundary</li><li data-layout-id={layoutEditingBuild ? "calendarwidget-li-b3e4c5af" : undefined}><i data-layout-id={layoutEditingBuild ? "calendarwidget-i-ea19300e" : undefined} data-color-swatch="informational" aria-hidden="true"/>Other Islamic date</li><li data-layout-id={layoutEditingBuild ? "calendarwidget-li-2dc76b01" : undefined}><b data-layout-id={layoutEditingBuild ? "calendarwidget-b-cfe1336e" : undefined} className="calendar-marker" aria-hidden="true">{"\u2022"}</b>Personal reminder</li></ul></CalendarSection>
   <p data-layout-id={layoutEditingBuild ? "calendarwidget-p-c521e005" : undefined} className="calendar-month-hint">Select a day to view or edit a reminder / note.</p>
   {selected!==null&&<DayNotes key={selected} date={selected}/>}
    {/* TODO: human review of specification-provided Islamic calendar labels and Latin notification status. */}
   <UpcomingIslamicDates today={today}/>
   <CalendarSection title="Islamic Calendar"><IslamicCalendarSettings/></CalendarSection>
   {notificationError&&<p data-layout-id={layoutEditingBuild ? "calendarwidget-p-935c70e5" : undefined} role="alert">Reminders could not be sent. Check system notification permission.</p>}
   <CalendarSection title="Upcoming Reminders" className="calendar-upcoming">{upcoming.length?<ul data-layout-id={layoutEditingBuild ? "calendarwidget-ul-8d356a32" : undefined}>{upcoming.map(note=><li data-layout-id={layoutEditingBuild ? "calendarwidget-li-c15efe4b" : undefined} key={note.id} data-layout-instance={layoutEditingBuild ? note.id : undefined}><button data-layout-id={layoutEditingBuild ? "calendarwidget-button-b107348c" : undefined} type="button" onClick={()=>{setMonth(note.date.slice(0,7));setSelected(note.date);}}><CalendarDates date={note.date} p={islamic}/><span data-layout-id={layoutEditingBuild ? "calendarwidget-span-03b00079" : undefined}>{note.text}</span></button></li>)}</ul>:<p data-layout-id={layoutEditingBuild ? "calendarwidget-p-36a0c151" : undefined}>Select a day to add a reminder.</p>}</CalendarSection>
  </WorkspaceOverlay></div>,document.body)}
 </section>;
});
export const HeaderCalendar=memo(function HeaderCalendar({weekStart}:{weekStart:WeekStart}) {
  const settings=usePrayerSettings(),[at,setAt]=useState(Date.now);
  useEffect(()=>{const refresh=()=>setAt(Date.now());let interval:ReturnType<typeof setInterval>|undefined;refresh();const timer=setTimeout(()=>{refresh();interval=setInterval(refresh,60000);},60000-Date.now()%60000);window.addEventListener?.("focus",refresh);return()=>{clearTimeout(timer);clearInterval(interval);window.removeEventListener?.("focus",refresh);};},[settings.timezone]);
  const today=calendarToday(settings.timezone,at),notificationError=useIslamicNotifications(today);
  return <CalendarWidget today={today} weekStart={weekStart} notificationError={notificationError}/>;
});

  // TODO: human review of English personal/Islamic reminder editor copy.
  // TODO: human review of English calendar dates, controls, markers and upcoming-reminder copy.
