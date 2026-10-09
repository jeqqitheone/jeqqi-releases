import { afterEach, describe, expect, test, vi } from "vitest";
import type { BehaviorDay, TimerState } from "../src/shared/types.ts";
import { recentBehaviorDays, updateBehaviorDays } from "../src/frontend/utils/behavior-days.ts";
import { applySystemIdle, DEFAULT_IDLE_SETTINGS, idleSettings } from "../src/frontend/utils/system-idle.ts";
import { recordBehaviorBoundary } from "../src/frontend/utils/behavior-session.ts";
import { appendProductivityEvent, loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import * as TimerActions from "../src/frontend/utils/timer-actions.ts";
import { MINUTE, T0, productivity, timer } from "./fixtures.ts";
afterEach(() => { vi.unstubAllEnvs(); });

function start(at = T0) {
  vi.setSystemTime(at);
  const state = TimerActions.startWork(timer()).newState;
  const store = recordBehaviorBoundary(productivity(), timer(), "start", at);
  return { state, store: updateBehaviorDays(store, state, at) };
}
function offDuty(run: ReturnType<typeof start>, at: number) {
  vi.setSystemTime(at);
  const state = TimerActions.startOffDuty(run.state).newState;
  const stopped = recordBehaviorBoundary(run.store, run.state, "stop", at);
  const store = appendProductivityEvent(stopped, "off_duty_started", at, { balanceAtEnd: state.savedBreakMinutes });
  return { state, store: updateBehaviorDays(store, state, at) };
}
const day = (run: ReturnType<typeof start>) => run.store.behaviorDays![0];
function sampleIdle(observedAt: number, lastInputAt: number) {
  return { observedAt, lastInputAt, idleMillis: observedAt - lastInputAt };
}

describe("Local calendar Behavior Days", () => {
  test.each([
    ["aggregation", "session"], ["date", "2026-02-30"], ["date", "2026-10-1"],
    ["final", "true"], ["startedAt", "invalid"], ["endedAt", new Date(T0 - MINUTE).toISOString()],
  ])("malformed daily field %s is rejected before restore writes", (key, value) => {
    const run = offDuty(start(), T0 + 60 * MINUTE);
    saveProductivity(run.store);
    const before = localStorage.getItem("thirdtimer_productivity_v1");
    const backup = createFullBackup(run.state);
    const days = backup.productivity.behaviorDays as unknown as Array<Record<string, unknown>>;
    days[0][key] = value;
    expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
    expect(localStorage.getItem("thirdtimer_productivity_v1")).toBe(before);
  });

  test("duplicate daily records and malformed idle preferences are rejected atomically", () => {
    const run = offDuty(start(), T0 + 60 * MINUTE);
    saveProductivity(run.store);
    const before = JSON.stringify(Array.from({ length: localStorage.length }, (_, i) => [localStorage.key(i), localStorage.getItem(localStorage.key(i)!)]));
    const backup = createFullBackup(run.state);
    const days = backup.productivity.behaviorDays as BehaviorDay[];
    days.push(structuredClone(days[0]));
    expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
    days.pop();
    for (const preferences of [{ auto_off_duty: "yes" }, { auto_off_duty_minutes: "20" }, { auto_off_duty_minutes: "030" }]) {
      backup.localStorage["jeqqi.preferences"] = JSON.stringify(preferences);
      expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
    }
    expect(JSON.stringify(Array.from({ length: localStorage.length }, (_, i) => [localStorage.key(i), localStorage.getItem(localStorage.key(i)!)]))).toBe(before);
  });

  test.each([[2, 8, 23], [10, 1, 25]])("local day month%i date%i handles a %ih DST day", (month, date, hours) => {
    vi.stubEnv("TZ", "America/New_York");
    const begin = new Date(2026, month, date).getTime();
    const end = new Date(2026, month, date + 1).getTime();
    const ended = offDuty(start(begin), end);
    expect(ended.store.behaviorDays).toHaveLength(1);
    expect(day(ended).behaviorScore?.metrics.focusMinutes).toBe(hours * 60);
  });

  test("local late-night activity uses its local date rather than UTC's next date", () => {
    vi.stubEnv("TZ", "America/New_York");
    const begin = new Date(2026, 9, 1, 23).getTime();
    expect(new Date(begin).toISOString().slice(0, 10)).toBe("2026-10-02");
    expect(day(offDuty(start(begin), begin + 30 * MINUTE)).date).toBe("2026-10-01");
  });

  test("historical scores change only when a native correction is explicitly requested", () => {
    const first = offDuty(start(), T0 + 60 * MINUTE);
    const historical = updateBehaviorDays(first.store, first.state, T0 + 1440 * MINUTE);
    const corrected = { ...historical, timelineEvents: historical.timelineEvents.map(item => item.type === "focus_stopped"
      ? { ...item, metadata: { ...item.metadata, balanceMinutes: -15 } } : item.type === "off_duty_started"
      ? { ...item, metadata: { ...item.metadata, balanceAtEnd: -15 } } : item) };
    const state = { ...first.state, savedBreakMinutes: -15 };
    expect(updateBehaviorDays(corrected, state, T0 + 1440 * MINUTE).behaviorDays?.[0].behaviorScore?.total).toBe(100);
    expect(updateBehaviorDays(corrected, state, T0 + 1440 * MINUTE, T0).behaviorDays?.[0].behaviorScore?.total).toBe(65);
  });

  test("genuine task changes across same-day Off Duty periods count once on returning to Work", () => {
    const first = offDuty(start(), T0 + 60 * MINUTE);
    vi.setSystemTime(T0 + 90 * MINUTE);
    const selected = appendProductivityEvent({ ...first.store, activeTaskId: "b" }, "task_changed", Date.now(), { oldTaskId: "task-1", newTaskId: "b" });
    const state = TimerActions.resumeOffDuty(first.state).newState;
    const ended = offDuty({ state, store: recordBehaviorBoundary(selected, first.state, "start", Date.now()) }, T0 + 150 * MINUTE);
    expect(day(ended).behaviorScore?.metrics.taskSwitches).toBe(1);
    expect(day(ended).behaviorScore?.taskStability).toBe(12);
  });
  test("first Work creates one current day even before any Focus elapses", () => {
    const run = start();
    expect(run.store.behaviorDays).toHaveLength(1);
    expect(day(run)).toMatchObject({ aggregation: "day", date: "2026-10-01", final: false, startedAt: new Date(T0).toISOString() });
    expect(day(run).behaviorScore).toBeUndefined();
  });

  test("Off Duty scores without Reset; later Work reopens the same date", () => {
    const first = offDuty(start(), T0 + 60 * MINUTE);
    expect(day(first).behaviorScore?.total).toBe(100);
    expect(first.store.sessionHistory ?? []).toEqual([]);
    vi.setSystemTime(T0 + 120 * MINUTE);
    const state = TimerActions.resumeOffDuty(first.state).newState;
    const reopened = { state, store: updateBehaviorDays(recordBehaviorBoundary(first.store, first.state, "start", Date.now()), state, Date.now()) };
    const ended = offDuty(reopened, T0 + 125 * MINUTE);
    expect(ended.store.behaviorDays).toHaveLength(1);
    expect(day(ended).behaviorScore?.metrics.focusMinutes).toBe(65);
    expect(day(first).behaviorScore?.metrics.focusMinutes).toBe(60);
  });

  test("Work, Break, Away and debt recovery aggregate into one day", () => {
    let run = start();
    vi.setSystemTime(T0 + 60 * MINUTE);
    let state = { ...TimerActions.takeBreak({ ...run.state, breakDebtGraceSeconds: 0 }).newState, breakLimitAt: null, breakBudgetMinutes: null, breakEndBalance: null };
    let store = appendProductivityEvent(recordBehaviorBoundary(run.store, run.state, "stop", Date.now()), "break_started", Date.now(), { balanceAtStart: state.savedBreakMinutes });
    run = { state, store };
    vi.setSystemTime(T0 + 95 * MINUTE);
    state = TimerActions.resumeWork(run.state).newState;
    store = appendProductivityEvent(recordBehaviorBoundary(run.store, run.state, "start", Date.now()), "break_ended", Date.now(), { balanceAtEnd: state.savedBreakMinutes });
    run = { state, store };
    vi.setSystemTime(T0 + 140 * MINUTE);
    state = TimerActions.pauseWork(run.state).newState;
    store = appendProductivityEvent(recordBehaviorBoundary(run.store, run.state, "stop", Date.now()), "away_started", Date.now(), { balanceAtStart: state.savedBreakMinutes });
    const ended = offDuty({ state, store }, T0 + 150 * MINUTE);
    expect(ended.store.behaviorDays).toHaveLength(1);
    expect(day(ended).behaviorScore).toMatchObject({ total: 83, breakDiscipline: 15, debtRecovery: 18,
      metrics: { focusMinutes: 105, breakMinutes: 35, awayCount: 1, maxDebtMinutes: 15, endDebtMinutes: 0 } });
  });

  test("Away alone is descriptive and never deducts points", () => {
    let run = start();
    vi.setSystemTime(T0 + 60 * MINUTE);
    const state = TimerActions.pauseWork(run.state).newState;
    const store = appendProductivityEvent(recordBehaviorBoundary(run.store, run.state, "stop", Date.now()), "away_started", Date.now());
    run = offDuty({ state, store }, T0 + 90 * MINUTE);
    expect(day(run).behaviorScore).toMatchObject({ total: 100, metrics: { awayCount: 1 } });
  });

  test("the next local date creates a separate equal-weight day", () => {
    const first = offDuty(start(), T0 + 60 * MINUTE);
    const next = new Date(T0); next.setDate(next.getDate() + 1);
    vi.setSystemTime(next);
    const state = TimerActions.resumeOffDuty(first.state).newState;
    const run = offDuty({ state, store: recordBehaviorBoundary(first.store, first.state, "start", Date.now()) }, Date.now() + 60 * MINUTE);
    expect(run.store.behaviorDays?.map(day => day.date)).toEqual(["2026-10-01", "2026-10-02"]);
    expect(run.store.behaviorDays?.[0].final).toBe(true);
    expect(recentBehaviorDays(run.store.behaviorDays!).count).toBe(2);
  });

  test("continuous Work spanning midnight is attributed without altering timer/task totals", () => {
    const midnight = new Date(2026, 9, 2).getTime();
    const run = start(midnight - 30 * MINUTE);
    const projected = updateBehaviorDays(run.store, run.state, midnight + 30 * MINUTE);
    expect(projected.behaviorDays?.map(day => day.behaviorScore?.metrics.focusMinutes)).toEqual([30, 30]);
    expect(run.state.totalWorkTime).toBe(0);
    expect(projected.tasks[0].actualFocusMinutes).toBe(7);
    const ended = offDuty({ ...run, store: projected }, midnight + 60 * MINUTE);
    expect(ended.store.behaviorDays?.map(day => day.behaviorScore?.metrics.focusMinutes)).toEqual([30, 60]);
    expect(ended.state.totalWorkTime).toBe(90);
  });

  test("imported segments and legacy session scores do not create or enter daily scores", () => {
    const store = productivity({ segments: [{ taskId: null, startedAt: new Date(T0 - MINUTE).toISOString(), endedAt: new Date(T0).toISOString() }] });
    expect(updateBehaviorDays(store, timer(), T0).behaviorDays ?? []).toEqual([]);
    expect(store.segments).toHaveLength(1);
    expect(recentBehaviorDays([]).total).toBeNull();
  });

  test("legacy timer boundaries without v1 snapshots remain readable without fabricating daily records", () => {
    const store = productivity({ timelineEvents: [
      { id: "legacy-start", type: "focus_started", timestamp: new Date(T0).toISOString() },
      { id: "legacy-stop", type: "focus_stopped", timestamp: new Date(T0 + MINUTE).toISOString() },
    ] });
    expect(updateBehaviorDays(store, timer(), T0 + 2 * MINUTE)).toBe(store);
    expect(store.behaviorDays).toBeUndefined();
  });

  test("historical finalized scores stay identical on subsequent refreshes", () => {
    const first = offDuty(start(), T0 + 60 * MINUTE);
    const historical = updateBehaviorDays(first.store, first.state, T0 + 1440 * MINUTE);
    const saved = structuredClone(historical.behaviorDays);
    expect(updateBehaviorDays(historical, first.state, T0 + 2880 * MINUTE).behaviorDays).toEqual(saved);
  });

  test("recent ten and previous ten use unique scoreable days, not session duration", () => {
    const perfect = day(offDuty(start(), T0 + 60 * MINUTE));
    const days: BehaviorDay[] = Array.from({ length: 21 }, (_, index) => {
      const date = new Date(2026, 8, index + 1);
      const total = index < 10 ? 80 : 100;
      return { ...perfect, date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
        behaviorScore: { ...perfect.behaviorScore!, total, breakDiscipline: total - 70 } };
    });
    expect(recentBehaviorDays(days.slice(0, 19)).trend).toBeNull();
    expect(recentBehaviorDays(days)).toMatchObject({ count: 10, total: 100, trend: 18 });
    expect(recentBehaviorDays(days).days.map(day => day.date)).not.toContain("2026-09-01");
  });
});

describe("Deterministic Windows idle cutoff", () => {
  test("settings default ON at30 minutes and selectable thresholds are strict", () => {
    expect(idleSettings({})).toEqual({ enabled: true, minutes: 30 });
    expect(idleSettings({ auto_off_duty: "false", auto_off_duty_minutes: "45" })).toEqual({ enabled: false, minutes: 45 });
    expect(() => idleSettings({ auto_off_duty_minutes: "29" })).toThrow();
  });

  test("Work at the idle threshold commits only through last input, excluding idle Focus/Break credit", () => {
    const run = start();
    const result = applySystemIdle(run.store, run.state, sampleIdle(T0 + 90 * MINUTE, T0 + 60 * MINUTE), DEFAULT_IDLE_SETTINGS);
    expect(result.state).toMatchObject({ mode: "off_duty", totalWorkTime: 60, savedBreakMinutes: 20 });
    expect(result.store.tasks[0].actualFocusMinutes).toBe(67);
    expect(result.store.behaviorDays?.[0].behaviorScore?.metrics.focusMinutes).toBe(60);
    expect(result.cutoff).toBe(T0 + 60 * MINUTE);
  });

  test("disabled idle protection does nothing", () => {
    const run = start();
    const result = applySystemIdle(run.store, run.state, sampleIdle(T0 + 90 * MINUTE, T0), { enabled: false, minutes: 30 });
    expect(result.state).toBe(run.state);
    expect(result.store).toBe(run.store);
  });

  test.each([[15, true], [30, false], [45, false], [60, false], [90, false]])("threshold %im is respected", (minutes, triggers) => {
    const run = start();
    const result = applySystemIdle(run.store, run.state, sampleIdle(T0 + 40 * MINUTE, T0 + 20 * MINUTE), { enabled: true, minutes });
    expect(result.state.mode === "off_duty").toBe(triggers);
  });

  test.each(["idle", "breaking", "paused", "off_duty"] as const)("%s remains unchanged on system idle", mode => {
    const store = productivity(); const state = timer({ mode });
    const result = applySystemIdle(store, state, sampleIdle(T0 + 90 * MINUTE, T0), DEFAULT_IDLE_SETTINGS);
    expect(result.state).toBe(state);
    expect(result.store).toBe(store);
  });

  test("last input before Work start clamps to Work start, never negative elapsed Focus", () => {
    const run = start();
    const result = applySystemIdle(run.store, run.state, sampleIdle(T0 + 60 * MINUTE, T0 - MINUTE), DEFAULT_IDLE_SETTINGS);
    expect(result.state.totalWorkTime).toBe(0);
    expect(result.store.tasks[0].actualFocusMinutes).toBe(7);
    expect(result.state.savedBreakMinutes).toBe(0);
  });

  test("idle midnight correction only truncates the unfinished Work span", () => {
    const midnight = new Date(2026, 9, 2).getTime();
    const run = start(midnight - 60 * MINUTE);
    const projected = updateBehaviorDays(run.store, run.state, midnight);
    const result = applySystemIdle(projected, run.state, sampleIdle(midnight + 10 * MINUTE, midnight - 20 * MINUTE), DEFAULT_IDLE_SETTINGS);
    expect(result.store.behaviorDays?.filter(day => day.behaviorScore).map(day => day.behaviorScore?.metrics.focusMinutes)).toEqual([40]);
    expect(result.state.totalWorkTime).toBe(40);
  });

  test("backup/reload preserve optional daily data and idle settings without migrating legacy data", () => {
    const run = offDuty(start(), T0 + 60 * MINUTE);
    saveProductivity(run.store);
    localStorage.setItem("jeqqi.preferences", JSON.stringify({ auto_off_duty: "false", auto_off_duty_minutes: "90" }));
    const backup = JSON.stringify(createFullBackup(run.state));
    localStorage.clear(); restoreFullBackup(backup);
    expect(loadProductivity().behaviorDays).toEqual(run.store.behaviorDays);
    expect(idleSettings(JSON.parse(localStorage.getItem("jeqqi.preferences")!))).toEqual({ enabled: false, minutes: 90 });
    saveProductivity(productivity());
    expect(loadProductivity().tasks[0].title).toBe("Opus");
  });
});
