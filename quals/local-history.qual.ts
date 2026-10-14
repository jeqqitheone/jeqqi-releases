import { describe, expect, test, vi } from "vitest";
import { logEvent } from "../src/frontend/utils/event-log.ts";
import { archiveSession, fetchGlobalAggregate, fetchHistorySummary, fetchSessionTimeline } from "../src/frontend/utils/history-api.ts";
import { appendProductivityEvent, beginFocus, commitFocus, loadProductivity, saveProductivity, STORAGE_KEY } from "../src/frontend/utils/productivity.ts";
import { readLocalRecords } from "../src/frontend/utils/local-history.ts";
import { loadLocalTimerState } from "../src/frontend/utils/local-startup.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { MINUTE, T0, productivity, timer } from "./fixtures.ts";

function completedDay() {
  let store = beginFocus(productivity(), T0);
  store = commitFocus(store, T0 + 9 * MINUTE);
  store = beginFocus(store, T0 + 15 * MINUTE);
  store = commitFocus(store, T0 + 18 * MINUTE);
  for (const [type, minutes] of [
    ["away_started", 9], ["resume_started", 15], ["break_started", 18], ["off_duty_started", 23],
  ] as const) store = appendProductivityEvent(store, type, T0 + minutes * MINUTE);
  saveProductivity(store);
  return store;
}

describe("Local events", () => {
  test("timer events persist immediately and survive module reconstruction without network or beacon", async () => {
    const fetch = vi.fn(() => { throw new Error("Backend unavailable"); });
    const beacon = vi.fn(() => { throw new Error("Beacon unavailable"); });
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("navigator", { sendBeacon: beacon });
    saveProductivity(productivity());
    logEvent("work_started", { legacy: { value: "retained" } });
    vi.setSystemTime(T0 + MINUTE);
    logEvent("pause_started");
    const before = readLocalRecords().timerEvents;
    expect(before.map(event => event.eventType)).toEqual(["work_started", "pause_started"]);
    expect(before.map(event => event.timestamp)).toEqual([T0, T0 + MINUTE]);
    expect(before[0].metadata).toEqual({ legacy: { value: "retained" } });
    vi.resetModules();
    const reloaded = await import("../src/frontend/utils/local-history.ts");
    expect(reloaded.readLocalRecords().timerEvents).toEqual(before);
    expect(fetch).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
  });

  test("a stale productivity snapshot cannot overwrite newly persisted timer events or archives", async () => {
    const stale = productivity();
    saveProductivity(stale);
    logEvent("session_reset", { totalWorkTime: 12, totalBreakTime: 4 });
    await archiveSession({ intent: null, workTime: 12, breakTime: 4, breakFraction: 1 / 3, sessionStartedAt: T0 - 20 * MINUTE });
    saveProductivity({ ...stale, dailyGoalMinutes: 90 });
    expect(readLocalRecords().timerEvents).toHaveLength(1);
    expect(readLocalRecords().sessionHistory).toHaveLength(1);
    expect(loadProductivity().dailyGoalMinutes).toBe(90);
  });

  test("equal event timestamps retain insertion order", () => {
    logEvent("work_started");
    logEvent("break_started");
    logEvent("session_reset");
    expect(readLocalRecords().timerEvents.map(event => event.eventType)).toEqual(["work_started", "break_started", "session_reset"]);
  });

  test("older events without IDs survive stale saves, including repeated records", () => {
    const legacy = { eventType: "work_started", timestamp: T0 };
    const old = { ...productivity(), timerEvents: [legacy, legacy] };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(old));
    const stale = loadProductivity();
    vi.setSystemTime(T0 - MINUTE);
    logEvent("break_started");
    saveProductivity(stale);
    expect(readLocalRecords().timerEvents.map(event => event.eventType)).toEqual(["break_started", "work_started", "work_started"]);
  });

  test("storage failures are visible rather than reported as a successful event save", () => {
    vi.spyOn(localStorage, "setItem").mockImplementation(() => { throw new Error("Storage unavailable"); });
    expect(() => logEvent("work_started")).toThrow("Storage unavailable");
  });
});

describe("Local history", () => {
  test("completed Focus, Away and Break survive reload and retain task/category data", async () => {
    completedDay();
    const page = await fetchSessionTimeline();
    expect(page.sessions).toHaveLength(2);
    expect(page.sessions.map(session => session.workTime)).toEqual([3, 9]);
    expect(page.sessions.map(session => session.breakTime)).toEqual([5, 0]);
    expect(page.sessions.map(session => session.awayTime)).toEqual([0, 6]);
    expect(page.sessions.map(session => session.taskId)).toEqual(["task-1", "task-1"]);
    expect(page.sessions.map(session => session.category)).toEqual(["Work", "Work"]);
    vi.resetModules();
    const reloaded = await import("../src/frontend/utils/history-api.ts");
    expect(await reloaded.fetchSessionTimeline()).toEqual(page);
  });

  test("open rest intervals and Off Duty elapsed time are not fabricated as completed history", async () => {
    let store = commitFocus(beginFocus(productivity(), T0), T0 + 9 * MINUTE);
    store = appendProductivityEvent(store, "break_started", T0 + 9 * MINUTE);
    saveProductivity(store);
    vi.setSystemTime(T0 + 500 * MINUTE);
    const page = await fetchSessionTimeline();
    expect(page.sessions[0]).toMatchObject({ workTime: 9, breakTime: 0, awayTime: 0 });
  });

  test("Summary and aggregate retrieval work with the backend unavailable", async () => {
    const fetch = vi.fn(() => { throw new Error("Backend unavailable"); });
    vi.stubGlobal("fetch", fetch);
    completedDay();
    const daily = await fetchHistorySummary("daily");
    const weekly = await fetchHistorySummary("weekly");
    expect(daily).toHaveLength(1);
    expect(daily[0]).toMatchObject({ totalWorkTime: 12, totalBreakTime: 5, sessionCount: 0 });
    expect(weekly).toHaveLength(1);
    expect(weekly[0]).toMatchObject({ totalWorkTime: 12, totalBreakTime: 5, sessionCount: 0 });
    expect(await fetchGlobalAggregate()).toMatchObject({ totalSessions: 0, totalWorkTime: 12, totalBreakTime: 5, avgSessionLength: 0, distinctIntents: 0 });
    await fetchSessionTimeline();
    expect(fetch).not.toHaveBeenCalled();
  });

  test("Timeline ties and pagination stay stable without losing or duplicating rows", async () => {
    const store = productivity({ segments: [
      { taskId: "task-1", startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + MINUTE).toISOString() },
      { taskId: "task-1", startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + 2 * MINUTE).toISOString() },
      { taskId: "task-1", startedAt: new Date(T0 + 3 * MINUTE).toISOString(), endedAt: new Date(T0 + 4 * MINUTE).toISOString() },
    ] });
    saveProductivity(store);
    const all = await fetchSessionTimeline(10);
    expect(all.sessions.map(session => session.workTime)).toEqual([1, 1, 2]);
    const first = await fetchSessionTimeline(2);
    expect(first.nextCursor).not.toBeNull();
    const second = await fetchSessionTimeline(2, first.nextCursor!);
    expect([...first.sessions, ...second.sessions]).toEqual(all.sessions);
    expect(second.nextCursor).toBeNull();
    expect(await fetchSessionTimeline(10)).toEqual(all);
  });

  test("archives upsert locally and do not double-count the same completed focus", async () => {
    completedDay();
    vi.setSystemTime(T0 + 23 * MINUTE);
    const opts = { intent: null, workTime: 12, breakTime: 5, breakFraction: 1 / 3, sessionStartedAt: T0 };
    expect(await archiveSession(opts)).toBe(true);
    expect(await archiveSession(opts)).toBe(true);
    expect(readLocalRecords().sessionHistory).toHaveLength(1);
    expect((await fetchGlobalAggregate()).totalWorkTime).toBe(12);
    expect((await fetchGlobalAggregate()).totalBreakTime).toBe(5);
    expect((await fetchSessionTimeline()).sessions[0].awayTime).toBe(6);
  });

  test("timer-only archival remains available when an older store has no focus segments", async () => {
    vi.setSystemTime(T0 + 30 * MINUTE);
    expect(await archiveSession({ intent: "old optional metadata", workTime: 20, breakTime: 10, breakFraction: 1 / 3, sessionStartedAt: T0 })).toBe(true);
    expect((await fetchSessionTimeline()).sessions[0]).toMatchObject({ workTime: 20, breakTime: 10, startedAt: new Date(T0).toISOString() });
  });

  test("Summary preserves daily completion dates and uses local Monday calendar-week boundaries", async () => {
    const startedAt = Date.parse("2027-01-01T23:59:00Z");
    vi.setSystemTime(startedAt + 2 * MINUTE);
    await archiveSession({ intent: null, workTime: 2, breakTime: 0, breakFraction: 1 / 3, sessionStartedAt: startedAt });
    expect((await fetchHistorySummary("daily"))[0].period).toBe("2027-01-02");
    expect((await fetchHistorySummary("weekly"))[0].period).toBe("2026-12-28");
  });

  test("archive snapshots retain completed rest events and focus segments", async () => {
    completedDay();
    vi.setSystemTime(T0 + 23 * MINUTE);
    await archiveSession({ intent: null, workTime: 12, breakTime: 5, breakFraction: 1 / 3, sessionStartedAt: T0 });
    const archive = readLocalRecords().sessionHistory[0];
    expect(archive.awayTime).toBe(6);
    expect(archive.focusSegments).toHaveLength(2);
    expect(archive.events?.map(event => event.type)).toEqual(["away_started", "resume_started", "break_started", "off_duty_started"]);
    const store = loadProductivity();
    saveProductivity({ ...store, timelineEvents: [], segments: [] });
    expect((await fetchSessionTimeline()).sessions[0]).toMatchObject(archive);
  });

  test("old local stores without optional collections keep their data and unknown legacy fields", async () => {
    const old = { ...productivity(), legacySentinel: { keep: true } };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(old));
    expect(readLocalRecords()).toEqual({ timerEvents: [], sessionHistory: [] });
    const loaded = loadProductivity();
    expect(loaded.tasks).toEqual(old.tasks);
    expect(loaded.segments).toEqual(old.segments);
    logEvent("work_started");
    saveProductivity({ ...loaded, dailyGoalMinutes: 90 });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ legacySentinel: { keep: true }, tasks: old.tasks });
    expect((await fetchSessionTimeline()).sessions).toEqual([]);
  });

  test("corrupt local collections fail loudly without overwriting stored data", () => {
    const stored = JSON.stringify({ ...productivity(), timerEvents: "invalid" });
    localStorage.setItem(STORAGE_KEY, stored);
    expect(() => logEvent("work_started")).toThrow();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(stored);
  });
});

describe("Canonical local startup", () => {
  test.each(["working", "breaking", "paused", "off_duty"] as const)("loads preserved %s state without backend or legacy-ID hydration", async mode => {
    const fetch = vi.fn(() => { throw new Error("Backend unavailable"); });
    vi.stubGlobal("fetch", fetch);
    const preserved = timer({ mode, savedBreakMinutes: -5, totalWorkTime: 12, totalBreakTime: 4, sessionStartedAt: T0, workStartTime: mode === "working" ? T0 : null, breakStartTime: mode === "breaking" ? T0 : null });
    await saveState(preserved);
    localStorage.setItem("timer_user_id", "2000-01-01_legacy");
    expect(await loadLocalTimerState()).toEqual(preserved);
    expect(localStorage.getItem("timer_user_id")).toBe("2000-01-01_legacy");
    expect(fetch).not.toHaveBeenCalled();
  });

  test("first local launch creates the initial timer state without a network request", async () => {
    expect(await loadLocalTimerState()).toEqual(timer());
  });
});
