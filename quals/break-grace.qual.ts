import { expect, test } from "vitest";
import { timer, productivity, T0, MINUTE } from "./fixtures.ts";
import { transitionTracking, startOffDuty } from "../src/frontend/utils/timer-actions.ts";
import { breakNativeAt, breakMinutesAt } from "../src/frontend/utils/timer-policy.ts";
import { settleSession, correctSession } from "../src/frontend/utils/session-corrections.ts";
import { appendProductivityEvent } from "../src/frontend/utils/productivity.ts";
import { breakMetadata, breakBudget } from "../src/frontend/utils/timer-policy.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { updateBehaviorDays } from "../src/frontend/utils/behavior-days.ts";
import { recordBehaviorBoundary, recordWalletEmpty } from "../src/frontend/utils/behavior-session.ts";
import { applySystemIdle } from "../src/frontend/utils/system-idle.ts";
import { saveState, loadState } from "../src/frontend/utils/state-persistence.ts";

const begin = (seconds = 5, grace = 60, at = T0) => transitionTracking(timer({ mode: "working", workStartTime: at,
  sessionStartedAt: at, savedBreakMinutes: seconds / 60, breakDebtGraceSeconds: grace }), "breaking", at).newState;

test("A: zero holds for 59 seconds of grace and Break elapsed remains uncapped", () => {
  const state = begin();
  expect(state.mode).toBe("breaking");
  expect(breakNativeAt(state, T0 + 64000)).toBe(0);
  expect(breakMinutesAt(state, T0 + 64000)).toBeCloseTo(64 / 60);
});
test("B: full grace followed by one second charges exactly one second", () => {
  const state = begin();
  expect(breakNativeAt(state, T0 + 65000)).toBe(0);
  expect(breakNativeAt(state, T0 + 66000)).toBe(-1 / 60);
});
test.each(["tracking_paused", "working", "paused"] as const)("C/D/G: ending grace into %s creates no debt or retroactive Away charge", mode => {
  const state = transitionTracking(begin(), mode, T0 + 50000).newState;
  expect(state.savedBreakMinutes).toBe(0);
  expect(state.totalBreakTime).toBeCloseTo(50 / 60);
  const ended = startOffDuty(state, T0 + 65000).newState;
  expect(ended.savedBreakMinutes).toBeCloseTo(mode === "working" ? 15 / 60 / 3 : 0);
});
test("E/F: system input and idle never reset grace or already-active debt", () => {
  for (const at of [T0 + 60000, T0 + 70000, T0 + 130000, T0 + 60 * MINUTE]) {
    const state = begin();
    for (const lastInputAt of [T0, at]) {
      const result = applySystemIdle(productivity(), state, { observedAt: at, lastInputAt, idleMillis: at - lastInputAt }, { enabled: true, minutes: 15 });
      expect(result.state).toBe(state);
      expect(breakNativeAt(result.state, at)).toBe(breakNativeAt(state, at));
    }
  }
});
test("restoring positive credit after grace began cannot renew grace at a later accounting boundary", () => {
  const settled = settleSession(productivity(), begin(), T0 + 50000).state;
  const credited = { ...settled, savedBreakMinutes: 1, ...breakBudget(1, 1, 0, T0 + 50000, 60, settled) };
  const again = settleSession(productivity(), credited, T0 + 60000).state;
  expect(again.breakGraceEndsAt).toBe(T0 + 65000);
  expect(breakNativeAt(again, T0 + 111000)).toBeCloseTo(-1 / 60);
});
test("H: reload preserves the original absolute grace deadline", async () => {
  await saveState(begin());
  const restored = (await loadState())!;
  expect(breakNativeAt(restored, T0 + 64000)).toBe(0);
  expect(breakNativeAt(restored, T0 + 66000)).toBe(-1 / 60);
});
test("I: midnight settlement cannot restart grace or lose Break elapsed", () => {
  const midnight = new Date(2026, 9, 8).getTime();
  const state = begin(5, 60, midnight - 30000);
  const settled = settleSession(productivity(), state, midnight);
  expect(settled.state.savedBreakMinutes).toBe(0);
  expect(breakNativeAt(settled.state, midnight + 34000)).toBe(0);
  expect(breakNativeAt(settled.state, midnight + 36000)).toBe(-1 / 60);
  expect(startOffDuty(settled.state, midnight + 36000).newState.totalBreakTime).toBeCloseTo(66 / 60);
});
test.each([0, 30, 60, 120, 300])("grace duration %s seconds has no retroactive spending", grace => {
  const state = begin(10, grace);
  expect(breakNativeAt(state, T0 + (10 + grace + 20) * 1000)).toBeCloseTo(-20 / 60);
});
test("already-negative starting balance spends immediately without new grace", () => {
  const state = begin(-60);
  expect(state.mode).toBe("breaking");
  expect(breakNativeAt(state, T0 + MINUTE)).toBe(-2);
});
test("settlement after debt began cannot grant another grace", () => {
  const settled = settleSession(productivity(), begin(), T0 + 70000);
  expect(breakNativeAt(settled.state, T0 + 75000)).toBeCloseTo(-10 / 60);
});
test("Break correction during grace cannot refund unspent credit", () => {
  const state = begin();
  const store = appendProductivityEvent(productivity(), "break_started", T0, { balanceAtStart: 5 / 60, ...breakMetadata(state) });
  const corrected = correctSession(store, state, "break", 30 / 60, T0 + 50000);
  expect(corrected.state.savedBreakMinutes).toBe(0);
  expect(corrected.state.totalBreakTime).toBeCloseTo(20 / 60);
  expect(breakNativeAt(corrected.state, T0 + 66000)).toBe(-1 / 60);
});
test("analytics exclude grace from debt while preserving normal Break elapsed", () => {
  const state = begin();
  let store = appendProductivityEvent(productivity(), "break_started", T0, { balanceAtStart: 5 / 60, ...breakMetadata(state) });
  store = appendProductivityEvent(store, "break_ended", T0 + 85000, { balanceAtEnd: breakNativeAt(state, T0 + 85000) });
  const summary = buildAnalyticsSummary(store, null, T0 + 85000);
  expect(summary.tracked.breakMinutes).toBeCloseTo(85 / 60);
  expect(summary.debt.timeBelowZeroMinutes).toBeCloseTo(20 / 60);
  expect(summary.debt.breakOverrunMinutes).toBeCloseTo(20 / 60);
  expect(summary.debt.episodes[0].startedAt).toBe(T0 + 65000);
});
test("midnight during grace does not interpolate phantom debt into the previous local day", () => {
  const midnight = new Date(2026, 9, 8).getTime();
  const working = timer({ mode: "working", workStartTime: midnight - 60000, sessionStartedAt: midnight - 60000, savedBreakMinutes: -5 / 60, breakFraction: 1 / 6 });
  const breaking = { ...begin(0, 60, midnight - 30000), breakFraction: 1 / 6 };
  let store = recordBehaviorBoundary(productivity(), working, "start", midnight - 60000);
  store = recordBehaviorBoundary(store, working, "stop", midnight - 30000);
  store = appendProductivityEvent(store, "break_started", midnight - 30000, { balanceAtStart: 0, ...breakMetadata(breaking) });
  store = recordWalletEmpty(store, breaking, midnight + 36000);
  store = appendProductivityEvent(store, "debt_began", midnight + 30000, { balanceMinutes: 0 });
  store = appendProductivityEvent(store, "break_ended", midnight + 36000, { balanceAtEnd: -6 / 60 });
  const resumed = transitionTracking(breaking, "working", midnight + 36000).newState;
  store = recordBehaviorBoundary(store, resumed, "start", midnight + 36000);
  const days = updateBehaviorDays(store, resumed, midnight + 37000).behaviorDays!;
  expect(days[0].behaviorScore!.metrics.endDebtMinutes).toBe(0);
  expect(days[0].behaviorScore!.metrics.maxDebtMinutes).toBe(5 / 60);
});
