import {expect,test} from "vitest";
import {CALENDAR_METHODS,calendarPreferences,eventsOn,eventMarker,hijriDate,shiftCivil} from "../src/frontend/utils/islamic-calendar.ts";
import {calendarColors} from "../src/frontend/utils/calendar-colors.ts";
import {PRESETS,contrast} from "../src/frontend/utils/personalization.ts";
const defaults=calendarPreferences();
test.each(CALENDAR_METHODS)("%s generic periods color boundaries only, without dropping their detail records",method=>{
 for(const adjustment of [-2,0,2])for(let i=0;i<740;i++){
  const p={...defaults,method,adjustment},date=shiftCivil("2025-01-01",i),h=hijriDate(date,p),next=hijriDate(shiftCivil(date,1),p),events=eventsOn(date,p);
  const generic=events.filter(e=>["ramadan","ramadan-start","ramadan-end","sacred-start","sacred-month"].includes(e.id));
  expect(eventMarker(generic)).toBe(generic.length&&(h.day===1||next.month!==h.month)?"boundary":null);
  h.month===9&&expect(events.some(e=>e.id==="ramadan")).toBe(true);
 }
});
test("individual fasting, Eids and Tashreeq win over generic periods while all events survive",()=>{
 expect(eventMarker(eventsOn("2026-02-22",defaults))).toBeNull();
 for(const date of ["2026-10-24","2026-10-25","2026-10-26"])expect(eventMarker(eventsOn(date,defaults))).toBe("fasting");
 for(const date of ["2026-03-20","2026-05-27"])expect(eventMarker(eventsOn(date,defaults))).toBe("major");
 const restricted=eventsOn("2026-05-30",defaults);expect(restricted.some(e=>e.id==="white-days"&&e.fasting==="prohibited")).toBe(true);expect(eventMarker(restricted)).toBe("significant");
 expect(eventMarker(eventsOn("2026-05-26",defaults))).toBe("fasting");
 expect(eventMarker(eventsOn("2026-03-21",defaults))).toBeNull();
 expect(eventMarker(eventsOn("2026-03-21",{...defaults,shawwal:{1447:[2]}}))).toBe("fasting");
 const overlapping=eventsOn("2026-05-27",defaults),before=JSON.stringify(overlapping);eventMarker(overlapping);expect(JSON.stringify(overlapping)).toBe(before);expect(overlapping.length).toBeGreaterThan(1);
});
test("period starts/end and individual last-ten odd nights retain their separate significance",()=>{
 expect(eventMarker(eventsOn("2026-02-18",defaults))).toBe("boundary");
 expect(eventMarker(eventsOn("2026-03-19",defaults))).toBe("boundary");
 expect(eventMarker(eventsOn("2026-03-10",defaults))).toBe("boundary");
 expect(eventMarker(eventsOn("2026-03-11",defaults))).toBeNull();
 expect(eventMarker(eventsOn("2026-03-12",defaults))).toBe("informational");
});
test("semantic fills provide legible foregrounds for presets and arbitrary custom panels",()=>{
 for(const panel of ["#ffffff","#000000","#777777","#8f91a4",...Object.values(PRESETS).map(p=>p.panel)]){
  for(const role of Object.values(calendarColors(panel,"#99aabb","#c8aa55","#77cc88"))){expect(contrast(role.fill,role.text)).toBeGreaterThanOrEqual(4.5);expect(role.fill).not.toBe(panel);}
 }
});
