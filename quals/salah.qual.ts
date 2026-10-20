import { expect, test } from "vitest";
import { prayerDefaults, prayerDay, prayerDate, nextPrayer, validatePrayerSettings, PRAYER_METHODS } from "../src/frontend/utils/prayer-times.ts";
import { beginSalah, completeSalah, configureSalah, dueSalah, salahDefaults, validateSalah } from "../src/frontend/utils/salah.ts";
import { beginFocus, actualFocusMinutes, commitFocus } from "../src/frontend/utils/productivity.ts";
import { sampleTaskDuty, taskElapsed } from "../src/frontend/utils/task-elapsed.ts";
import { startOffDuty } from "../src/frontend/utils/timer-actions.ts";
import { breakGraceEndAt } from "../src/frontend/utils/timer-policy.ts";
import { productivity, timer, T0, MINUTE } from "./fixtures.ts";
import { readFileSync } from "node:fs";

const occurrence = {key:"2026-10-01:Asr",name:"Asr" as const,date:"2026-10-01",at:T0+10*MINUTE};
test("Leesburg defaults match the sourced fixture and use ISNA with standard Asr and an optional lock",()=>{
 const source=JSON.parse(readFileSync("docs/leesburg-prayer-fixture.json","utf8"));
 expect(prayerDefaults()).toMatchObject({latitude:source.latitude,longitude:source.longitude,timezone:source.timezone,enabled:false,method:"NorthAmerica",madhab:"Shafi",minimumMinutes:15});
 expect(()=>prayerDay(prayerDefaults(),"2026-02-30")).toThrow();
});
test("an unresolvable prayer configuration is rejected before it can replace saved settings",()=>{
 expect(()=>configureSalah(salahDefaults(),{...prayerDefaults(),latitude:90,longitude:0},Date.UTC(2026,5,21))).toThrow();
});
test("a running app observes only a crossed prayer boundary within the intervention window",()=>{
 const settings={...prayerDefaults(),enabled:true,interventionMinutes:120};
 const times=prayerDay(settings,"2026-10-15"),last=times.at(-1)!,state={...salahDefaults(),settings};
 expect(dueSalah(state,last.at+119*MINUTE,last.at-1000)?.key).toBe(last.key);
 expect(dueSalah(state,last.at+121*MINUTE,last.at-1000)).toBeNull();
 const lock=beginSalah(state,productivity(),timer(),last,last.at+5*MINUTE);
 expect(lock.handled).toEqual(expect.arrayContaining(times.map(prayer=>prayer.key)));
 expect(dueSalah(completeSalah(lock,last.at+20*MINUTE).salah,last.at+21*MINUTE,last.at-1000)).toBeNull();
});
test("legacy relative grace deadlines are captured once instead of restarting after Salah",()=>{
 const previous=timer({mode:"breaking",breakStartTime:T0,savedBreakMinutes:5});
 const lock=beginSalah(salahDefaults(),productivity(),previous,occurrence,T0+10*MINUTE);
 const resumed=completeSalah(lock,T0+30*MINUTE);
 expect(breakGraceEndAt(resumed.timer)).toBe(breakGraceEndAt(previous)+20*MINUTE);
});
test.each([15,20,30,60,120])("minimum %im uses wall time and requires explicit acknowledgement", minimumMinutes=>{
 const state=salahDefaults();state.settings.minimumMinutes=minimumMinutes;
 const active=beginSalah(state,productivity(),timer(),occurrence,T0);
 expect(()=>completeSalah(active,T0+minimumMinutes*MINUTE-1)).toThrow();
 const restored=JSON.parse(JSON.stringify(active));validateSalah(restored);
 expect(restored.active.minimumUntil).toBe(T0+minimumMinutes*MINUTE);
 expect(completeSalah(restored,T0+(minimumMinutes+20)*MINUTE).salah.history[0].excludedMinutes).toBe(minimumMinutes+20);
 expect(()=>configureSalah(active,{...state.settings,enabled:false},T0)).toThrow();
});
test.each([0,5,10,14,121])("invalid minimum %im is rejected",minimumMinutes=>expect(()=>validatePrayerSettings({...prayerDefaults(),minimumMinutes})).toThrow());
test("10m Work, 20m Salah, 10m Work records exactly 20m and preserves session and reward continuity",()=>{
 const previous=timer({mode:"working",workStartTime:T0,runStartedAt:T0,sessionId:"session",sessionStartedAt:T0});
 let store=beginFocus(productivity(),T0,previous);
 for(let i=1;i<=20;i++)store=sampleTaskDuty(store,"working",T0+i*30000);
 const active=beginSalah(salahDefaults(),store,previous,occurrence,T0+10*MINUTE);
 expect(active.active!.frozen.totalWorkTime).toBe(10);
 expect(taskElapsed(active.active!.store,active.active!.store.tasks[0],T0+29*MINUTE).minutes).toBe(10);
 const resumed=completeSalah(active,T0+30*MINUTE);
 expect(resumed.timer).toMatchObject({mode:"working",sessionId:"session",sessionStartedAt:T0,totalWorkTime:10});
 expect(resumed.store.economy!.plans).toEqual(active.active!.store.economy!.plans);
 for(let i=1;i<=20;i++)resumed.store=sampleTaskDuty(resumed.store,"working",T0+30*MINUTE+i*30000);
 expect(taskElapsed(resumed.store,resumed.store.tasks[0],T0+40*MINUTE).minutes).toBe(20);
 expect(actualFocusMinutes(resumed.store,resumed.store.activeTaskId!,T0+40*MINUTE)).toBe(27);
 expect(startOffDuty(resumed.timer,T0+40*MINUTE).newState.totalWorkTime).toBe(20);
 expect(commitFocus(resumed.store,T0+40*MINUTE).segments.map(s=>(Date.parse(s.endedAt)-Date.parse(s.startedAt))/MINUTE)).toEqual([10,10]);
});
test.each(["breaking","paused","tracking_paused","off_duty","idle"] as const)("%s resumes without counting Salah or resetting grace",mode=>{
 const previous=timer({mode,breakStartTime:mode==="breaking"?T0:null,savedBreakMinutes:30,trackingPausedAt:mode==="tracking_paused"?T0:null,breakLimitAt:T0+30*MINUTE,breakGraceEndsAt:T0+31*MINUTE,breakGraceUsed:true,sessionId:"same"});
 const active=beginSalah(salahDefaults(),productivity(),previous,occurrence,T0+5*MINUTE);
 const resumed=completeSalah(active,T0+25*MINUTE);
 expect(resumed.timer.mode).toBe(mode);expect(resumed.timer.savedBreakMinutes).toBe(mode==="breaking"?25:30);
 expect(resumed.timer.breakGraceEndsAt).toBe(previous.breakGraceEndsAt!+20*MINUTE);
 expect(resumed.timer.breakGraceUsed).toBe(true);expect(resumed.timer.sessionId).toBe("same");
});
test("settings changes only trigger future occurrences, never a past recalculated prayer",()=>{
 const settings={...prayerDefaults(),enabled:true}, prayer=prayerDay(settings,"2026-10-15")[2];
 let state=configureSalah(salahDefaults(),settings,prayer.at-1000);
 expect(dueSalah(state,prayer.at,prayer.at-1000)).toEqual(prayer);
 state=configureSalah(state,settings,prayer.at+1);
 expect(dueSalah(state,prayer.at+1000,prayer.at-1000)).toBeNull();
 const active=beginSalah({...state,configuredAt:0},productivity(),timer(),prayer,prayer.at);
 expect(dueSalah(active,prayer.at+1000,prayer.at-1000)).toBeNull();
 expect(dueSalah(completeSalah(active,prayer.at+15*MINUTE).salah,prayer.at+16*MINUTE,prayer.at-1000)).toBeNull();
});
test.each(Object.keys(PRAYER_METHODS) as Array<keyof typeof PRAYER_METHODS>)("%s is deterministic and Hanafi changes only Asr",method=>{
 const settings={...prayerDefaults(),method}, standard=prayerDay(settings,"2026-10-15"), hanafi=prayerDay({...settings,madhab:"Hanafi"},"2026-10-15");
 expect(standard.map(p=>p.at)).toEqual([...standard.map(p=>p.at)].sort((a,b)=>a-b));
 standard.forEach((p,i)=>expect(hanafi[i].at-p.at).toBe(i===2?hanafi[i].at-p.at:0));
 expect(hanafi[2].at).toBeGreaterThan(standard[2].at);
 const afterIsha=standard[4].at+1,next=nextPrayer(settings,afterIsha);
 expect(next.name).toBe("Fajr");expect(next.date).toBe(prayerDate(settings,afterIsha,1));expect(next.at).toBeGreaterThan(afterIsha);
});
