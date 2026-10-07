import { expect, test } from "vitest";
import { MINUTE, T0, productivity, timer, TASK_ID } from "./fixtures.ts";
import { canResetWallet, expireBreak, transitionTracking, resetSession, clearBreakWallet, startOffDuty } from "../src/frontend/utils/timer-actions.ts";
import { correctSession, correctionAvailable, runningMinutes } from "../src/frontend/utils/session-corrections.ts";
import { actualFocusMinutes, formatDuration, completionFeedback, actionableTasks } from "../src/frontend/utils/productivity.ts";
import { recordBehaviorBoundary } from "../src/frontend/utils/behavior-session.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { persistAccounting, recoverAccounting } from "../src/frontend/utils/accounting-persistence.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { loadProductivity, saveProductivity, switchTask } from "../src/frontend/utils/productivity.ts";
import { settleSession, reopenSession } from "../src/frontend/utils/session-corrections.ts";
import { updateBehaviorDays } from "../src/frontend/utils/behavior-days.ts";
import { vi } from "vitest";
import { headlineStats } from "../src/frontend/utils/headline-stats.ts";
import { applyManualCommand } from "../src/frontend/utils/manual-accounting.ts";

test.each([0, 1, 2, 3, 4, 5, 6])("wallet reset follows local day %s", day => {
  expect(canResetWallet(new Date(2026, 9, 4 + day).getTime())).toBe(day === 0 || day === 6);
});
test("Break rejects zero and old debt at the policy boundary", () => {
  for (const balance of [0, -10]) {
    const state = timer({ mode: "tracking_paused", sessionStartedAt: T0, savedBreakMinutes: balance });
    expect(transitionTracking(state, "breaking", T0).newState).toBe(state);
  }
});
test("late Break tick stops at the exact cutoff without new debt", () => {
  const state = timer({ mode: "tracking_paused", sessionStartedAt: T0, savedBreakMinutes: 2 });
  const breaking = transitionTracking(state, "breaking", T0).newState;
  const result = expireBreak(breaking, T0 + 10 * MINUTE);
  expect(result!.newState).toMatchObject({ mode: "tracking_paused", savedBreakMinutes: 0, totalBreakTime: 2 });
  expect(result!.currentTime).toBe(T0 + 2 * MINUTE);
  expect(expireBreak(result!.newState, T0 + 11 * MINUTE)).toBeNull();
});
test.each([[360, "6 h"], [390, "6 h 30 min"], [90, "1 h 30 min"], [45, "45 min"], [0.7, "42 sec"]])("duration %s is %s", (minutes, display) => expect(formatDuration(minutes as number)).toBe(display));
test("completion comparison uses revised estimate and actual focused Work", () => {
  const store = productivity(); store.tasks[0].actualFocusMinutes = 318; store.tasks[0].estimateMinutes = 360;
  expect(completionFeedback(store, store.tasks[0], T0)).toBe("Finished 42 min under estimate");
  store.tasks[0].estimateMinutes = 240;
  expect(completionFeedback(store, store.tasks[0], T0)).toBe("Finished 1 h 18 min over estimate");
  store.tasks[0].estimateMinutes = 318;
  expect(completionFeedback(store, store.tasks[0], T0)).toBe("Finished exactly on estimate");
  store.tasks[0].estimateMinutes = null;
  expect(completionFeedback(store, store.tasks[0], T0)).toBeNull();
});
test("actionable tasks include undated, due today and overdue, exclude completed and future", () => {
  const store = productivity(); const task = store.tasks[0];
  store.tasks = [task, { ...task, id: "past", dueDate: "2026-09-30" }, { ...task, id: "today", dueDate: "2026-10-01" }, { ...task, id: "future", dueDate: "2026-10-02" }, { ...task, id: "done", status: "completed" }];
  expect(actionableTasks(store, T0).map(task => task.id)).toEqual([TASK_ID, "past", "today"]);
});
test("Work correction reverses the earning ratio, task focus and analytics without rewriting raw history", () => {
  let state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "current" });
  let store = recordBehaviorBoundary(productivity(), state, "start", T0);
  const raw = structuredClone(store);
  const result = correctSession(store, state, "work", 5, T0 + 15 * MINUTE);
  expect(result.state.totalWorkTime).toBe(10);
  expect(result.state.savedBreakMinutes).toBeCloseTo(10 / 3);
  expect(actualFocusMinutes(result.store, TASK_ID, T0 + 15 * MINUTE)).toBe(17);
  expect(buildAnalyticsSummary(result.store, null, T0 + 15 * MINUTE).focus.totalMinutes).toBe(10);
  expect(result.store.timelineEvents.slice(0, raw.timelineEvents.length)).toEqual(raw.timelineEvents);
  expect(result.store.sessionCorrections).toHaveLength(1);
  expect(() => correctSession(result.store, result.state, "work", 11, T0 + 15 * MINUTE)).toThrow();
  expect(correctionAvailable(result.store, result.state, "work", T0 + 15 * MINUTE)).toBe(10);
});
test("Break correction restores consumption and cannot touch an ended session", () => {
  const state = timer({ mode: "breaking", breakStartTime: T0, sessionStartedAt: T0, sessionId: "current", savedBreakMinutes: 10, breakLimitAt: T0 + 10 * MINUTE });
  const store = productivity({ timelineEvents: [{ id: "rest", type: "break_started", timestamp: new Date(T0).toISOString() }] });
  const result = correctSession(store, state, "break", 2, T0 + 5 * MINUTE);
  expect(result.state).toMatchObject({ totalBreakTime: 3, savedBreakMinutes: 7 });
  expect(buildAnalyticsSummary(result.store, null, T0 + 5 * MINUTE).tracked.breakMinutes).toBe(3);
  expect(() => correctSession(result.store, { ...result.state, mode: "off_duty" }, "break", 1, T0 + 5 * MINUTE)).toThrow();
});

test("latest-first Work correction spans original ratios and tasks", () => {
  let state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "mixed", breakFraction: 1 / 2 });
  let store = recordBehaviorBoundary(productivity(), state, "start", T0);
  store.tasks.push({ ...store.tasks[0], id: "other", actualFocusMinutes: 0 });
  store = switchTask(store, "other", T0 + 10 * MINUTE, true);
  const settled = settleSession(store, state, T0 + 15 * MINUTE);
  state = { ...settled.state, breakFraction: 1 / 5 };
  store = reopenSession(settled.store, state, T0 + 15 * MINUTE);
  const result = correctSession(store, state, "work", 12, T0 + 20 * MINUTE);
  expect(result.state.totalWorkTime).toBe(8);
  expect(result.state.savedBreakMinutes).toBeCloseTo(4, 10);
  expect(actualFocusMinutes(result.store, TASK_ID, T0 + 20 * MINUTE)).toBe(15);
  expect(actualFocusMinutes(result.store, "other", T0 + 20 * MINUTE)).toBe(0);
  const summary = buildAnalyticsSummary(result.store, null, T0 + 20 * MINUTE);
  expect(summary.focus.totalMinutes).toBe(8);
  expect(summary.debt.breakEarnedMinutes).toBeCloseTo(4, 10);
});
test.each(["work", "break"] as const)("%s correction preserves midnight allocation", kind => {
  const start = new Date(2026, 9, 3, 23, 50).getTime(); const midnight = new Date(2026, 9, 4).getTime(); const end = midnight + 10 * MINUTE;
  const state = timer({ mode: kind === "work" ? "working" : "breaking", workStartTime: kind === "work" ? start : null,
    breakStartTime: kind === "break" ? start : null, breakLimitAt: kind === "break" ? end + MINUTE : null,
    sessionStartedAt: start, sessionId: "midnight", savedBreakMinutes: 21, breakFraction: 1 / 3 });
  const store = kind === "work" ? recordBehaviorBoundary(productivity(), state, "start", start) : productivity({ timelineEvents: [{ id: "midnight-rest", type: "break_started", timestamp: new Date(start).toISOString(), metadata: { balanceAtStart: 21 } }] });
  const result = correctSession(store, state, kind, 15, end);
  const yesterday = buildAnalyticsSummary(result.store, start, midnight);
  const today = buildAnalyticsSummary(result.store, midnight, end);
  expect(kind === "work" ? yesterday.focus.totalMinutes : yesterday.tracked.breakMinutes).toBe(5);
  expect(kind === "work" ? today.focus.totalMinutes : today.tracked.breakMinutes).toBe(0);
  expect(kind === "work" ? yesterday.debt.breakEarnedMinutes : yesterday.debt.breakTakenMinutes).toBeCloseTo(kind === "work" ? 5 / 3 : 5, 10);
});
test("corrections, raw history and zero totals survive backup and reload", () => {
  const state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "reload" });
  const store = recordBehaviorBoundary(productivity(), state, "start", T0);
  const result = correctSession(store, state, "work", 10, T0 + 10 * MINUTE);
  persistAccounting(result.store, result.state);
  const backup = createFullBackup(); localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  expect(loadProductivity().sessionCorrections).toEqual(result.store.sessionCorrections);
  expect(actualFocusMinutes(loadProductivity(), TASK_ID, T0 + 10 * MINUTE)).toBe(7);
  expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!).totalWorkTime).toBe(0);
});
test("full Work exclusion clears the cached daily score without erasing raw events", () => {
  const state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "score" });
  let store = recordBehaviorBoundary(productivity(), state, "start", T0);
  store = updateBehaviorDays(store, state, T0 + 10 * MINUTE);
  expect(store.behaviorDays![0].behaviorScore!.metrics.focusMinutes).toBe(10);
  const result = correctSession(store, state, "work", 10, T0 + 10 * MINUTE);
  const corrected = updateBehaviorDays(result.store, result.state, T0 + 10 * MINUTE, T0);
  expect(corrected.behaviorDays![0].behaviorScore).toBeUndefined();
  expect(corrected.timelineEvents[0]).toEqual(store.timelineEvents[0]);
});
test("an interrupted ledger/timer save is completed once on recovery", () => {
  const state = timer({ mode: "tracking_paused", trackingPausedAt: T0, sessionStartedAt: T0, savedBreakMinutes: 3 });
  const store = productivity();
  const write = localStorage.setItem.bind(localStorage);
  const spy = vi.spyOn(localStorage, "setItem").mockImplementation((key, value) => { if (key === "jeqqi.timerState") throw new Error("interrupt"); write(key, value); });
  expect(() => persistAccounting(store, state)).toThrow("interrupt"); spy.mockRestore();
  recoverAccounting();
  expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!)).toEqual(state);
  expect(localStorage.getItem("jeqqi.accountingTransaction")).toBeNull();
  expect(() => recoverAccounting()).not.toThrow();
});
test("malformed correction backup fails before writes", () => {
  saveProductivity(productivity()); const backup = createFullBackup();
  backup.productivity.sessionCorrections = [{ id: "bad", slices: [] }];
  const writes = vi.spyOn(localStorage, "setItem");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow(); expect(writes).not.toHaveBeenCalled();
});


test("subtracting seconds repeatedly preserves wallet and task equations", () => {
  const state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "seconds" });
  let result = { state, store: recordBehaviorBoundary(productivity(), state, "start", T0) };
  for (let i = 0; i < 10; i++) result = correctSession(result.store, result.state, "work", 0.7, T0 + 10 * MINUTE);
  expect(result.state.totalWorkTime).toBeCloseTo(3, 10);
  expect(result.state.savedBreakMinutes).toBeCloseTo(1, 10);
  expect(actualFocusMinutes(result.store, TASK_ID, T0 + 10 * MINUTE)).toBeCloseTo(10, 10);
  expect(buildAnalyticsSummary(result.store, null, T0 + 10 * MINUTE).focus.totalMinutes).toBeCloseTo(3, 10);
});


test("both wallet-reset actions refuse weekday clears and permit weekends", () => {
  const state = timer({ savedBreakMinutes: -5 });
  for (const day of [3, 5]) {
    const at = new Date(2026, 9, day, 12).getTime(); vi.setSystemTime(at);
    const allowed = day === 3;
    for (const reset of [clearBreakWallet(state, at), resetSession(state)]) {
      expect(reset.newState.savedBreakMinutes).toBe(allowed ? 0 : -5);
      expect(reset.newState === state).toBe(!allowed);
    }
  }
});

test("reversing mistakenly earned Work credit exposes spent-credit debt without adding voluntary Break debt", () => {
  let state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "spent" });
  let store = recordBehaviorBoundary(productivity(), state, "start", T0);
  const settled = settleSession(store, state, T0 + 15 * MINUTE);
  state = transitionTracking(settled.state, "breaking", T0 + 15 * MINUTE).newState;
  store = reopenSession(settled.store, state, T0 + 15 * MINUTE);
  const result = correctSession(store, state, "work", 15, T0 + 19 * MINUTE);
  expect(result.state.savedBreakMinutes).toBe(-4);
  expect(result.state.totalWorkTime).toBe(0);
  const expired = expireBreak(result.state, T0 + 20 * MINUTE)!;
  expect(expired.newState).toMatchObject({ mode: "tracking_paused", totalBreakTime: 4, savedBreakMinutes: -4 });
  expect(transitionTracking(expired.newState, "breaking", T0 + 20 * MINUTE).newState).toBe(expired.newState);
});


test("removing all native Work does not shift the native baseline or discard manual lifetime totals", () => {
  const state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "baseline" });
  let store = recordBehaviorBoundary(productivity(), state, "start", T0);
  store = applyManualCommand(store, { action: "add", id: "manual", entryId: "manual", data: { kind: "work", date: "2026-10-01", minutes: 5, ratio: 3, taskId: null, taskTitle: null, note: "" } }, T0, 0);
  const corrected = correctSession(store, state, "work", 10, T0 + 10 * MINUTE);
  const result = headlineStats({ ...corrected.state, mode: "off_duty", sessionEndedAt: T0 + 10 * MINUTE }, corrected.store, [], T0 + 10 * MINUTE);
  expect(result.baseline).toBe(T0);
  expect(result.lifetime.workTime).toBe(5);
});


test("corrected overnight focus is clipped consistently in the comparison window", () => {
  const start = new Date(2026, 9, 3, 23, 50).getTime(); const midnight = new Date(2026, 9, 4).getTime(); const at = midnight + 10 * MINUTE;
  const state = timer({ mode: "working", workStartTime: start, sessionStartedAt: start, sessionId: "compare" });
  const result = correctSession(recordBehaviorBoundary(productivity(), state, "start", start), state, "work", 2, at);
  const summary = buildAnalyticsSummary(result.store, midnight, at);
  expect(summary.focus.totalMinutes).toBe(8);
  expect(summary.comparison.focusMinutes).toBe(10);
});


test("a legacy interval with an unrecorded ratio change cannot reverse a guessed amount of credit", () => {
  const original = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "legacy-ratio" });
  const store = recordBehaviorBoundary(productivity(), original, "start", T0);
  const changed = { ...original, breakFraction: 1 / 5 };
  const before = structuredClone({ store, changed });
  expect(correctionAvailable(store, changed, "work", T0 + 10 * MINUTE)).toBe(0);
  expect(() => correctSession(store, changed, "work", 5, T0 + 10 * MINUTE)).toThrow();
  expect({ store, changed }).toEqual(before);
});


test("ratio settlement preserves the visible Work run and intentional Resume begins a new run", () => {
  let state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "clock" });
  let store = recordBehaviorBoundary(productivity(), state, "start", T0);
  const settled = settleSession(store, state, T0 + 3 * MINUTE);
  state = { ...settled.state, breakFraction: 1 / 5 }; store = reopenSession(settled.store, state, T0 + 3 * MINUTE);
  expect(runningMinutes(store, state, T0 + 4 * MINUTE)).toBe(4);
  store = recordBehaviorBoundary(store, state, "stop", T0 + 4 * MINUTE);
  state = transitionTracking(state, "paused", T0 + 4 * MINUTE).newState;
  state = transitionTracking(state, "working", T0 + 6 * MINUTE).newState;
  store = recordBehaviorBoundary(store, state, "start", T0 + 6 * MINUTE);
  expect(runningMinutes(store, state, T0 + 7 * MINUTE)).toBe(1);
});


test("fractional Break budgets with manual credit finish at exact zero on late exit", () => {
  const state = timer({ mode: "tracking_paused", trackingPausedAt: T0, sessionStartedAt: T0, savedBreakMinutes: 0.1 });
  const wallet = (native: number) => native + 0.2;
  const breaking = transitionTracking(state, "breaking", T0, wallet).newState;
  const ended = startOffDuty(breaking, T0 + MINUTE).newState;
  expect(wallet(ended.savedBreakMinutes)).toBe(0);
  expect(ended.totalBreakTime).toBe(wallet(state.savedBreakMinutes));
});


test("correction notes round-trip without changing accounting or older records", () => {
  const state = timer({ mode: "working", sessionStartedAt: T0, workStartTime: T0, totalWorkTime: 0, totalBreakTime: 0, savedBreakMinutes: 0 });
  const store = recordBehaviorBoundary(productivity({ segments: [], openTaskStartedAt: null }), state, "start", T0);
  const old = correctSession(store, state, "work", 5, T0 + 12 * MINUTE);
  const annotated = correctSession(store, state, "work", 5, T0 + 12 * MINUTE, "Exact correction note");
  expect(annotated.state).toEqual(old.state);
  expect(annotated.store.sessionCorrections?.[0].note).toBe("Exact correction note");
  expect(old.store.sessionCorrections?.[0]).not.toHaveProperty("note");
  saveProductivity(annotated.store); expect(loadProductivity().sessionCorrections?.[0].note).toBe("Exact correction note");
  const invalid = { ...annotated.store, sessionCorrections: annotated.store.sessionCorrections!.map(entry => ({ ...entry, note: 42 })) };
  expect(() => saveProductivity(invalid as unknown as typeof store)).toThrow();
});
