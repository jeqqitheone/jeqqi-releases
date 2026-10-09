import { expect, test, vi } from "vitest";
import { SchoolController } from "../src/frontend/utils/school-youtube-controller.ts";
import { coldTurkeyFlag, type ColdTurkeyAction } from "../src/frontend/utils/cold-turkey-sync.ts";
import { loadSchoolStore, saveSchoolStore, newSchoolStore, schoolTaskPatch, schoolUsage, SCHOOL_MINUTE as M } from "../src/frontend/utils/school-youtube.ts";
import { productivity, timer, T0 } from "./fixtures.ts";

const gate = { runtimeId: "native-qual", mock: false, generalName: "General" };
const input = () => ({ task: schoolTaskPatch({ ...productivity().tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * M),
  state: timer({ mode: "working" }), adapterUsable: true, pending: false });
function fixture(name = "Case Distinct YouTube") {
  let now = T0;
  saveSchoolStore({ ...newSchoolStore(), settings: { ...newSchoolStore().settings, enabled: true, blockName: name } });
  const adapter = vi.fn(async (blockName: string, action: ColdTurkeyAction) => ({ success: true, mock: false, exitCode: 0, error: null,
    dispatch: { blockName, action, args: [coldTurkeyFlag(action), blockName] as [string, string] } }));
  const controller = new SchoolController(adapter, () => now);
  const advance = async (target: number) => { while (now < target) { now = Math.min(now + 1000, target); await controller.tick(input(), gate); } };
  return { adapter, controller, advance, at: (time: number) => { now = time; } };
}

test.each([15, 30, 45])("%i minutes consumes exactly the intended sequential native slices", async minutes => {
  const f = fixture(); await f.controller.tick(input(), gate);
  await f.controller.grant(minutes, "School tutorial", input(), gate);
  expect(schoolUsage(loadSchoolStore(), T0 + 4999)).toBe(0);
  expect(loadSchoolStore().history[0].native).toMatchObject({ phase: "countdown", requestedSeconds: minutes * 60, consumedSeconds: 0, totalSlices: minutes / 15, slice: 1 });
  for (let i = 0; i < minutes / 15; i++) {
    const slice = loadSchoolStore().history[0].native!.slices[i];
    await f.advance(slice.accessEndsAt - 1);
    expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(i + 1);
    await f.advance(slice.accessEndsAt + 1000);
  }
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(minutes / 15);
  expect(f.adapter.mock.calls.some(([, a]) => a === "start" || a === "stop")).toBe(false);
  const pass = loadSchoolStore().history[0];
  expect(pass.native?.phase).toBe("completed"); expect(pass.actualMinutes).toBeCloseTo(minutes);
  expect(pass.native?.slices.every(s => s.attemptId.length > 0 && s.passId === pass.id)).toBe(true);
  expect(new Set(pass.native!.slices.map(s => s.attemptId)).size).toBe(minutes / 15);
  expect(loadSchoolStore().history).toHaveLength(1);
  expect(loadSchoolStore().cooldownUntil).toBeGreaterThan(pass.endedAt!);
});

test("grant intent is persisted before dispatch and rapid repeated ticks cannot resend it", async () => {
  const f = fixture(); await f.controller.tick(input(), gate);
  let release!: () => void;
  f.adapter.mockImplementationOnce(async (name, action) => {
    const pass = loadSchoolStore().history[0];
    expect(pass.native?.phase).toBe("granting"); expect(pass.native?.slices[0].outcome).toBe("pending");
    await new Promise<void>(resolve => { release = resolve; });
    return { success: true, mock: false, exitCode: 0, error: null, dispatch: { blockName: name, action, args: [coldTurkeyFlag(action), name] } };
  });
  const grant = f.controller.grant(30, "Tutorial", input(), gate); await Promise.resolve(); await Promise.resolve();
  const ticks = Array.from({ length: 20 }, () => f.controller.tick(input(), gate));
  release(); await grant; await Promise.all(ticks);
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
});

test("ambiguous native grant charges only its dispatched slice and never retries a grant", async () => {
  const f = fixture(); await f.controller.tick(input(), gate);
  f.adapter.mockResolvedValueOnce({ success: false, mock: false, exitCode: null, error: "timeout", dispatch: { blockName: "Case Distinct YouTube", action: "grant_delay_break", args: ["-start-delay-break", "Case Distinct YouTube"] } } as never);
  await f.controller.grant(45, "Tutorial", input(), gate);
  expect(loadSchoolStore().activeId).toBe(null);
  expect(schoolUsage(loadSchoolStore(), T0)).toBe(15);
  await f.controller.retry(input(), gate);
  f.at(T0 + 60 * M); await f.controller.tick(input(), gate);
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
});

test.each([0, 5000, 10000])("early end at %i ms sends one revoke and prevents later slices", async offset => {
  const f = fixture(); await f.controller.tick(input(), gate); await f.controller.grant(45, "Tutorial", input(), gate);
  await f.advance(T0 + offset); const before = f.adapter.mock.calls.length;
  await f.controller.end(input(), gate); await f.controller.end(input(), gate);
  expect(f.adapter.mock.calls.slice(before)).toEqual([["Case Distinct YouTube", "revoke_delay_break"]]);
  f.at(T0 + 60 * M); await f.controller.tick(input(), gate);
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
  expect(schoolUsage(loadSchoolStore(), T0 + 60 * M)).toBeCloseTo(Math.max(0, offset - 5000) / M);
});

test("restart consumes recovery without regranting and preserves the remaining native bound", async () => {
  const f = fixture(); await f.controller.tick(input(), gate); await f.controller.grant(30, "Tutorial", input(), gate); f.controller.dispose();
  f.at(T0 + M); const restarted = new SchoolController(f.adapter, () => T0 + M);
  await restarted.tick(input(), { ...gate, runtimeId: "restarted" });
  expect(loadSchoolStore().activeId).toBe(null);
  expect(loadSchoolStore().history[0].endReason).toBe("application_restart_recovery");
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
  expect(f.adapter.mock.calls.at(-1)).toEqual(["Case Distinct YouTube", "revoke_delay_break"]);
});

test("sleep across a boundary interrupts rather than catching up slices", async () => {
  const f = fixture(); await f.controller.tick(input(), gate); await f.controller.grant(45, "Tutorial", input(), gate);
  f.at(T0 + 20 * M); await f.controller.tick(input(), gate);
  expect(loadSchoolStore().activeId).toBe(null); expect(loadSchoolStore().history[0].endReason).toBe("timing_interrupted");
  expect(schoolUsage(loadSchoolStore(), T0 + 20 * M)).toBe(15);
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
});

test("a stale receipt after End cannot reopen or extend the closed pass", async () => {
  const f = fixture(); await f.controller.tick(input(), gate);
  let release!: () => void;
  f.adapter.mockImplementationOnce(async (name, action) => {
    await new Promise<void>(resolve => { release = resolve; });
    return { success: true, mock: false, exitCode: 0, error: null, dispatch: { blockName: name, action, args: [coldTurkeyFlag(action), name] } };
  });
  const grant = f.controller.grant(45, "Tutorial", input(), gate); await Promise.resolve(); await Promise.resolve();
  const end = f.controller.end(input(), gate); release(); await grant; await end;
  expect(loadSchoolStore().activeId).toBe(null);
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
  expect(f.adapter.mock.calls.at(-1)?.[1]).toBe("revoke_delay_break");
});

test("navigation encountering an in-flight consumed intent interrupts instead of dispatching it again", async () => {
  const f = fixture(); await f.controller.tick(input(), gate);
  let release!: () => void;
  f.adapter.mockImplementationOnce(async (name, action) => {
    await new Promise<void>(resolve => { release = resolve; });
    return { success: true, mock: false, exitCode: 0, error: null, dispatch: { blockName: name, action, args: [coldTurkeyFlag(action), name] } };
  });
  const pending = f.controller.grant(45, "Tutorial", input(), gate); await Promise.resolve(); await Promise.resolve();
  const attempt = loadSchoolStore().history[0].native!.slices[0].attemptId;
  f.controller.dispose();
  const navigated = new SchoolController(f.adapter, () => T0);
  await navigated.tick(input(), gate); release(); await pending;
  expect(loadSchoolStore().activeId).toBe(null);
  expect(loadSchoolStore().history[0].native!.slices[0].attemptId).toBe(attempt);
  expect(schoolUsage(loadSchoolStore(), T0)).toBe(15);
  expect(f.adapter.mock.calls).toEqual([["Case Distinct YouTube", "grant_delay_break"], ["Case Distinct YouTube", "revoke_delay_break"]]);
});

test("disposal cannot leave a callback that grants later slices or accepts stale UI actions", async () => {
  const f = fixture(); await f.controller.tick(input(), gate); await f.controller.grant(30, "Tutorial", input(), gate);
  const persisted = JSON.stringify(loadSchoolStore()); f.controller.dispose(); f.at(T0 + 20 * M);
  expect(() => f.controller.tick(input(), gate)).toThrow();
  expect(() => f.controller.grant(15, "Stale event", input(), gate)).toThrow();
  expect(() => f.controller.end(input(), gate)).toThrow();
  expect(JSON.stringify(loadSchoolStore())).toBe(persisted);
  expect(f.adapter.mock.calls).toHaveLength(1);
});

test.each([30, 45])("%i minute pass at the exact daily cap consumes one pass without inter-slice cooldown", async minutes => {
  const f = fixture(); const s = loadSchoolStore(); saveSchoolStore({ ...s, settings: { ...s.settings, dailyCap: minutes } });
  await f.controller.tick(input(), gate); await f.controller.grant(minutes, "Tutorial", input(), gate);
  for (let i = 0; i < minutes / 15; i++) {
    const slice = loadSchoolStore().history[0].native!.slices[i];
    expect(loadSchoolStore().cooldownUntil).toBe(0);
    await f.advance(slice.accessEndsAt + 1000);
  }
  expect(loadSchoolStore().history).toHaveLength(1);
  expect(schoolUsage(loadSchoolStore(), T0 + 60 * M)).toBe(minutes);
  expect(f.controller.eligibility(input()).reason).toBe("daily_cap");
});

test.each([60, 90])("legacy duration %i loads unchanged but cannot dispatch a native pass", async minutes => {
  const f = fixture(); const s = loadSchoolStore(); saveSchoolStore({ ...s, settings: { ...s.settings, durations: [15, minutes] } });
  await f.controller.tick(input(), gate);
  expect(loadSchoolStore().settings.durations).toEqual([15, minutes]);
  expect(() => f.controller.grant(minutes, "Legacy duration", input(), gate)).toThrow(); expect(f.adapter).not.toHaveBeenCalled();
});

test("late grant completion without intervening clock observations cannot restore timing confidence", async () => {
  const f = fixture(); await f.controller.tick(input(), gate);
  f.adapter.mockImplementationOnce(async (name, action) => {
    f.at(T0 + 20 * M);
    return { success: true, mock: false, exitCode: 0, error: null, dispatch: { blockName: name, action, args: [coldTurkeyFlag(action), name] } };
  });
  await f.controller.grant(45, "Tutorial", input(), gate);
  expect(loadSchoolStore().activeId).toBe(null); expect(loadSchoolStore().history[0].endReason).toBe("timing_interrupted");
  expect(schoolUsage(loadSchoolStore(), T0 + 20 * M)).toBe(15);
  expect(f.adapter.mock.calls).toEqual([["Case Distinct YouTube", "grant_delay_break"], ["Case Distinct YouTube", "revoke_delay_break"]]);
});

test("a queued boundary rechecks timing and cannot send a stale slice", async () => {
  const f = fixture(); await f.controller.tick(input(), gate); await f.controller.grant(30, "Tutorial", input(), gate);
  const end = loadSchoolStore().history[0].native!.slices[0].accessEndsAt; await f.advance(end);
  f.at(end + 1000); const queued = f.controller.tick(input(), gate); f.at(end + 20 * M); await queued;
  expect(loadSchoolStore().activeId).toBe(null); expect(loadSchoolStore().history[0].endReason).toBe("timing_interrupted");
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
});

test("changed session permission cannot be used by a stale grant event", async () => {
  const f = fixture(); await f.controller.tick(input(), gate);
  expect(() => f.controller.grant(15, "Stale permission", input(), { ...gate, mock: true })).toThrow();
  expect(loadSchoolStore().history).toEqual([]); expect(f.adapter).not.toHaveBeenCalled();
});

test("a lost native receipt is conservatively real-or-unknown and mock recovery cannot close it", async () => {
  const f = fixture(); await f.controller.tick(input(), { ...gate, mock: true });
  f.adapter.mockRejectedValueOnce(new Error("native bridge unavailable"));
  f.adapter.mockImplementation(async (name, action) => ({ success: true, mock: true, exitCode: null, error: null, dispatch: { blockName: name, action, args: null } }));
  await f.controller.grant(30, "Tutorial", input(), { ...gate, mock: true });
  const pass = loadSchoolStore().history[0];
  expect(pass.native!.slices[0]).toMatchObject({ outcome: "uncertain", mock: false });
  expect(schoolUsage(loadSchoolStore(), T0)).toBe(15);
  expect(f.controller.eligibility(input()).reason).toBe("pending");
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
});

test("a backwards clock before pass approval interrupts without corrupting the native record", async () => {
  const f = fixture(); await f.controller.tick(input(), gate); await f.controller.grant(30, "Tutorial", input(), gate);
  await f.advance(T0 + 10000); f.at(T0 - 1000);
  await f.controller.tick(input(), gate);
  expect(loadSchoolStore().activeId).toBe(null); expect(loadSchoolStore().history[0].endReason).toBe("timing_interrupted");
  expect(f.adapter.mock.calls.filter(([, action]) => action === "grant_delay_break")).toHaveLength(1);
  expect(f.adapter.mock.calls.at(-1)?.[1]).toBe("revoke_delay_break");
  expect(schoolUsage(loadSchoolStore(), T0)).toBe(15);
});

test("a short suspension across the next-slice boundary does not catch up", async () => {
  const f = fixture(); await f.controller.tick(input(), gate); await f.controller.grant(30, "Tutorial", input(), gate);
  const boundary = loadSchoolStore().history[0].native!.slices[0].accessEndsAt;
  await f.advance(boundary - 2000); f.at(boundary + 6000); await f.controller.tick(input(), gate);
  expect(loadSchoolStore().activeId).toBe(null); expect(loadSchoolStore().history[0].endReason).toBe("timing_interrupted");
  expect(f.adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
});

test("a proven no-process-dispatch grant consumes its attempt but no access quota or unnecessary revoke", async () => {
  const f = fixture(); await f.controller.tick(input(), gate);
  f.adapter.mockResolvedValueOnce({ success: false, mock: false, exitCode: null, error: "tray_running", dispatch: { blockName: "Case Distinct YouTube", action: "grant_delay_break", args: null } } as never);
  await f.controller.grant(30, "Tutorial", input(), gate);
  expect(loadSchoolStore().activeId).toBe(null); expect(schoolUsage(loadSchoolStore(), T0 + 20 * M)).toBe(0);
  expect(loadSchoolStore().history[0].native).toMatchObject({ slice: 1, plannedSeconds: 0, consumedSeconds: 0 });
  expect(f.adapter.mock.calls).toEqual([["Case Distinct YouTube", "grant_delay_break"]]);
  await f.controller.retry(input(), gate); expect(f.adapter.mock.calls).toHaveLength(1);
  expect(loadSchoolStore().cooldownUntil).toBe(T0 + 15 * M);
});
