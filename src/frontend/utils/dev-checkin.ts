import { devWalletBuild } from "./accounting-storage.ts";
import { assertLocal } from "./local-records.ts";
import { localDateKey } from "./calendar.ts";
import { repairCheckIn } from "./check-in-repair.ts";
import { checkInForSession, currentCheckInStreak, DEFAULT_STORE, logCheckIn, longestManualStreak } from "./productivity.ts";
import { initialTimerState } from "./local-startup.ts";
import { startWork } from "./timer-actions.ts";

export const CHECK_IN_SCENARIOS = ["AUTO CHECK-IN","MULTIPLE SESSIONS","FIRE FIRST","SESSION FIRST","FAILED SESSION START","ONE-TIME REPAIR","REPAIR + TODAY ALREADY LOGGED"] as const;
export function checkInScenario(requireAccess:()=>void, scenario:typeof CHECK_IN_SCENARIOS[number]) {
  assertLocal(devWalletBuild()); requireAccess(); assertLocal(CHECK_IN_SCENARIOS.includes(scenario));
  const now = new Date(2026,9,14,12), at = +now;
  const dates = Array.from({length:14},(_,i)=>localDateKey(new Date(2026,9,i)));
  const before = {...structuredClone(DEFAULT_STORE),checkInDates:dates};
  const started = {...startWork(initialTimerState()).newState,workStartTime:at,sessionStartedAt:at};
  const session = (store:typeof before)=>checkInForSession(store,started,at);
  const manual = (store:typeof before)=>logCheckIn(store,now);
  const repair = (today:boolean)=>repairCheckIn({...before,checkInDates:[...dates.slice(0,-1),...(today?[localDateKey(now)]:[])]},"2026-10-13",at);
  const cases = {
    "AUTO CHECK-IN":()=>session(before),
    "MULTIPLE SESSIONS":()=>session(session(before)),
    "FIRE FIRST":()=>session(manual(before)),
    "SESSION FIRST":()=>manual(session(before)),
    "FAILED SESSION START":()=>before,
    "ONE-TIME REPAIR":()=>repairCheckIn(repair(false),"2026-10-13",at+1),
    "REPAIR + TODAY ALREADY LOGGED":()=>repair(true),
  };
  const store = cases[scenario]();
  return { store, current:currentCheckInStreak(store,now), longest:longestManualStreak(store) };
}
