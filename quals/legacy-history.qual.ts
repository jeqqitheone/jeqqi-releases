import { activateRewards } from "../src/frontend/utils/rewards.ts";
import { describe, expect, test, vi } from "vitest";
import type { ProductivityEvent } from "../src/shared/types.ts";
import { recentBehaviorDays, updateBehaviorDays } from "../src/frontend/utils/behavior-days.ts";
import { breakBalanceAt, recordBehaviorBoundary } from "../src/frontend/utils/behavior-session.ts";
import { appendProductivityEvent, loadProductivity } from "../src/frontend/utils/productivity.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import * as TimerActions from "../src/frontend/utils/timer-actions.ts";
import { MINUTE, T0 } from "./fixtures.ts";
import { legacyHistory } from "./legacy-history.fixture.ts";

describe("Legacy history at the first daily Behavior boundary", () => {
  test("old Focus boundaries and optional transition metadata survive backup loading", () => {
    const { store, state } = legacyHistory();
    restoreFullBackup(JSON.stringify({ version: 1, productivity: store, timerState: state, localStorage: {} }));
    expect(loadProductivity()).toEqual(activateRewards(store, Date.now()));
    expect(createFullBackup().productivity).toEqual(store);
    expect(updateBehaviorDays(store, state, T0)).toBe(store);
  });

  test("an archived Focus stop before the first known balance no longer crashes balanceAt", () => {
    const { store, state } = legacyHistory();
    const resumed = TimerActions.resumeOffDuty(state).newState;
    const recorded = recordBehaviorBoundary(store, state, "start", T0);
    expect(recorded.sessionHistory![0].events![1]).toEqual({
      id: "archive-stop", type: "focus_stopped", timestamp: new Date(T0 - 110 * MINUTE).toISOString(),
    });
    const before = structuredClone(recorded);
    const result = updateBehaviorDays(recorded, resumed, T0);
    expect(recorded).toEqual(before);
    expect(result).toEqual({ ...recorded, behaviorDays: [{ aggregation: "day", date: "2026-10-01",
      startedAt: new Date(T0).toISOString(), endedAt: new Date(T0).toISOString(), final: false }] });
  });

  test("same-day native Work and reopen retain historical totals and authoritative debt", () => {
    const { store, state } = legacyHistory();
    const original = structuredClone(store);
    let working = TimerActions.resumeOffDuty(state).newState;
    let recorded = recordBehaviorBoundary(store, state, "start", T0);
    vi.setSystemTime(T0 + 60 * MINUTE);
    const off = TimerActions.startOffDuty(working).newState;
    recorded = appendProductivityEvent(recordBehaviorBoundary(recorded, working, "stop", Date.now()),
      "off_duty_started", Date.now(), { balanceAtEnd: off.savedBreakMinutes });
    const scored = updateBehaviorDays(recorded, off, Date.now());
    expect(scored.behaviorDays).toHaveLength(1);
    expect(scored.behaviorDays![0].behaviorScore).toBeUndefined();
    vi.setSystemTime(T0 + 90 * MINUTE);
    working = TimerActions.resumeOffDuty(off).newState;
    const reopened = updateBehaviorDays(recordBehaviorBoundary(scored, off, "start", Date.now()), working, Date.now());
    expect(reopened.behaviorDays).toHaveLength(1);
    expect(reopened.behaviorDays![0].startedAt).toBe(new Date(T0).toISOString());
    expect(reopened.sessionHistory).toEqual(original.sessionHistory);
    expect(reopened.timelineEvents.slice(0, original.timelineEvents.length)).toEqual(original.timelineEvents);
    expect(reopened.segments.slice(0, original.segments.length)).toEqual(original.segments);
    expect(reopened.tasks[0].actualFocusMinutes).toBe(117);
    expect(off.totalWorkTime).toBe(60);
    expect(off.totalBreakTime).toBe(0);
    expect(off.savedBreakMinutes).toBeCloseTo(-20 / 3);
    expect(working.savedBreakMinutes).toBe(off.savedBreakMinutes);
    expect(breakBalanceAt(working, T0 + 120 * MINUTE)).toBeCloseTo(10 / 3);
    expect(reopened.timelineEvents.filter(item => item.metadata?.behaviorVersion === 1)
      .map(item => item.metadata!.balanceMinutes)).toEqual([state.savedBreakMinutes, off.savedBreakMinutes, off.savedBreakMinutes]);
  });

  test.each(["break_started", "break_ended", "away_started", "resume_started", "off_duty_started"] as const)
    ("a legitimate old %s without balance snapshots remains analyzable", type => {
      const { store, state } = legacyHistory();
      store.timelineEvents = store.timelineEvents.map(item => item.type === type ? { ...item, metadata: undefined } : item);
      const resumed = TimerActions.resumeOffDuty(state).newState;
      expect(() => updateBehaviorDays(recordBehaviorBoundary(store, state, "start", T0), resumed, T0)).not.toThrow();
    });

  test("the older pause_started name and a nullable debt ratio remain valid", () => {
    const { store, state } = legacyHistory();
    store.timelineEvents = store.timelineEvents.map(item => item.type === "away_started"
      ? { ...item, type: "pause_started", metadata: { reason: "Interruption" } } : item);
    store.timelineEvents.push({ id: "old-debt", type: "debt_began", timestamp: new Date(T0 - 20 * MINUTE).toISOString(),
      metadata: { balanceMinutes: -30, ratio: null } });
    const resumed = TimerActions.resumeOffDuty(state).newState;
    expect(() => updateBehaviorDays(recordBehaviorBoundary(store, state, "start", T0), resumed, T0)).not.toThrow();
    restoreFullBackup(JSON.stringify({ version: 1, productivity: store, timerState: state, localStorage: {} }));
    expect(loadProductivity().timelineEvents).toEqual(store.timelineEvents);
  });

  test("the next fully native day scores recorded debt without importing the legacy day's Focus", () => {
    const { store, state } = legacyHistory();
    const working = TimerActions.resumeOffDuty(state).newState;
    vi.setSystemTime(T0 + 60 * MINUTE);
    const off = TimerActions.startOffDuty(working).newState;
    const stopped = recordBehaviorBoundary(recordBehaviorBoundary(store, state, "start", T0), working, "stop", Date.now());
    const first = updateBehaviorDays(stopped, off, Date.now());
    const next = T0 + 1440 * MINUTE;
    vi.setSystemTime(next);
    const resumed = TimerActions.resumeOffDuty(off).newState;
    const recorded = recordBehaviorBoundary(first, off, "start", next);
    vi.setSystemTime(next + 20 * MINUTE);
    const finalState = TimerActions.startOffDuty(resumed).newState;
    const result = updateBehaviorDays(recordBehaviorBoundary(recorded, resumed, "stop", Date.now()), finalState, Date.now());
    expect(result.behaviorDays).toHaveLength(2);
    expect(result.behaviorDays![0].behaviorScore).toBeUndefined();
    const score = result.behaviorDays![1].behaviorScore!;
    expect(score.metrics.focusMinutes).toBe(20);
    expect(score.metrics.maxDebtMinutes).toBeCloseTo(20 / 3);
    expect(score.metrics.endDebtMinutes).toBeCloseTo(0);
    expect(recentBehaviorDays(result.behaviorDays!).count).toBe(1);
    expect(result.sessionHistory).toEqual(store.sessionHistory);
    expect(result.tasks[0].actualFocusMinutes).toBe(137);
    expect(finalState.totalWorkTime).toBe(20);
    expect(finalState.totalBreakTime).toBe(0);
  });

  test.each([
    { timestamp: "not-a-date" }, { timestamp: "2026-13-01T00:00:00.000Z" },
    { timestamp: "2026-02-30T00:00:00.000Z" }, { id: 42 },
    { metadata: [] }, { metadata: "invalid" }, { metadata: { balanceMinutes: "-3" } },
    { metadata: { balanceMinutes: null } }, { metadata: { balanceMinutes: Number.NaN } },
    { metadata: { balanceAtStart: Number.POSITIVE_INFINITY } }, { metadata: { balanceAtEnd: Number.NEGATIVE_INFINITY } },
    { metadata: { behaviorVersion: 1 } },
    { metadata: { ratio: "3" } }, { metadata: { ratio: Number.POSITIVE_INFINITY } },
    { metadata: { breakFraction: "0.333" } }, { metadata: { breakFraction: Number.NaN } },
  ])("present corrupt event fields are rejected by analysis and restore: %j", fields => {
    const { store, state } = legacyHistory();
    const event = { ...store.timelineEvents[0], ...fields } as unknown as ProductivityEvent;
    store.timelineEvents[0] = event;
    const before = Array.from({ length: localStorage.length }, (_, i) => [localStorage.key(i), localStorage.getItem(localStorage.key(i)!)]);
    expect(() => updateBehaviorDays(store, state, T0)).toThrow();
    // JSON.stringify converts infinity to null; a null ratio is legitimate, so retain numeric overflow on restore.
    const serialized = JSON.stringify({ version: 1, productivity: store, timerState: state, localStorage: {} })
      .replace('"ratio":null', '"ratio":1e400');
    expect(() => restoreFullBackup(serialized)).toThrow();
    expect(Array.from({ length: localStorage.length }, (_, i) => [localStorage.key(i), localStorage.getItem(localStorage.key(i)!)]))
      .toEqual(before);
  });
});
