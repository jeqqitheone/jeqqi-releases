import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { saveProductivity, loadProductivity } from "../src/frontend/utils/productivity.ts";
import { saveColdTurkeySettings, DEFAULT_COLD_TURKEY } from "../src/frontend/utils/cold-turkey-policy.ts";
import { coldTurkeyFlag, type ColdTurkeyAction } from "../src/frontend/utils/cold-turkey-sync.ts";
import { newSchoolStore, saveSchoolStore, loadSchoolStore, schoolTaskPatch, SCHOOL_MINUTE as M } from "../src/frontend/utils/school-youtube.ts";
import { timer, productivity, T0 } from "./fixtures.ts";
import { createFullBackup,restoreFullBackup } from "../src/frontend/utils/data-backup.ts";

const bridge = vi.hoisted(() => ({ element: null as unknown, real: false, runtime: "qual-runtime", calls: vi.fn() }));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { bridge.element = element; } }) }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => false, invoke: vi.fn() }));
vi.mock("../src/frontend/utils/tagtime-scheduler.ts", () => ({ startTagTimeScheduler: vi.fn() }));
vi.mock("../src/frontend/utils/cold-turkey-adapter.ts", async original => ({
  ...await original<typeof import("../src/frontend/utils/cold-turkey-adapter.ts")>(),
  coldTurkeyDevControl: async (enabled: boolean | null = null) => {
    bridge.real = enabled ?? bridge.real;
    return { dev: true, realEnabled: bridge.real, canEnableReal: true, runtimeId: bridge.runtime };
  },
  coldTurkeyInfo: async () => ({ dev: true, executable: "C:/Qual/Cold Turkey Blocker.exe", uiRunning: false, error: null }),
  coldTurkeyAdapter: () => async (name: string, action: string) => {
    bridge.calls(name, action, bridge.real); return { success: true, mock: !bridge.real, exitCode: bridge.real ? 0 : null, error: null,
      dispatch: { blockName: name, action, args: bridge.real ? [coldTurkeyFlag(action as ColdTurkeyAction), name] : null } };
  },
}));
const entries = new Map<string, React.ReactElement>();
let r: ReactTestRenderer;
beforeEach(async () => {
  bridge.real = false; bridge.runtime = "qual-runtime"; bridge.calls.mockClear();
  vi.stubGlobal("window", { setTimeout, location: { search: "", href: "http://dev.invalid/", assign: vi.fn() } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", vi.fn()); vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("Notification", Object.assign(vi.fn(), { permission: "granted" }));
  await saveState(timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "qual-session", savedBreakMinutes: 8 }));
  const p = productivity(); p.tasks[0] = schoolTaskPatch({ ...p.tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * M); saveProductivity(p);
  saveSchoolStore({ ...newSchoolStore(), settings: { ...newSchoolStore().settings, enabled: true, blockName: "Qual YouTube" } });
  await saveColdTurkeySettings({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual General", unrestrictedWeekends: false });
});
afterEach(() => { if (r) act(() => r.unmount()); });
async function mount(page: "main" | "settings" = "main") {
  if (!entries.has(page)) { await (page === "main" ? import("../src/frontend/index.tsx") : import("../src/frontend/settings.tsx")); entries.set(page, bridge.element as React.ReactElement); }
  await act(async () => { r = create(entries.get(page)!); });
}
const text = () => JSON.stringify(r.toJSON());
const section = () => r.root.findByProps({ className: "school-youtube-settings" });
const buttons = () => r.root.findAllByType("button");
const button = (label: string) => buttons().find(node => (Array.isArray(node.props.children) ? node.props.children.join("") : node.props.children) === label)!;
const click = async (label: string) => { await act(async () => { await button(label).props.onClick(); }); };
const tick = async (ms = 1000) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const purpose = async () => { await act(async () => { r.root.findByProps({ "aria-label": "Why do you need YouTube for this task?" }).props.onChange({ target: { value: "Professor tutorial" } }); }); };
const schoolCalls = () => bridge.calls.mock.calls.filter(([name]) => name === "Qual YouTube");
const save = async () => { await act(async () => { await section().findAllByType("button").find(node => node.props.children === "Save")!.props.onClick(); }); };

test.each([
 ["School YouTube enabled","enabled",false], ["Strict School YouTube Access","strict",false], ["School YouTube block name","blockName","Qual Revised YouTube"],
 ["School YouTube daily cap","dailyCap",90], ["School YouTube cooldown","cooldown",20], ["School YouTube eligibility delay","eligibilityDelay",15],
] as const)("%s commits its effective or protected pending value and survives restart/backup",async(label,key,value)=>{
 await mount("settings");await act(async()=>r.root.findByProps({"aria-label":label}).props.onChange({target:{value:String(value),checked:value}}));await save();
 const stored=loadSchoolStore();expect({...stored.settings,...stored.pending?.patch}[key]).toBe(value);const backup=createFullBackup();act(()=>r.unmount());localStorage.clear();restoreFullBackup(JSON.stringify(backup));await mount("settings");expect(r.root.findByProps({"aria-label":label}).props[typeof value==="boolean"?"checked":"value"]).toBe(value);
});
test.each([15,30,45])("School duration %sm persists through the real editor and restart/backup",async minutes=>{
 await mount("settings");await act(async()=>r.root.findByProps({"aria-label":`Allow ${minutes} min School YouTube pass`}).props.onChange({target:{checked:false}}));await save();const stored=loadSchoolStore();expect(({...stored.settings,...stored.pending?.patch}).durations).not.toContain(minutes);const backup=createFullBackup();act(()=>r.unmount());localStorage.clear();restoreFullBackup(JSON.stringify(backup));await mount("settings");expect(r.root.findByProps({"aria-label":`Allow ${minutes} min School YouTube pass`}).props.checked).toBe(false);
});

test("Main requests only the School native grant for a purpose-bound pass while the general Work block stays unchanged", async () => {
  await mount(); await tick(); expect(button("15 min").props.disabled).toBe(true);
  const timerBefore = localStorage.getItem("jeqqi.timerState"), segmentsBefore = loadProductivity().segments;
  const generalBefore = bridge.calls.mock.calls.filter(([name]) => name === "Qual General");
  await purpose(); expect(button("15 min").props.disabled).toBe(false); await click("15 min");
  expect(schoolCalls().at(-1)).toEqual(["Qual YouTube", "grant_delay_break", false]); expect(text()).toContain("Waiting for native countdown");
  expect(text()).toContain("Simulated"); expect(button("End access now")).toBeDefined();
  expect(localStorage.getItem("jeqqi.timerState")).toBe(timerBefore); expect(loadProductivity().segments).toEqual(segmentsBefore);
  expect(bridge.calls.mock.calls.filter(([name]) => name === "Qual General")).toEqual(generalBefore);
  await click("End access now"); expect(schoolCalls().at(-1)).toEqual(["Qual YouTube", "revoke_delay_break", false]);
  expect(loadSchoolStore().history[0]).toMatchObject({ taskId: "task-1", purpose: "Professor tutorial", endReason: "ended_manually" });
  expect(button("15 min").props.disabled).toBe(true);
});
test("task Requires YouTube is explicit, delayed and category departure removes it immediately", async () => {
  const p = loadProductivity(); p.tasks[0] = { ...p.tasks[0], requiresYoutube: false, youtubeRequestedAt: null, youtubeEligibleAt: null }; saveProductivity(p);
  await mount(); await tick(); await purpose(); expect(button("15 min").props.disabled).toBe(true);
  await act(async () => { r.root.findByProps({ "aria-label": "Requires YouTube: task-1" }).props.onChange({ target: { checked: true } }); });
  expect(loadProductivity().tasks[0].youtubeEligibleAt).toBe(T0 + 1000 + 10 * M);
  expect(text()).toContain("YouTube eligibility available at"); expect(button("15 min").props.disabled).toBe(true);
  vi.setSystemTime(T0 + 11 * M); await tick(); expect(button("15 min").props.disabled).toBe(false); await click("15 min");
  const editor = r.root.findByProps({ className: "task-edit" });
  await act(async () => { editor.findAllByType("select")[0].props.onChange({ target: { value: "Work" } }); });
  await tick(); expect(loadSchoolStore().activeId).toBe(null); expect(loadProductivity().tasks[0].requiresYoutube).toBe(false);
  expect(schoolCalls().at(-1)?.[1]).toBe("revoke_delay_break");
});
test("Main Break ends and revokes native access without resuming it", async () => {
  await mount(); await tick(); await purpose(); await click("15 min");
  const deadline = loadSchoolStore().history[0].expiresAt;
  await click("Take Break"); await tick(); expect(schoolCalls().at(-1)?.[1]).toBe("revoke_delay_break");
  expect(loadSchoolStore().activeId).toBe(null); expect(loadSchoolStore().history[0].expiresAt).toBe(deadline);
  vi.setSystemTime(deadline + 1); await tick(); expect(loadSchoolStore().activeId).toBe(null);
  expect(loadSchoolStore().history[0].endReason).toBe("left_work"); expect(schoolCalls().at(-1)?.[1]).toBe("revoke_delay_break");
});
test("remaining 18 minutes disables 30/45 while preserving a 15 minute option", async () => {
  const s = loadSchoolStore(); s.settings.dailyCap = 18; saveSchoolStore(s);
  await mount(); await tick(); await purpose();
  expect(button("15 min").props.disabled).toBe(false); expect(button("30 min").props.disabled).toBe(true); expect(button("45 min").props.disabled).toBe(true);
});
test("Settings preserves current strict guardrails, shows pending changes and cancels them", async () => {
  await mount("settings"); await tick();
  await act(async () => { r.root.findByProps({ "aria-label": "School YouTube daily cap" }).props.onChange({ target: { value: "90" } }); });
  await save(); expect(loadSchoolStore().settings.dailyCap).toBe(60); expect(loadSchoolStore().pending?.patch.dailyCap).toBe(90);
  expect(text()).toContain("Pending relaxation"); expect(text()).toContain("Effective:");
  await click("Cancel pending change"); expect(loadSchoolStore().pending).toBe(null);
});
test("same-name setup is rejected and cannot target the general block", async () => {
  await mount("settings"); await tick(); const before = bridge.calls.mock.calls.length;
  await act(async () => { r.root.findByProps({ "aria-label": "School YouTube block name" }).props.onChange({ target: { value: "Qual General" } }); });
  await save(); expect(loadSchoolStore().settings.blockName).toBe("Qual YouTube"); expect(bridge.calls).toHaveBeenCalledTimes(before);
  expect(text()).toContain("Require the School YouTube block name to be different");
});
test("Settings has no whole-block test or generic grant Retry controls", async () => {
  await mount("settings"); await tick();
  expect(button("End access now").props.disabled).toBe(true);
  expect(button("Retry revoke").props.disabled).toBe(false);
  expect(text()).not.toContain("Test Stop"); expect(text()).not.toContain("Test Start");
  await click("Retry revoke"); expect(schoolCalls()).toEqual([]);
});

test("a real-mode pass cannot survive turning Dev real-control OFF without first re-blocking", async () => {
  bridge.real = true; await mount(); await tick(); await purpose(); await click("15 min");
  await act(async () => r.unmount()); await mount("settings"); await tick();
  expect(loadSchoolStore().activeId).not.toBe(null);
  await act(async () => { await r.root.findByProps({ "aria-label": "Allow real Cold Turkey control for this Dev session" }).props.onChange({ target: { checked: false } }); });
  expect(bridge.real).toBe(false); expect(loadSchoolStore().activeId).toBe(null);
  expect(schoolCalls().some(([, action, real]) => action === "revoke_delay_break" && real)).toBe(true);
});

test("pending relaxation activates on the shared tick even before a School block is configured", async () => {
  saveSchoolStore(newSchoolStore());
  await mount("settings"); await tick();
  await act(async () => { r.root.findByProps({ "aria-label": "Strict School YouTube Access" }).props.onChange({ target: { checked: false } }); });
  await save(); const due = loadSchoolStore().pending!.effectiveAt;
  expect(loadSchoolStore().settings.strict).toBe(true);
  vi.setSystemTime(due); await tick();
  expect(loadSchoolStore().settings.strict).toBe(false); expect(loadSchoolStore().pending).toBe(null);
  expect(schoolCalls()).toEqual([]);
});

test("Settings End access revokes an active pass once without another grant", async () => {
  bridge.real = true; await mount(); await tick(); await purpose(); await click("15 min");
  await act(async () => r.unmount()); await mount("settings"); await tick();
  expect(loadSchoolStore().activeId).not.toBe(null); const before = schoolCalls().length;
  await click("End access now");
  expect(schoolCalls().slice(before)).toEqual([["Qual YouTube", "revoke_delay_break", true]]);
  expect(loadSchoolStore().activeId).toBe(null); expect(text()).toContain("Revoke process exited 0");
  expect(text()).toContain("School YouTube Dev diagnostics");
});

test("Main distinguishes countdown from expected usable access without consuming its five-second wait", async () => {
  await mount(); await tick(); await purpose(); await click("30 min");
  expect(text()).toContain("Waiting for native countdown");
  expect(text()).toContain("30m 0s"); expect(text()).toContain("expected usable access remaining");
  expect(button("Retry revoke").props.disabled).toBe(true);
  await tick(5000); expect(text()).toContain("Native access expected"); expect(text()).toContain("30m 0s");
  await tick(5000); expect(text()).toContain("29m 55s");
  expect(schoolCalls().filter(([, action]) => action === "grant_delay_break")).toHaveLength(1);
});

test("visibility preference hides Main and Focus panels without changing configuration/history/controller",async()=>{
  const {defaults,savePersonalization,loadPersonalization}=await import("../src/frontend/utils/personalization.ts");
  const {createFullBackup,restoreFullBackup}=await import("../src/frontend/utils/data-backup.ts");
  await mount();await tick(); const schoolBefore=loadSchoolStore();
  expect(r.root.findAllByProps({className:"school-youtube-access"}).length).toBeGreaterThan(0);
  const callsBefore=bridge.calls.mock.calls.length;
  await act(async()=>savePersonalization({...defaults(),schoolPanelVisible:false}));
  expect(r.root.findAllByProps({className:"school-youtube-access"})).toHaveLength(0);
  expect(loadSchoolStore()).toEqual(schoolBefore);expect(bridge.calls.mock.calls.length).toBe(callsBefore);
  const backup=createFullBackup();restoreFullBackup(JSON.stringify(backup));expect(loadPersonalization().schoolPanelVisible).toBe(false);
  await act(async()=>savePersonalization({...loadPersonalization(),schoolPanelVisible:true}));
  expect(r.root.findAllByProps({className:"school-youtube-access"}).length).toBeGreaterThan(0);
  await mount("settings");expect(text()).toContain("Show School YouTube panel on main screen");expect(section()).toBeDefined();
});

test("hidden School panel leaves no container in normal or Focus mode and survives remount without changing feature state", async () => {
  const { defaults, savePersonalization } = await import("../src/frontend/utils/personalization.ts");
  await mount(); await tick();
  const schoolBefore = loadSchoolStore(), callsBefore = schoolCalls();
  await act(async () => savePersonalization({ ...defaults(), schoolPanelVisible: false }));
  expect(r.root.findAllByProps({ className: "school-youtube-access" })).toHaveLength(0);
  await click("Focus");
  expect(r.root.findAllByProps({ className: "focus-mode-status" })).toHaveLength(1);
  expect(r.root.findAllByProps({ className: "school-youtube-access" })).toHaveLength(0);
  await click("Focus ON");
  act(() => r.unmount()); await mount();
  expect(r.root.findAllByProps({ className: "school-youtube-access" })).toHaveLength(0);
  expect(loadSchoolStore()).toEqual(schoolBefore); expect(schoolCalls()).toEqual(callsBefore);
});
