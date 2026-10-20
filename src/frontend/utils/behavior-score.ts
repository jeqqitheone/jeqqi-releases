import type { BehaviorComponents, BehaviorScore, ProductivityEvent, SessionRecord } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";
import { includedMinutes } from "./salah-exclusion.ts";

const limits: BehaviorComponents = { breakDiscipline: 30, focusContinuity: 25, debtRecovery: 20, taskStability: 15, workRestBalance: 10 };
const componentNames = Object.keys(limits) as Array<keyof BehaviorComponents>;
const clamp = (value: number, maximum: number) => Math.min(maximum, Math.max(0, value));
const time = (event: ProductivityEvent) => Date.parse(event.timestamp);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const taskId = (value: unknown): value is string | null => value === null || typeof value === "string";

interface WorkInterval {
  start: ProductivityEvent;
  stop: ProductivityEvent;
  minutes: number;
}

const terminal = (event: ProductivityEvent, events: ProductivityEvent[]) =>
  ["off_duty", "session_complete", "day_boundary", "tracking_paused"].includes(event.metadata?.terminal as string) ||
  events.some(candidate => candidate.type === "off_duty_started" && time(candidate) === time(event));

function workIntervals(events: ProductivityEvent[], timeline: ProductivityEvent[]): WorkInterval[] {
  let open: ProductivityEvent | null = null;
  const intervals: WorkInterval[] = [];
  for (const event of events) {
    if (event.type === "focus_started") {
      assertLocal(open === null);
      open = event;
    } else if (open !== null) {
      const minutes = includedMinutes(timeline,time(open),time(event));
      assertLocal(minutes >= 0);
      intervals.push({ start: open, stop: event, minutes });
      open = null;
    } else {
      assertLocal(terminal(event, timeline));
    }
  }
  assertLocal(open === null);
  return intervals;
}

function restIntervals(events: ProductivityEvent[], starts: string[], ends: string[]): number[] {
  return events.flatMap((event, index) => {
    if (!starts.includes(event.type)) return [];
    const end = events.slice(index + 1).find(candidate => ends.includes(candidate.type) || candidate.metadata?.terminal === "session_complete");
    assertLocal(end !== undefined);
    return [includedMinutes(events,time(event),time(end))];
  });
}

function taskSwitches(events: ProductivityEvent[], daily: boolean): number {
  let active: string | null = null;
  let previous: string | null = null;
  let offDuty = false;
  let count = 0;
  for (const event of events) {
    if (event.type === "off_duty_started" || event.metadata?.terminal === "off_duty") {
      offDuty = true;
      active = daily ? active : null;
      previous = daily ? previous : null;
    } else if (event.type === "focus_started") {
      const next = event.metadata?.taskId;
      assertLocal(taskId(next));
      count += Number((daily || !offDuty) && previous !== null && next !== null && previous !== next);
      active = next;
      previous = next ?? previous;
      offDuty = false;
    } else if ((daily || !offDuty) && event.type === "task_completed" && event.metadata?.taskId === active) {
      active = null;
      previous = null;
    } else if (!offDuty && event.type === "task_changed") {
      const next = event.metadata?.newTaskId;
      assertLocal(taskId(event.metadata?.oldTaskId) && taskId(next));
      count += Number(previous !== null && next !== null && previous !== next);
      active = next;
      previous = next ?? previous;
    }
  }
  return count;
}

export function validateBehaviorScore(value: unknown): asserts value is BehaviorScore {
  assertLocal(value !== null && typeof value === "object" && !Array.isArray(value));
  const score = value as BehaviorScore;
  assertLocal(score.version === 1 && finite(score.total) && score.total >= 0 && score.total <= 100);
  assertLocal(typeof score.computedAt === "string" && Number.isFinite(Date.parse(score.computedAt)));
  assertLocal(componentNames.every(name => finite(score[name]) && score[name] >= 0 && score[name] <= limits[name]));
  const total = componentNames.reduce((sum, name) => sum + score[name], 0);
  assertLocal(Math.abs(score.total - total) <= Number.EPSILON * Math.max(1, total) * componentNames.length);
  assertLocal(score.metrics !== null && typeof score.metrics === "object" && !Array.isArray(score.metrics));
  const names: Array<keyof BehaviorScore["metrics"]> = ["focusMinutes", "breakMinutes", "awayCount", "maxDebtMinutes",
    "endDebtMinutes", "microFocusSegments", "taskSwitches", "longestWorkMinutes"];
  assertLocal(names.every(name => finite(score.metrics[name]) && score.metrics[name] >= 0));
  assertLocal([score.metrics.awayCount, score.metrics.microFocusSegments, score.metrics.taskSwitches].every(Number.isSafeInteger));
  assertLocal(score.metrics.focusMinutes > 0 && score.metrics.longestWorkMinutes > 0 && score.metrics.longestWorkMinutes <= score.metrics.focusMinutes);
  assertLocal(score.metrics.endDebtMinutes <= score.metrics.maxDebtMinutes);
}

export function scoreBehaviorSession(session: SessionRecord, daily = false): BehaviorScore | undefined {
  const timeline = [...(session.events ?? [])].sort((left, right) => time(left) - time(right));
  const boundaries = timeline.filter(event => event.type === "focus_started" || event.type === "focus_stopped");
  for (const event of boundaries.filter(event => event.metadata?.behaviorVersion === 1)) {
    assertLocal(finite(event.metadata?.balanceMinutes) && taskId(event.metadata?.taskId));
    assertLocal(event.metadata?.terminal === undefined || ["off_duty", "session_complete", "day_boundary", "tracking_paused"].includes(event.metadata.terminal as string));
  }
  const first = timeline.findIndex(event => event.type === "focus_started" &&
    event.metadata?.behaviorVersion === 1 && event.timestamp === session.startedAt);
  const last = timeline.findIndex((event, index) => index >= first && event.type === "focus_stopped" &&
    event.metadata?.behaviorVersion === 1 && event.metadata?.terminal === "session_complete" && event.timestamp === session.endedAt);
  if (first < 0 || last < first) return undefined;
  const ordered = timeline.slice(first, last + 1);
  const focus = ordered.filter(event => event.type === "focus_started" || event.type === "focus_stopped");
  const completed = focus.at(-1);
  if (!focus.every(event => event.metadata?.behaviorVersion === 1)) return undefined;
  assertLocal(completed?.metadata);
  const startTime = Date.parse(session.startedAt);
  const endTime = Date.parse(session.endedAt);
  assertLocal(Number.isFinite(startTime) && Number.isFinite(endTime) && endTime >= startTime);
  assertLocal(ordered.every(event => Number.isFinite(time(event)) && time(event) >= startTime && time(event) <= endTime));
  const work = workIntervals(focus, ordered);
  const focusMinutes = work.reduce((sum, interval) => sum + interval.minutes, 0);
  if (focusMinutes <= 0) return undefined;
  const balances = ordered.flatMap(event => [event.metadata?.balanceMinutes, event.metadata?.balanceAtStart, event.metadata?.balanceAtEnd]
    .filter(value => value !== undefined));
  assertLocal(balances.every(finite));
  const maxDebtMinutes = Math.max(0, ...balances.map(balance => -(balance as number)));
  const endDebtMinutes = Math.max(0, -(completed.metadata.balanceMinutes as number));
  const microFocusSegments = work.filter(interval => interval.minutes < 5 &&
    !terminal(interval.stop, ordered) &&
    !ordered.some(event => event.type === "task_completed" && time(event) === time(interval.stop) &&
      (event.metadata?.taskId === interval.stop.metadata?.taskId || event.metadata?.taskId === interval.start.metadata?.taskId))).length;
  const microRate = microFocusSegments / Math.max(1, focusMinutes / 60);
  const longestWorkMinutes = Math.max(...work.map(interval => interval.minutes));
  const switches = taskSwitches(ordered, daily);
  const breakMinutes = restIntervals(ordered, ["break_started"], ["break_ended", "off_duty_started", "tracking_paused"])
    .reduce((sum, minutes) => sum + minutes, 0);
  const awayCount = restIntervals(ordered, ["pause_started", "away_started"], ["resume_started", "off_duty_started", "tracking_paused"]).length;
  const components: BehaviorComponents = {
    breakDiscipline: clamp(30 - maxDebtMinutes, 30),
    focusContinuity: microFocusSegments === 0 ? 25 : microRate <= 0.5 ? 22 : microRate <= 1 ? 18 : microRate <= 2 ? 12 : 6,
    debtRecovery: maxDebtMinutes === 0 ? 20 : endDebtMinutes === 0 ? 18 : endDebtMinutes / maxDebtMinutes <= 0.25 ? 14 :
      endDebtMinutes / maxDebtMinutes <= 0.5 ? 10 : endDebtMinutes / maxDebtMinutes <= 0.75 ? 5 : 0,
    taskStability: clamp(15 - switches * 3, 15),
    workRestBalance: longestWorkMinutes <= 120 ? 10 : longestWorkMinutes <= 180 ? 8 : longestWorkMinutes <= 240 ? 5 : 2,
  };
  const bounded = Object.fromEntries(componentNames.map(name => [name, clamp(components[name], limits[name])])) as unknown as BehaviorComponents;
  const score: BehaviorScore = { ...bounded, version: 1, total: clamp(componentNames.reduce((sum, name) => sum + bounded[name], 0), 100),
    computedAt: session.endedAt, metrics: { focusMinutes, breakMinutes, awayCount, maxDebtMinutes, endDebtMinutes,
      microFocusSegments, taskSwitches: switches, longestWorkMinutes } };
  validateBehaviorScore(score);
  return score;
}

export function behaviorLabel(total: number): "Excellent" | "Strong" | "Solid" | "Mixed" | "Needs attention" {
  // TODO: human review of the exact labels supplied in the specification.
  assertLocal(finite(total) && total >= 0 && total <= 100);
  return total >= 90 ? "Excellent" : total >= 80 ? "Strong" : total >= 70 ? "Solid" : total >= 60 ? "Mixed" : "Needs attention";
}

export function recentBehavior(sessions: SessionRecord[]): {
  sessions: SessionRecord[]; count: number; total: number | null; components: BehaviorComponents | null; trend: number | null;
} {
  const scored = sessions.filter(session => session.behaviorScore?.version === 1)
    .sort((left, right) => Date.parse(right.endedAt) - Date.parse(left.endedAt));
  scored.forEach(session => { validateBehaviorScore(session.behaviorScore!); assertLocal(Number.isFinite(Date.parse(session.endedAt))); });
  const recent = scored.slice(0, 10);
  const average = (records: SessionRecord[], field: "total" | keyof BehaviorComponents) =>
    records.reduce((sum, session) => sum + session.behaviorScore![field], 0) / records.length;
  return {
    sessions: recent,
    count: recent.length,
    total: recent.length === 0 ? null : average(recent, "total"),
    components: recent.length === 0 ? null : Object.fromEntries(componentNames.map(name => [name, average(recent, name)])) as unknown as BehaviorComponents,
    trend: scored.length < 20 ? null : average(recent, "total") - average(scored.slice(10, 20), "total"),
  };
}
