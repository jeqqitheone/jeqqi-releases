import {expect,test} from "vitest";
import {CALENDAR_METHODS,calendarPreferences,eventsOn,hijriDate,shiftCivil,formatHijriDate,hijriMonthRange,eventMarker,upcomingIslamicDates,remindersDue} from "../src/frontend/utils/islamic-calendar.ts";
const defaults=calendarPreferences();
test.each(CALENDAR_METHODS)("%s sacred boundaries follow actual month transitions at all adjustments",method=>{
 for(const adjustment of [-2,-1,0,1,2]){
  const p={...defaults,method,adjustment},lengths=new Set<number>();
  for(let i=0;i<740;i++){
   const date=shiftCivil("2025-01-01",i),h=hijriDate(date,p),next=hijriDate(shiftCivil(date,1),p),events=eventsOn(date,p);
   const boundary=events.filter(e=>["sacred-month","sacred-start","muharram-start"].includes(e.id));
   expect(boundary.length).toBe(Number([1,7,11,12].includes(h.month)&&(h.day===1||next.month!==h.month)));
   boundary.forEach(e=>expect(e.name).toBe(`${h.day===1?"Beginning":"End"} of ${formatHijriDate(date,p).split(" ").slice(1,-2).join(" ")}`));
   next.month!==h.month&&lengths.add(h.day);
   h.month===12&&h.day===9&&expect(events.some(e=>e.id==="arafah")).toBe(true);
   h.month===1&&h.day===10&&expect(events.some(e=>e.id==="ashura")).toBe(true);
  }
  expect([...lengths].sort()).toEqual([29,30]);
 }
});
test("dual month headers include overlapping months and both years at a Hijri new year",()=>{
 expect(hijriMonthRange("2026-10",defaults)).toBe("Rabi al-Thani – Jumada al-Ula 1448 AH");
 expect(hijriMonthRange("2026-06",defaults)).toBe("Dhul Hijjah 1447 – Muharram 1448 AH");
 expect(formatHijriDate("2026-10-19",defaults)).toBe("8 Jumada al-Ula 1448 AH");
 expect(hijriMonthRange("2026-10",{...defaults,adjustment:2})).not.toContain("islamic-");
});
test("one semantic event accent retains all distinct events and no generic sacred middle-day marker",()=>{
 expect(eventMarker(eventsOn("2026-12-15",defaults))).toBeNull();
 const eid=eventsOn("2026-05-27",defaults);expect(eid.length).toBeGreaterThan(1);expect(eventMarker(eid)).toBe("major");
 expect(eventMarker(eventsOn("2026-10-24",defaults))).toBe("fasting");
 const upcoming=upcomingIslamicDates("2026-06-15",defaults);
 expect(new Set(upcoming.map(e=>e.key)).size).toBe(upcoming.length);
 expect(upcoming.filter(e=>e.hijri.month===1&&e.hijri.day===1&&e.hijri.year===1448)).toHaveLength(1);
 expect(upcoming.some(e=>/four sacred|Sacred months/.test(e.name))).toBe(false);
});
test("legacy Muharram reminder rules remain effective without duplicate events or writes",()=>{
 const p={...defaults,notifications:true,reminders:[{event:"muharram-start",before:0 as const},{event:"sacred-start",before:0 as const}]},copy=JSON.stringify(p);
 const date=Array.from({length:40},(_,i)=>shiftCivil("2026-06-01",i)).find(d=>{const h=hijriDate(d,p);return h.month===1&&h.day===1;})!;
 const due=remindersDue(date,p);expect(due).toHaveLength(1);expect(remindersDue(date,{...p,delivered:[due[0].key.replace(":sacred-start:",":muharram-start:")]})).toHaveLength(0);expect(JSON.stringify(p)).toBe(copy);
});
