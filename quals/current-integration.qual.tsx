import React, { type ComponentProps } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { TaskBrowserControls } from "../src/frontend/components/TaskBrowserControls.tsx";
import { ManualAccounting } from "../src/frontend/components/ManualAccounting.tsx";
import { BreakGraceSettings } from "../src/frontend/components/BreakGraceSettings.tsx";
import { BreakAnalyticsPanel } from "../src/frontend/components/BreakAnalyticsPanel.tsx";
import { BehaviorScorePanel } from "../src/frontend/components/BehaviorScorePanel.tsx";
import { TaskCelebration } from "../src/frontend/components/TaskCelebration.tsx";
import { SchoolYoutubeAccess } from "../src/frontend/components/SchoolYoutubeAccess.tsx";
import { SchoolYoutubeSettings } from "../src/frontend/components/SchoolYoutubeSettings.tsx";
import { coldTurkeyFlag, type ColdTurkeyAction } from "../src/frontend/utils/cold-turkey-sync.ts";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { getPreferences } from "../src/frontend/utils/settings-api.ts";
import { loadState, saveState } from "../src/frontend/utils/state-persistence.ts";
import { loadSchoolStore, newSchoolStore, saveSchoolStore, schoolTaskPatch, SCHOOL_MINUTE } from "../src/frontend/utils/school-youtube.ts";
import { activateRewards, rewardBalance, rewardBasis, dailySpecialUsage } from "../src/frontend/utils/rewards.ts";
import { beginFocus, commitFocus } from "../src/frontend/utils/productivity.ts";
import { breakBudget } from "../src/frontend/utils/timer-policy.ts";
import { behaviorDate } from "../src/frontend/utils/behavior-days.ts";
import * as TimerActions from "../src/frontend/utils/timer-actions.ts";
import { productivity, timer, T0 } from "./fixtures.ts";
import { configureSalah,loadSalah,salahDefaults,saveSalah } from "../src/frontend/utils/salah.ts";
import { prayerDay,prayerDefaults } from "../src/frontend/utils/prayer-times.ts";
import { recordBehaviorBoundary } from "../src/frontend/utils/behavior-session.ts";
import {nativeSalahFixture} from "./native-salah-fixture.ts";
vi.mock("@tauri-apps/plugin-notification",()=>({isPermissionGranted:async()=>false,sendNotification:vi.fn(),requestPermission:async()=>"denied"}));
vi.mock("@tauri-apps/api/window",()=>({getCurrentWindow:()=>({requestUserAttention:async()=>{}}),UserAttentionType:{Informational:2}}));

const bridge = vi.hoisted(() => ({ element: null as unknown, clips: [] as string[], calls: [] as Array<{ command: string; args?: Record<string, unknown> }>, salah:null as unknown as ReturnType<typeof nativeSalahFixture> }));
vi.mock("@tauri-apps/api/event",()=>({listen:(name:string,handler:(event:{payload:unknown})=>void)=>bridge.salah.listen(name,handler)}));
vi.mock("react-dom",()=>({createPortal:(element:React.ReactNode)=>element}));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { bridge.element = element; } }) }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true, invoke: vi.fn(async (command: string, args?: Record<string, unknown>) => {
  bridge.calls.push({ command, args });
  if(command.startsWith("salah_guard_"))return bridge.salah.invoke(command,args);
  if (command === "cold_turkey_request") return { success: true, mock: false, exitCode: 0, error: null,
    dispatch: { blockName: args!.blockName, action: args!.action, args: [coldTurkeyFlag(args!.action as ColdTurkeyAction), args!.blockName] } };
  const replies: Record<string, unknown> = {
    cold_turkey_dev_control: { dev: false, canEnableReal: false, realEnabled: false, runtimeId: "production-qual" },
    cold_turkey_info: { dev: false, executable: "C:/Qual/Cold Turkey Blocker.exe", uiRunning: false, error: null },
    system_idle: { observedAt: Date.now(), lastInputAt: Date.now(), idleMillis: 0 },
    updater_info: { version: "0.1.12", availability: "ready" },
  };
  expect(command in replies).toBe(true);
  return replies[command];
}) }));
const entries = new Map<string, React.ReactElement>();
let r: ReactTestRenderer | undefined;
beforeEach(async () => {
  bridge.salah=nativeSalahFixture(()=>false);
  bridge.calls.length = 0;
  bridge.clips.length = 0;
  vi.stubGlobal("__JEQQI_DEV_WALLET__", false);
  vi.stubGlobal("window", { setTimeout, location: { search: "", href: "http://qual.invalid/", assign: vi.fn() } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", vi.fn()); vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("Notification", Object.assign(vi.fn(), { permission: "default" }));
  vi.stubGlobal("Audio", class extends EventTarget {
    volume = 1; duration = 8; loop = false;
    constructor(src: string) { super(); bridge.clips.push(src); }
    async play() { this.dispatchEvent(new Event("playing")); }
    pause() {} removeAttribute() {} load() {}
  });
  const p = productivity();
  p.tasks[0] = { ...p.tasks[0], dueDate: "2026-10-01", dueTime: "23:59", expectedEffort: 10 };
  saveProductivity(p);
  await saveState(timer({ mode: "idle", savedBreakMinutes: 30 }));
});
afterEach(() => { act(() => r?.unmount()); r = undefined; });
async function mount(page: "main" | "settings" = "main") {
  if (!entries.has(page)) {
    await (page === "main" ? import("../src/frontend/index.tsx") : import("../src/frontend/settings.tsx"));
    entries.set(page, bridge.element as React.ReactElement);
  }
  await act(async () => { r = create(entries.get(page)!); });
}
const text = () => JSON.stringify(r!.toJSON());
test.each([false,true])("complete App freezes Work and restores the same session with Focus mode %s",async focused=>{
 localStorage.setItem("focus_mode_enabled",String(focused));
 const settings={...prayerDefaults(),enabled:true},prayer=prayerDay(settings,"2026-10-01")[2],start=prayer.at-10*60000;
 vi.setSystemTime(start);
 const state=timer({mode:"working",workStartTime:start,runStartedAt:start,sessionId:"salah-session",sessionStartedAt:start});
 saveProductivity(recordBehaviorBoundary(productivity(),state,"start",start));await saveState(state);
 saveSalah(configureSalah(salahDefaults(),settings,start));await mount();
 expect(r!.root.findByType(TimerDisplay).props.state.mode).toBe("working");
 await act(async()=>{vi.setSystemTime(prayer.at-1000);vi.advanceTimersByTime(1000);});
 expect(r!.root.findAllByType(TimerDisplay)).toHaveLength(0);
 expect(loadSalah().active!.frozen.totalWorkTime).toBe(10);
 await act(async()=>{vi.setSystemTime(prayer.at+20*60000-1000);vi.advanceTimersByTime(1000);});
 expect(loadSalah().active).not.toBeNull();
 await act(async()=>{r!.root.findAllByType("button").find(node=>node.props.children==="I've prayed")!.props.onClick();});
 const restored=r!.root.findByType(TimerDisplay).props.state;
 expect(restored).toMatchObject({mode:"working",sessionId:"salah-session",totalWorkTime:10,sessionStartedAt:start});
 await act(async()=>{vi.setSystemTime(prayer.at+30*60000);r!.root.findByType(TimerDisplay).props.onOffDuty();});
 expect(r!.root.findByType(TimerDisplay).props.state.totalWorkTime).toBe(20);
});
const button = (label: string) => r!.root.findAllByType("button").find(node => [node.props.children].flat().join("") === label || node.props["aria-label"] === label)!;
async function click(label: string) { await act(async () => button(label).props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() })); }
async function tick(ms = 1000) { await act(async () => vi.advanceTimersByTimeAsync(ms)); }
const display = () => r!.root.findByType(TimerDisplay).props as ComponentProps<typeof TimerDisplay>;

test("actual timer task selection uses the updated earning ratio while Work remains active", async () => {
  const store = productivity();
  store.tasks[0] = { ...store.tasks[0], actualFocusMinutes: 0 };
  store.tasks.push({ ...store.tasks[0], id: "second", title: "Second" });
  saveProductivity(activateRewards(store, T0)); await saveState(timer());
  await mount(); await click("Start Session");
  vi.setSystemTime(T0 + 5 * 60000);
  await click("1/4");
  expect(display().state.mode).toBe("working");
  await act(async () => display().onTaskChange("second"));
  expect(loadProductivity().economy!.open!.fraction).toBe(1 / 4);
  vi.setSystemTime(T0 + 15 * 60000);
  await act(async () => display().onTakeBreak());
  expect(rewardBasis(loadProductivity(), "second")).toEqual({ work: 10, credit: 2.5 });
  expect(rewardBasis(loadProductivity(), store.tasks[0].id).credit).toBeCloseTo(5 / 3, 10);
});

test("actual App startup, filters hiding every task, ticks and rerenders do not trigger Goku", async () => {
  await mount();
  const controls = r!.root.findByType(TaskBrowserControls);
  await act(async () => controls.props.onChange({ ...controls.props.preferences,
    filters: { ...controls.props.preferences.filters, categories: ["School"] } }));
  expect(r!.root.findAllByProps({ className: "task-row-heading" })).toHaveLength(0);
  await tick();
  act(() => r!.update(entries.get("main")!));
  expect(r!.root.findAllByType(TaskCelebration)).toHaveLength(0);
  expect(bridge.clips.filter(src => src.includes("goku-good-job"))).toHaveLength(0);
  expect(loadProductivity().tasks[0].status).toBe("open");
});

test("actual Main entry reaches current task rows, effort, Active Task, wallet policy and unified Adjust Time", async () => {
  await mount();
  expect(text()).toContain("11:59 PM");
  expect(text()).toContain("October 1, 2026");
  expect(text()).toContain("Maximum effort");
  expect(r!.root.findByProps({ className: "active-task-panel" })).toBeDefined();
  expect(r!.root.findByType(TaskBrowserControls)).toBeDefined();
  expect(button("Clear Break Wallet").props.disabled).toBe(true);
  const summary = r!.root.findByProps({ className: "task-row-heading" });
  expect(summary.findByProps({ className: "task-complete" }).props.disabled).toBe(false);
  expect(text()).not.toContain("Dev Break Wallet Test State");
  await click("Adjust Time");
  const adjust = r!.root.findByType(ManualAccounting);
  expect(adjust.props.onApply).toBeTypeOf("function");
  expect(adjust.props.onCorrect).toBeTypeOf("function");
  for (const label of ["Add Work", "Add Break", "Adjust Break Wallet", "Subtract Work", "Subtract Break"]) expect(button(label)).toBeDefined();
  const before = display().savedBreakMinutes;
  await click("Subtract Break");
  expect(r!.root.findByProps({ "aria-label": "Adjust Time entry" })).toBeDefined();
  expect(display().savedBreakMinutes).toBe(before);
});

test("actual workspace navigation reaches Dashboard, Analytics/Break Debt, data analysis, History, Task history and Timeline", async () => {
  await mount();
  await click("Dashboard");
  expect(r!.root.findByProps({ "aria-label": "Dashboard overview" })).toBeDefined();
  await click("Analytics");
  expect(r!.root.findByType(BreakAnalyticsPanel)).toBeDefined();
  expect(r!.root.findByType(BehaviorScorePanel)).toBeDefined();
  for (const label of ["Focus by task", "Focus by category", "Time of day", "Analyze My Data"]) expect(text()).toContain(label);
  await click("Analyze My Data");
  expect(r!.root.findByProps({ className: "analysis-report" })).toBeDefined();
  expect(r!.root.findByProps({ className: "analysis-report" }).props["data-range"]).toBe("7d");
  await click("History"); expect(text()).toContain("Adjustment history");
  await click("Task history"); expect(r!.root.findByProps({ className: "completed-task-archive" })).toBeDefined();
  await click("Timeline"); expect(r!.root.findByProps({ "data-workspace-view": "timeline" })).toBeDefined();
  await click("Tasks"); expect(r!.root.findByType(TaskBrowserControls)).toBeDefined();
  expect(r!.root.findByType(SchoolYoutubeAccess)).toBeDefined();
  expect(bridge.calls.some(call => call.command === "cold_turkey_request")).toBe(false);
});

test("actual Settings entry saves grace under Timer & Session and Main loads that same preference", async () => {
  await mount("settings");
  const section = r!.root.findByProps({ className: "settings-timer bg-white" });
  expect(section.findAllByType("h2").map(node => node.children.join(""))).toContain("Timer & Session");
  expect(section.findByType(BreakGraceSettings)).toBeDefined();
  const input = section.findByProps({ "aria-label": "Break Debt Grace Period" });
  expect(input.props.value).toBe(60);
  expect(input.props.disabled).toBe(false);
  await act(async () => input.props.onChange({ target: { value: "120" } }));
  expect((await getPreferences()).break_debt_grace_seconds).toBe("120");
  expect(r!.root.findByType(SchoolYoutubeSettings)).toBeDefined();
  expect(text()).not.toContain("Allow real Cold Turkey control for this Dev session");
  act(() => r!.unmount());
  await mount();
  expect(display().state.breakDebtGraceSeconds).toBe(120);
  expect((await loadState())!.breakDebtGraceSeconds).toBe(120);
});

test("actual Main School buttons reach native grant/revoke bridge names, literal target and unverified receipt", async () => {
  const name = "Literal Case  School";
  const p = loadProductivity();
  p.tasks[0] = schoolTaskPatch({ ...p.tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * SCHOOL_MINUTE);
  saveProductivity(p);
  saveSchoolStore({ ...newSchoolStore(), settings: { ...newSchoolStore().settings, enabled: true, blockName: name } });
  await saveState(timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "native-main" }));
  await mount(); await tick();
  await act(async () => r!.root.findByProps({ "aria-label": "Why do you need YouTube for this task?" }).props.onChange({ target: { value: "Course tutorial" } }));
  expect(button("15 min").props.disabled).toBe(false);
  await click("15 min");
  const nativeCalls = () => bridge.calls.filter(call => call.command === "cold_turkey_request");
  expect(nativeCalls()).toEqual([{ command: "cold_turkey_request", args: { blockName: name, action: "grant_delay_break" } }]);
  expect(loadSchoolStore().history[0].native?.totalSlices).toBe(1);
  expect(text()).toContain("Grant process exited 0");
  expect(text()).toContain("External block state: Unverified");
  expect(text()).not.toContain("School YouTube Dev diagnostics");
  await tick(6000); await click("End access now");
  expect(nativeCalls().at(-1)!.args).toEqual({ blockName: name, action: "revoke_delay_break" });
  expect(nativeCalls()).toHaveLength(2);
  expect(loadSchoolStore().activeId).toBeNull();
  expect(text()).toContain("Revoke process exited 0");
});


test("actual one-task completion grants once, preserves Goku once, and reload never replays", async () => {
  const store=productivity();store.tasks[0]={...store.tasks[0],actualFocusMinutes:0,estimateMinutes:10};
  saveProductivity(activateRewards(store,T0));await saveState(timer());
  await mount();await click("Start Session");
  vi.setSystemTime(T0+10*60000);await tick();
  const before=display().savedBreakMinutes;const complete=button("Complete");
  await act(async()=>{const event={preventDefault:vi.fn(),stopPropagation:vi.fn()};complete.props.onClick(event);complete.props.onClick(event);});
  const saved=loadProductivity();const grant=saved.economy!.grants[0];
  expect(grant.work).toBeCloseTo(10+1/60,9);expect(grant.accuracy).toBe(true);expect(grant.continuity).toBe(true);
  expect(rewardBalance(saved)).toBeCloseTo(grant.credit*.4,10);
  expect(display().savedBreakMinutes-before).toBeCloseTo(grant.granted,10);
  expect(saved.economy!.grants).toHaveLength(1);expect(saved.timelineEvents.filter(event=>event.type==="task_completed")).toHaveLength(1);
  expect(r!.root.findAllByType(TaskCelebration)).toHaveLength(1);
  expect(bridge.clips.filter(src=>src.includes("goku-good-job"))).toHaveLength(1);
  expect(dailySpecialUsage(saved,behaviorDate(T0))).toBeCloseTo(grant.granted,10);
  act(()=>r!.unmount());await mount();
  expect(r!.root.findAllByType(TaskCelebration)).toHaveLength(0);
  expect(bridge.clips.filter(src=>src.includes("goku-good-job"))).toHaveLength(1);
  expect(rewardBalance(loadProductivity())).toBeCloseTo(grant.granted,10);
});

test("actual completion during Break rebudgets the same episode and spends new credit normally", async()=>{
  const workState=timer({mode:"working",workStartTime:T0,sessionStartedAt:T0,sessionId:"break-reward"});
  const raw=productivity();raw.tasks[0]={...raw.tasks[0],actualFocusMinutes:0,estimateMinutes:60};
  const store=commitFocus(beginFocus(activateRewards(raw,T0),T0,workState),T0+60*60000);
  vi.setSystemTime(T0+61*60000);saveProductivity(store);
  await saveState(timer({mode:"breaking",breakStartTime:T0+60*60000,sessionStartedAt:T0,sessionId:"break-reward",savedBreakMinutes:20,totalWorkTime:60,...breakBudget(20,20,0,T0+60*60000,60)}));
  await mount();const before=display().savedBreakMinutes;await click("Complete");
  expect(rewardBalance(loadProductivity())).toBe(8);
  expect(display().savedBreakMinutes-before).toBeCloseTo(8,10);
  expect(display().state.mode).toBe("breaking");
  expect(display().state.breakLimitAt).toBe(T0+88*60000);
  vi.setSystemTime(T0+66*60000);await tick();
  expect(display().savedBreakMinutes).toBeCloseTo(22-1/60,8);
});

test("actual Off Duty activates before an unfiltered due-task advisory and grants no reward", async()=>{
  const store=productivity();store.tasks=Array.from({length:8},(_,i)=>({...store.tasks[0],id:"due-"+i,title:"Due "+i,dueDate:behaviorDate(T0)}));store.activeTaskId=store.tasks[0].id;saveProductivity(store);
  await mount();await click("Start Session");await click("End Session");
  expect(display().state.mode).toBe("off_duty");expect(text()).toContain("Work still due");
  expect(r!.root.findByProps({className:"off-duty-advisory notification"}).findAllByType("li")).toHaveLength(5);
  expect(rewardBalance(loadProductivity())).toBe(0);
});

test("actual completion uses creation effort despite an edit, credits the shared wallet once, and preserves provenance on reload",async()=>{
  const {createTask}=await import("../src/frontend/utils/productivity.ts");
  const task=createTask("Effort qualification","Work",60,{expectedEffort:8});
  task.expectedEffort=2;
  saveProductivity(activateRewards(productivity({tasks:[task],activeTaskId:task.id}),T0));
  await saveState(timer());await mount();await click("Start Session");
  vi.setSystemTime(T0+60*60000-1000);await tick();
  const before=display().savedBreakMinutes;await click("Complete");
  const store=loadProductivity(),grant=store.economy!.grants[0];
  expect(grant).toMatchObject({originalExpectedEffort:8,effortRate:.075,credit:20,effortBonus:1.5});
  expect(store.tasks[0]).toMatchObject({expectedEffort:2,originalExpectedEffort:8,status:"completed"});
  expect(display().savedBreakMinutes-before).toBeCloseTo(grant.granted,9);
  expect(grant.granted).toBeCloseTo(9.5,9);
  expect(r!.root.findAllByType(TaskCelebration)).toHaveLength(1);
  act(()=>r!.unmount());await mount();expect(loadProductivity().economy!.grants).toHaveLength(1);
  expect(loadProductivity().tasks[0].originalExpectedEffort).toBe(8);
  expect(r!.root.findAllByType(TaskCelebration)).toHaveLength(0);
  expect(text()).not.toContain("Dev Feature Tests");
});


test("actual successful Start Session checks in once and immediately disables the shared fire button", async () => {
  vi.setSystemTime(new Date(2026,9,14,12));
  const dates=Array.from({length:14},(_,i)=>{const d=new Date(2026,8,30+i);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;});
  saveProductivity(productivity({checkInDates:dates}));
  await mount();expect(button("Log Today").props.disabled).toBe(false);
  await click("Start Session");expect(display().state.mode).toBe("working");
  expect(button("Today Logged").props.disabled).toBe(true);
  expect(text()).toContain("15");
  expect(loadProductivity().checkInDates).toHaveLength(15);
  expect(loadProductivity().timelineEvents.filter(e=>e.type==="check_in_logged")).toMatchObject([{metadata:{date:"2026-10-14",source:"session-start"}}]);
  await act(async()=>display().onTakeBreak());await act(async()=>display().onResumeWork());
  await click("End Session");await click("Start Session");
  expect(loadProductivity().checkInDates).toHaveLength(15);
  expect(loadProductivity().timelineEvents.filter(e=>e.type==="check_in_logged")).toHaveLength(1);
  await act(async()=>r!.unmount());await mount();expect(button("Today Logged").props.disabled).toBe(true);
  expect(loadProductivity().timelineEvents.filter(e=>e.type==="check_in_logged")).toHaveLength(1);
});

test("actual Settings entry persists week preference and Main immediately uses it after navigation",async()=>{
  const store=loadProductivity();store.tasks[0].dueDate="2026-10-19";saveProductivity(store);
  vi.setSystemTime(new Date(2026,9,18,12));
  await mount("settings");const select=r!.root.findByProps({"aria-label":"Week starts on"});
  expect(select.props.value).toBe(1);
  expect(r!.root.findAllByProps({"aria-label":"Allow real Cold Turkey control for this Dev session"})).toHaveLength(0);
  expect(text()).not.toContain("ONE-TIME REPAIR");
  await act(async()=>r!.root.findAllByType("select").find(n=>n.props["aria-label"]==="Break Wallet Auto-Reset")!.props.onChange({target:{value:"weekly"}}));
  expect(r!.root.findByProps({"aria-label":"Reset day"}).props.value).toBe(1);
  await act(async()=>select.props.onChange({target:{value:"0"}}));
  expect(r!.root.findByProps({"aria-label":"Reset day"}).props.value).toBe(0);
  expect(loadProductivity().weekStartsOn).toBe(0);
  await act(async()=>r!.unmount());await mount();
  await click("This Week");
  expect(text()).toContain("Opus");
});


test("failed Start Session does not check in or enable a new streak",async()=>{
  await mount();const before=loadProductivity().checkInDates;
  const start=vi.spyOn(TimerActions,"startWork").mockImplementation(()=>{throw new Error("qualification start failure");});
  try {expect(()=>act(()=>display().onStartWork())).toThrow("qualification start failure");}
  finally {start.mockRestore();}
  expect(loadProductivity().checkInDates).toEqual(before);
  expect(loadProductivity().timelineEvents.filter(e=>e.type==="check_in_logged")).toHaveLength(0);
});

test("fire-first then Start Session records only manual provenance; resumed modes and passive midnight do not check in",async()=>{
  vi.setSystemTime(new Date(2026,9,14,23,59,30));await mount();await click("Log Today");await click("Start Session");
  expect(loadProductivity().timelineEvents.filter(e=>e.type==="check_in_logged")).toMatchObject([{metadata:{date:"2026-10-14",source:"manual-checkin"}}]);
  await tick(60000);expect(loadProductivity().checkInDates).not.toContain("2026-10-15");
  await act(async()=>display().onPause());await act(async()=>display().onResumePausedWork());
  await act(async()=>display().onPauseTracking!());await act(async()=>display().onResumePausedWork());
  expect(loadProductivity().checkInDates).not.toContain("2026-10-15");
  await click("End Session");await click("Start Session");
  expect(loadProductivity().checkInDates).toContain("2026-10-15");
  expect(loadProductivity().timelineEvents.filter(e=>e.type==="check_in_logged")).toHaveLength(2);
});
