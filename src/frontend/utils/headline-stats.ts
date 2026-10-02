import type { SessionRecord, SessionStats, TimerState } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";
import { manualTotals } from "./manual-accounting.ts";
import type { ProductivityStore } from "./productivity.ts";

const totals = (workTime: number, breakTime: number): SessionStats => ({
  workTime, breakTime,
  efficiency: workTime + breakTime > 0 ? workTime / (workTime + breakTime) * 100 : 0,
});

export function timerStats(state: TimerState, now: number): SessionStats {
  const workTime = state.totalWorkTime + (state.mode === "working" && state.workStartTime
    ? (now - state.workStartTime) / 1000 / 60 : 0);
  const breakTime = state.totalBreakTime + (state.mode === "breaking" && state.breakStartTime
    ? (now - state.breakStartTime) / 1000 / 60 : 0);
  return totals(workTime, breakTime);
}

// Headline stats are read-only projections. Timer totals belong to the Reset Session lifecycle.
export function headlineStats(state: TimerState, store: ProductivityStore, history: SessionRecord[], now: number) {
  const session = timerStats(state, now);
  const { workTime, breakTime } = session;
  // localSessions includes unarchived native segments. The timer already counts the current session.
  const past = history.filter(row => state.sessionStartedAt === null || Date.parse(row.endedAt) <= state.sessionStartedAt);
  const manual = manualTotals(store);
  const lifetime = totals(
    past.reduce((sum, row) => sum + row.workTime, 0) + workTime + manual.focusMinutes,
    past.reduce((sum, row) => sum + row.breakTime, 0) + breakTime + manual.breakMinutes,
  );
  const elapsed = state.sessionStartedAt === null ? 0 : (now - state.sessionStartedAt) / 60000;
  const accounted = workTime + breakTime;
  assertLocal([workTime, breakTime, elapsed, accounted, lifetime.workTime, lifetime.breakTime].every(Number.isFinite));
  return { session, lifetime, elapsed, accounted };
}
