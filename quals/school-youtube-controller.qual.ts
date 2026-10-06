import { expect, test, vi } from "vitest";
import { SchoolController, type SchoolGate } from "../src/frontend/utils/school-youtube-controller.ts";
import { newSchoolStore, saveSchoolStore, loadSchoolStore, schoolTaskPatch, schoolUsage, SCHOOL_MINUTE as M } from "../src/frontend/utils/school-youtube.ts";
import type { ColdTurkeyAdapter } from "../src/frontend/utils/cold-turkey-sync.ts";
import { timer, productivity, T0 } from "./fixtures.ts";

const gate: SchoolGate = { runtimeId: "qual-runtime", mock: true, generalName: "General Block" };
const input = () => ({ task: schoolTaskPatch({ ...productivity().tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * M), state: timer({ mode: "working" }), adapterUsable: true, pending: false });
const traced = (adapter: ColdTurkeyAdapter): ColdTurkeyAdapter => async (blockName, action) => {
  const result = await adapter(blockName, action);
  return { ...result, dispatch: { blockName, action, args: result.mock ? null : [`-${action}`, blockName] } };
};
function fixture() {
  let now = T0;
  saveSchoolStore({ ...newSchoolStore(), settings: { ...newSchoolStore().settings, enabled: true, blockName: "Qual YouTube" } });
  const adapter = vi.fn<ColdTurkeyAdapter>(async () => ({ success: true, mock: true, exitCode: null, error: null }));
  const controller = new SchoolController(traced(adapter), () => now);
  return { adapter, controller, at: (time: number) => { now = time; } };
}
test("safe startup requests Start before any pass; unchanged ticks do not spam", async () => {
  const { controller, adapter } = fixture();
  await controller.tick(input(), gate);
  for (let i = 0; i < 30; i++) await controller.tick(input(), gate);
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "start"]]);
  expect(loadSchoolStore().activeId).toBe(null);
});
test("only dedicated block receives Start/Stop, and general block is never targeted", async () => {
  const { controller, adapter, at } = fixture(); await controller.tick(input(), gate);
  await controller.grant(15, "Professor tutorial", input(), gate);
  at(T0 + 5 * M); await controller.tick({ ...input(), state: timer({ mode: "breaking" }) }, gate);
  at(T0 + 10 * M); await controller.tick(input(), gate);
  at(T0 + 15 * M); await controller.tick(input(), gate);
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "start"], ["Qual YouTube", "stop"], ["Qual YouTube", "start"], ["Qual YouTube", "stop"], ["Qual YouTube", "start"]]);
  expect(schoolUsage(loadSchoolStore(), T0 + 15 * M)).toBe(10);
  expect(loadSchoolStore().history[0].actualMinutes).toBe(10);
});
test("a full restart recovers usage conservatively and starts blocked; navigation retains original pass", async () => {
  const { controller, adapter, at } = fixture(); await controller.tick(input(), gate); await controller.grant(15, "Tutorial", input(), gate);
  at(T0 + 3 * M); controller.dispose();
  const navigated = new SchoolController(traced(adapter), () => T0 + 3 * M);
  await navigated.tick(input(), gate); expect(loadSchoolStore().activeId).not.toBe(null);
  navigated.dispose();
  const restart = new SchoolController(traced(adapter), () => T0 + 7 * M);
  await restart.tick(input(), { ...gate, runtimeId: "new-runtime" });
  expect(adapter.mock.calls.at(-1)).toEqual(["Qual YouTube", "start"]);
  expect(loadSchoolStore().activeId).toBe(null); expect(schoolUsage(loadSchoolStore(), T0 + 7 * M)).toBe(7);
  expect(loadSchoolStore().cooldownUntil).toBe(T0 + 22 * M);
});
test("failed Stop ends pass and sends a compensating Start; failures do not auto retry each tick", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate);
  adapter.mockResolvedValueOnce({ success: false, mock: true, exitCode: null, error: "timeout" });
  await controller.grant(15, "Tutorial", input(), gate);
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "start"], ["Qual YouTube", "stop"], ["Qual YouTube", "start"]]);
  expect(loadSchoolStore().history[0].endReason).toBe("adapter_failure");
  for (let i = 0; i < 30; i++) await controller.tick(input(), gate);
  expect(adapter).toHaveBeenCalledTimes(3);
});
test("manual end and disabling configuration re-block rather than granting leisure access", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate); await controller.grant(15, "Tutorial", input(), gate);
  await controller.end(input(), gate); expect(adapter.mock.calls.at(-1)).toEqual(["Qual YouTube", "start"]);
  const s = loadSchoolStore(); saveSchoolStore({ ...s, settings: { ...s.settings, enabled: false } });
  await controller.tick(input(), gate); expect(loadSchoolStore().activeId).toBe(null);
  expect(adapter.mock.calls.every(([name]) => name === "Qual YouTube")).toBe(true);
});
test("collision discovered at runtime fails closed without commanding the general block", async () => {
  const { controller, adapter } = fixture();
  expect(() => controller.tick(input(), { ...gate, generalName: "Qual YouTube" })).toThrow();
  expect(adapter).not.toHaveBeenCalled();
});
test("pending startup rejects grants and stays blocked when Work ends", async () => {
  const { controller, adapter } = fixture();
  let release!: () => void;
  adapter.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ success: true, mock: true, exitCode: null, error: null }); }));
  const startup = controller.tick(input(), gate); await Promise.resolve(); await Promise.resolve();
  expect(() => controller.grant(15, "Tutorial", input(), gate)).toThrow();
  const left = controller.tick({ ...input(), state: timer({ mode: "breaking" }) }, gate);
  release(); await startup; await left; expect(adapter.mock.calls).toEqual([["Qual YouTube", "start"]]);
});

test("the native Stop receipt determines whether exposure is real, even if the sampled gate was mock", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate);
  adapter.mockResolvedValueOnce({ success: true, mock: false, exitCode: 0, error: null });
  await controller.grant(15, "Tutorial", input(), gate);
  expect(loadSchoolStore().history[0].intervals[0].mock).toBe(false);
  await controller.end(input(), gate);
  expect(loadSchoolStore().history[0].intervals[0].endedAt).toBe(null);
  expect(controller.eligibility(input()).reason).toBe("pending");
});

test("Dev mock recovery cannot close an earlier real exposure; explicit real permission is still required", async () => {
  const { controller, adapter, at } = fixture();
  const real = { ...gate, mock: false };
  adapter.mockResolvedValue({ success: true, mock: false, exitCode: 0, error: null });
  await controller.tick(input(), real); await controller.grant(15, "Tutorial", input(), real); controller.dispose();
  at(T0 + 7 * M);
  adapter.mockResolvedValue({ success: true, mock: true, exitCode: null, error: null });
  const restart = new SchoolController(traced(adapter), () => T0 + 7 * M);
  await restart.tick(input(), { ...gate, runtimeId: "restart" });
  expect(restart.eligibility(input()).reason).toBe("pending");
  expect(loadSchoolStore().history[0].intervals[0].endedAt).toBe(null);
  adapter.mockResolvedValue({ success: true, mock: false, exitCode: 0, error: null });
  await restart.tick(input(), { ...real, runtimeId: "restart" });
  expect(loadSchoolStore().history[0].intervals[0].endedAt).toBe(T0 + 7 * M);
  expect(loadSchoolStore().activeId).toBe(null); expect(schoolUsage(loadSchoolStore(), T0 + 7 * M)).toBe(7);
});
test("mode change while Stop is in flight queues Start, and only successful re-block closes access", async () => {
  const { controller, adapter, at } = fixture(); await controller.tick(input(), gate);
  let release!: () => void;
  adapter.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ success: true, mock: true, exitCode: null, error: null }); }));
  const access = controller.grant(15, "Tutorial", input(), gate); await Promise.resolve(); await Promise.resolve();
  at(T0 + M); const leaving = controller.tick({ ...input(), state: timer({ mode: "paused" }) }, gate);
  expect(loadSchoolStore().history[0].intervals[0].endedAt).toBe(null);
  release(); await access; await leaving;
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "start"], ["Qual YouTube", "stop"], ["Qual YouTube", "start"]]);
  expect(schoolUsage(loadSchoolStore(), T0 + M)).toBe(1);
});

test("pending source state skips Stop without losing the later eligible reconciliation", async () => {
  const { controller, adapter, at } = fixture(); await controller.tick(input(), gate);
  await controller.grant(15, "Tutorial", input(), gate);
  at(T0 + M); await controller.tick({ ...input(), state: timer({ mode: "breaking" }) }, gate);
  at(T0 + 2 * M); await controller.tick({ ...input(), pending: true }, gate);
  expect(adapter.mock.calls.at(-1)).toEqual(["Qual YouTube", "start"]);
  await controller.tick(input(), gate);
  expect(adapter.mock.calls.at(-1)).toEqual(["Qual YouTube", "stop"]);
});

test("failed recovery of an older named block is deduplicated until explicit retry", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate);
  await controller.grant(15, "Tutorial", input(), gate); controller.dispose();
  const store = loadSchoolStore(); saveSchoolStore({ ...store, settings: { ...store.settings, blockName: "New Qual YouTube" } });
  adapter.mockClear().mockResolvedValue({ success: false, mock: true, exitCode: null, error: "timeout" });
  const restart = new SchoolController(traced(adapter), () => T0 + M);
  await restart.tick(input(), { ...gate, runtimeId: "restart" });
  const calls = adapter.mock.calls.length;
  for (let i = 0; i < 30; i++) await restart.tick(input(), { ...gate, runtimeId: "restart" });
  expect(adapter).toHaveBeenCalledTimes(calls);
  await restart.retry(input(), { ...gate, runtimeId: "restart" }); expect(adapter.mock.calls.length).toBeGreaterThan(calls);
});
