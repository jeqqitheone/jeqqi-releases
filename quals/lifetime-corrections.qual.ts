import { expect, test } from "vitest";
import { MINUTE, T0, productivity, timer, TASK_ID } from "./fixtures.ts";
import { correctLifetimeWork, historicalWorkAvailable, historicalWorkScopes, type LifetimeCorrectionCommand } from "../src/frontend/utils/lifetime-corrections.ts";
import { correctSession } from "../src/frontend/utils/session-corrections.ts";
import { actualFocusMinutes, loadProductivity } from "../src/frontend/utils/productivity.ts";
import { headlineStats } from "../src/frontend/utils/headline-stats.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { localAggregate, localSessions, localSummary } from "../src/frontend/utils/local-history.ts";
import { persistAccounting } from "../src/frontend/utils/accounting-persistence.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { grantReward, rewardBalance, dailySpecialUsage } from "../src/frontend/utils/rewards.ts";
import { applyManualCommand } from "../src/frontend/utils/manual-accounting.ts";
import { breakNativeAt } from "../src/frontend/utils/timer-policy.ts";
import { behaviorDate } from "../src/frontend/utils/behavior-days.ts";

const stamp = (at: number) => new Date(at).toISOString();
const ended = T0 + 60 * MINUTE;
const current = T0 + 2 * 86400000;
const now = current + 35 * MINUTE;
function recorded(fraction = 1 / 3) {
  const store = productivity({ openTaskStartedAt: current, timelineEvents: [
    { id: "session:start", type: "session_started", timestamp: stamp(T0), metadata: { sessionId: "past" } },
    { id: "focus:start", type: "focus_started", timestamp: stamp(T0), metadata: { behaviorVersion: 1, breakFraction: fraction, taskId: TASK_ID, balanceMinutes: 0 } },
    { id: "focus:end", type: "focus_stopped", timestamp: stamp(ended), metadata: { behaviorVersion: 1, breakFraction: fraction, taskId: TASK_ID, balanceMinutes: 60 * fraction, terminal: "session_complete" } },
    { id: "session:end", type: "session_ended", timestamp: stamp(ended), metadata: { sessionId: "past" } },
    { id: "current:start", type: "focus_started", timestamp: stamp(current), metadata: { behaviorVersion: 1, breakFraction: 1 / 4, taskId: TASK_ID, balanceMinutes: 4 } },
  ], segments: [{ taskId: TASK_ID, startedAt: stamp(T0), endedAt: stamp(ended) }], sessionHistory: [
    { id: "past", startedAt: stamp(T0), endedAt: stamp(ended), workTime: 60, breakTime: 0, breakFraction: fraction, intent: null },
  ] });
  store.tasks[0].actualFocusMinutes = 60;
  const state = timer({ mode: "working", sessionId: "current", sessionStartedAt: current, workStartTime: current, totalWorkTime: 0, savedBreakMinutes: 4, breakFraction: 1 / 4 });
  return { store, state };
}
const command = (minutes = 45): LifetimeCorrectionCommand => ({ id: "correction:one", date: behaviorDate(T0), taskId: TASK_ID, minutes, note: "Recorded but not worked" });

test("historical correction preserves the live Work session while all lifetime projections decrease", () => {
  const initial = recorded(); const raw = structuredClone(initial.store);
  const result = correctLifetimeWork(initial.store, initial.state, command(), now);
  expect(result.state).toMatchObject({ totalWorkTime: 0, workStartTime: current, sessionStartedAt: current, mode: "working", savedBreakMinutes: -11 });
  expect(actualFocusMinutes(result.store, TASK_ID, now)).toBe(50);
  const summary = buildAnalyticsSummary(result.store, null, now);
  expect(summary.focus.totalMinutes).toBe(50);
  expect(summary.tasks.find(task => task.taskId === TASK_ID)?.minutes).toBe(50);
  expect(buildAnalyticsSummary(result.store, T0, ended).focus.totalMinutes).toBe(15);
  expect(result.store.segments).toEqual(raw.segments);
  expect(result.store.timelineEvents.slice(0, raw.timelineEvents.length)).toEqual(raw.timelineEvents);
  persistAccounting(result.store, result.state);
  expect(localSessions().find(session => session.id === "past")?.workTime).toBe(15);
  expect(localAggregate().totalWorkTime).toBe(15);
  expect(localSummary("daily")[0].totalWorkTime).toBe(15);
  expect(localSummary("weekly")[0].totalWorkTime).toBe(15);
  const stats = headlineStats(result.state, result.store, localSessions(), now);
  expect(stats.session.workTime).toBe(35);
  expect(stats.lifetime.workTime).toBe(50);
});

test.each([1 / 2, 1 / 3, 1 / 4, 1 / 5])("original historical fraction %s determines credit reversal, never the current ratio", fraction => {
  const { store, state } = recorded(fraction);
  const a = correctLifetimeWork(store, { ...state, breakFraction: 1 / 10 }, command(30), now);
  const b = correctLifetimeWork(store, { ...state, breakFraction: 1 / 2 }, command(30), now);
  expect(a.state.savedBreakMinutes).toBeCloseTo(4 - 30 * fraction, 10);
  expect(a.state.savedBreakMinutes).toBe(b.state.savedBreakMinutes);
  expect(a.store.sessionCorrections?.[0]).toMatchObject({ scope: "historical", correctionId: "correction:one", normalCreditReversed: 30 * fraction, historicalDate: behaviorDate(T0) });
});

test("historical correction can expose debt and records the original wallet consequence", () => {
  const { store, state } = recorded();
  const result = correctLifetimeWork(store, state, command(45), now);
  expect(result.state.savedBreakMinutes).toBe(-11);
  expect(result.store.sessionCorrections?.[0]).toMatchObject({ walletBefore: 4 + 35 / 4, walletAfter: -11 + 35 / 4, note: "Recorded but not worked" });
  expect(result.store.timelineEvents.at(-2)?.metadata).toMatchObject({ scope: "historical", minutes: 45, normalCreditReversed: 15, correctionId: "correction:one" });
});

test("selection rejects live, manual, ambiguous and already removed Work", () => {
  const { store, state } = recorded();
  expect(historicalWorkAvailable(store, state, command(), now)).toBe(60);
  expect(historicalWorkScopes(store, state, now)).toEqual([{ date: behaviorDate(T0), taskId: TASK_ID, minutes: 60 }]);
  expect(historicalWorkAvailable(store, state, { date: behaviorDate(current), taskId: TASK_ID }, now)).toBe(0);
  expect(() => correctLifetimeWork(store, state, command(61), now)).toThrow();
  const unsupported = { ...store, timelineEvents: store.timelineEvents.map(event => event.id === "focus:end" ? { ...event, metadata: { ...event.metadata, breakFraction: 1 / 5 } } : event) };
  expect(historicalWorkAvailable(unsupported, state, command(), now)).toBe(0);
  expect(() => correctLifetimeWork(unsupported, state, command(1), now)).toThrow();
  const corrected = correctLifetimeWork(store, state, command(60), now);
  expect(historicalWorkAvailable(corrected.store, corrected.state, command(), now)).toBe(0);
});

test("one command is idempotent through replay, reload and full backup/restore", () => {
  const { store, state } = recorded(); const applied = correctLifetimeWork(store, state, command(20), now);
  expect(correctLifetimeWork(applied.store, applied.state, command(20), now)).toEqual(applied);
  expect(() => correctLifetimeWork(applied.store, applied.state, command(21), now)).toThrow();
  persistAccounting(applied.store, applied.state);
  const backup = createFullBackup(); localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  expect(loadProductivity().sessionCorrections).toEqual(applied.store.sessionCorrections);
  expect(correctLifetimeWork(loadProductivity(), applied.state, command(20), now)).toEqual({ store: loadProductivity(), state: applied.state });
  expect(localSessions().find(session => session.id === "past")?.workTime).toBe(40);
});

test("current-session correction remains a separate available action", () => {
  const { store, state } = recorded();
  const lifetime = correctLifetimeWork(store, state, command(20), now);
  const session = correctSession(lifetime.store, lifetime.state, "work", 5, now);
  expect(session.state.totalWorkTime).toBe(30);
  expect(session.store.sessionCorrections?.map(entry => entry.scope ?? "session")).toEqual(["historical", "session"]);
  expect(actualFocusMinutes(session.store, TASK_ID, now)).toBe(70);
});

test("a selected local date clips an overnight historical interval and preserves other dates", () => {
  const start = new Date(2026, 9, 1, 23, 50).getTime(); const midnight = new Date(2026, 9, 2).getTime(); const end = midnight + 10 * MINUTE;
  const { store, state } = recorded();
  store.segments = [{ taskId: TASK_ID, startedAt: stamp(start), endedAt: stamp(end) }];
  store.sessionHistory = [{ id: "overnight", intent: null, startedAt: stamp(start), endedAt: stamp(end), workTime: 20, breakTime: 0 }];
  store.tasks[0].actualFocusMinutes = 20;
  store.timelineEvents = store.timelineEvents.filter(event => event.id.startsWith("focus:")).map(event => ({ ...event, timestamp: stamp(event.type === "focus_started" ? start : end) }));
  expect(historicalWorkAvailable(store, state, { date: behaviorDate(start), taskId: TASK_ID }, now)).toBe(10);
  const result = correctLifetimeWork(store, state, { ...command(10), date: behaviorDate(start) }, now);
  expect(buildAnalyticsSummary(result.store, start, midnight).focus.totalMinutes).toBe(0);
  expect(buildAnalyticsSummary(result.store, midnight, end).focus.totalMinutes).toBe(10);
});


test("historical removal reconciles completed reward basis and the original local-day cap without minting new rewards", () => {
  const { store, state } = recorded();
  store.tasks[0].status = "completed"; store.tasks[0].completedAt = stamp(ended);
  store.economy = { version: 1, migratedAt: T0, retiredTaskIds: [], open: null, plans: [{ taskId: TASK_ID, startedAt: T0, estimateMinutes: 60, continuity: true, forfeitedAt: null, continuityReason: "eligible" }], grants: [], reversals: [] };
  store.segments[0].earning = { version: 1, source: "tracked", sessionId: "past", taskId: TASK_ID, start: T0, fraction: 1 / 3 };
  const rewarded = grantReward(store, TASK_ID, ended, 0);
  expect(rewardBalance(rewarded)).toBe(1);
  const result = correctLifetimeWork(rewarded, state, command(30), now);
  expect(rewardBalance(result.store)).toBe(.4);
  expect(result.store.sessionCorrections?.[0].rewardAdjustment).toBe(-.6);
  expect(result.store.economy?.grants).toEqual(rewarded.economy?.grants);
  expect(result.store.economy?.reversals).toHaveLength(1);
  expect(result.store.economy?.reversals[0]).toMatchObject({ delta: -.6, work: 30, credit: 10, date: behaviorDate(ended) });
  expect(dailySpecialUsage(result.store, behaviorDate(ended))).toBe(.4);
  expect(dailySpecialUsage(result.store, behaviorDate(now))).toBe(0);
  const repeated = correctLifetimeWork(result.store, result.state, command(30), now);
  expect(repeated.store.economy?.reversals).toHaveLength(1);
  persistAccounting(result.store, result.state);
  const backup = createFullBackup(); localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  expect(loadProductivity().economy).toEqual(result.store.economy);
  expect(loadProductivity().segments[0].earning).toEqual(store.segments[0].earning);
});

test("a correction cannot newly grant Accuracy Bonus after removing over-estimate Work", () => {
  const { store, state } = recorded(); const finished = T0 + 75 * MINUTE;
  store.tasks[0].status = "completed"; store.tasks[0].actualFocusMinutes = 75; store.tasks[0].completedAt = stamp(finished);
  store.segments[0].endedAt = stamp(finished); store.sessionHistory![0].endedAt = stamp(finished); store.sessionHistory![0].workTime = 75;
  store.timelineEvents = store.timelineEvents.map(event => event.id === "focus:end" || event.id === "session:end" ? { ...event, timestamp: stamp(finished) } : event);
  store.economy = { version: 1, migratedAt: T0, retiredTaskIds: [], open: null, plans: [{ taskId: TASK_ID, startedAt: T0, estimateMinutes: 60, continuity: true, forfeitedAt: null, continuityReason: "eligible" }], grants: [], reversals: [] };
  store.segments[0].earning = { version: 1, source: "tracked", sessionId: "past", taskId: TASK_ID, start: T0, fraction: 1 / 3 };
  const rewarded = grantReward(store, TASK_ID, finished, 0);
  expect(rewarded.economy?.grants[0].accuracy).toBe(false);
  expect(rewardBalance(rewarded)).toBe(1);
  const result = correctLifetimeWork(rewarded, state, command(15), now);
  expect(rewardBalance(result.store)).toBe(.8);
  expect(result.store.economy?.grants[0].accuracy).toBe(false);
  expect(result.store.economy?.reversals[0].delta).toBeCloseTo(-.2,12);
});

test("historical correction during voluntary debt Break preserves current Work, existing grace and future spending", () => {
  const { store } = recorded(); store.openTaskStartedAt = null;
  const state = timer({ mode: "breaking", sessionId: "current", sessionStartedAt: current, totalWorkTime: 35,
    breakStartTime: current, savedBreakMinutes: 2, breakLimitAt: current + 2 * MINUTE, breakGraceEndsAt: current + 3 * MINUTE, breakEndBalance: 0 });
  const before = breakNativeAt(state, now);
  const result = correctLifetimeWork(store, state, command(30), now);
  expect(result.state.totalWorkTime).toBe(35); expect(result.state.totalBreakTime).toBe(35);
  expect(breakNativeAt(result.state, now)).toBe(before - 10);
  expect(breakNativeAt(result.state, now + MINUTE)).toBe(before - 11);
  expect(result.state.breakGraceEndsAt).toBe(state.breakGraceEndsAt);
  expect(result.state.breakGraceUsed).toBe(true);
});

test("a date/task correction spans distinct historical sessions with each original ratio and immutable audit grouping", () => {
  const { store, state } = recorded(); const nextStart = T0 + 120 * MINUTE; const nextEnd = nextStart + 30 * MINUTE;
  store.openTaskStartedAt = null;
  store.tasks[0].actualFocusMinutes = 90;
  store.segments.push({ taskId: TASK_ID, startedAt: stamp(nextStart), endedAt: stamp(nextEnd) });
  store.sessionHistory!.push({ id: "past:second", intent: null, startedAt: stamp(nextStart), endedAt: stamp(nextEnd), workTime: 30, breakTime: 0 });
  store.timelineEvents.push({ id: "second:start", type: "focus_started", timestamp: stamp(nextStart), metadata: { behaviorVersion: 1, breakFraction: 1 / 4, taskId: TASK_ID, balanceMinutes: 0 } },
    { id: "second:end", type: "focus_stopped", timestamp: stamp(nextEnd), metadata: { behaviorVersion: 1, breakFraction: 1 / 4, taskId: TASK_ID, balanceMinutes: 7.5 } });
  const result = correctLifetimeWork(store, state, command(75), now);
  expect(result.store.sessionCorrections).toHaveLength(2);
  expect(result.store.sessionCorrections?.map(entry => entry.sessionId)).toEqual(["past:second", "past"]);
  expect(result.store.sessionCorrections?.map(entry => entry.normalCreditReversed)).toEqual([7.5, 15]);
  expect(result.state.savedBreakMinutes).toBe(4 - 22.5);
  expect(actualFocusMinutes(result.store, TASK_ID, now)).toBe(15);
  persistAccounting(result.store, result.state);
  expect(localSessions().filter(session => session.id === "past" || session.id === "past:second").map(session => session.workTime)).toEqual([0, 15]);
  expect(localAggregate().totalWorkTime).toBe(15);
});


test("imported segments cannot borrow another task's native earning boundaries; manual additions stay outside selection", () => {
  const { store, state } = recorded();
  store.segments.push({ taskId: null, startedAt: stamp(T0 + MINUTE), endedAt: stamp(T0 + 5 * MINUTE) });
  store.manualEntries = applyManualCommand(store, { action: "add", id: "manual", entryId: "manual", data: { kind: "work", date: behaviorDate(T0), minutes: 90, ratio: 2, taskId: TASK_ID, taskTitle: "Opus", note: "Manual Work" } }, T0, state.savedBreakMinutes).manualEntries;
  expect(historicalWorkAvailable(store, state, command(), now)).toBe(60);
  expect(historicalWorkAvailable(store, state, { date: behaviorDate(T0), taskId: null }, now)).toBe(0);
});

test("native task switches retain exact task selection inside one original earning interval", () => {
  const { store, state } = recorded(); const boundary = T0 + 20 * MINUTE;
  store.tasks.push({ ...store.tasks[0], id: "other", title: "Other", actualFocusMinutes: 40 }); store.tasks[0].actualFocusMinutes = 20;
  store.segments = [{ taskId: TASK_ID, startedAt: stamp(T0), endedAt: stamp(boundary) }, { taskId: "other", startedAt: stamp(boundary), endedAt: stamp(ended) }];
  store.timelineEvents.push({ id: "switch", type: "task_changed", timestamp: stamp(boundary), metadata: { oldTaskId: TASK_ID, newTaskId: "other" } });
  expect(historicalWorkAvailable(store, state, command(), now)).toBe(20);
  expect(historicalWorkAvailable(store, state, { date: behaviorDate(T0), taskId: "other" }, now)).toBe(40);
  const result = correctLifetimeWork(store, state, { ...command(10), taskId: "other" }, now);
  expect(actualFocusMinutes(result.store, "other", now)).toBe(30);
  expect(actualFocusMinutes(result.store, TASK_ID, now)).toBe(55);
  expect(buildAnalyticsSummary(result.store, T0, ended).tasks.map(task => [task.taskId, task.minutes])).toEqual([[TASK_ID, 20], ["other", 30]]);
});

test("historical audit rejects corrupted original credit or upward wallet changes before backup writes", () => {
  const { store, state } = recorded(); const result = correctLifetimeWork(store, state, command(15), now);
  persistAccounting(result.store, result.state); const backup = createFullBackup();
  backup.productivity.sessionCorrections[0].normalCreditReversed = 100;
  const before = localStorage.getItem("thirdtimer_productivity_v1");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(localStorage.getItem("thirdtimer_productivity_v1")).toBe(before);
});

test("deleted-task native provenance remains correctable as No Task without duplicating its archived segment", () => {
  const { store, state } = recorded();
  store.segments[0].earning = { version: 1, source: "tracked", sessionId: "past", taskId: TASK_ID, start: T0, fraction: 1 / 3 };
  store.economy = { version: 1, migratedAt: T0, retiredTaskIds: [], open: null, plans: [], grants: [], reversals: [] };
  store.sessionHistory![0].focusSegments = structuredClone(store.segments);
  store.tasks = []; store.activeTaskId = null; store.openTaskStartedAt = null;
  store.segments[0].taskId = null;
  const scope = { ...command(30), taskId: null };
  expect(historicalWorkAvailable(store, state, scope, now)).toBe(60);
  const result = correctLifetimeWork(store, state, scope, now);
  expect(result.state.savedBreakMinutes).toBe(-6);
  expect(historicalWorkAvailable(result.store, result.state, scope, now)).toBe(30);
  persistAccounting(result.store, result.state);
  expect(localSessions().find(session => session.id === "past")?.focusSegments).toHaveLength(1);
  expect(localSessions().find(session => session.id === "past")?.workTime).toBe(30);
});
