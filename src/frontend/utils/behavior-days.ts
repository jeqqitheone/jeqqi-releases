import { correctedEvents, correctionCuts } from "./session-corrections.ts";
import type { BehaviorDay, ProductivityEvent, SessionRecord, TimerState } from "../../shared/types.ts";
import type { ProductivityStore } from "./productivity.ts";
import { breakBalanceAt } from "./behavior-session.ts";
import { recentBehavior, scoreBehaviorSession, validateBehaviorScore } from "./behavior-score.ts";
import { assertLocal, validateProductivityEvent } from "./local-records.ts";
import { salahWindows } from "./salah-exclusion.ts";

const time = (event: ProductivityEvent) => Date.parse(event.timestamp);
const stamp = (at: number) => new Date(at).toISOString();
export const behaviorDate = (at: number) => {
  const date = new Date(at);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
function nextMidnight(at: number): number {
  const date = new Date(at); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() + 1);
  return date.getTime();
}
interface Work {
  start: ProductivityEvent;
  stop: ProductivityEvent;
  valid: boolean;
  open: boolean;
}
const event = (type: ProductivityEvent["type"], at: number, metadata: ProductivityEvent["metadata"] = {}): ProductivityEvent =>
  ({ id: `day:${type}:${at}`, type, timestamp: stamp(at), metadata });

export function validateBehaviorDay(value: unknown): asserts value is BehaviorDay {
  assertLocal(value !== null && typeof value === "object" && !Array.isArray(value));
  const day = value as BehaviorDay;
  assertLocal(day.aggregation === "day" && typeof day.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day.date));
  const calendar = new Date(`${day.date}T12:00:00`);
  assertLocal(Number.isFinite(calendar.getTime()) && behaviorDate(calendar.getTime()) === day.date);
  assertLocal(typeof day.startedAt === "string" && typeof day.endedAt === "string" &&
    Number.isFinite(Date.parse(day.startedAt)) && Number.isFinite(Date.parse(day.endedAt)) && day.startedAt <= day.endedAt);
  assertLocal(typeof day.final === "boolean");
  [day.behaviorScore].filter(score => score !== undefined).forEach(validateBehaviorScore);
}

export function updateBehaviorDays(store: ProductivityStore, state: TimerState, at: number, correctFrom?: number): ProductivityStore {
  assertLocal(Number.isFinite(at));
  const events = [...(store.sessionHistory ?? []).flatMap(session => session.events ?? []), ...store.timelineEvents];
  events.forEach(validateProductivityEvent);
  const timeline = correctedEvents(store, [...new Map(events
    .map(item => [item.id, item])).values()].filter(item => time(item) <= at).sort((a, b) => time(a) - time(b)), at);
  (store.behaviorDays ?? []).forEach(validateBehaviorDay);
  if (!events.some(item => time(item) <= at && item.type === "focus_started" && item.metadata?.behaviorVersion === 1)) return store;
  const lastBoundary = [...timeline].reverse().find(item => item.type === "focus_started" || item.type === "focus_stopped" || item.type === "off_duty_started" || item.type === "tracking_paused");
  const horizon = (state.mode === "idle" || state.mode === "off_duty" || state.mode === "tracking_paused") && lastBoundary ? time(lastBoundary) : at;
  const focus = timeline.filter(item => item.type === "focus_started" || item.type === "focus_stopped");
  const work: Work[] = [];
  const unknown = new Set<string>();
  let open: ProductivityEvent | null = null;
  for (const item of focus) {
    if (item.type === "focus_started") {
      assertLocal(open === null); open = item;
    } else if (open !== null) {
      work.push({ start: open, stop: item, valid: open.metadata?.behaviorVersion === 1 && item.metadata?.behaviorVersion === 1, open: false });
      open = null;
    } else if (item.metadata?.sourceMode === "working") {
      unknown.add(behaviorDate(time(item)));
    }
  }
  if (open !== null) {
    const valid = open.metadata?.behaviorVersion === 1 && state.mode === "working" && (state.workStartTime === time(open) || timeline.some(item=>item.type==="salah_completed"&&time(item)===state.workStartTime&&item.metadata?.sourceMode==="working"));
    work.push({ start: open, stop: event("focus_stopped", at, { behaviorVersion: 1, balanceMinutes: breakBalanceAt(state, at),
      taskId: store.activeTaskId, terminal: "day_boundary" }), valid, open: true });
  }
  const samples = timeline.flatMap(item => {
    const balance = item.metadata?.balanceMinutes ?? item.metadata?.balanceAtStart ?? item.metadata?.balanceAtEnd;
    return typeof balance === "number" ? [{ at: time(item), balance }] : [];
  });
  const observedBalance = (state.mode === "idle" || state.mode === "off_duty" || state.mode === "tracking_paused") && lastBoundary
    ? lastBoundary.metadata?.balanceMinutes ?? lastBoundary.metadata?.balanceAtEnd ?? lastBoundary.metadata?.balanceAtStart : breakBalanceAt(state, at);
  assertLocal(typeof observedBalance === "number");
  samples.push({ at, balance: observedBalance });
  samples.sort((a, b) => a.at - b.at);
  assertLocal(samples.every(sample => Number.isFinite(sample.balance)));
  const balanceAt = (instant: number): number => {
    const before = [...samples].reverse().find(sample => sample.at <= instant);
    assertLocal(before);
    const after = samples.find(sample => sample.at > instant);
    return !after || before.at === instant ? before.balance : before.balance +
      (after.balance - before.balance) * (instant - before.at) / (after.at - before.at);
  };
  const activeAt = (interval: Work, instant: number): string | null => timeline
    .filter(item => time(item) >= time(interval.start) && time(item) <= instant)
    .reduce<string | null>((active, item) => item.type === "task_changed" ? item.metadata?.newTaskId as string | null :
      item.type === "task_completed" && item.metadata?.taskId === active ? null : active, interval.start.metadata?.taskId as string | null);
  const dates = new Set<string>();
  for (const interval of work.filter(interval => interval.start.metadata?.behaviorVersion === 1)) {
    dates.add(behaviorDate(time(interval.start)));
    for (let cursor = nextMidnight(time(interval.start)); cursor < time(interval.stop); cursor = nextMidnight(cursor)) dates.add(behaviorDate(cursor));
  }
  for (const cut of correctionCuts(store, "work")) {
    dates.add(behaviorDate(cut.start));
    for (let cursor = nextMidnight(cut.start); cursor < cut.end; cursor = nextMidnight(cursor)) dates.add(behaviorDate(cursor));
  }
  const previous = store.behaviorDays ?? [];
  const days = [...dates].sort().map(date => {
    const floor = new Date(`${date}T00:00:00`).getTime();
    const end = Math.min(nextMidnight(floor), horizon);
    const intervals = work.filter(interval => time(interval.start) < end && time(interval.stop) > floor ||
      time(interval.start) === end && behaviorDate(end) === date);
    const native = intervals.filter(interval => interval.start.metadata?.behaviorVersion === 1);
    const begin = Math.max(floor, Math.min(end, ...native.map(interval => time(interval.start))));
    const final = date < behaviorDate(at);
    const saved = previous.find(day => day.date === date);
    if (saved?.final && (correctFrom === undefined || date < behaviorDate(correctFrom))) return saved;
    // Earlier legacy intervals end outside the analysis window and require no reconstructed balance.
    const body: ProductivityEvent[] = intervals.filter(interval => time(interval.stop) >= begin).flatMap(interval => {
      const from = Math.max(begin, time(interval.start)); const to = Math.min(end, time(interval.stop));
      const terminal = interval.open || to < time(interval.stop) || interval.stop.metadata?.terminal === "session_complete"
        ? "day_boundary" : interval.stop.metadata?.terminal;
      return [event("focus_started", from, { behaviorVersion: 1, balanceMinutes: balanceAt(from), taskId: activeAt(interval, from) }),
        event("focus_stopped", to, { behaviorVersion: 1, balanceMinutes: balanceAt(to), taskId: activeAt(interval, to), ...(terminal ? { terminal } : {}) })];
    });
    const starts: Partial<Record<ProductivityEvent["type"], ProductivityEvent["type"]>> = { break_started: "break_ended", away_started: "resume_started", pause_started: "resume_started" };
    timeline.filter(item => starts[item.type]).forEach(item => {
      const stop = timeline.slice(timeline.indexOf(item) + 1).find(candidate =>
        (candidate.type === starts[item.type] || candidate.type === "off_duty_started" || candidate.type === "tracking_paused" || candidate.metadata?.terminal === "session_complete"));
      const from = Math.max(begin, time(item)); const to = Math.min(end, stop ? time(stop) : at);
      if (from >= to) return;
      body.push(event(item.type, from, { balanceAtStart: balanceAt(from) }), event(starts[item.type]!, to, { balanceAtEnd: balanceAt(to) }));
    });
    body.push(...timeline.filter(item => time(item) >= begin && time(item) <= end &&
      ["task_changed", "task_completed", "off_duty_started", "behavior_sample", "debt_began", "debt_repaid"].includes(item.type)));
    body.push(...salahWindows(timeline,end).filter(window=>window.start<end&&window.end>begin).flatMap((window,index)=>[
      event("salah_started",Math.max(begin,window.start),{occurrenceKey:`day:${index}`}),event("salah_completed",Math.min(end,window.end),{occurrenceKey:`day:${index}`})]));
    body.sort((a, b) => time(a) - time(b));
    body.push(event("focus_stopped", end, { behaviorVersion: 1, terminal: "session_complete", balanceMinutes: balanceAt(end), taskId: store.activeTaskId }));
    const session: SessionRecord = { id: `day:${date}`, intent: null, startedAt: stamp(begin), endedAt: stamp(end), workTime: 0, breakTime: 0, events: body };
    const reliable = intervals.every(interval => interval.valid) && !unknown.has(date);
    const behaviorScore = reliable ? scoreBehaviorSession(session, true) : undefined;
    return { aggregation: "day" as const, date, startedAt: session.startedAt, endedAt: session.endedAt, final, ...(behaviorScore ? { behaviorScore } : {}) };
  });
  const merged = [...new Map([...previous.filter(day => day.final && (correctFrom === undefined || day.date < behaviorDate(correctFrom))), ...days]
    .map(day => [day.date, day])).values()].sort((a, b) => a.date.localeCompare(b.date));
  return JSON.stringify(merged) === JSON.stringify(previous) ? store : { ...store, behaviorDays: merged };
}

export function recentBehaviorDays(days: BehaviorDay[]) {
  days.forEach(validateBehaviorDay);
  assertLocal(new Set(days.map(day => day.date)).size === days.length);
  const records: SessionRecord[] = days.map(day => ({ ...day, id: `day:${day.date}`, intent: null, workTime: 0, breakTime: 0,
    endedAt: `${day.date}T23:59:59.999Z` }));
  const recent = recentBehavior(records);
  return { count: recent.count, total: recent.total, components: recent.components, trend: recent.trend,
    days: recent.sessions.map(record => days.find(day => record.id === `day:${day.date}`)!) };
}
