import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { createPortal } from "react-dom";
import { afterEach,beforeEach,expect,test,vi } from "vitest";
import { CalendarWidget,HeaderCalendar } from "../src/frontend/components/CalendarWidget.tsx";
import { CALENDAR_KEY,calendarDefaults,calendarMonth,calendarToday,formatCalendarDate,loadCalendar,moveCalendarMonth,putCalendarNote,saveCalendar,upcomingNotes,validateCalendar } from "../src/frontend/utils/calendar-notes.ts";
import { createFullBackup,restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import {formatHijriDate,calendarPreferences} from "../src/frontend/utils/islamic-calendar.ts";
import {loadIslamicCalendar,saveIslamicCalendar,hijriMonthRange} from "../src/frontend/utils/islamic-calendar.ts";
import {CalendarSection} from "../src/frontend/components/CalendarSection.tsx";
import { readFileSync } from "node:fs";
import { CheckInControl } from "../src/frontend/components/CheckInControl.tsx";
import { productivity,T0 } from "./fixtures.ts";
let r:ReactTestRenderer;
vi.mock("react-dom",()=>({createPortal:vi.fn((element:React.ReactNode)=>element)}));
beforeEach(()=>{Object.defineProperty(globalThis,"window",{configurable:true,value:new EventTarget()});Object.defineProperty(globalThis,"document",{configurable:true,value:{activeElement:null,body:{}}});});
afterEach(()=>act(()=>r?.unmount()));
const button=(label:string)=>r.root.findAllByType("button").find(node=>node.props["aria-label"]===label||node.props.children===label)!;
const expand=()=>act(()=>button("Open monthly calendar").props.onClick());
test("one dialog keeps selected-day details beside the grid and shows shared dual dates",()=>{
 act(()=>{r=create(<CalendarWidget today="2026-10-19" weekStart={1}/>);});expand();
 expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(1);
 const selected=()=>r.root.findByProps({"aria-label":"Selected Day"});
 expect(selected().findByType("time").findByType("span").children.join("")).toContain("Monday, October 19, 2026");
 expect(selected().findByType("small").children).toEqual(["8 Jumada al-Ula 1448 AH"]);
 act(()=>r.root.findByProps({"data-date":"2026-10-24"}).props.onClick());
 expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(1);expect(r.root.findAllByProps({className:"calendar-grid"})).toHaveLength(1);
 expect(selected().findByType("small").children).toEqual(["13 Jumada al-Ula 1448 AH"]);
});
test("month navigation recalculates the Hijri range and an adjustment never moves notes",()=>{
 saveCalendar({version:1,notes:[{id:"stable",date:"2026-10-19",text:"Original note"}]});const original=loadCalendar();
 act(()=>{r=create(<CalendarWidget today="2026-10-19" weekStart={1}/>);});expand();
 const heading=()=>r.root.findByProps({className:"calendar-month-hijri"}).children;
 expect(heading()).toEqual([hijriMonthRange("2026-10",calendarPreferences())]);
 act(()=>button("Previous month").props.onClick());expect(heading()).toEqual([hijriMonthRange("2026-09",calendarPreferences())]);
 act(()=>button("Today").props.onClick());
 act(()=>r.root.findByProps({"aria-label":"Date Adjustments"}).props.onChange({target:{valueAsNumber:2}}));
 expect(heading()).toEqual([hijriMonthRange("2026-10",loadIslamicCalendar())]);expect(loadCalendar()).toEqual(original);
 const backup=createFullBackup();act(()=>r.unmount());localStorage.clear();restoreFullBackup(JSON.stringify(backup));
 act(()=>{r=create(<CalendarWidget today="2026-10-19" weekStart={1}/>);});expand();
 expect(loadIslamicCalendar().adjustment).toBe(2);expect(loadCalendar()).toEqual(original);
 expect(r.root.findByProps({"aria-label":"Selected Day"}).findByType("small").children).toEqual(["10 Jumada al-Ula 1448 AH"]);
});
test("calendar settings expose readable methods and compact timing controls without changing saved rules",()=>{
 const p={...calendarPreferences(),notifications:true,reminders:[{event:"muharram-start",before:7 as const},{event:"eid-fitr",before:3 as const}]};saveIslamicCalendar(p);
 act(()=>{r=create(<CalendarWidget today="2026-10-19" weekStart={1}/>);});expand();
 const methods=r.root.findByProps({"aria-label":"Calendar Source"}).findAllByType("option");expect(methods.map(n=>n.children.join(""))).toEqual(["Umm al-Qura","Tabular (civil)","Tabular (astronomical epoch)"]);
 expect(r.root.findAllByType("fieldset")).toHaveLength(1);
 const sections=r.root.findAllByType(CalendarSection);expect(sections.map(n=>n.props.title)).toEqual(expect.arrayContaining(["Upcoming Islamic Dates","Islamic Calendar","Upcoming Reminders"]));
 expect(loadIslamicCalendar()).toEqual(p);
});
test("month grids respect the existing week preference, leap days and year boundaries",()=>{
 expect(calendarMonth("2026-10",1)).toHaveLength(42);expect(calendarMonth("2026-10",1)[0]).toBe("2026-09-28");expect(calendarMonth("2026-10",0)[0]).toBe("2026-09-27");
 expect(calendarMonth("2024-02",1)).toContain("2024-02-29");expect(moveCalendarMonth("2026-12",1)).toBe("2027-01");expect(moveCalendarMonth("2026-01",-1)).toBe("2025-12");
 expect(()=>calendarMonth("2026-13",1)).toThrow();
});
test("today follows the selected prayer timezone and Hijri uses the specified Umm al-Qura calendar",()=>{
 expect(calendarToday("America/New_York",Date.parse("2026-10-16T03:59:59Z"))).toBe("2026-10-15");expect(calendarToday("America/New_York",Date.parse("2026-10-16T04:00:00Z"))).toBe("2026-10-16");
 expect(formatCalendarDate("2017-10-14","islamic-umalqura")).toContain("Muharram");expect(formatCalendarDate("2017-10-14","islamic-umalqura")).toContain("1439");
 expect(formatCalendarDate("2017-10-14","islamic-umalqura")).toContain("24");
});
test("today rolls over at the next minute boundary rather than one minute after mounting",()=>{
 vi.setSystemTime(Date.parse("2026-11-01T03:59:59Z"));act(()=>{r=create(<HeaderCalendar weekStart={1}/>);});
 expect(r.root.findByType("time").props.dateTime).toBe("2026-10-31");expand();
 act(()=>vi.advanceTimersByTime(1000));expect(r.root.findByProps({"aria-current":"date"}).props["data-date"]).toBe("2026-11-01");
 expect(r.root.findByProps({className:"calendar-month-heading"}).findByType("strong").children).toEqual(["November 2026"]);
});
test("a malformed calendar backup cannot partially overwrite any saved data",()=>{
 saveCalendar(putCalendarNote(calendarDefaults(),{id:"saved",date:"2026-10-01",text:"Saved",kind:"personal"}));const before=createFullBackup();
 const invalid={...before,localStorage:{...before.localStorage,[CALENDAR_KEY]:JSON.stringify({version:1,notes:[{id:"bad",date:"2026-02-30",text:"Invalid date",kind:"personal"}]})}};
 expect(()=>restoreFullBackup(JSON.stringify(invalid))).toThrow();expect(createFullBackup()).toEqual(before);
});
test("notes persist without types, preserve multiple dates and restore from backups",()=>{
 let book=calendarDefaults();for(const note of [{id:"past",date:"2026-09-30",kind:"personal",text:"Past"},{id:"personal",date:"2026-10-01",kind:"personal",text:"Personal"},{id:"islamic",date:"2026-10-01",kind:"islamic",text:"Islamic"}] as const)book=putCalendarNote(book,note);
 saveCalendar(book);const canonical={version:1,notes:book.notes.map(({id,date,text})=>({id,date,text}))};expect(loadCalendar()).toEqual(canonical);expect(upcomingNotes(loadCalendar(),"2026-10-01").map(note=>note.id)).toEqual(["islamic","personal"]);expect(localStorage.getItem(CALENDAR_KEY)).not.toContain('"kind"');
 const backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));expect(loadCalendar()).toEqual(canonical);
 expect(()=>validateCalendar({version:1,notes:[{id:"bad",date:"2026-02-30",text:"x",kind:"personal"}]})).toThrow();
 expect(()=>validateCalendar({version:1,notes:[{id:"bad",date:"2026-10-01",text:"  ",kind:"public"}]})).toThrow();
});
test("clicking a day saves a reminder, marks the day, and supports editing and removal after remount",()=>{
 const mount=()=>{act(()=>{r=create(<CalendarWidget today="2026-10-01" weekStart={1}/>);});expand();};mount();
 act(()=>r.root.findByProps({"data-date":"2026-10-15"}).props.onClick());
 expect(createPortal).toHaveBeenCalledWith(expect.anything(),document.body);
 act(()=>r.root.findByProps({"aria-label":"Reminder note"}).props.onChange({currentTarget:{value:"Read with family"}}));act(()=>r.root.findByProps({className:"calendar-note-form"}).props.onSubmit({preventDefault(){}}));
 expect(r.root.findByProps({className:"calendar-note-form"}).findAllByType("select")).toHaveLength(0);expect(loadCalendar().notes[0]).toMatchObject({date:"2026-10-15",text:"Read with family"});expect(loadCalendar().notes[0]).not.toHaveProperty("kind");
 act(()=>button("Close").props.onClick());act(()=>r.unmount());mount();expect(r.root.findByProps({"data-date":"2026-10-15"}).props["data-reminders"]).toBe(1);
 act(()=>r.root.findByProps({"data-date":"2026-10-15"}).props.onClick());act(()=>button("Edit reminder: Read with family").props.onClick());
 act(()=>r.root.findByProps({"aria-label":"Reminder note"}).props.onChange({currentTarget:{value:"Read together"}}));act(()=>r.root.findByProps({className:"calendar-note-form"}).props.onSubmit({preventDefault(){}}));expect(loadCalendar().notes).toHaveLength(1);expect(loadCalendar().notes[0].text).toBe("Read together");
 act(()=>button("Edit reminder: Read together").props.onClick());act(()=>button("Delete reminder").props.onClick());expect(loadCalendar().notes).toHaveLength(0);expect(r.root.findByProps({"data-date":"2026-10-15"}).props["data-reminders"]).toBe(0);
});
test("header owns both utility tiles and account controls while Focus belongs above the active task",()=>{
 const source=readFileSync("src/frontend/index.tsx","utf8"),header=source.slice(source.indexOf('<div className="main-header'),source.indexOf('<NotificationLane>'));
 expect(header.indexOf("<AccountControl")).toBeLessThan(header.indexOf("<SettingsLink"));expect(header.indexOf("<HelpText")).toBeLessThan(header.indexOf("<CheckInControl"));
 expect(header).toContain("<HeaderCalendar");expect(source.match(/<HeaderCalendar/g)).toHaveLength(1);expect(source).not.toContain("utility={showHeader?");expect(header).not.toContain('className="main-focus-control"');expect(source.indexOf('className="main-focus-control"')).toBeGreaterThan(source.indexOf('className="main-layout"'));
 expect(readFileSync("src/frontend/components/ProductivityHub.tsx","utf8")).not.toContain("{utility}");
 const css=readFileSync("src/frontend/components/header-utilities.css","utf8");expect(css).toContain("grid-template-rows:auto minmax(0,1fr) auto");expect(css).toContain(".header-settings svg");expect(css).toContain("flex: none");
});
test("base date tile is small and the month grid opens only on demand with today selected",()=>{
 act(()=>{r=create(<CalendarWidget today="2026-10-15" weekStart={1}/>);});
 expect(r.root.findAllByProps({className:"calendar-grid"})).toHaveLength(0);expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(0);
 expect(r.root.findByType("time").props.dateTime).toBe("2026-10-15");expect(JSON.stringify(r.toJSON())).toContain(formatHijriDate("2026-10-15",calendarPreferences()));
 expand();expect(r.root.findAll(node=>node.type==="button"&&node.props["data-date"])).toHaveLength(42);
 expect(r.root.findByProps({"aria-current":"date"}).props["aria-pressed"]).toBe(true);
 act(()=>button("Next month").props.onClick());act(()=>button("Today").props.onClick());expect(r.root.findByProps({"aria-current":"date"}).props["aria-pressed"]).toBe(true);
 act(()=>button("Close").props.onClick());expect(r.root.findAllByProps({className:"calendar-grid"})).toHaveLength(0);
});
test("legacy typed notes load and survive backup restoration as untyped notes without rewriting other data",()=>{
 const legacy={version:1,notes:[{id:"old",date:"2026-10-15",text:"Existing reminder",kind:"islamic"}]};localStorage.setItem(CALENDAR_KEY,JSON.stringify(legacy));
 const backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));expect(loadCalendar()).toEqual({version:1,notes:[{id:"old",date:"2026-10-15",text:"Existing reminder"}]});
});
test("streak tile contains the fire action and separate current and longest counts",()=>{
 act(()=>{r=create(<CheckInControl store={productivity({checkInDates:["2026-09-30","2026-10-01"]})} setStore={()=>{}} now={T0}/>);});
 expect(r.root.findByProps({"aria-label":"Check-in streak"})).toBeDefined();expect(button("Today Logged").findByType("span").children).toEqual(["🔥"]);
 expect(r.root.findByProps({className:"streak-current"}).children.join("")).toBe("Current: 2 days");expect(r.root.findByProps({className:"streak-longest"}).children.join("")).toBe("Longest: 2");
});
test("CSS contains bounded theme-aware tiles and a viewport-bounded month panel at both responsive breakpoints",()=>{
 const css=readFileSync("src/frontend/components/header-utilities.css","utf8");
 expect(css).toContain("--utility-tile-size:7rem");expect(css).toContain("grid-template-columns:repeat(2,var(--utility-tile-size))");expect(css).toContain("@media(min-width:960px)");expect(css).toContain("@media(max-width:599px)");
 expect(readFileSync("src/frontend/components/islamic-calendar.css","utf8")).toContain("inline-size:min(44rem,calc(100dvw - 2rem))");expect(css).toContain("var(--dialog-panel");expect(css).not.toContain("@container calendar-widget");
 expect(readFileSync("src/frontend/components/islamic-calendar.css","utf8")).toContain(".calendar-marker { line-height:.3rem; color:inherit; }");
});
test("upcoming notes remain available in the month panel without enlarging the default tile",()=>{
 saveCalendar({version:1,notes:[{id:"future",date:"2026-11-15",text:"Existing upcoming note"}]});
 act(()=>{r=create(<CalendarWidget today="2026-10-15" weekStart={1}/>);});expect(r.root.findAllByProps({className:"calendar-section calendar-upcoming"})).toHaveLength(0);expand();
 const upcoming=r.root.findByProps({className:"calendar-section calendar-upcoming"});expect(upcoming.type).toBe("details");expect(upcoming.props.open).toBeUndefined();
 act(()=>upcoming.findByType("button").props.onClick());expect(JSON.stringify(r.toJSON())).toContain("November 15, 2026");expect(button("Edit reminder: Existing upcoming note")).toBeDefined();
 expect(r.root.findByProps({"data-date":"2026-11-15"}).props["aria-pressed"]).toBe(true);
});
