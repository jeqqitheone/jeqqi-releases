import React from "react";
import { act, create } from "react-test-renderer";
import { expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { isTauri, invoke } from "@tauri-apps/api/core";
import { coldTurkeyAdapter } from "../src/frontend/utils/cold-turkey-adapter.ts";
import { ColdTurkeySync, type ColdTurkeyCommand, type ColdTurkeyResult } from "../src/frontend/utils/cold-turkey-sync.ts";
import { SchoolController } from "../src/frontend/utils/school-youtube-controller.ts";
import { SchoolYoutubeAccess } from "../src/frontend/components/SchoolYoutubeAccess.tsx";
import type { SchoolYoutubeRuntime } from "../src/frontend/hooks/useSchoolYoutube.ts";
import { newSchoolStore, saveSchoolStore, loadSchoolStore, schoolTaskPatch, SCHOOL_MINUTE as M } from "../src/frontend/utils/school-youtube.ts";
import { productivity, timer, T0 } from "./fixtures.ts";

vi.mock("@tauri-apps/api/core", () => ({ isTauri: vi.fn(() => true), invoke: vi.fn() }));
const gate = { runtimeId: "dispatch-qual", mock: false, generalName: "General" };
const input = () => ({ task: schoolTaskPatch({ ...productivity().tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * M), state: timer({ mode: "working" }), adapterUsable: true, pending: false });
const result = (blockName: string, action: ColdTurkeyCommand, mock = false): ColdTurkeyResult => ({ success: true, exitCode: mock ? null : 0, error: null, mock,
  dispatch: { blockName, action, args: mock ? null : [`-${action}`, blockName] } });
function fixture(name = "YouTube") {
  saveSchoolStore({ ...newSchoolStore(), settings: { ...newSchoolStore().settings, enabled: true, blockName: name } });
  const adapter = vi.fn(async (blockName: string, action: ColdTurkeyCommand) => result(blockName, action));
  const controller = new SchoolController(adapter, () => T0);
  return { adapter, controller };
}
function view(controller: SchoolController, dev = true) {
  const runtime = { status: controller.status, dev, error: null, task: input().task, eligibility: () => controller.eligibility(input()),
    end: vi.fn(), retry: vi.fn(), grant: vi.fn() } as unknown as SchoolYoutubeRuntime;
  let renderer!: ReturnType<typeof create>;
  act(() => { renderer = create(<SchoolYoutubeAccess runtime={runtime} now={T0} working={true} />); });
  const text = JSON.stringify(renderer.toJSON()); act(() => renderer.unmount()); return text;
}

test.each(["Alpha", "My School Video Block", "YouTube"])("persisted School name %s reaches native invocation exactly, with no policy Stop", async name => {
  const { controller } = fixture(name);
  vi.mocked(invoke).mockImplementation(async (_command, args) => result(args!.blockName as string, args!.action as ColdTurkeyCommand));
  const native = new SchoolController(coldTurkeyAdapter(), () => T0);
  await native.tick(input(), gate);
  for (let i = 0; i < 5; i++) await native.tick(input(), gate);
  expect(invoke).toHaveBeenCalledExactlyOnceWith("cold_turkey_request", { blockName: name, action: "start" });
  expect(view(native)).toContain("Start process exited 0"); controller.dispose();
});

test("a general-block receipt cannot be attributed to a School Start", async () => {
  const { controller, adapter } = fixture();
  adapter.mockResolvedValueOnce(result("General", "start"));
  await controller.tick(input(), gate);
  expect(controller.status.receipt?.success).toBe(false);
  expect(view(controller)).not.toContain("Start process exited 0");
});

test("a pending Start clears the earlier Stop success rather than relabelling it", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate); await controller.grant(15, "Lecture", input(), gate);
  let release!: (receipt: ReturnType<typeof result>) => void;
  adapter.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const end = controller.end(input(), gate); await Promise.resolve(); await Promise.resolve();
  expect(controller.status.lastCommand).toBe("start"); expect(controller.status.receipt).toBe(null);
  expect(view(controller)).not.toContain("Start process exited 0");
  release(result("YouTube", "start")); await end; expect(view(controller)).toContain("Start process exited 0");
});

test("automatic Stop replaces Start in the UI while pending and after completion", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate);
  let release!: (receipt: ReturnType<typeof result>) => void;
  adapter.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const access = controller.grant(15, "Lecture", input(), gate); await Promise.resolve(); await Promise.resolve();
  expect(view(controller)).not.toContain("Start process exited 0"); expect(controller.status.receipt).toBe(null);
  release(result("YouTube", "stop")); await access;
  expect(view(controller)).toContain("Stop process exited 0"); expect(view(controller)).not.toContain("Start process exited 0");
});

test("mock Start does not claim process success, and diagnostics show no process arguments", async () => {
  const { controller, adapter } = fixture(); adapter.mockImplementation(async (name, action) => result(name, action, true));
  await controller.tick(input(), { ...gate, mock: true });
  const text = view(controller); expect(text).toContain("Start simulated"); expect(text).not.toContain("Start process exited 0");
  expect(text).toContain("MOCK"); expect(text).toContain("No process dispatched");
});

test("Dev diagnostics expose exact configured name, action, separate native arguments, and exit code", async () => {
  const { controller } = fixture("My School Video Block"); await controller.tick(input(), gate);
  const text = view(controller);
  for (const label of ["School YouTube configured block:", "Requested action:", "START", "Adapter mode:", "REAL", "Target block argument:", "Process arguments:", "-start", "My School Video Block", "Exit code:"]) expect(text).toContain(label);
  expect(view(controller, false)).not.toContain("School YouTube configured block:");
});

test("a previous-name receipt identifies its target instead of presenting current-name success", async () => {
  const { controller } = fixture("Alpha"); await controller.tick(input(), gate);
  const store = loadSchoolStore(); saveSchoolStore({ ...store, settings: { ...store.settings, blockName: "Beta" } });
  expect(view(controller)).toContain("Alpha");
  await controller.tick(input(), gate); expect(controller.status.receipt).toMatchObject({ dispatch: { blockName: "Beta", action: "start" } });
});

test("general and School controllers share an adapter without sharing results or target names", async () => {
  const { controller, adapter } = fixture(); const general = new ColdTurkeySync(adapter);
  await general.request("General", "stop"); await controller.tick(input(), gate);
  expect(adapter.mock.calls).toEqual([["General", "stop"], ["YouTube", "start"]]);
  expect(general.status.lastCommand).toBe("stop"); expect(controller.status.receipt).toMatchObject({ dispatch: { blockName: "YouTube", action: "start" } });
});

test("native invocation failure retains its error and cannot synthesize Start success", async () => {
  fixture(); vi.mocked(invoke).mockRejectedValueOnce(new Error("cold_turkey_request permission denied"));
  const controller = new SchoolController(coldTurkeyAdapter(), () => T0); await controller.tick(input(), gate);
  expect(controller.status.receipt).toMatchObject({ success: false, error: "cold_turkey_request permission denied" });
  expect(view(controller)).not.toContain("Start process exited 0");
});

test("browser preview receipts explicitly identify their simulated target and action", async () => {
  vi.mocked(isTauri).mockReturnValueOnce(false);
  expect(await coldTurkeyAdapter()("Alpha", "start")).toMatchObject({ mock: true, dispatch: { blockName: "Alpha", action: "start", args: null } });
});

test("explicit Test Start ends an active pass and re-blocks without a subsequent Stop", async () => {
  const { controller, adapter } = fixture(); await controller.tick(input(), gate); await controller.grant(15, "Lecture", input(), gate);
  const before = adapter.mock.calls.length; await controller.testStart(input(), gate);
  expect(adapter.mock.calls.slice(before)).toEqual([["YouTube", "start"]]); expect(loadSchoolStore().activeId).toBe(null);
});

test("pending name changes do not silently become the active CLI target", async () => {
  const { controller, adapter } = fixture("Alpha"); const store = loadSchoolStore();
  saveSchoolStore({ ...store, pending: { id: "name-change", effectiveAt: T0 + M, patch: { blockName: "Beta" } } });
  await controller.tick(input(), gate); expect(adapter.mock.calls).toEqual([["Alpha", "start"]]);
  const text = view(controller); expect(text).toContain("Pending block name:"); expect(text).toContain("Beta");
  expect(controller.status.receipt).toMatchObject({ dispatch: { blockName: "Alpha", action: "start" } });
});

test.each([
  { ...result("YouTube", "start"), dispatch: undefined },
  { ...result("YouTube", "stop") },
  { ...result("YouTube", "start"), exitCode: null },
  { ...result("YouTube", "start"), dispatch: { blockName: "YouTube", action: "start" as const, args: ["-start", '"YouTube"'] as [string, string] } },
])("malformed or mismatched native provenance cannot become School success: %j", async receipt => {
  const { controller, adapter } = fixture(); adapter.mockResolvedValueOnce(receipt); await controller.tick(input(), gate);
  expect(controller.status.receipt?.success).toBe(false); expect(view(controller)).not.toContain("Start process exited 0");
});

test("active School wiring has no dependency on the example block name", () => {
  for (const file of ["components/SchoolYoutubeAccess.tsx", "components/SchoolYoutubeSettings.tsx", "components/SchoolYoutubeReceipt.tsx",
    "hooks/useSchoolYoutube.ts", "utils/school-youtube-controller.ts", "utils/school-youtube.ts", "utils/cold-turkey-adapter.ts"]) {
    expect(readFileSync(new URL(`../src/frontend/${file}`, import.meta.url), "utf8")).not.toContain("J.E.Q.Q.I. YouTube");
  }
});

test("Dev diagnostics retain a nonzero process exit and its exact native target arguments", async () => {
  const { controller, adapter } = fixture(); adapter.mockResolvedValueOnce({ ...result("YouTube", "start"), success: false, exitCode: 7, error: "process_failed" });
  await controller.tick(input(), gate); const text = view(controller);
  expect(text).toContain("Could not start block"); expect(text).toContain("process_failed"); expect(text).toContain('"7"');
  expect(controller.status.receipt?.dispatch?.args).toEqual(["-start", "YouTube"]);
});

test("the reported saved Test name targets Test, not the different manually verified YouTube block", async () => {
  const { controller, adapter } = fixture("J.E.Q.Q.I. Test"); await controller.tick(input(), gate);
  expect(adapter.mock.calls).toEqual([["J.E.Q.Q.I. Test", "start"]]);
  expect(controller.status.receipt?.dispatch?.args).toEqual(["-start", "J.E.Q.Q.I. Test"]);
  expect(view(controller)).toContain("J.E.Q.Q.I. Test"); expect(view(controller)).not.toContain("J.E.Q.Q.I. YouTube");
});
