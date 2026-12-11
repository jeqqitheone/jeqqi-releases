import {expect,test} from "vitest";
import {nightBoundaries,islamicNight,displayNight,lockSchedule} from "../src/frontend/utils/islamic-night.ts";
import {prayerDefaults,prayerDay,prayerDate,validatePrayerSettings} from "../src/frontend/utils/prayer-times.ts";
import {beginSalah,completeSalah,configureSalah,dueSalah,loadSalah,saveSalah,salahDefaults} from "../src/frontend/utils/salah.ts";
import {planPrayerAlerts} from "../src/frontend/utils/prayer-alerts.ts";
import {createFullBackup,restoreFullBackup} from "../src/frontend/utils/data-backup.ts";
import {productivity,timer,MINUTE} from "./fixtures.ts";

test("a twelve-hour sunset-to-next-Fajr night has distinct one-third and midpoint timestamps",()=>{
 const sunset=Date.parse("2026-10-15T18:00:00Z"),fajr=Date.parse("2026-10-16T06:00:00Z");
 expect(nightBoundaries(sunset,fajr)).toEqual({maghrib:sunset,fajr,firstThird:Date.parse("2026-10-15T22:00:00Z"),midnight:Date.parse("2026-10-16T00:00:00Z")});
});
test.each([[undefined,1],[1,undefined],[NaN,2],[1,Infinity],[2,1],[1,1]])("missing or invalid night data %s / %s stays unavailable",(start,end)=>expect(nightBoundaries(start,end)).toBeNull());
test.each(["2026-10-31","2027-03-13","2026-10-15"])("%s uses adjusted next-day Fajr and elapsed timestamps across DST",date=>{
 const settings={...prayerDefaults(),adjustments:{...prayerDefaults().adjustments,Maghrib:7,Fajr:-11}},night=islamicNight(settings,date)!;
 const maghrib=prayerDay(settings,date)[3].at,nextDate=prayerDate(settings,maghrib,1),fajr=prayerDay(settings,nextDate)[0].at;
 expect(night).toEqual(nightBoundaries(maghrib,fajr));expect(night.firstThird).toBe(maghrib+(fajr-maghrib)/3);expect(night.midnight).toBe(maghrib+(fajr-maghrib)/2);
 expect(displayNight(settings,fajr-1)).toEqual(night);expect(displayNight(settings,fajr)).not.toEqual(night);
});
test("night calculation uses the following Fajr and rejects missing or unresolvable provider data",()=>{
 const settings=prayerDefaults();expect(islamicNight(settings,"2026-10-15",()=>[])).toBeNull();
 expect(islamicNight({...settings,latitude:90,longitude:0},"2026-06-21")).toBeNull();
 const calls:string[]=[];islamicNight(settings,"2026-12-31",(s,d)=>{calls.push(d);return prayerDay(s,d);});expect(calls).toEqual(["2026-12-31","2027-01-01"]);
});
test("location, time zone, method and offsets recalculate one shared night without relying on host clock strings",()=>{
 const a=prayerDefaults(),b={...a,latitude:35.6762,longitude:139.6503,timezone:"Asia/Tokyo",method:"Karachi" as const};
 expect(islamicNight(a,"2026-10-15")).not.toEqual(islamicNight(b,"2026-10-15"));
 const shifted=islamicNight({...a,adjustments:{...a.adjustments,Maghrib:6,Fajr:12}},"2026-10-15")!,original=islamicNight(a,"2026-10-15")!;
 expect(shifted.firstThird-original.firstThird).toBe(8*MINUTE);expect(shifted.midnight-original.midnight).toBe(9*MINUTE);
});
test("old profiles default to entry timing and the new setting survives local reload and full backup restoration",()=>{
 const state=salahDefaults();delete state.settings.ishaLockTiming;saveSalah(state);expect(loadSalah().settings.ishaLockTiming).toBe("entry");
 state.settings.ishaLockTiming="first_third";saveSalah(state);const backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));expect(loadSalah().settings.ishaLockTiming).toBe("first_third");
 expect(()=>validatePrayerSettings({...state.settings,ishaLockTiming:"midnight" as never})).toThrow();
});
const fixture=()=>{const state=salahDefaults();state.settings={...state.settings,enabled:true,ishaLockTiming:"first_third",adhanEnabled:true,notificationsEnabled:true};const date="2026-10-15",prayer=prayerDay(state.settings,date)[4],night=islamicNight(state.settings,date)!;state.configuredAt=prayer.at-MINUTE;return {state,prayer,night};};
test("only the Isha lock moves: real prayer time and both independent alert events stay unchanged",()=>{
 const {state,prayer,night}=fixture(),schedule=lockSchedule(state.settings,prayer.date);
 expect(schedule.slice(0,4).map(t=>t.at)).toEqual(prayerDay(state.settings,prayer.date).slice(0,4).map(p=>p.at));
 expect(schedule[4]).toMatchObject({occurrence:prayer,at:night.firstThird,expiresAt:night.fajr,catchUp:true});
 expect(dueSalah(state,prayer.at,prayer.at-1)).toBeNull();
 expect(planPrayerAlerts(state,prayer.at,prayer.at-1).map(a=>[a.kind,a.prayer.key])).toEqual([["notification",prayer.key],["audio",prayer.key]]);
 expect(planPrayerAlerts(state,night.firstThird,night.firstThird-1)).toEqual([]);
 expect(dueSalah(state,night.firstThird-1,prayer.at)).toBeNull();expect(dueSalah(state,night.firstThird,night.firstThird-1)).toEqual(prayer);
});
test("delayed restart/wake reconciles the original occurrence until Fajr but never resurrects it afterward",()=>{
 const {state,prayer,night}=fixture();
 for(const at of [night.firstThird,night.firstThird+MINUTE,night.fajr-1])expect(dueSalah(JSON.parse(JSON.stringify(state)),at,at)).toEqual(prayer);
 expect(dueSalah(state,night.fajr,night.fajr)).toBeNull();expect(dueSalah(state,night.fajr+MINUTE,night.fajr+MINUTE)).toBeNull();
 expect(dueSalah({...state,settings:{...state.settings,enabled:false}},night.firstThird,0)).toBeNull();
 expect(dueSalah({...state,settings:{...state.settings,ishaLockTiming:"entry"}},prayer.at,prayer.at-1)).toEqual(prayer);
});
test("completion before the delayed point prevents a second lock without inventing any completion record",()=>{
 const {state,prayer,night}=fixture();const early=completeSalah(beginSalah(state,productivity(),timer(),prayer,prayer.at),prayer.at+15*MINUTE).salah,before=JSON.stringify(early);
 expect(dueSalah(early,night.firstThird,0)).toBeNull();expect(JSON.stringify(early)).toBe(before);expect(early.history).toHaveLength(1);
 const configured=configureSalah(state,state.settings,night.firstThird+1);expect(dueSalah(configured,night.firstThird+MINUTE,0)).toBeNull();
});
test("delayed lock freezes exactly once at lock activation and keeps all genuine preceding Work",()=>{
 const {state,prayer,night}=fixture(),previous=timer({mode:"working",workStartTime:prayer.at,runStartedAt:prayer.at,sessionId:"synthetic-delayed",sessionStartedAt:prayer.at});
 const active=beginSalah(state,productivity(),previous,prayer,night.firstThird);expect(active.active!.occurrence).toEqual(prayer);expect(active.active!.frozen.totalWorkTime).toBe((night.firstThird-prayer.at)/MINUTE);
 expect(dueSalah(active,night.firstThird+MINUTE,0)).toBeNull();expect(()=>beginSalah(active,productivity(),previous,prayer,night.firstThird)).toThrow();
 const resumed=completeSalah(active,night.firstThird+20*MINUTE);expect(resumed.salah.history).toHaveLength(1);expect(resumed.salah.history[0].excludedMinutes).toBe(20);expect(resumed.timer.workStartTime).toBe(night.firstThird+20*MINUTE);
 expect(resumed.timer.savedBreakMinutes).toBe(active.active!.frozen.savedBreakMinutes);expect(dueSalah(resumed.salah,night.firstThird+21*MINUTE,0)).toBeNull();
});
test("late Isha adjustments can never move the lock earlier than actual Isha entry",()=>{
 const {state}=fixture();const settings={...state.settings,adjustments:{...state.settings.adjustments,Isha:120}},date="2026-06-15";
 const scheduled=lockSchedule(settings,date)[4];expect(scheduled.occurrence.at).toBeGreaterThan(islamicNight(settings,date)!.firstThird);expect(scheduled.at).toBe(scheduled.occurrence.at);
});
