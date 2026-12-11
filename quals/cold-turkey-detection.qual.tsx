import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { isTauri, invoke } from "@tauri-apps/api/core";
import { ColdTurkeySection } from "../src/frontend/components/LegacyColdTurkeySection.tsx";
import { newSchoolStore, saveSchoolStore } from "../src/frontend/utils/school-youtube.ts";
import type { ColdTurkeyInfo } from "../src/frontend/utils/cold-turkey-adapter.ts";

vi.mock("@tauri-apps/api/core", () => ({ isTauri: vi.fn(() => true), invoke: vi.fn() }));
let renderer: ReactTestRenderer;
let info: ColdTurkeyInfo;
let rejected: string | null;
beforeEach(() => {
  vi.mocked(isTauri).mockReturnValue(true); rejected = null;
  info = { executable: "C:/Program Files/Cold Turkey/Cold Turkey Blocker.exe", uiRunning: false, dev: true, error: null };
  saveSchoolStore({ ...newSchoolStore(), settings: { ...newSchoolStore().settings, enabled: true, blockName: "Qual YouTube" } });
  vi.stubGlobal("addEventListener", vi.fn()); vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("document", { activeElement: null });
  vi.mocked(invoke).mockReset().mockImplementation(async (command, args) => {
    switch (command) {
      case "cold_turkey_dev_control": return { dev: true, realEnabled: false, canEnableReal: true, runtimeId: "qual-detection-runtime" };
      case "cold_turkey_info": return rejected === null ? info : Promise.reject(rejected);
      case "cold_turkey_request": return { success: true, mock: true, error: null, exitCode: null, dispatch: { blockName: args!.blockName, action: args!.action, args: null } };
      default: throw new Error(`Unexpected command ${command}`);
    }
  });
});
afterEach(() => { if (renderer) act(() => renderer.unmount()); });
const text = () => JSON.stringify(renderer.toJSON());
const button = (label: string) => renderer.root.findAllByType("button").find(node => node.props.children === label)!;
async function click(label: string) { await act(async () => { await button(label).props.onClick(); }); }
async function open() { await act(async () => { renderer = create(<ColdTurkeySection />); }); await click("Set Up Cold Turkey"); }

test.each([true, false])("installed with tray running=%s stays detected with School integration present", async running => {
  info.uiRunning = running; await open();
  expect(text()).toContain("Cold Turkey detected"); expect(text()).not.toContain("Cold Turkey not detected");
  expect(text().includes("Cold Turkey must be exited from the system tray")).toBe(running);
  await click("Check Again"); expect(text()).toContain("Cold Turkey detected");
  expect(vi.mocked(invoke).mock.calls.some(([name]) => name === "cold_turkey_info")).toBe(true);
  expect(vi.mocked(invoke).mock.calls.filter(([name]) => name === "cold_turkey_request").every(([, args]) => args?.blockName === "Qual YouTube")).toBe(true);
});

test("only the explicit native Missing result reports not detected", async () => {
  info = { ...info, executable: null, error: "missing" }; await open();
  expect(text()).toContain("Cold Turkey not detected");
});

test.each([
  ["Command cold_turkey_info not found", "Cold Turkey detection command is unavailable."],
  ["cold_turkey_info not allowed. Permissions associated with this command: allow-cold-turkey-info", "Cold Turkey detection permission was denied."],
  ["discovery_failed", "Cold Turkey detection failed."],
  ["Unexpected native failure", "Cold Turkey detection failed."],
] as const)("rejected detection %s is not reinterpreted as missing", async (failure, expected) => {
  rejected = failure; await open();
  expect(text()).toContain(expected); expect(text()).toContain(failure); expect(text()).not.toContain("Cold Turkey not detected");
  rejected = null; await click("Check Again"); expect(text()).toContain("Cold Turkey detected");
});

test("structured discovery failure is an error, not an absent installation", async () => {
  info = { ...info, executable: null, error: "discovery_failed" }; await open();
  expect(text()).toContain("Cold Turkey detection failed."); expect(text()).toContain("discovery_failed");
  expect(text()).not.toContain("Cold Turkey not detected");
});

test("browser preview cannot inspect installation and never calls native detection", async () => {
  vi.mocked(isTauri).mockReturnValue(false); await open();
  expect(text()).toContain("Native Cold Turkey detection is unavailable in browser preview.");
  expect(text()).not.toContain("Cold Turkey not detected"); expect(invoke).not.toHaveBeenCalled();
});

test("detection in progress is not reported as missing", async () => {
  await open();
  let release!: (value: ColdTurkeyInfo) => void;
  vi.mocked(invoke).mockImplementationOnce(() => new Promise(resolve => { release = resolve as (value: ColdTurkeyInfo) => void; }));
  await act(async () => { void button("Check Again").props.onClick(); await Promise.resolve(); });
  expect(text()).toContain("Checking Cold Turkey installation…"); expect(text()).not.toContain("Cold Turkey not detected");
  await act(async () => { release(info); }); expect(text()).toContain("Cold Turkey detected");
});

test("isolated Dev retains the original detection registration and capability", () => {
  const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  expect(read("src-tauri/src/lib.rs")).toContain("cold_turkey::cold_turkey_info");
  expect(read("src-tauri/build.rs")).toContain('"cold_turkey_info"');
  const capability = JSON.parse(read("src-tauri/capabilities/default.json"));
  expect(capability.windows).toContain("main"); expect(capability.permissions).toContain("allow-cold-turkey-info");
  expect(capability.permissions).not.toContain("deny-cold-turkey-info");
  expect(read("src-tauri/permissions/autogenerated/cold_turkey_info.toml")).toContain('commands.allow = ["cold_turkey_info"]');
  expect(JSON.parse(read("src-tauri/tauri.dev.conf.json")).app.windows[0].label).toBe("main");
});
