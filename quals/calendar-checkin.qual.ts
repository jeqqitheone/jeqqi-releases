import { expect, test, vi } from "vitest";
import { productivity, timer } from "./fixtures.ts";
import { calendarWeeks, localDateKey, weekStartsOn } from "../src/frontend/utils/calendar.ts";
import { checkInForSession, currentCheckInStreak, logCheckIn, longestManualStreak, loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { startWork } from "../src/frontend/utils/timer-actions.ts";
import { taskPeriod, periodGroups } from "../src/frontend/utils/task-periods.ts";
import { makeResetSchedule, configureWalletReset, applyWalletReset } from "../src/frontend/utils/wallet-reset.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { localSummary } from "../src/frontend/utils/local-history.ts";
import { analysisPeriods } from "../src/frontend/utils/data-analysis.ts";
import { activateRewards, grantReward, reconcileRewards } from "../src/frontend/utils/rewards.ts";
import { beginFocus, commitFocus } from "../src/frontend/utils/productivity.ts";

const now = +new Date(2026,9,14,12);
const dates = (count:number, end = new Date(2026,9,13)) => Array.from({length:count},(_,i)=>localDateKey(new Date(end.getFullYear(),end.getMonth(),end.getDate()-count+i+1)));

test("successful session and fire share a single dated history and provenance",()=>{
  vi.setSystemTime(now);
  const store=productivity({checkInDates:dates(14)}), state=startWork(timer()).newState;
  const checked=checkInForSession(store,state,now);
  expect(currentCheckInStreak(store,new Date(now))).toBe(14);
  expect(currentCheckInStreak(checked,new Date(now))).toBe(15);
  expect(longestManualStreak(checked)).toBe(15);
  expect(checked.timelineEvents.at(-1)?.metadata).toEqual({date:"2026-10-14",source:"session-start"});
  expect(logCheckIn(checked,new Date(now))).toBe(checked);
  expect(checkInForSession(checked,startWork(timer()).newState,now)).toBe(checked);
  const manual=logCheckIn(store,new Date(now));
  expect(manual.timelineEvents.at(-1)?.metadata?.source).toBe("manual-checkin");
  expect(checkInForSession(manual,state,now)).toBe(manual);
  expect(checked.economy).toEqual(store.economy);
});

test("invalid session establishment rejects before logging; passive midnight does not log",()=>{
  const store=productivity({checkInDates:dates(14)});
  for(const state of [timer(),timer({mode:"working",workStartTime:now}),timer({mode:"working",workStartTime:now,sessionId:"old",sessionStartedAt:now-1})]) expect(()=>checkInForSession(store,state,now)).toThrow();
  expect(store.checkInDates).not.toContain("2026-10-14");
  saveProductivity(store);vi.setSystemTime(now+86400000);
  expect(loadProductivity().checkInDates).toEqual(store.checkInDates);
});

test.each([0,1] as const)("calendar weeks use local midnight and configured start %s",start=>{
  const sunday=+new Date(2026,9,18,17), w=calendarWeeks(sunday,start);
  expect(w.current.start.getDay()).toBe(start);expect(w.current.start.getHours()).toBe(0);
  expect(localDateKey(w.current.start)).toBe(start===1?"2026-10-12":"2026-10-18");
  expect(localDateKey(w.next.start)).toBe(start===1?"2026-10-19":"2026-10-25");
  expect(+w.previous.end).toBe(+w.current.start);expect(+w.current.end).toBe(+w.next.start);
});

test("Monday default, Sunday boundary, changing groups, and calendar overlaps",()=>{
  expect(weekStartsOn(productivity())).toBe(1);
  expect(()=>weekStartsOn({weekStartsOn:2 as 1})).toThrow();
  const task={...productivity().tasks[0],dueDate:"2026-10-19"}, sunday=+new Date(2026,9,18,12);
  expect(taskPeriod(task,sunday,1)).toBe("Next Week");expect(taskPeriod(task,sunday,0)).toBe("This Week");
  expect(periodGroups([task],"All",sunday,1)[0].period).toBe("Next Week");
  expect(periodGroups([task],"All",sunday,0)[0].period).toBe("This Week");
  expect(task.dueDate).toBe("2026-10-19");
  for(const at of [+new Date(2026,9,31),+new Date(2026,11,31),+new Date(2026,2,8),+new Date(2026,10,1)]) {
    const w=calendarWeeks(at,1);expect(w.current.start.getDay()).toBe(1);expect(w.next.start.getDay()).toBe(1);
    const tasks=Array.from({length:40},(_,i)=>({...task,id:String(i),dueDate:localDateKey(new Date(new Date(at).getFullYear(),new Date(at).getMonth(),new Date(at).getDate()+i))}));
    expect(periodGroups(tasks,"All",at,1).flatMap(g=>g.tasks)).toHaveLength(40);
  }
});

test("week preference, dated history and provenance round-trip without rewards or reset changes",()=>{
  const store=logCheckIn(productivity({weekStartsOn:0,checkInDates:dates(14)}),new Date(now));
  saveProductivity(store);const before=loadProductivity(), backup=JSON.stringify(createFullBackup());
  localStorage.clear();restoreFullBackup(backup);const after=loadProductivity();
  expect(after.weekStartsOn).toBe(0);expect(after.checkInDates).toEqual(before.checkInDates);expect(after.timelineEvents).toEqual(before.timelineEvents);expect(after.economy).toEqual(before.economy);
  expect(currentCheckInStreak({...after,weekStartsOn:1},new Date(now))).toBe(15);
  expect(after.walletReset).toBeUndefined();
});

test("new weekly schedules default Monday or explicit Sunday; existing biweekly anchors survive preference changes",()=>{
  expect(makeResetSchedule("weekly",now).weekday).toBe(1);
  expect(makeResetSchedule("weekly",now,{weekday:0}).weekday).toBe(0);
  const store=configureWalletReset(productivity(),makeResetSchedule("biweekly",now,{weekday:4}),now);
  const changed={...store,weekStartsOn:0 as const};
  expect(changed.walletReset).toEqual(store.walletReset);
  const applied=applyWalletReset(changed,timer(),now);expect(applied.store).toBe(changed);expect(applied.store.walletReset?.events).toEqual([]);
});

test("History weekly summaries share task calendar weeks; rolling analysis ranges remain rolling",()=>{
  const ended=+new Date(2026,9,18,23,30), session={id:"s",startedAt:new Date(ended-60000).toISOString(),endedAt:new Date(ended).toISOString(),workTime:1,breakTime:0};
  saveProductivity(productivity({weekStartsOn:1,sessionHistory:[session]}));
  expect(localSummary("weekly")[0].period).toBe("2026-10-12");
  saveProductivity({...loadProductivity(),weekStartsOn:0});
  expect(localSummary("weekly")[0].period).toBe("2026-10-18");
  expect(localSummary("daily")[0].period).toBe(new Date(ended).toISOString().slice(0,10));
  expect(analysisPeriods("7d",now,productivity({weekStartsOn:0}))).toEqual(analysisPeriods("7d",now,productivity({weekStartsOn:1})));
});

test("local week intervals and consecutive-day streaks retain DST calendar semantics",()=>{
  for(const date of [new Date(2026,2,8,12),new Date(2026,10,1,12)]) {
    const {current}=calendarWeeks(+date,1);
    const offset=current.end.getTimezoneOffset()-current.start.getTimezoneOffset();
    expect(+current.end-+current.start).toBe(7*86400000+offset*60000);
    const checkInDates=Array.from({length:4},(_,i)=>localDateKey(new Date(date.getFullYear(),date.getMonth(),date.getDate()-3+i)));
    const store=productivity({checkInDates});
    expect(currentCheckInStreak(store,date)).toBe(4);expect(longestManualStreak(store)).toBe(4);
  }
});

test("automatic check-in cannot duplicate settled rewards or reprice grant-time streak snapshots",()=>{
  vi.setSystemTime(now);
  let store=activateRewards(productivity({checkInDates:dates(14)}),now-3600000);
  store=commitFocus(beginFocus(store,now-3600000,timer({mode:"working",sessionId:"earned",sessionStartedAt:now-3600000})),now-1);
  store.tasks[0]={...store.tasks[0],status:"completed",completedAt:new Date(now-1).toISOString()};
  store=grantReward(store,store.tasks[0].id,now-1,0);
  expect(store.economy?.grants).toHaveLength(1);
  expect(store.economy!.grants[0].granted).toBeGreaterThan(0);
  const snapshot=structuredClone(store.economy);
  const checked=checkInForSession(store,startWork(timer()).newState,now);
  expect(checked.economy).toEqual(snapshot);
  expect(grantReward(checked,store.tasks[0].id,now,0).economy?.grants).toEqual(snapshot?.grants);
  expect(reconcileRewards(checked,now).economy?.grants).toEqual(snapshot?.grants);
});
