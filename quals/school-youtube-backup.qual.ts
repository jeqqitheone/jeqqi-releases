import { expect, test, vi } from "vitest";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { endSchoolAccessBeforeDataChange } from "../src/frontend/utils/school-youtube-runtime.ts";
import { SCHOOL_KEY, newSchoolStore, schoolTaskPatch, schoolGrant, schoolSettingsChange, saveSchoolStore, loadSchoolStore, schoolUsage } from "../src/frontend/utils/school-youtube.ts";
import { T0, MINUTE as M, productivity, timer } from "./fixtures.ts";
import { DEFAULT_COLD_TURKEY } from "../src/frontend/utils/cold-turkey-policy.ts";

const native = vi.hoisted(() => ({ command: vi.fn(), control: vi.fn() }));
vi.mock("../src/frontend/utils/cold-turkey-adapter.ts", () => ({
  coldTurkeyAdapter: () => native.command,
  coldTurkeyDevControl: () => native.control(),
  coldTurkeyInfo: async () => ({ executable: "qual-only", uiRunning: false, dev: true, error: null }),
}));
function seed() {
  const task = schoolTaskPatch({ ...productivity().tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * M);
  const state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0 });
  localStorage.setItem("thirdtimer_productivity_v1", JSON.stringify(productivity({ tasks: [task] })));
  localStorage.setItem("jeqqi.timerState", JSON.stringify(state));
  let store = schoolGrant({ ...newSchoolStore(), runtimeId: "qual-runtime", settings: { ...newSchoolStore().settings, enabled: true, blockName: "Qual YouTube" } },
    { task, state, adapterUsable: true, pending: false }, 15, "Professor tutorial", T0, "pass-backup");
  store = schoolSettingsChange(store, { ...store.settings, dailyCap: 90 }, "General Block", T0);
  delete store.history[0].native;
  store.history[0].intervals = [{ startedAt: T0, endedAt: null, reason: null, mock: true }];
  saveSchoolStore(store); vi.setSystemTime(T0 + 3 * M);
  native.control.mockResolvedValue({ dev: true, realEnabled: false, runtimeId: "qual-runtime" });
  native.command.mockReset().mockImplementation(async (blockName, action) => ({ success: true, mock: true, exitCode: null, error: null,
    dispatch: { blockName, action, args: null } }));
  return { task, store };
}
const snapshot = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).sort().map(key => [key, localStorage.getItem(key)]);

test("full backup preserves task metadata, usage and pending relaxation without restoring live access or Dev permission", () => {
  const { task } = seed(); localStorage.setItem("qual-dev-real-permission", "SECRET");
  const original = localStorage.getItem(SCHOOL_KEY);
  const backup = createFullBackup(); const exported = JSON.parse(backup.localStorage[SCHOOL_KEY]!);
  expect(backup.productivity.tasks).toEqual([task]);
  expect(exported).toMatchObject({ activeId: null, runtimeId: null, cooldownUntil: T0 + 18 * M, pending: { patch: { dailyCap: 90 } } });
  expect(exported.history[0]).toMatchObject({ id: "pass-backup", purpose: "Professor tutorial", actualMinutes: 3, endReason: "application_restart_recovery" });
  expect(exported.history[0].intervals[0].endedAt).toBe(T0 + 3 * M);
  expect(JSON.stringify(backup)).not.toContain("SECRET"); expect(localStorage.getItem(SCHOOL_KEY)).toBe(original);
  localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  expect(loadSchoolStore().activeId).toBe(null); expect(schoolUsage(loadSchoolStore(), T0 + 3 * M)).toBe(3);
  expect(loadSchoolStore().pending).toEqual(exported.pending);
});

test("legacy restore clears stale School settings and history while retaining legacy task compatibility", () => {
  const dormant = newSchoolStore(); saveSchoolStore({ ...dormant, settings: { ...dormant.settings, blockName: "Qual YouTube" } });
  restoreFullBackup(JSON.stringify(productivity()));
  expect(localStorage.getItem(SCHOOL_KEY)).toBe(null);
  expect(JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).tasks).toEqual(productivity().tasks);
});

test("backup snapshots actual duration of an ended pass whose re-block receipt is still pending", () => {
  const { store } = seed();
  saveSchoolStore({ ...store, activeId: null, history: store.history.map(pass => ({ ...pass, endedAt: T0 + M, endReason: "adapter_failure", actualMinutes: 1 })) });
  const exported = JSON.parse(createFullBackup().localStorage[SCHOOL_KEY]!);
  expect(exported.history[0].actualMinutes).toBe(3);
});

test("restore refuses to overwrite active or uncertain access until the re-block preflight succeeds", async () => {
  seed(); const content = JSON.stringify(createFullBackup()); const before = snapshot();
  expect(() => restoreFullBackup(content)).toThrow(); expect(snapshot()).toEqual(before);
  await endSchoolAccessBeforeDataChange();
  expect(native.command.mock.calls).toEqual([["Qual YouTube", "start"]]);
  expect(loadSchoolStore().history[0].intervals[0].endedAt).toBe(T0 + 3 * M);
  restoreFullBackup(content); expect(loadSchoolStore().activeId).toBe(null);
});

test("failed re-block preflight leaves the exposure journal intact and prevents restore", async () => {
  seed(); const content = JSON.stringify(createFullBackup());
  native.command.mockImplementation(async (blockName, action) => ({ success: false, mock: true, exitCode: null, error: "timeout",
    dispatch: { blockName, action, args: null } }));
  await expect(endSchoolAccessBeforeDataChange()).rejects.toThrow();
  expect(loadSchoolStore().history[0].intervals[0].endedAt).toBe(null);
  const before = snapshot(); expect(() => restoreFullBackup(content)).toThrow(); expect(snapshot()).toEqual(before);
});

test.each(["external_contents", "bad_task", "same_name"])("malformed School backup %s fails before changing local data", kind => {
  seed(); const backup = createFullBackup();
  const school = JSON.parse(backup.localStorage[SCHOOL_KEY]!);
  const mutations: Record<string, () => void> = {
    external_contents: () => { school.history[0].sites = ["youtube.com"]; },
    bad_task: () => { (backup.productivity.tasks as Array<Record<string, unknown>>)[0].youtubeEligibleAt = "tomorrow"; },
    same_name: () => { backup.localStorage["jeqqi.preferences"] = JSON.stringify({ cold_turkey: JSON.stringify({ ...DEFAULT_COLD_TURKEY, blockName: "Qual YouTube" }) }); },
  };
  mutations[kind](); backup.localStorage[SCHOOL_KEY] = JSON.stringify(school);
  localStorage.clear(); const before = snapshot();
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow(); expect(snapshot()).toEqual(before);
});

test("native backup ends the snapshot without replaying a grant and restore requires a revoke preflight", async () => {
  const { task } = seed();
  const clean = newSchoolStore(); saveSchoolStore({ ...clean, settings: { ...clean.settings, enabled: true, blockName: "Qual YouTube" } });
  const { SchoolController } = await import("../src/frontend/utils/school-youtube-controller.ts");
  const controller = new SchoolController(native.command);
  const input = { task, state: timer({ mode: "working" }), adapterUsable: true, pending: false };
  const gate = { runtimeId: "qual-runtime", mock: true, generalName: "General" };
  await controller.tick(input, gate); await controller.grant(30, "Tutorial", input, gate);
  const original = localStorage.getItem(SCHOOL_KEY), backup = createFullBackup();
  const exported = JSON.parse(backup.localStorage[SCHOOL_KEY]!);
  expect(exported).toMatchObject({ activeId: null, runtimeId: null });
  expect(exported.history[0].native).toMatchObject({ phase: "interrupted", slice: 1, totalSlices: 2 });
  expect(localStorage.getItem(SCHOOL_KEY)).toBe(original);
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  await endSchoolAccessBeforeDataChange();
  expect(native.command.mock.calls).toEqual([["Qual YouTube", "grant_delay_break"], ["Qual YouTube", "revoke_delay_break"]]);
  restoreFullBackup(JSON.stringify(backup));
  expect(loadSchoolStore().activeId).toBe(null);
  expect(loadSchoolStore().history[0].native!.slices).toHaveLength(1);
  controller.dispose();
});

test("failed native revoke prevents profile replacement without dropping the finite exposure record", async () => {
  const { task } = seed(); const clean = newSchoolStore();
  saveSchoolStore({ ...clean, settings: { ...clean.settings, enabled: true, blockName: "Qual YouTube" } });
  const { SchoolController } = await import("../src/frontend/utils/school-youtube-controller.ts");
  const controller = new SchoolController(native.command);
  const input = { task, state: timer({ mode: "working" }), adapterUsable: true, pending: false };
  await controller.tick(input, { runtimeId: "qual-runtime", mock: true, generalName: "General" });
  await controller.grant(15, "Tutorial", input, { runtimeId: "qual-runtime", mock: true, generalName: "General" });
  const content = JSON.stringify(createFullBackup());
  native.command.mockImplementation(async (blockName, action) => ({ success: false, mock: true, exitCode: null, error: "tray_running", dispatch: { blockName, action, args: null } }));
  await expect(endSchoolAccessBeforeDataChange()).rejects.toThrow();
  expect(loadSchoolStore().history[0].native!.slices).toHaveLength(1);
  const before = snapshot(); expect(() => restoreFullBackup(content)).toThrow(); expect(snapshot()).toEqual(before);
  controller.dispose();
});
