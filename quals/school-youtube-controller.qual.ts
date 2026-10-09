import { expect, test, vi } from "vitest";
import { SchoolController, type SchoolGate } from "../src/frontend/utils/school-youtube-controller.ts";
import { newSchoolStore, saveSchoolStore, loadSchoolStore, schoolTaskPatch, schoolUsage, schoolGrant, schoolProtectionPending, SCHOOL_MINUTE as M } from "../src/frontend/utils/school-youtube.ts";
import { coldTurkeyFlag, type ColdTurkeyAdapter } from "../src/frontend/utils/cold-turkey-sync.ts";
import { timer, productivity, T0 } from "./fixtures.ts";

const gate: SchoolGate = { runtimeId: "qual-runtime", mock: true, generalName: "General Block" };
const input = () => ({ task: schoolTaskPatch({ ...productivity().tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * M), state: timer({ mode: "working" }), adapterUsable: true, pending: false });
const traced = (adapter: ColdTurkeyAdapter): ColdTurkeyAdapter => async (blockName, action) => {
  const result = await adapter(blockName, action);
  return { ...result, dispatch: { blockName, action, args: result.mock ? null : [coldTurkeyFlag(action), blockName] } };
};
function fixture() {
  let now = T0;
  saveSchoolStore({ ...newSchoolStore(), settings: { ...newSchoolStore().settings, enabled: true, blockName: "Qual YouTube" } });
  const adapter = vi.fn<ColdTurkeyAdapter>(async () => ({ success: true, mock: true, exitCode: null, error: null }));
  const controller = new SchoolController(traced(adapter), () => now);
  return { adapter, controller, at: (time: number) => { now = time; } };
}
function legacy() {
  let store = schoolGrant({ ...loadSchoolStore(), runtimeId: gate.runtimeId }, input(), 15, "Legacy tutorial", T0, "legacy");
  delete store.history[0].native;
  store.history[0].intervals = [{ startedAt: T0, endedAt: null, reason: null, mock: false }];
  saveSchoolStore(store);
}
test("native startup and unchanged ticks do not toggle the block or request a break", async () => {
  const { controller, adapter } = fixture();
  for (let i = 0; i < 30; i++) await controller.tick(input(), gate);
  expect(adapter).not.toHaveBeenCalled(); expect(loadSchoolStore().activeId).toBe(null);
});
test.each(["breaking", "paused", "tracking_paused", "off_duty"] as const)("leaving Work for %s revokes once and never resumes the old pass", async mode => {
  const { controller, adapter, at } = fixture(); await controller.tick(input(), gate);
  await controller.grant(30, "Tutorial", input(), gate);
  at(T0 + 8000); await controller.tick({ ...input(), state: timer({ mode }) }, gate);
  await controller.tick(input(), gate);
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "grant_delay_break"], ["Qual YouTube", "revoke_delay_break"]]);
  expect(schoolUsage(loadSchoolStore(), T0 + M)).toBeCloseTo(3 / 60);
  expect(loadSchoolStore().activeId).toBe(null);
});
test("navigation retains a live pass; a full restart ends it and only revokes", async () => {
  const { controller, adapter, at } = fixture(); await controller.tick(input(), gate); await controller.grant(30, "Tutorial", input(), gate);
  at(T0 + 6000); controller.dispose();
  const navigated = new SchoolController(traced(adapter), () => T0 + 6000);
  await navigated.tick(input(), gate); expect(loadSchoolStore().activeId).not.toBe(null);
  navigated.dispose();
  const restart = new SchoolController(traced(adapter), () => T0 + M);
  await restart.tick(input(), { ...gate, runtimeId: "new-runtime" });
  expect(adapter.mock.calls.at(-1)).toEqual(["Qual YouTube", "revoke_delay_break"]);
  expect(loadSchoolStore().activeId).toBe(null); expect(schoolUsage(loadSchoolStore(), T0 + M)).toBeCloseTo(55 / 60);
  expect(loadSchoolStore().cooldownUntil).toBe(T0 + 16 * M);
});
test("failed grant reserves one slice, revokes, and never retries on ticks", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate);
  adapter.mockResolvedValueOnce({ success: false, mock: true, exitCode: null, error: "timeout" });
  await controller.grant(45, "Tutorial", input(), gate);
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "grant_delay_break"], ["Qual YouTube", "revoke_delay_break"]]);
  expect(loadSchoolStore().history[0].endReason).toBe("adapter_failure");
  expect(schoolUsage(loadSchoolStore(), T0)).toBe(15);
  for (let i = 0; i < 30; i++) await controller.tick(input(), gate);
  expect(adapter).toHaveBeenCalledTimes(2);
});
test("disabling configuration ends the pass and targets only its literal dedicated block", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate); await controller.grant(15, "Tutorial", input(), gate);
  const s = loadSchoolStore(); saveSchoolStore({ ...s, settings: { ...s.settings, enabled: false } });
  await controller.tick(input(), gate);
  expect(adapter.mock.calls.at(-1)).toEqual(["Qual YouTube", "revoke_delay_break"]);
  expect(loadSchoolStore().activeId).toBe(null);
  expect(adapter.mock.calls.every(([name]) => name === "Qual YouTube")).toBe(true);
});
test("collision discovered at runtime fails closed without commanding the general block", () => {
  const { controller, adapter } = fixture();
  expect(() => controller.tick(input(), { ...gate, generalName: "Qual YouTube" })).toThrow();
  expect(adapter).not.toHaveBeenCalled();
});
test("pending source cannot grant or resurrect access", async () => {
  const { controller, adapter } = fixture(); await controller.tick({ ...input(), pending: true }, gate);
  expect(() => controller.grant(15, "Tutorial", { ...input(), pending: true }, gate)).toThrow();
  await controller.tick(input(), gate); await controller.grant(15, "Tutorial", input(), gate);
  await controller.tick({ ...input(), pending: true }, gate); await controller.tick(input(), gate);
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "grant_delay_break"], ["Qual YouTube", "revoke_delay_break"]]);
});
test("native mode in the receipt is authoritative; mock revoke cannot close real exposure", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate);
  adapter.mockResolvedValueOnce({ success: true, mock: false, exitCode: 0, error: null });
  await controller.grant(15, "Tutorial", input(), gate);
  expect(loadSchoolStore().history[0].intervals[0].mock).toBe(false);
  await controller.end(input(), gate);
  expect(schoolProtectionPending(loadSchoolStore().history[0], T0)).toBe(true);
  expect(controller.eligibility(input()).reason).toBe("pending");
});
test("Dev mock restart cannot revoke real access; explicit session opt-in can revoke without regranting", async () => {
  const { controller, adapter } = fixture();
  adapter.mockResolvedValue({ success: true, mock: false, exitCode: 0, error: null });
  await controller.tick(input(), { ...gate, mock: false }); await controller.grant(15, "Tutorial", input(), { ...gate, mock: false }); controller.dispose();
  adapter.mockResolvedValue({ success: true, mock: true, exitCode: null, error: null });
  const restart = new SchoolController(traced(adapter), () => T0 + M);
  await restart.tick(input(), { ...gate, runtimeId: "restart" });
  expect(restart.eligibility(input()).reason).toBe("pending");
  adapter.mockResolvedValue({ success: true, mock: false, exitCode: 0, error: null });
  await restart.tick(input(), { ...gate, mock: false, runtimeId: "restart" });
  expect(schoolProtectionPending(loadSchoolStore().history[0], T0 + M)).toBe(false);
  expect(schoolUsage(loadSchoolStore(), T0 + M)).toBeCloseTo(55 / 60);
  expect(adapter.mock.calls.filter(([, a]) => a === "grant_delay_break")).toHaveLength(1);
});
test("failed recovery is deduplicated until an explicit revoke-only retry", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate); await controller.grant(15, "Tutorial", input(), gate); controller.dispose();
  adapter.mockClear().mockResolvedValue({ success: false, mock: true, exitCode: null, error: "timeout" });
  const restart = new SchoolController(traced(adapter), () => T0 + M);
  await restart.tick(input(), { ...gate, runtimeId: "restart" });
  for (let i = 0; i < 30; i++) await restart.tick(input(), { ...gate, runtimeId: "restart" });
  expect(adapter).toHaveBeenCalledTimes(1);
  await restart.retry(input(), { ...gate, runtimeId: "restart" });
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "revoke_delay_break"], ["Qual YouTube", "revoke_delay_break"]]);
});
test("v0.1.7 STOP-style restart preserves settings, pending changes, usage and uses only safe Start recovery", async () => {
  const { adapter } = fixture(); legacy();
  const s = loadSchoolStore(); s.pending = { id: "pending", effectiveAt: T0 + 24 * 60 * M, patch: { blockName: "Other Name" } }; saveSchoolStore(s);
  adapter.mockResolvedValue({ success: true, mock: false, exitCode: 0, error: null });
  const restart = new SchoolController(traced(adapter), () => T0 + 3 * M);
  await restart.tick(input(), { ...gate, runtimeId: "restart", mock: false });
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "start"]]);
  expect(loadSchoolStore()).toMatchObject({ settings: s.settings, pending: s.pending, activeId: null, cooldownUntil: T0 + 18 * M });
  expect(schoolUsage(loadSchoolStore(), T0 + 3 * M)).toBe(3);
  expect(loadSchoolStore().history[0]).toMatchObject({ id: "legacy", endReason: "application_restart_recovery" });
});
test("legacy real exposure remains unresolved after mock recovery", async () => {
  const { adapter } = fixture(); legacy();
  const restart = new SchoolController(traced(adapter), () => T0 + 3 * M);
  await restart.tick(input(), { ...gate, runtimeId: "restart" });
  expect(loadSchoolStore().history[0].intervals[0].endedAt).toBe(null);
  expect(restart.eligibility(input()).reason).toBe("pending");
});

test("an unfinished legacy pass recovers even when its persisted runtime marker matches", async () => {
  const { controller, adapter } = fixture(); legacy();
  adapter.mockResolvedValue({ success: true, mock: false, exitCode: 0, error: null });
  await controller.tick(input(), { ...gate, mock: false });
  expect(loadSchoolStore().activeId).toBe(null);
  expect(loadSchoolStore().history[0].endReason).toBe("application_restart_recovery");
  expect(adapter.mock.calls).toEqual([["Qual YouTube", "start"]]);
});
