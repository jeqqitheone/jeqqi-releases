import { expect, test, vi } from "vitest";
import * as actions from "../src/frontend/utils/timer-actions.ts";
import { headlineStats, timerStats } from "../src/frontend/utils/headline-stats.ts";
import { beginFocus, commitFocus, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { localSessions, persistSession, localAggregate } from "../src/frontend/utils/local-history.ts";
import { saveState, loadState } from "../src/frontend/utils/state-persistence.ts";
import { T0, MINUTE, timer, productivity } from "./fixtures.ts";

test("Start Session resets frozen counters and retains the wallet", () => {
  const state = actions.startWork(timer({ mode: "off_duty", totalWorkTime: 30, totalBreakTime: 7, savedBreakMinutes: -2, sessionStartedAt: T0 - MINUTE })).newState;
  expect(timerStats(state, T0)).toMatchObject({ workTime: 0, breakTime: 0 });
  expect(state.savedBreakMinutes).toBe(-2);
  expect(state.sessionStartedAt).toBe(T0);
});

test.each(["working", "breaking", "paused"] as const)("%s -> Paused -> Work keeps counters and freezes accounting", mode => {
  const state = timer({ mode, workStartTime: mode === "working" ? T0 : null, breakStartTime: mode === "breaking" ? T0 : null,
    sessionStartedAt: T0, savedBreakMinutes: 5, totalWorkTime: 20, totalBreakTime: 3 });
  vi.setSystemTime(T0 + MINUTE);
  const paused = actions.pauseTracking(state).newState;
  expect(paused.mode).toBe("tracking_paused");
  const frozen = timerStats(paused, T0 + MINUTE);
  expect(timerStats(paused, T0 + 200 * MINUTE)).toEqual(frozen);
  vi.setSystemTime(T0 + 200 * MINUTE);
  const resumed = actions.transitionTracking(paused, "working").newState;
  expect(timerStats(resumed, T0 + 200 * MINUTE)).toEqual(frozen);
  expect(resumed.savedBreakMinutes).toBe(paused.savedBreakMinutes);
  expect(resumed.sessionStartedAt).toBe(T0);
});

test("End Session freezes elapsed and counters through reload; next Start resets", async () => {
  const state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0 });
  const end = actions.startOffDuty(state, T0 + 2 * MINUTE).newState;
  await saveState(end);
  const loaded = (await loadState())!;
  expect(headlineStats(loaded, productivity(), [], T0 + 200 * MINUTE).elapsed).toBe(2);
  vi.setSystemTime(T0 + 200 * MINUTE);
  expect(actions.startWork(loaded).newState.totalWorkTime).toBe(0);
});

test("one explicit session contains multiple microsegments and survives reload", () => {
  let store = beginFocus(productivity(), T0);
  store = beginFocus(commitFocus(store, T0 + 1000), T0 + 2000);
  store = commitFocus(store, T0 + 3000);
  saveProductivity(store);
  persistSession({ workTime: 2 / 60, breakTime: 0, breakFraction: 1 / 3, sessionStartedAt: T0, endedAt: T0 + 4000 });
  expect(localSessions()).toHaveLength(1);
  expect(localAggregate().totalSessions).toBe(1);
  expect(localSessions()[0].focusSegments).toHaveLength(2);
});

test("wallet clear preserves session totals and does not end the session", () => {
  const state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, totalWorkTime: 12 });
  vi.setSystemTime(T0 + 3 * MINUTE);
  const cleared = actions.clearBreakWallet(state).newState;
  expect(cleared.mode).toBe("working");
  expect(timerStats(cleared, T0 + 3 * MINUTE).workTime).toBe(15);
  expect(cleared.savedBreakMinutes).toBe(0);
  expect(cleared.sessionStartedAt).toBe(T0);
});
