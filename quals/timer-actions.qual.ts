import { describe, expect, test, vi } from "vitest";
import * as actions from "../src/frontend/utils/timer-actions.ts";
import { MINUTE, T0, timer } from "./fixtures.ts";
const inactiveBudget = { runStartedAt: null, breakLimitAt: null, breakBudgetMinutes: null, breakEndBalance: null, breakGraceEndsAt: null, breakGraceUsed: false };

describe("Work", () => {
  test.each([2, 3, 4, 5, 6])("earns break at the selected 1/%i ratio", (ratio) => {
    const initial = Object.freeze(timer({ savedBreakMinutes: 2, breakFraction: 1 / ratio, totalWorkTime: 10 }));
    const working = Object.freeze(actions.startWork(initial).newState);
    expect(working).toEqual({ ...initial, ...inactiveBudget, mode: "working", runStartedAt: T0, workStartTime: T0, sessionStartedAt: T0, sessionEndedAt: null, trackingPausedAt: null, sessionId: expect.any(String), breakLimitAt: null, breakBudgetMinutes: null, breakEndBalance: null, totalWorkTime: 0, totalBreakTime: 0 });
    vi.setSystemTime(T0 + 30 * MINUTE);
    const result = actions.takeBreak(working);
    expect(result.newState).toEqual({
      ...working,
      mode: "breaking",
      runStartedAt: T0 + 30 * MINUTE,
      workStartTime: null,
      breakStartTime: T0 + 30 * MINUTE,
      savedBreakMinutes: 2 + 30 / ratio,
      breakBudgetMinutes: 2 + 30 / ratio,
      breakEndBalance: 0,
      breakGraceEndsAt: T0 + (33 + 30 / ratio) * MINUTE,
      totalWorkTime: 30,
      breakLimitAt: T0 + (32 + 30 / ratio) * MINUTE,
    });
    expect(result.currentTime).toBe(T0 + 30 * MINUTE);
  });

  test.each([
    { minutes: 6, balance: -3 },
    { minutes: 15, balance: 0 },
    { minutes: 24, balance: 3 },
  ])("repays debt after $minutes minutes: balance $balance", ({ minutes, balance }) => {
    const working = actions.startWork(timer({ savedBreakMinutes: -5, totalWorkTime: 12 })).newState;
    vi.setSystemTime(T0 + minutes * MINUTE);
    const ended = actions.pauseWork(working).newState;
    expect(ended.savedBreakMinutes).toBe(balance);
    expect(ended.totalWorkTime).toBe(minutes);
  });
});

describe("Break", () => {
  test.each([
    { balance: 10, minutes: 4, remaining: 6 },
    { balance: 10, minutes: 10, remaining: 0 },
    { balance: 10, minutes: 13, remaining: -2 },
    { balance: -3, minutes: 4, remaining: -7 },
  ])("consumes $minutes minutes from $balance, leaving $remaining", ({ balance, minutes, remaining }) => {
    const initial = Object.freeze(timer({
      mode: "breaking", breakStartTime: T0, savedBreakMinutes: balance,
      totalWorkTime: 30, totalBreakTime: 2, sessionStartedAt: T0 - 30 * MINUTE,
    }));
    vi.setSystemTime(T0 + minutes * MINUTE);
    const result = actions.resumeWork(initial);
    expect(result.newState).toEqual({
      ...initial, ...inactiveBudget,
      mode: "working",
      runStartedAt: T0 + minutes * MINUTE,
      workStartTime: T0 + minutes * MINUTE,
      breakStartTime: null,
      savedBreakMinutes: remaining,
      totalBreakTime: 2 + minutes,
    });
    expect(result.currentTime).toBe(T0 + minutes * MINUTE);
  });
});

describe("Away (paused)", () => {
  test.each([5, -5])("commits preceding Work and preserves balance %i throughout Away", (balance) => {
    const working = actions.startWork(timer({ savedBreakMinutes: balance, totalWorkTime: 12, totalBreakTime: 4 })).newState;
    vi.setSystemTime(T0 + 9 * MINUTE);
    const away = Object.freeze(actions.pauseWork(working).newState);
    expect(away).toEqual({
      ...working, mode: "paused", workStartTime: null,
      savedBreakMinutes: balance + 3, totalWorkTime: 9,
    });
    vi.setSystemTime(T0 + 129 * MINUTE);
    const resumed = actions.resumePausedWork(away).newState;
    expect(resumed).toEqual({ ...away, ...inactiveBudget, mode: "working", runStartedAt: T0 + 129 * MINUTE, workStartTime: T0 + 129 * MINUTE });
    vi.setSystemTime(T0 + 135 * MINUTE);
    expect(actions.pauseWork(resumed).newState).toMatchObject({
      savedBreakMinutes: balance + 5, totalWorkTime: 15, totalBreakTime: 0,
    });
  });
});

describe("Off Duty", () => {
  test.each([5, -5])("Work -> Off Duty commits Work first, starting balance %i", (balance) => {
    const working = actions.startWork(timer({ savedBreakMinutes: balance, totalWorkTime: 12, totalBreakTime: 4 })).newState;
    vi.setSystemTime(T0 + 9 * MINUTE);
    const result = actions.startOffDuty(Object.freeze(working));
    expect(result.newState).toEqual({
      ...working, ...inactiveBudget, mode: "off_duty", workStartTime: null, sessionEndedAt: T0 + 9 * MINUTE,
      savedBreakMinutes: balance + 3, totalWorkTime: 9,
    });
    expect(result.currentTime).toBe(T0 + 9 * MINUTE);
  });

  test.each([
    { balance: 10, minutes: 4, remaining: 6 },
    { balance: 10, minutes: 13, remaining: -2 },
    { balance: -3, minutes: 4, remaining: -7 },
  ])("Break -> Off Duty commits $minutes minutes from balance $balance", ({ balance, minutes, remaining }) => {
    const breaking = Object.freeze(timer({
      mode: "breaking", breakStartTime: T0, savedBreakMinutes: balance,
      totalWorkTime: 30, totalBreakTime: 2, sessionStartedAt: T0 - 30 * MINUTE,
    }));
    vi.setSystemTime(T0 + minutes * MINUTE);
    expect(actions.startOffDuty(breaking).newState).toEqual({
      ...breaking, ...inactiveBudget, mode: "off_duty", breakStartTime: null, sessionEndedAt: T0 + minutes * MINUTE,
      savedBreakMinutes: remaining, totalBreakTime: 2 + minutes,
    });
  });

  test.each([5, -5])("preserves balance/debt %i and accumulated time on return", (balance) => {
    const offDuty = Object.freeze(timer({
      mode: "off_duty", savedBreakMinutes: balance, totalWorkTime: 12,
      totalBreakTime: 4, sessionStartedAt: T0 - MINUTE,
    }));
    vi.setSystemTime(T0 + 12 * 60 * MINUTE);
    expect(actions.startOffDuty(offDuty).newState).toEqual({ ...offDuty, ...inactiveBudget, sessionEndedAt: T0 + 12 * 60 * MINUTE });
    const resumed = actions.resumeOffDuty(offDuty).newState;
    expect(resumed).toEqual({ ...offDuty, ...inactiveBudget, mode: "working", runStartedAt: T0 + 12 * 60 * MINUTE, workStartTime: T0 + 12 * 60 * MINUTE, sessionStartedAt: T0 + 12 * 60 * MINUTE, sessionEndedAt: null, trackingPausedAt: null, sessionId: expect.any(String), breakLimitAt: null, breakBudgetMinutes: null, breakEndBalance: null, totalWorkTime: 0, totalBreakTime: 0 });
    vi.setSystemTime(T0 + (12 * 60 + 6) * MINUTE);
    expect(actions.pauseWork(resumed).newState).toMatchObject({
      savedBreakMinutes: balance + 2, totalWorkTime: 6, totalBreakTime: 0,
    });
  });

  test("Away -> Off Duty preserves committed balance and timestamps", () => {
    const away = timer({ mode: "paused", savedBreakMinutes: -5, totalWorkTime: 12, totalBreakTime: 4, sessionStartedAt: T0 });
    vi.setSystemTime(T0 + 120 * MINUTE);
    expect(actions.startOffDuty(away).newState).toEqual({ ...away, ...inactiveBudget, mode: "off_duty", sessionEndedAt: T0 + 120 * MINUTE });
  });
});
