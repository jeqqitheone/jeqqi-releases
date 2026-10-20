import { correctedEvents } from "./session-corrections.ts";
import { breakMinutesAt } from "./timer-policy.ts";
import type { SessionRecord, SessionStats, TimerState } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";
import { behaviorDate } from "./behavior-days.ts";
import { manualTotals } from "./manual-accounting.ts";
import type { ProductivityStore } from "./productivity.ts";

const totals = (workTime: number, breakTime: number): SessionStats => ({
  workTime, breakTime,
  efficiency: workTime + breakTime > 0 ? workTime / (workTime + breakTime) * 100 : 0,
});

export function timerStats(state: TimerState, now: number): SessionStats {
  const workTime = state.totalWorkTime + (state.mode === "working" && state.workStartTime
    ? Math.max(0, now - state.workStartTime) / 1000 / 60 : 0);
  const breakTime = state.totalBreakTime + (state.mode === "breaking" && state.breakStartTime
    ? breakMinutesAt(state, now) : 0);
  return totals(workTime, breakTime);
}

// Headline stats are read-only projections. Timer totals belong to the Reset Session lifecycle.
// Session Stats now reset at Start Session and freeze at End Session.
export function headlineStats(state: TimerState, store: ProductivityStore, history: SessionRecord[], now: number) {
  const session = timerStats(state, now);
  const { workTime, breakTime } = session;
  // localSessions includes unarchived native segments. The timer already counts the current session.
  const past = history.filter(row => state.sessionStartedAt === null || Date.parse(row.endedAt) <= state.sessionStartedAt);
  const rawEvents = [...new Map([...(store.sessionHistory ?? []).flatMap(row => row.events ?? []), ...store.timelineEvents].map(event => [event.id, event])).values()]
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const events = correctedEvents({...store,manualEntries:[]}, rawEvents, now);
  const starts = rawEvents.filter(event => event.type === "focus_started").map(event => Date.parse(event.timestamp));
  const archives = history.filter(row => !String(row.id).startsWith("focus:"));
  const baseline = Math.min(...starts, ...archives.filter(row => row.workTime > 0).map(row => Date.parse(row.startedAt)),
    state.sessionStartedAt !== null && (workTime > 0 || state.mode === "working") ? state.sessionStartedAt : Infinity);
  const nativePast = past.filter(row => !String(row.id).startsWith("focus:") && Date.parse(row.startedAt) >= baseline);
  const boundaries = events.filter(event => ["focus_started", "focus_stopped"].includes(event.type));
  const intervals = boundaries.flatMap((event, index) => event.type === "focus_started" && boundaries[index + 1]?.type === "focus_stopped"
    ? [{ start: Date.parse(event.timestamp), end: Date.parse(boundaries[index + 1].timestamp) }] : []);
  const unarchived = (interval: { start: number; end: number }) => interval.start >= baseline &&
    (state.sessionStartedAt === null || interval.end <= state.sessionStartedAt) &&
    !archives.some(row => Date.parse(row.startedAt) <= interval.start && Date.parse(row.endedAt) >= interval.end);
  const unarchivedWork = intervals.filter(unarchived).reduce((sum, interval) => sum + (interval.end - interval.start) / 60000, 0);
  const rest = events.filter(event => ["break_started", "break_ended", "focus_started", "away_started", "pause_started", "tracking_paused", "off_duty_started", "session_ended"].includes(event.type));
  const breaks = rest.flatMap((event, index) => event.type === "break_started" && rest[index + 1]
    ? [{ start: Date.parse(event.timestamp), end: Date.parse(rest[index + 1].timestamp) }] : []);
  const pastBreak = nativePast.reduce((sum, row) => sum + row.breakTime-(row.manualBreakTime??0), 0) +
    breaks.filter(unarchived).reduce((sum, interval) => sum + (interval.end - interval.start) / 60000, 0);
  const manual = manualTotals({ ...store, manualEntries: (store.manualEntries ?? []).filter(entry =>
    Number.isFinite(baseline) && entry.date >= behaviorDate(baseline)) });
  const lifetime = totals(
    nativePast.reduce((sum, row) => sum + row.workTime-(row.manualWorkTime??0), 0) + unarchivedWork + workTime-(state.manualWorkTime??0) + manual.focusMinutes,
    pastBreak + breakTime-(state.manualBreakTime??0) + manual.breakMinutes,
  );
  const elapsed = state.sessionStartedAt === null ? 0 : ((state.sessionEndedAt ?? now) - state.sessionStartedAt) / 60000;
  const accounted = workTime + breakTime;
  assertLocal([workTime, breakTime, elapsed, accounted, lifetime.workTime, lifetime.breakTime].every(Number.isFinite));
  return { session, lifetime, elapsed, accounted, baseline: Number.isFinite(baseline) ? baseline : null };
}
