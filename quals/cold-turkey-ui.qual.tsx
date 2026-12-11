import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { ColdTurkeySection } from "../src/frontend/components/LegacyColdTurkeySection.tsx";
import { coldTurkeyAdapter, coldTurkeyInfo, coldTurkeyDevControl } from "../src/frontend/utils/cold-turkey-adapter.ts";
import { coldTurkeySettings, DEFAULT_COLD_TURKEY, saveColdTurkeySettings } from "../src/frontend/utils/cold-turkey-policy.ts";
import { useColdTurkey } from "../src/frontend/hooks/useColdTurkey.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { timer, T0 } from "./fixtures.ts";

vi.mock("@tauri-apps/api/core", () => ({ isTauri: vi.fn(() => false), invoke: vi.fn() }));
let r: ReactTestRenderer;
const listeners = new Map<string, () => void>();
beforeEach(() => {
  listeners.clear(); vi.mocked(isTauri).mockReturnValue(false); vi.mocked(invoke).mockReset();
  vi.stubGlobal("addEventListener", (name: string, handler: () => void) => listeners.set(name, handler));
  vi.stubGlobal("removeEventListener", (name: string) => listeners.delete(name));
  vi.stubGlobal("document", { activeElement: null });
});
afterEach(() => { if (r) act(() => r.unmount()); });
const rendered = () => JSON.stringify(r.toJSON());
const button = (label: string) => r.root.findAllByType("button").find(b => b.props.children === label)!;
const click = async (label: string) => { await act(async () => { await button(label).props.onClick(); }); };
const next = () => click("Continue");
async function mount() { await act(async () => { r = create(<ColdTurkeySection />); }); }
async function nameStep(name = "Qual Owned Block") {
  await click("Set Up Cold Turkey"); await next(); await next();
  await act(async () => r.root.findByProps({ "aria-label": "Cold Turkey block name" }).props.onChange({ target: { value: name } }));
  await next();
}
async function finish() {
  await click("Start Test Block"); await click("Stop Test Block"); await next(); await next(); await click("Finish Setup");
}
const commandCalls = () => vi.mocked(invoke).mock.calls.filter(call => call[0] === "cold_turkey_request");
function nativeMock(request = (_args: Record<string, unknown> | undefined, enabled: boolean) => ({ success: true, mock: !enabled, exitCode: enabled ? 0 : null, error: null as string | null }),
  info = { executable: "C:/Program Files/Cold Turkey/Cold Turkey Blocker.exe" as string | null, uiRunning: false, dev: true, error: null as string | null }) {
  let enabled = false;
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    switch (command) {
      case "cold_turkey_dev_control":
        enabled = typeof args?.enabled === "boolean" ? args.enabled && info.dev : enabled;
        return { dev: info.dev, realEnabled: enabled, canEnableReal: info.dev };
      case "cold_turkey_info": return info;
      case "cold_turkey_request": return request(args as Record<string, unknown> | undefined, enabled);
      default: throw new Error(`Unexpected command: ${command}`);
    }
  });
  return { reset: () => { enabled = false; } };
}

test("browser adapter cannot invoke real Cold Turkey, even when permission is requested", async () => {
  expect(await coldTurkeyDevControl(true)).toMatchObject({ realEnabled: false, canEnableReal: false });
  expect(await coldTurkeyInfo()).toMatchObject({ dev: true, executable: null });
  expect(await coldTurkeyAdapter()("Qual Block", "start")).toMatchObject({ success: true, mock: true, exitCode: null });
  expect(invoke).not.toHaveBeenCalled();
});
test.each(["allowPositiveBreak","blockAway","blockPause","allowOffDuty","unrestrictedWeekends"] as const)("%s commits through setup and survives restart/backup",async key=>{
 await mount();await nameStep();await click("Start Test Block");await click("Stop Test Block");await next();
 const keys=["allowPositiveBreak","blockAway","blockPause","allowOffDuty","unrestrictedWeekends"],expected=!DEFAULT_COLD_TURKEY[key];
 await act(async()=>r.root.findByProps({className:"cold-turkey-options"}).findAllByType("input")[keys.indexOf(key)].props.onChange({target:{checked:expected}}));await next();await click("Finish Setup");
 expect(coldTurkeySettings(JSON.parse(localStorage.getItem("jeqqi.preferences")!))[key]).toBe(expected);
 const backup=createFullBackup(timer());act(()=>r.unmount());localStorage.clear();restoreFullBackup(JSON.stringify(backup));await mount();await click("Configure");await next();await next();await next();await next();
 expect(r.root.findByProps({className:"cold-turkey-options"}).findAllByType("input")[keys.indexOf(key)].props.checked).toBe(expected);expect(invoke).not.toHaveBeenCalled();
});
test("compact Dev permission row keeps its notice, explicit opt-in and School controls below", async () => {
  vi.mocked(isTauri).mockReturnValue(true); nativeMock();
  await mount();
  const panel = r.root.findByProps({ className: "cold-turkey-dev" });
  expect(panel.props["data-real"]).toBe(false);
  expect(panel.findAllByType("p")).toHaveLength(1);
  const gate = panel.findByProps({ "aria-label": "Allow real Cold Turkey control for this Dev session" });
  expect(gate.props.checked).toBe(false);
  expect(panel.findByType("label").findByType("span").props.children).toBe(gate.props["aria-label"]);
  const section = r.root.findByProps({ id: "cold-turkey" });
  expect(section.findAllByProps({ className: "school-youtube-settings" })).toHaveLength(1);
  expect(commandCalls()).toHaveLength(0);
});
test("desktop forwards only narrow arguments and defaults Dev opt-in to false", async () => {
  vi.mocked(isTauri).mockReturnValue(true); vi.mocked(invoke).mockResolvedValue({ success: true, mock: true });
  await coldTurkeyAdapter()("Qual & calc.exe", "stop");
  expect(invoke).toHaveBeenCalledExactlyOnceWith("cold_turkey_request", { blockName: "Qual & calc.exe", action: "stop" });
});
test("malformed names never reach a native command", async () => {
  vi.mocked(isTauri).mockReturnValue(true);
  expect(await coldTurkeyAdapter()("-start", "stop")).toMatchObject({ success: false, error: "invalid_name" });
  expect(invoke).not.toHaveBeenCalled();
});
test("unconfigured defaults OFF, manual Start/Stop receipts are clearly simulated and setup persists only configuration", async () => {
  await mount(); expect(rendered()).toContain("Set Up Cold Turkey"); expect(localStorage.getItem("jeqqi.preferences")).toBeNull();
  await nameStep(); expect(rendered()).toContain("Native Cold Turkey detection is unavailable in browser preview.");
  await click("Start Test Block"); expect(rendered()).toContain("Simulated"); expect(button("Continue").props.disabled).toBe(true);
  await click("Stop Test Block"); await next(); expect(r.root.findByProps({ role: "dialog" }).findAllByProps({ type: "checkbox" })).toHaveLength(5);
  await next(); await click("Finish Setup");
  expect(coldTurkeySettings(JSON.parse(localStorage.getItem("jeqqi.preferences")!))).toEqual({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Owned Block" });
  expect(rendered()).toContain("Connected"); expect(rendered()).not.toContain("Confirmed"); expect(invoke).not.toHaveBeenCalled();
});
test.each(["", "-start", "bad\n"])("wizard prevents proceeding with invalid name %j", async name => {
  await mount(); await click("Set Up Cold Turkey"); await next(); await next();
  await act(async () => r.root.findByProps({ "aria-label": "Cold Turkey block name" }).props.onChange({ target: { value: name } }));
  expect(button("Continue").props.disabled).toBe(true); expect(button("Finish Setup").props.disabled).toBe(true);
});
test("reconfigure stops old selected block before changing names; disconnect clears prefs and future commands", async () => {
  await mount(); await nameStep(); await finish(); await click("Configure"); await next(); await next();
  await act(async () => r.root.findByProps({ "aria-label": "Cold Turkey block name" }).props.onChange({ target: { value: "Another Owned Block" } }));
  await next(); await finish(); expect(rendered()).toContain("Another Owned Block");
  await click("Disconnect"); expect(coldTurkeySettings(JSON.parse(localStorage.getItem("jeqqi.preferences")!))).toEqual(DEFAULT_COLD_TURKEY);
  expect(rendered()).toContain("Set Up Cold Turkey"); expect(invoke).not.toHaveBeenCalled();
});
test.each([
  [{ executable: null, uiRunning: false, dev: false, error: "missing" }, "Cold Turkey not detected"],
  [{ executable: "C:/Program Files/Cold Turkey/Cold Turkey Blocker.exe", uiRunning: true, dev: false, error: null }, "Cold Turkey must be exited"],
])("missing installation or tray prerequisite disables setup without terminating anything", async (info, label) => {
  vi.mocked(isTauri).mockReturnValue(true); nativeMock(undefined, info);
  await mount(); await click("Set Up Cold Turkey"); expect(rendered()).toContain(label); expect(button("Continue").props.disabled).toBe(true);
  expect(vi.mocked(invoke).mock.calls.filter(call => call[0] === "cold_turkey_info")).toEqual([["cold_turkey_info"]]);
});
test("a failed Stop stays visible and cannot falsely finish or close an active test", async () => {
  vi.mocked(isTauri).mockReturnValue(true);
  nativeMock(args => ({ success: args?.action === "start", mock: true, exitCode: null, error: args?.action === "start" ? null : "process_failed" }));
  await mount(); await nameStep(); await click("Start Test Block"); await click("Stop Test Block");
  expect(rendered()).toContain("Could not stop block"); expect(button("Continue").props.disabled).toBe(true);
  expect(button("Close").props.disabled).toBe(true);
  await click("Close"); expect(r.root.findAllByProps({ role: "dialog" })).toHaveLength(1);
});
test("Dev permission is shared across Settings/Main navigation, excluded from prefs/backup, and accurately displayed", async () => {
  vi.mocked(isTauri).mockReturnValue(true);
  const native = nativeMock();
  await mount(); expect(rendered()).toContain("Dev mode: Cold Turkey commands are simulated.");
  await nameStep(); await click("Start Test Block"); await click("Stop Test Block");
  expect(rendered()).toContain("Simulated");
  const optIn = r.root.findByProps({ "aria-label": "Allow real Cold Turkey control for this Dev session" });
  expect(optIn.props.checked).toBe(false);
  await act(async () => optIn.props.onChange({ target: { checked: true } }));
  expect(rendered()).toContain("Dev mode: REAL Cold Turkey control is enabled for this session.");
  expect(r.root.findByProps({ "data-real": true })).toBeDefined();
  await click("Start Test Block"); expect(rendered()).toContain("Start succeeded"); expect(rendered()).not.toContain("Simulated");
  await click("Stop Test Block"); await next(); await next(); await click("Finish Setup");
  const preferences = localStorage.getItem("jeqqi.preferences");
  expect(coldTurkeySettings(JSON.parse(preferences!))).toEqual({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Owned Block" });
  const backup = createFullBackup(timer());
  expect(JSON.stringify(backup)).not.toMatch(/realEnabled|devOptIn|canEnableReal/);
  await act(async () => r.unmount());
  let main: ReturnType<typeof useColdTurkey>;
  function Main() { main = useColdTurkey(() => ({ state: timer({ mode: "working" }), breakBalance: 0, loading: false })); return null; }
  // Use weekday policy for this integration fixture.
  await saveColdTurkeySettings({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Owned Block", unrestrictedWeekends: false });
  await act(async () => { r = create(<Main />); });
  expect(main!.status).toMatchObject({ desired: "BLOCK", reason: "Work", lastCommand: "start", result: { mock: false } });
  await act(async () => r.unmount()); await mount();
  expect(r.root.findByProps({ "aria-label": "Allow real Cold Turkey control for this Dev session" }).props.checked).toBe(true);
  await click("Configure"); expect(r.root.findByProps({ "aria-label": "Allow real Cold Turkey control for this Dev session" }).props.checked).toBe(true);
  await act(async () => r.unmount()); native.reset();
  restoreFullBackup(JSON.stringify(backup)); await mount();
  expect(r.root.findByProps({ "aria-label": "Allow real Cold Turkey control for this Dev session" }).props.checked).toBe(false);
  expect(rendered()).toContain("Dev mode: Cold Turkey commands are simulated.");
  expect(rendered()).toContain("Simulated");
  expect(commandCalls().every(call => Object.keys(call[1]!).sort().join() === "action,blockName")).toBe(true);
});

test("disconnect failure clears automatic integration but keeps failed Stop receipt", async () => {
  await saveColdTurkeySettings({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Block" });
  vi.mocked(isTauri).mockReturnValue(true); nativeMock(() => ({ success: false, mock: true, exitCode: 3, error: "process_failed" }));
  await mount(); await click("Disconnect"); expect(rendered()).toContain("Could not stop block");
  expect(coldTurkeySettings(JSON.parse(localStorage.getItem("jeqqi.preferences")!)).enabled).toBe(false);
  const calls = commandCalls().length;
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); }); expect(commandCalls()).toHaveLength(calls);
});
test("runtime observes effective wallet zero, sleep gaps and resume; failures do not mutate timer", async () => {
  await saveState(timer({ mode: "breaking", breakStartTime: T0, savedBreakMinutes: 8 }));
  const before = localStorage.getItem("jeqqi.timerState");
  await saveColdTurkeySettings({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Block", unrestrictedWeekends: false });
  vi.mocked(isTauri).mockReturnValue(true); nativeMock();
  let balance = 8;
  function Host() { useColdTurkey(() => ({ state: timer({ mode: "breaking" }), breakBalance: balance, loading: false })); return null; }
  await act(async () => { r = create(<Host />); });
  expect(invoke).toHaveBeenLastCalledWith("cold_turkey_request", { blockName: "Qual Block", action: "stop" });
  await act(async () => { await vi.advanceTimersByTimeAsync(3000); }); expect(commandCalls()).toHaveLength(1);
  balance = 0; await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(commandCalls()).toHaveLength(2); expect(commandCalls()[1][1]?.action).toBe("start");
  listeners.get("focus")!(); await act(async () => { await vi.advanceTimersByTimeAsync(1000); }); expect(commandCalls()).toHaveLength(3);
  nativeMock(() => { throw new Error("Unavailable"); });
  vi.setSystemTime(Date.now() + 60000); await act(async () => { await vi.advanceTimersByTimeAsync(1000); }); expect(commandCalls()).toHaveLength(4);
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); }); expect(commandCalls()).toHaveLength(4);
  expect(localStorage.getItem("jeqqi.timerState")).toBe(before);
});


test("shared permission reconciles every automatic policy and reason without duplicate commands", async () => {
  await saveColdTurkeySettings({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Block", unrestrictedWeekends: false });
  vi.mocked(isTauri).mockReturnValue(true); nativeMock();
  let mode: ReturnType<typeof timer>["mode"] = "working", balance = 0;
  let runtime: ReturnType<typeof useColdTurkey>;
  function Main() { runtime = useColdTurkey(() => ({ state: timer({ mode }), breakBalance: balance, loading: false })); return null; }
  await act(async () => { r = create(<Main />); });
  expect(runtime!.status.result?.mock).toBe(true);
  await act(async () => { await runtime!.devOptIn(true); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(runtime!.status).toMatchObject({ desired: "BLOCK", reason: "Work", result: { mock: false } });
  expect(commandCalls()).toHaveLength(2);
  for (const [nextMode, nextBalance, desired, reason, count] of [
    ["breaking", 8, "ALLOW", "Positive Break Wallet", 3],
    ["breaking", 0, "BLOCK", "Break Wallet depleted", 4],
    ["breaking", -8, "BLOCK", "Break Wallet depleted", 4],
    ["paused", 0, "BLOCK", "Away", 4],
    ["tracking_paused", 0, "BLOCK", "Paused", 4],
    ["off_duty", 0, "ALLOW", "Off Duty", 5],
    ["working", 0, "BLOCK", "Work", 6],
  ] as const) {
    mode = nextMode; balance = nextBalance;
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(runtime!.status).toMatchObject({ desired, reason, result: { mock: false } });
    expect(commandCalls()).toHaveLength(count);
  }
  await act(async () => { await runtime!.devOptIn(false); await vi.advanceTimersByTimeAsync(1000); });
  expect(commandCalls()).toHaveLength(7); expect(runtime!.status.result?.mock).toBe(true);
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); }); expect(commandCalls()).toHaveLength(7);
});

test("Saturday Settings visibly explains Allowed by Weekend unrestricted", async () => {
  vi.setSystemTime(new Date(2026, 9, 3, 12));
  await saveState(timer({ mode: "working", workStartTime: Date.now(), sessionStartedAt: Date.now() }));
  await saveColdTurkeySettings({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Block" });
  await mount(); expect(rendered()).toContain('"Desired: ","Allowed"'); expect(rendered()).toContain('"Reason: ","Weekend unrestricted"');
  await saveColdTurkeySettings({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Block", unrestrictedWeekends: false });
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(rendered()).toContain('"Desired: ","Blocked"'); expect(rendered()).toContain('"Reason: ","Work"');
});

test("production UI exposes neither a Dev permission checkbox nor a Dev banner", async () => {
  vi.mocked(isTauri).mockReturnValue(true);
  nativeMock(undefined, { executable: "C:/Program Files/Cold Turkey/Cold Turkey Blocker.exe", uiRunning: false, dev: false, error: null });
  await mount(); await click("Set Up Cold Turkey");
  expect(rendered()).not.toContain("Dev mode:"); expect(rendered()).not.toContain("Allow real Cold Turkey control for this Dev session");
  expect(r.root.findAllByProps({ className: "cold-turkey-dev" })).toHaveLength(0);
  expect(vi.mocked(invoke).mock.calls.filter(([command, args]) => command === "cold_turkey_dev_control" && args?.enabled === true)).toHaveLength(0);
});

test("a delayed permission read cannot overwrite a subsequent explicit opt-in", async () => {
  vi.mocked(isTauri).mockReturnValue(true); nativeMock();
  let runtime: ReturnType<typeof useColdTurkey>;
  function Host() { runtime = useColdTurkey(() => ({ state: timer(), breakBalance: 0, loading: false })); return null; }
  await act(async () => { r = create(<Host />); });
  const implementation = vi.mocked(invoke).getMockImplementation()!;
  let release!: () => void;
  vi.mocked(invoke).mockImplementationOnce(() => new Promise(resolve => {
    release = () => resolve({ dev: true, realEnabled: false, canEnableReal: true });
  }));
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(release).toBeTypeOf("function");
  vi.mocked(invoke).mockImplementation(implementation);
  await act(async () => { await runtime!.devOptIn(true); });
  expect(runtime!.devControl.realEnabled).toBe(true);
  await act(async () => { release(); });
  expect(runtime!.devControl.realEnabled).toBe(true);
});
