import { describe, expect, test } from "vitest";
import type { BehaviorScore, ProductivityEvent, SessionRecord } from "../src/shared/types.ts";
import { behaviorLabel, recentBehavior, scoreBehaviorSession, validateBehaviorScore } from "../src/frontend/utils/behavior-score.ts";
import { MINUTE, T0 } from "./fixtures.ts";

const stamp = (minutes: number) => new Date(T0 + minutes * MINUTE).toISOString();
function event(type: ProductivityEvent["type"], minutes: number, metadata: ProductivityEvent["metadata"] = {}): ProductivityEvent {
  return { id: `${type}:${minutes}:${JSON.stringify(metadata)}`, type, timestamp: stamp(minutes), metadata };
}
const start = (minutes: number, balanceMinutes = 0, taskId: string | null = "a") =>
  event("focus_started", minutes, { behaviorVersion: 1, balanceMinutes, taskId });
const stop = (minutes: number, balanceMinutes = 0, terminal?: "off_duty" | "session_complete") =>
  event("focus_stopped", minutes, { behaviorVersion: 1, balanceMinutes, taskId: "a", ...(terminal ? { terminal } : {}) });
function session(events: ProductivityEvent[], overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: "session:qual", intent: null, workTime: 60, breakTime: 0, startedAt: stamp(0),
    endedAt: events.at(-1)?.timestamp ?? stamp(60), events, ...overrides,
  };
}
const perfect = (minutes = 60) => session([start(0), stop(minutes, minutes / 3, "session_complete")]);
const score = (record = perfect()) => scoreBehaviorSession(record)!;
function stored(index: number, total = 100): SessionRecord {
  const record = perfect();
  const behaviorScore: BehaviorScore = { ...score(record), total,
    breakDiscipline: total * 0.3, focusContinuity: total * 0.25, debtRecovery: total * 0.2,
    taskStability: total * 0.15, workRestBalance: total * 0.1 };
  return { ...record, id: `session:${index}`, endedAt: stamp(index * 120), behaviorScore };
}

describe("Behavior Score v1 rubric", () => {
  test("a complete native stable session with no debt receives 100", () => {
    expect(score()).toMatchObject({
      version: 1, total: 100, breakDiscipline: 30, focusContinuity: 25,
      debtRecovery: 20, taskStability: 15, workRestBalance: 10, computedAt: stamp(60),
      metrics: { focusMinutes: 60, breakMinutes: 0, awayCount: 0, maxDebtMinutes: 0,
        endDebtMinutes: 0, microFocusSegments: 0, taskSwitches: 0, longestWorkMinutes: 60 },
    });
  });

  test.each([[0, 30], [5, 25], [10, 20], [15, 15], [20, 10], [30, 0], [45, 0]])(
    "%im deepest debt gives %i Break Discipline points", (debt, expected) => {
      expect(score(session([start(0, -debt), stop(60, 0, "session_complete")])).breakDiscipline).toBe(expected);
    },
  );

  test("Break debt extrema remain available after Work repays the debt", () => {
    const record = session([
      start(0), stop(60, 20), event("break_started", 60, { balanceAtStart: 20 }),
      event("break_ended", 95, { balanceAtEnd: -15 }), start(95, -15), stop(140, 0, "session_complete"),
    ]);
    expect(score(record)).toMatchObject({ breakDiscipline: 15, debtRecovery: 18,
      metrics: { maxDebtMinutes: 15, endDebtMinutes: 0, focusMinutes: 105, breakMinutes: 35 } });
  });

  test.each([[0, 18], [5, 14], [10, 10], [15, 5], [16, 0], [20, 0]])(
    "%im of 20m debt remaining gives %i recovery points", (remaining, expected) => {
      expect(score(session([start(0, -20), stop(60, -remaining, "session_complete")])).debtRecovery).toBe(expected);
    },
  );

  test.each([[0, 25], [1, 22], [2, 18], [4, 12], [5, 6]])(
    "%i micro Work intervals in two Focus hours give %i continuity points", (micros, expected) => {
      const boundaries = Array.from({ length: micros }, (_, index) => [start(index * 3), stop(index * 3 + 2)]).flat();
      boundaries.push(start(micros * 3), stop(micros * 3 + 120 - micros * 2, 0, "session_complete"));
      expect(score(session(boundaries)).focusContinuity).toBe(expected);
    },
  );

  test("intentional Off Duty and session completion exempt terminal micro Work", () => {
    expect(score(session([start(0), stop(2, 0, "off_duty"), event("off_duty_started", 2),
      start(60), stop(62, 0, "session_complete")])).metrics.microFocusSegments).toBe(0);
  });

  test("existing Off Duty events exempt micro Work without changing focus callback arguments", () => {
    expect(score(session([start(0), stop(2), event("off_duty_started", 2),
      start(60), stop(62, 0, "session_complete")])).metrics.microFocusSegments).toBe(0);
  });

  test("Off Duty from Away can close an already-stopped Work interval", () => {
    const record = session([start(0), stop(60, 20), event("away_started", 60),
      stop(70, 20), event("off_duty_started", 70), stop(90, 20, "session_complete")]);
    expect(score(record)).toMatchObject({ total: 100, metrics: { focusMinutes: 60, awayCount: 1 } });
  });

  test("an exact task completion boundary exempts micro Work", () => {
    expect(score(session([start(0), stop(2), event("task_completed", 2, { taskId: "a" }),
      start(3), stop(63, 0, "session_complete")])).focusContinuity).toBe(25);
  });

  test("Away is descriptive and does not lower a otherwise perfect score", () => {
    const record = session([start(0), stop(60, 20), event("away_started", 60, { balanceAtStart: 20 }),
      event("resume_started", 90), start(90, 20), stop(150, 40, "session_complete")]);
    expect(score(record)).toMatchObject({ total: 100, metrics: { focusMinutes: 120, awayCount: 1 } });
  });

  test.each([[0, 15], [1, 12], [2, 9], [3, 6], [4, 3], [5, 0], [8, 0]])(
    "%i genuine task switches give %i stability points", (count, expected) => {
      const changes = Array.from({ length: count }, (_, index) => event("task_changed", index + 1,
        { oldTaskId: index === 0 ? "a" : `task-${index}`, newTaskId: `task-${index + 1}` }));
      expect(score(session([start(0), ...changes, stop(60, 20, "session_complete")])).taskStability).toBe(expected);
    },
  );

  test("initial selection and completion followed by another task are exempt", () => {
    const record = session([start(0, 0, null), event("task_changed", 1, { oldTaskId: null, newTaskId: "a" }),
      event("task_completed", 20, { taskId: "a" }), event("task_changed", 20, { oldTaskId: "a", newTaskId: null }),
      event("task_changed", 21, { oldTaskId: null, newTaskId: "b" }), stop(60, 20, "session_complete")]);
    expect(score(record).metrics.taskSwitches).toBe(0);
  });

  test("manual No Task does not hide a genuine task switch", () => {
    const record = session([start(0), event("task_changed", 10, { oldTaskId: "a", newTaskId: null }),
      event("task_changed", 20, { oldTaskId: null, newTaskId: "b" }), stop(60, 20, "session_complete")]);
    expect(score(record).metrics.taskSwitches).toBe(1);
  });

  test("completing an inactive task does not clear the current predecessor", () => {
    const record = session([start(0), event("task_completed", 10, { taskId: "other" }),
      event("task_changed", 20, { oldTaskId: "a", newTaskId: "b" }), stop(60, 20, "session_complete")]);
    expect(score(record).metrics.taskSwitches).toBe(1);
  });

  test("task changes while Off Duty are excluded and return establishes a new predecessor", () => {
    const record = session([start(0), stop(60, 20, "off_duty"), event("off_duty_started", 60),
      event("task_changed", 70, { oldTaskId: "a", newTaskId: "b" }), start(80, 20, "b"),
      stop(140, 40, "session_complete")]);
    expect(score(record).metrics.taskSwitches).toBe(0);
  });

  test.each([[120, 10], [121, 8], [180, 8], [181, 5], [240, 5], [241, 2]])(
    "%im uninterrupted Work changes only Work/rest to %i", (minutes, expected) => {
      expect(score(perfect(minutes))).toMatchObject({ breakDiscipline: 30, focusContinuity: 25,
        debtRecovery: 20, taskStability: 15, workRestBalance: expected, total: 90 + expected });
    },
  );

  test("task accounting partitions do not reset uninterrupted Work", () => {
    expect(score(perfect(181)).workRestBalance).toBe(5);
    const record = { ...perfect(181), focusSegments: Array.from({ length: 181 }, (_, index) =>
      ({ taskId: "a", startedAt: stamp(index), endedAt: stamp(index + 1) })) };
    expect(score(record)).toEqual(score(perfect(181)));
  });

  test("a trailing completed stop closes rest without inventing Focus", () => {
    const record = session([start(0), stop(60, 20), event("break_started", 60, { balanceAtStart: 20 }),
      stop(90, -10, "session_complete")]);
    expect(score(record)).toMatchObject({ metrics: { focusMinutes: 60, breakMinutes: 30, maxDebtMinutes: 10, endDebtMinutes: 10 } });
  });

  test("duplicate terminal stops do not add Focus", () => {
    const record = session([start(0), stop(60, 20, "off_duty"), event("off_duty_started", 60),
      stop(60, 20, "session_complete")]);
    expect(score(record).metrics.focusMinutes).toBe(60);
  });

  test("a prior completion at the new session start timestamp does not contaminate the new score", () => {
    const record = session([stop(0, -20, "session_complete"), start(0), stop(60, 20, "session_complete")]);
    expect(score(record)).toEqual(score(perfect()));
  });

  test("the next start at an archive completion timestamp does not contaminate the completed score", () => {
    const record = session([start(0), stop(60, 20, "session_complete"), start(60, -20)]);
    expect(score(record)).toEqual(score(perfect()));
  });

  test("segment-only imported history receives no Behavior Score", () => {
    expect(scoreBehaviorSession({ ...perfect(), events: [], focusSegments: [
      { taskId: null, startedAt: stamp(0), endedAt: stamp(60) },
    ] })).toBeUndefined();
  });

  test("overlapping imported Focus does not inflate native scored Focus", () => {
    const record = { ...perfect(), focusSegments: [{ taskId: null, startedAt: stamp(0), endedAt: stamp(600) }], workTime: 660 };
    expect(score(record)).toEqual(score(perfect()));
  });

  test("old unmarked native events remain unscoreable", () => {
    expect(scoreBehaviorSession(session([event("focus_started", 0), event("focus_stopped", 60)]))).toBeUndefined();
  });

  test("a complete marker without the canonical marked initial start remains unscoreable", () => {
    expect(scoreBehaviorSession(session([start(1), stop(60, 20, "session_complete")]))).toBeUndefined();
  });

  test("an unfinished session does not receive a score", () => {
    expect(scoreBehaviorSession(session([start(0), stop(60, 20)]))).toBeUndefined();
  });

  test("invalid marked balances fail loudly", () => {
    expect(() => scoreBehaviorSession(session([start(0, Number.NaN), stop(60, 20, "session_complete")]))).toThrow();
  });

  test.each([[100, "Excellent"], [90, "Excellent"], [89, "Strong"], [80, "Strong"], [79, "Solid"],
    [70, "Solid"], [69, "Mixed"], [60, "Mixed"], [59, "Needs attention"]])(
    "%i has the exact specified label %s", (total, label) => expect(behaviorLabel(total as number)).toBe(label),
  );
});

describe("Recent Behavior Score", () => {
  test("no scoreable sessions yields no total, components or trend", () => {
    expect(recentBehavior([perfect()])).toEqual({ sessions: [], count: 0, total: null, components: null, trend: null });
  });

  test("fewer than ten persisted sessions have equal weight", () => {
    expect(recentBehavior([stored(1, 60), stored(2, 90), stored(3, 100)])).toMatchObject({ count: 3, total: 250 / 3, trend: null,
      components: { breakDiscipline: 25, focusContinuity: 250 / 12, debtRecovery: 50 / 3, taskStability: 12.5, workRestBalance: 25 / 3 } });
  });

  test("recent ten use completion date rather than input or start order", () => {
    const records = Array.from({ length: 12 }, (_, index) => stored(index, index * 5));
    const result = recentBehavior(records.reverse());
    expect(result.sessions.map(record => record.id)).toEqual(Array.from({ length: 10 }, (_, index) => `session:${11 - index}`));
    expect(result.total).toBe(32.5);
    expect(result.count).toBe(10);
  });

  test("the eleventh completed session removes the previous oldest", () => {
    const records = Array.from({ length: 10 }, (_, index) => stored(index));
    expect(recentBehavior(records).sessions.some(record => record.id === "session:0")).toBe(true);
    expect(recentBehavior([...records, stored(10, 50)]).sessions.some(record => record.id === "session:0")).toBe(false);
    expect(recentBehavior([...records, stored(10, 50)]).total).toBe(95);
  });

  test("imported and old unscored records do not affect the recent window", () => {
    const native = [stored(1, 80), stored(2, 90)];
    const imported = Array.from({ length: 30 }, (_, index) => ({ ...perfect(), id: `import:${index}`, endedAt: stamp(10000 + index), events: [] }));
    expect(recentBehavior([...native, ...imported])).toEqual(recentBehavior(native));
  });

  test("nineteen scoreable sessions omit trend", () => {
    expect(recentBehavior(Array.from({ length: 19 }, (_, index) => stored(index))).trend).toBeNull();
  });

  test("twenty sessions compare recent ten with previous ten", () => {
    expect(recentBehavior(Array.from({ length: 20 }, (_, index) => stored(index, index < 10 ? 70 : 85))).trend).toBe(15);
  });

  test("older sessions beyond the previous ten do not affect trend", () => {
    expect(recentBehavior(Array.from({ length: 23 }, (_, index) => stored(index, index < 3 ? 0 : index < 13 ? 80 : 75))).trend).toBe(-5);
  });

  test("invalid persisted numeric score data fail loudly", () => {
    const record = stored(0);
    record.behaviorScore!.total = Number.NaN;
    expect(() => recentBehavior([record])).toThrow();
  });
});

describe("Persisted Behavior Score validation", () => {
  test("a generated score validates without modification", () => {
    const original = score();
    const copy = structuredClone(original);
    expect(() => validateBehaviorScore(copy)).not.toThrow();
    expect(copy).toEqual(original);
  });

  test.each([
    ["invalid date", (record: BehaviorScore) => { record.computedAt = "invalid"; }],
    ["numeric date", (record: BehaviorScore) => { (record as unknown as Record<string, unknown>).computedAt = 0; }],
    ["total differs from components", (record: BehaviorScore) => { record.total = 50; }],
    ["component exceeds maximum", (record: BehaviorScore) => { record.focusContinuity = 26; }],
    ["negative duration", (record: BehaviorScore) => { record.metrics.breakMinutes = -1; }],
    ["non-integer Away count", (record: BehaviorScore) => { record.metrics.awayCount = 0.5; }],
    ["non-integer micro count", (record: BehaviorScore) => { record.metrics.microFocusSegments = 0.5; }],
    ["non-integer task switches", (record: BehaviorScore) => { record.metrics.taskSwitches = 0.5; }],
    ["debt exceeds its maximum", (record: BehaviorScore) => { record.metrics.endDebtMinutes = 1; }],
    ["longest Work exceeds all Focus", (record: BehaviorScore) => { record.metrics.longestWorkMinutes = 61; }],
  ] as const)("%s fails loudly", (_, corrupt) => {
    const record = score();
    corrupt(record);
    expect(() => validateBehaviorScore(record)).toThrow();
  });

  test("missing explanatory metrics fail loudly", () => {
    const { metrics: _, ...record } = score();
    expect(() => validateBehaviorScore(record)).toThrow();
    expect(() => validateBehaviorScore({ ...record, metrics: {} })).toThrow();
  });
});
