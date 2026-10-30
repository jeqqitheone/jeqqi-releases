import {expect,test} from "vitest";
import {eventsOn,hijriDate,calendarPreferences,validateIslamicCalendar,remindersDue} from "../src/frontend/utils/islamic-calendar.ts";
const preferences=calendarPreferences();
test("IslamicFinder's published 1447 projections agree without claiming confirmation",()=>{
 for(const [date,id] of [["2026-02-18","ramadan-start"],["2026-03-20","eid-fitr"],["2026-05-25","tarwiyah"],["2026-05-27","eid-adha"]]){
  const event=eventsOn(date,preferences).find(e=>e.id===id)!;expect(event).toBeDefined();expect(event.status).toBe("projected");expect(event.source).toMatch(/^https:/);
 }
});
test("White Days distinguish Ramadan and never recommend fasting on 13 Dhul Hijjah",()=>{
 for(const date of ["2026-03-02","2026-03-03","2026-03-04"])expect(eventsOn(date,preferences).find(e=>e.id==="white-days")?.fasting).toBe("ramadan");
 const restricted=eventsOn("2026-05-30",preferences).find(e=>e.id==="white-days")!;
 expect(restricted.fasting).toBe("prohibited");expect(restricted.category).toBe("Significant Islamic dates");expect(restricted.source).toBe("https://sunnah.com/muslim:1141a");
 const ordinary=eventsOn("2026-10-24",preferences).find(e=>e.id==="white-days")!;expect(ordinary.source).toBe("https://sunnah.com/tirmidhi:761");
 expect(eventsOn("2026-03-02",preferences).find(e=>e.id==="white-days")?.category).toBe("Important Islamic periods");
 expect(eventsOn("2026-05-27",preferences).some(e=>e.fasting==="voluntary")).toBe(false);
 expect(eventsOn("2026-03-20",preferences).some(e=>e.fasting==="voluntary")).toBe(false);
});
test("last ten nights begin at previous sunset and never assign guaranteed Laylat al-Qadr",()=>{
 const event=eventsOn("2026-03-10",preferences).find(e=>e.id==="ramadan-odd-night")!;
 expect(event.hijri.day).toBe(21);expect(event.sunsetDate).toBe("2026-03-09");expect(event.status).toBe("projected");
 expect(eventsOn("2026-03-11",preferences).some(e=>e.id==="ramadan-odd-night")).toBe(false);
});
test("calculation and local adjustments recalculate dates across years and month boundaries",()=>{
 for(const year of [2025,2026,2027,2028,2030]){
  const date=`${year}-12-31`,next=new Date(`${date}T12:00:00Z`);next.setUTCDate(next.getUTCDate()+1);
  expect(hijriDate(date,{...preferences,adjustment:1})).toEqual(hijriDate(next.toISOString().slice(0,10),preferences));
 }
 expect(hijriDate("2026-03-20",preferences)).toMatchObject({year:1447,month:10,day:1});
 expect(eventsOn("2026-03-19",{...preferences,adjustment:1}).some(e=>e.id==="eid-fitr")).toBe(true);
});
test("Shawwal is selectable, Monday/Thursday is opt-in and prohibited days win",()=>{
 expect(eventsOn("2026-03-23",preferences).some(e=>e.id==="monday-thursday")).toBe(false);
 expect(eventsOn("2026-03-23",{...preferences,mondayThursday:true}).some(e=>e.id==="monday-thursday")).toBe(true);
 expect(eventsOn("2026-03-21",preferences).find(e=>e.id==="shawwal-six")?.selected).toBe(false);
 expect(eventsOn("2026-03-21",{...preferences,shawwal:{"1447":[2,3,4,5,6,7]}}).find(e=>e.id==="shawwal-six")?.selected).toBe(true);
 expect(()=>validateIslamicCalendar({...preferences,shawwal:{"1447":[1,2,3,4,5,6]}})).toThrow();
});
test("notifications are informational, opt-in and deduplicated independently of accounting",()=>{
 const configured={...preferences,notifications:true,reminders:[{event:"eid-fitr",before:3 as const}]};
 const due=remindersDue("2026-03-17",configured);expect(due).toHaveLength(1);
 expect(remindersDue("2026-03-17",{...configured,delivered:[due[0].key]})).toEqual([]);
 expect(remindersDue("2026-03-17",preferences)).toEqual([]);
});
