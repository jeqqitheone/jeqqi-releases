import React from "react";
import { act, create } from "react-test-renderer";
import { expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { isTauri, invoke } from "@tauri-apps/api/core";
import { coldTurkeyAdapter } from "../src/frontend/utils/cold-turkey-adapter.ts";
import { ColdTurkeySync, coldTurkeyFlag, type ColdTurkeyAction, type ColdTurkeyResult } from "../src/frontend/utils/cold-turkey-sync.ts";
import { SchoolController } from "../src/frontend/utils/school-youtube-controller.ts";
import { SchoolYoutubeAccess } from "../src/frontend/components/SchoolYoutubeAccess.tsx";
import type { SchoolYoutubeRuntime } from "../src/frontend/hooks/useSchoolYoutube.ts";
import { newSchoolStore, saveSchoolStore, loadSchoolStore, schoolTaskPatch, SCHOOL_MINUTE as M } from "../src/frontend/utils/school-youtube.ts";
import { productivity, timer, T0 } from "./fixtures.ts";

vi.mock("@tauri-apps/api/core", () => ({ isTauri: vi.fn(() => true), invoke: vi.fn() }));
const gate = { runtimeId: "dispatch-qual", mock: false, generalName: "General" };
const input = () => ({ task: schoolTaskPatch({ ...productivity().tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * M), state: timer({ mode: "working" }), adapterUsable: true, pending: false });
const result = (blockName: string, action: ColdTurkeyAction, mock = false): ColdTurkeyResult => ({ success: true, exitCode: mock ? null : 0, error: null, mock,
  dispatch: { blockName, action, args: mock ? null : [coldTurkeyFlag(action), blockName] } });
function fixture(name = "YouTube") {
  saveSchoolStore({ ...newSchoolStore(), settings: { ...newSchoolStore().settings, enabled: true, blockName: name } });
  const adapter = vi.fn(async (blockName: string, action: ColdTurkeyAction) => result(blockName, action));
  const controller = new SchoolController(adapter, () => T0);
  return { adapter, controller };
}
const start = async (controller: SchoolController, mock = false) => { await controller.tick(input(), { ...gate, mock }); await controller.grant(15, "Lecture", input(), { ...gate, mock }); };
function view(controller: SchoolController, dev = true) {
  const runtime = { status: controller.status, dev, error: null, task: input().task, eligibility: () => controller.eligibility(input()),
    end: vi.fn(), retry: vi.fn(), grant: vi.fn() } as unknown as SchoolYoutubeRuntime;
  let renderer!: ReturnType<typeof create>;
  act(() => { renderer = create(<SchoolYoutubeAccess runtime={runtime} now={T0} working={true} />); });
  const text = JSON.stringify(renderer.toJSON()); act(() => renderer.unmount()); return text;
}
test.each(["Alpha", "My School Video Block", "YouTube", "Youtube", "Double  Spaces"])("literal School name %s reaches native break invocation once", async name => {
  fixture(name);
  vi.mocked(invoke).mockImplementation(async (_command, args) => result(args!.blockName as string, args!.action as ColdTurkeyAction));
  const native = new SchoolController(coldTurkeyAdapter(), () => T0);
  await start(native);
  for (let i = 0; i < 5; i++) await native.tick(input(), gate);
  expect(invoke).toHaveBeenCalledExactlyOnceWith("cold_turkey_request", { blockName: name, action: "grant_delay_break" });
  expect(view(native)).toContain("Grant process exited 0");
});
test("a general-block receipt cannot be attributed to a School native grant", async () => {
  const { controller, adapter } = fixture(); adapter.mockResolvedValueOnce(result("General", "grant_delay_break"));
  await start(controller);
  expect(controller.status.failure?.success).toBe(false);
  expect(loadSchoolStore().history[0].native!.slices[0].outcome).toBe("uncertain");
  expect(view(controller)).not.toContain("Grant process exited 0");
});
test("pending revoke clears earlier grant success without relabelling it", async () => {
  const { controller, adapter } = fixture(); await start(controller);
  let release!: (receipt: ColdTurkeyResult) => void;
  adapter.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const end = controller.end(input(), gate); await Promise.resolve(); await Promise.resolve();
  expect(controller.status.lastCommand).toBe("revoke_delay_break"); expect(controller.status.receipt).toBe(null);
  expect(view(controller)).not.toContain("Grant process exited 0"); expect(view(controller)).not.toContain("Revoke process exited 0");
  release(result("YouTube", "revoke_delay_break")); await end; expect(view(controller)).toContain("Revoke process exited 0");
});
test("pending grant shows its consumed attempt rather than a stale completed receipt", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate);
  let release!: (receipt: ColdTurkeyResult) => void;
  adapter.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const access = controller.grant(15, "Lecture", input(), gate); await Promise.resolve(); await Promise.resolve();
  expect(controller.status.receipt).toBe(null); expect(view(controller)).not.toContain("Grant process exited 0");
  expect(view(controller)).not.toContain("0m 0s");
  expect(controller.status.request?.attemptId).toBe(loadSchoolStore().history[0].native!.slices[0].attemptId);
  release(result("YouTube", "grant_delay_break")); await access; expect(view(controller)).toContain("Grant process exited 0");
});
test("mock grant cannot claim real process completion and has no dispatched arguments", async () => {
  const { controller, adapter } = fixture(); adapter.mockImplementation(async (name, action) => result(name, action, true)); await start(controller, true);
  const text = view(controller); expect(text).toContain("Grant simulated"); expect(text).not.toContain("Grant process exited 0");
  expect(text).toContain("MOCK"); expect(text).toContain("No process dispatched");
});
test("Dev receipt exposes native action, target, arguments, pass, slice and attempt while production hides diagnostics", async () => {
  const { controller } = fixture("My School Video Block"); await start(controller);
  const text = view(controller);
  for (const label of ["School YouTube configured block:", "GRANT_DELAY_BREAK", "Adapter mode:", "REAL", "Target block argument:", "Process arguments:", "-start-delay-break", "My School Video Block", "Exit code:", "Pass ID:", "Slice number:", "Attempt ID:", controller.status.request!.attemptId!]) expect(text).toContain(label);
  for (const label of ["School YouTube Dev diagnostics", "Pass ID:", "Attempt ID:", "Adapter mode:"]) expect(view(controller, false)).not.toContain(label);
  expect(view(controller, false)).toContain("External block state: Unverified");
});
test("changing the saved name revokes the old literal target instead of relabelling its receipt", async () => {
  const { controller, adapter } = fixture("Alpha"); await start(controller);
  const store = loadSchoolStore(); saveSchoolStore({ ...store, settings: { ...store.settings, blockName: "Beta" } });
  expect(view(controller)).toContain("Alpha"); await controller.tick(input(), gate);
  expect(adapter.mock.calls.at(-1)).toEqual(["Alpha", "revoke_delay_break"]);
  expect(controller.status.receipt).toMatchObject({ dispatch: { blockName: "Alpha", action: "revoke_delay_break" } });
});
test("general START/STOP and School native breaks share the adapter without sharing target or results", async () => {
  const { controller, adapter } = fixture(); const general = new ColdTurkeySync(adapter);
  await general.request("General", "stop"); await start(controller);
  expect(adapter.mock.calls).toEqual([["General", "stop"], ["YouTube", "grant_delay_break"]]);
  expect(general.status.lastCommand).toBe("stop"); expect(controller.status.receipt).toMatchObject({ dispatch: { blockName: "YouTube", action: "grant_delay_break" } });
});
test("native invocation denial remains an adapter error and never becomes grant success", async () => {
  fixture(); vi.mocked(invoke).mockRejectedValue(new Error("cold_turkey_request permission denied"));
  const controller = new SchoolController(coldTurkeyAdapter(), () => T0); await start(controller);
  expect(controller.status.failure).toMatchObject({ success: false, error: "cold_turkey_request permission denied" });
  expect(view(controller)).not.toContain("Grant process exited 0");
});
test.each(["grant_delay_break", "revoke_delay_break"] as const)("browser preview %s identifies a simulated literal target without a process", async action => {
  vi.mocked(isTauri).mockReturnValueOnce(false);
  expect(await coldTurkeyAdapter()("Alpha", action)).toMatchObject({ mock: true, dispatch: { blockName: "Alpha", action, args: null } });
});
test("pending name does not replace the authoritative active native target", async () => {
  const { controller, adapter } = fixture("Alpha"); const store = loadSchoolStore();
  saveSchoolStore({ ...store, pending: { id: "name-change", effectiveAt: T0 + M, patch: { blockName: "Beta" } } });
  await start(controller); expect(adapter.mock.calls).toEqual([["Alpha", "grant_delay_break"]]);
  expect(view(controller)).toContain("Pending block name:"); expect(view(controller)).toContain("Beta");
});
test.each([
  { ...result("YouTube", "grant_delay_break"), dispatch: undefined },
  result("YouTube", "revoke_delay_break"),
  { ...result("YouTube", "grant_delay_break"), exitCode: null },
  { ...result("YouTube", "grant_delay_break"), dispatch: { blockName: "YouTube", action: "grant_delay_break" as const, args: ["-start-delay-break", '"YouTube"'] as [string, string] } },
])("mismatched native provenance ends slicing instead of verifying external access: %j", async receipt => {
  const { controller, adapter } = fixture(); adapter.mockResolvedValueOnce(receipt); await start(controller);
  expect(controller.status.failure?.success).toBe(false); expect(loadSchoolStore().activeId).toBe(null);
  expect(view(controller)).not.toContain("Grant process exited 0");
});
test("School wiring has no hard-coded intended block name", () => {
  for (const file of ["components/SchoolYoutubeAccess.tsx", "components/SchoolYoutubeSettings.tsx", "components/SchoolYoutubeReceipt.tsx",
    "hooks/useSchoolYoutube.ts", "utils/school-youtube-controller.ts", "utils/school-youtube.ts", "utils/cold-turkey-adapter.ts"]) {
    expect(readFileSync(new URL(`../src/frontend/${file}`, import.meta.url), "utf8")).not.toContain("J.E.Q.Q.I. YouTube");
  }
});
test("a nonzero grant receipt preserves exit status and exact native arguments in the persisted attempt", async () => {
  const { controller, adapter } = fixture(); adapter.mockResolvedValueOnce({ ...result("YouTube", "grant_delay_break"), success: false, exitCode: 7, error: "process_failed" });
  await start(controller);
  expect(loadSchoolStore().history[0].native!.slices[0].receipt).toMatchObject({ success: false, exitCode: 7, error: "process_failed", dispatch: { args: ["-start-delay-break", "YouTube"] } });
});
