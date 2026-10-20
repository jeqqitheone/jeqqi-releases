import React from "react";
import { act, create, type ReactTestRenderer, type ReactTestRendererJSON } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { CheckInControl } from "../src/frontend/components/CheckInControl.tsx";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { BreakFractionSettings } from "../src/frontend/components/BreakFractionSettings.tsx";
import { SessionStatsDisplay } from "../src/frontend/components/SessionStats.tsx";
import { HistoryView } from "../src/frontend/components/HistoryView.tsx";
import { Notification as AppNotification } from "../src/frontend/components/Notification.tsx";
import { applyManualCommand } from "../src/frontend/utils/manual-accounting.ts";
import { startTagTimeScheduler } from "../src/frontend/utils/tagtime-scheduler.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { T0, MINUTE, productivity, timer } from "./fixtures.ts";
import { getNotificationPreferences } from "../src/frontend/utils/notification-service.ts";
import { getLocalProfile,saveLocalProfile } from "../src/frontend/utils/local-profile.ts";
import type { BehaviorDay } from "../src/shared/types.ts";

const ratioType = (BreakFractionSettings as unknown as { type: React.ComponentType }).type;

const capture = vi.hoisted(() => ({ element: null as unknown }));
const account = vi.hoisted(() => ({ user: null as null | { id: string; email: string },
  request: vi.fn(async () => ({ success: true })), change: vi.fn(async () => ({ success: true })), logout: vi.fn() }));
vi.mock("react-dom",()=>({createPortal:(element:React.ReactNode)=>element}));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { capture.element = element; } }) }));
vi.mock("../src/frontend/utils/auth.ts", () => ({ getAuthUser: () => account.user,
  getOnlineAuthStatus: async () => ({ emailConfigured: true }), requestMagicLink: account.request,
  requestEmailChange: account.change, logout: account.logout }));
vi.mock("../src/frontend/utils/tagtime-scheduler.ts", () => ({ startTagTimeScheduler: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => false, invoke: vi.fn() }));
const elements = new Map<string, React.ReactElement>();
const renderers = new Set<ReactTestRenderer>();
let blobs: Blob[];
let redirect: ReturnType<typeof vi.fn>;
beforeEach(async () => {
  account.user = null; account.request.mockClear(); account.change.mockClear(); account.logout.mockClear();
  vi.mocked(startTagTimeScheduler).mockClear();
  blobs = []; redirect = vi.fn();
  vi.stubGlobal("window", { setTimeout: globalThis.setTimeout, location: { search: "", href: "http://dev.invalid/", assign: redirect, reload: vi.fn() } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } },
    createElement: () => ({ href: "", download: "", click: vi.fn() }) });
  vi.stubGlobal("addEventListener", vi.fn()); vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("Notification", Object.assign(vi.fn(), { permission: "granted" }));
  vi.spyOn(URL, "createObjectURL").mockImplementation(blob => { blobs.push(blob as Blob); return "blob:qual"; });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  await saveState(timer()); saveProductivity(productivity());
});
afterEach(() => { act(() => { for (const renderer of renderers) renderer.unmount(); }); renderers.clear(); });

async function mount(entry: "main" | "settings") {
  if (!elements.has(entry)) {
    await (entry === "main" ? import("../src/frontend/index.tsx") : import("../src/frontend/settings.tsx"));
    elements.set(entry, capture.element as React.ReactElement);
  }
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(elements.get(entry)!); });
  renderers.add(renderer);
  return renderer;
}
const text = (renderer: ReactTestRenderer) => renderer.root.findAll(node => typeof node.type === "string")
  .flatMap(node => node.children.filter(child => typeof child === "string")).join(" ");
const button = (renderer: ReactTestRenderer, label: string) => renderer.root.findAllByType("button").find(node => node.props.children === label || node.props["aria-label"] === label)!;
const click = async (renderer: ReactTestRenderer, label: string) => { await act(async () => { button(renderer, label).props.onClick(); }); };

test.each([null,{subject:"synthetic-google",email:"synthetic@example.invalid",name:"Synthetic"}])("a display-name draft preserves a newer Google binding %j",async google=>{
 const original=getLocalProfile();saveLocalProfile({...original,google:{subject:"earlier",email:"earlier@example.invalid",name:"Earlier"}});
 const settings=await mount("settings");await act(async()=>settings.root.findByProps({placeholder:"Display name"}).props.onChange("Nomen novum"));
 saveLocalProfile({...getLocalProfile(),google});await click(settings,"Save local profile");
 expect(getLocalProfile()).toEqual({...original,displayName:"Nomen novum",google});
});

test.each(["focusCheckpoint","goalReached","breakThreshold","breakDebt","deadlineApproaching","deadlineCrossed"] as const)("notification preference %s survives UI commit, remount and backup restart",async(kind)=>{
 const settings=await mount("settings"),kinds=["focusCheckpoint","goalReached","breakThreshold","breakDebt","deadlineApproaching","deadlineCrossed"],index=kinds.indexOf(kind);
 await act(async()=>settings.root.findByProps({className:"notification-types"}).findAllByType("input")[index].props.onChange({currentTarget:{checked:false}}));expect(getNotificationPreferences()[kind]).toBe(false);
 const backup=createFullBackup();act(()=>settings.unmount());localStorage.clear();restoreFullBackup(JSON.stringify(backup));const next=await mount("settings");expect(next.root.findByProps({className:"notification-types"}).findAllByType("input")[index].props.checked).toBe(false);
});
test("notification enable/threshold and local profile name survive real commits and restart/backup",async()=>{
 const settings=await mount("settings");await act(async()=>settings.root.findByProps({id:"notifications-enabled"}).props.onChange());
 await act(async()=>settings.root.findByProps({placeholder:"8"}).props.onChange("3.5"));
 await act(async()=>settings.root.findByProps({placeholder:"Display name"}).props.onChange("Nomen"));await click(settings,"Save local profile");expect(getLocalProfile().displayName).toBe("Nomen");
 const backup=createFullBackup();act(()=>settings.unmount());localStorage.clear();restoreFullBackup(JSON.stringify(backup));const next=await mount("settings");expect(next.root.findByProps({id:"notifications-enabled"}).props.checked).toBe(true);expect(next.root.findByProps({placeholder:"8"}).props.value).toBe("3.5");expect(next.root.findByProps({placeholder:"Display name"}).props.value).toBe("Nomen");
});

test("saving Focus Mode YAML preserves unrelated preferences and remount reads the committed configuration",async()=>{
 localStorage.setItem("jeqqi.preferences",JSON.stringify({break_debt_grace_seconds:"91",auto_off_duty:"false",focus_mode_config:"sections:\n  header: true\n"}));
 const settings=await mount("settings"),yaml="sections:\n  header: false\n  stats: true\n";
 const focus=settings.root.findByProps({className:"settings-focus bg-white"});
 await act(async()=>focus.findByType("textarea").props.onInput({target:{value:yaml}}));await act(async()=>focus.findAllByType("button").find(node=>node.props.children==="Save")!.props.onClick());
 expect(JSON.parse(localStorage.getItem("jeqqi.preferences")!)).toMatchObject({break_debt_grace_seconds:"91",auto_off_duty:"false",focus_mode_config:yaml});
 act(()=>settings.unmount());const next=await mount("settings");expect(next.root.findByProps({className:"settings-focus bg-white"}).findByType("textarea").props.value).toBe(yaml);
});

test("one working login remains in the header, with no footer account UI", async () => {
  const app = await mount("main");
  expect(app.root.findAllByType("footer")).toHaveLength(0);
  expect(app.root.findAllByType("button").filter(node => node.props.children === "Log in")).toHaveLength(1);
  await click(app, "Log in");
  await act(async () => { app.root.findByProps({ placeholder: "Email address" }).props.onChange("qual@example.invalid"); });
  await act(async () => { app.root.findByType("form").props.onSubmit({ preventDefault: vi.fn() }); });
  expect(account.request).toHaveBeenCalledExactlyOnceWith("qual@example.invalid");
  expect(text(app)).toContain("Check your email");
});

test("the retained header account still supports email changes and logout", async () => {
  account.user = { id: "qual", email: "qual@example.invalid" };
  const app = await mount("main");
  expect(text(app)).toContain(account.user.email);
  await click(app, "Change email");
  await act(async () => { app.root.findByProps({ placeholder: "New email address" }).props.onChange("new@example.invalid"); });
  await act(async () => { app.root.findByType("form").props.onSubmit({ preventDefault: vi.fn() }); });
  expect(account.change).toHaveBeenCalledExactlyOnceWith("new@example.invalid");
  await click(app, "Log out"); expect(account.logout).toHaveBeenCalledOnce();
});

test("the header alone owns check-in, including when Dashboard is selected", async () => {
  const app = await mount("main");
  expect(app.root.findAllByType(CheckInControl)).toHaveLength(1);
  await click(app, "Dashboard");
  expect(app.root.findAllByType(CheckInControl)).toHaveLength(1);
  await click(app, "Log Today");
  expect(button(app, "Today Logged").props.disabled).toBe(true);
  expect(loadProductivity().checkInDates).toHaveLength(1);
  expect(loadProductivity().timelineEvents.filter(event => event.type === "check_in_logged")).toHaveLength(1);
});

test("header Focus exposes its selected state without changing the existing toggle", async () => {
  const app = await mount("main");
  expect(button(app, "Focus").props["aria-pressed"]).toBe(false);
  await click(app, "Focus");
  expect(button(app, "Focus ON").props["aria-pressed"]).toBe(true);
  await click(app, "Focus ON");
  expect(button(app, "Focus").props["aria-pressed"]).toBe(false);
});

test("main has one live timer, while configuration and maintenance have one Settings home", async () => {
  const app = await mount("main");
  for (const label of ["Dashboard", "Analytics", "History", "Task history", "Timeline", "Tasks"]) {
    await click(app, label);
    expect(app.root.findAllByType(TimerDisplay)).toHaveLength(1);
    expect(app.root.findAllByType("button").some(node => ["Export", "Appearance"].includes(node.props.children))).toBe(false);
    expect(app.root.findAllByType(ratioType)).toHaveLength(1);
  }
  const settings = await mount("settings");
  expect(settings.root.findAllByType(TimerDisplay)).toHaveLength(0);
  expect(settings.root.findAllByProps({ id: "data-management" })).toHaveLength(1);
  for (const label of ["Export full backup", "Export focus CSV", "Wipe All Data"]) expect(button(settings, label)).toBeDefined();
  expect(settings.root.findByProps({ "aria-label": "Restore full backup" })).toBeDefined();
  for (const label of ["Appearance", "Daily focus goal (minutes)", "Focus checkpoints"]) expect(text(settings)).toContain(label);
});

test("Main alone owns ratio and collapsed Getting Started; Settings retains only configuration", async () => {
  const app = await mount("main"); const settings = await mount("settings");
  expect(app.root.findAllByType(ratioType)).toHaveLength(1);
  expect(settings.root.findAllByType(ratioType)).toHaveLength(0);
  expect(text(settings)).not.toContain("Break Fraction");
  expect(text(settings)).not.toContain("How it works");
  expect(text(settings)).not.toContain("Getting Started");
  const help = app.root.findByProps({ className: "getting-started" });
  expect(help.type).toBe("div");
  expect(help.findByType("button").props.children).toBe("Getting Started");
  expect(help.findByType("button").props.onClick).toBeTypeOf("function");
  expect(app.root.findAllByProps({role:"dialog"}).filter(node => node.props.className === "tutorial-popover")).toHaveLength(0);
  expect(app.root.findAllByType(SessionStatsDisplay).map(node => node.props.title)).toEqual(["Session Stats", "Lifetime Stats"]);
  expect(app.root.findAllByType("button").filter(node => node.props.children === "Adjust Time")).toHaveLength(1);
});

test("Settings preserves natural-height cards in the intended information order", async () => {
  const settings = await mount("settings");
  const workspace = settings.root.findByProps({ className: "settings-workspace" });
  const grid = (settings.toJSON() as ReactTestRendererJSON).children!.find(child => typeof child !== "string" && child.props.className === "settings-workspace") as ReactTestRendererJSON;
  expect(grid.children).toHaveLength(9);
  expect(grid.children!.map(child => (child as ReactTestRendererJSON).props.id ?? (child as ReactTestRendererJSON).props.className)).toEqual([
    "settings-timer bg-white", "notifications", "prayer-settings", expect.stringContaining("settings-personalization"), "settings-integrations bg-white", "data-management", "local-profile", "updates", "settings-focus bg-white",
  ]);
  const rendered = JSON.stringify(grid);
  for (const heading of ["Auto Off Duty on system idle", "Daily focus goal (minutes)", "Focus checkpoints", "Notifications", "Appearance", "Updates", "Data & Backup", "Local Profile", "Focus Mode"]) expect(rendered).toContain(heading);
  expect(workspace.findAllByProps({ id: "updates" })).toHaveLength(1);
  expect(workspace.findAllByProps({ id: "data-management" })).toHaveLength(1);
});

test("Notification types keep six enclosing checkbox labels inside the compact types grid", async () => {
  const settings = await mount("settings");
  const notifications = settings.root.findByProps({ id: "notifications" });
  const types = notifications.findByProps({ className: "notification-types" });
  const labels = types.findAllByType("label");
  expect(labels).toHaveLength(6);
  for (const label of labels) expect(label.findByType("input").props.type).toBe("checkbox");
  expect(notifications.findByProps({ className: "notification-controls" }).findByProps({ placeholder: "8" })).toBeDefined();
});

test("Focus Mode retains YAML and Profile ID without a generic Advanced section", async () => {
  const settings = await mount("settings");
  const advanced = settings.root.findByProps({ className: "settings-focus bg-white" });
  expect(advanced.type).toBe("section");
  expect(advanced.props.open).not.toBe(true);
  expect(advanced.findAllByType("summary").some(node=>node.props.children==="Advanced")).toBe(false);
  expect(advanced.findAllByType("textarea")).toHaveLength(1);
  expect(advanced.findAllByType("p").some(p => p.children.includes("Profile ID: "))).toBe(false);
  const profile = settings.root.findAllByType("section").find(section => section.findAllByType("h2").some(h => h.children.includes("Local Profile")))!;
  expect(profile.findByProps({ placeholder: "Display name" })).toBeDefined();
  expect(profile.findAllByType("p").some(p => p.children.includes("Profile ID: "))).toBe(true);
  const before = createFullBackup();
  await click(settings, "Save local profile");
  expect(settings.root.findAllByProps({ className: "notification-lane" })[0].findByType(AppNotification).props.message).toBe("Saved locally");
  expect(createFullBackup()).toEqual(before);
});

test("a replaced toast gets its own timeout and cannot be cleared by the outgoing dismissal", async () => {
  const app = await mount("main");
  await click(app, "Start Session");
  await click(app, "Away");
  act(() => { vi.advanceTimersByTime(3000); });
  expect(app.root.findByType(AppNotification).findByProps({ role: "alert" }).props.className).toContain("slide-out");
  await click(app, "Resume Work");
  expect(app.root.findByType(AppNotification).props.message).toBe("Work resumed");
  act(() => { vi.advanceTimersByTime(300); });
  expect(app.root.findByType(AppNotification).props.message).toBe("Work resumed");
  act(() => { vi.advanceTimersByTime(2700); });
  act(() => { vi.advanceTimersByTime(300); });
  expect(app.root.findAllByType(AppNotification)).toHaveLength(0);
});

test("quick timer notifications retain the single newest message and do not move header controls", async () => {
  const app = await mount("main");
  const header = app.root.findByProps({ className: "main-header text-center" });
  const controls = header.findByProps({ className: "header-controls flex flex-wrap justify-end items-center gap-2" });
  const headerText = text(app).split("Focus OFF")[0];
  await click(app, "Start Session");
  await click(app, "Away");
  expect(app.root.findAllByType(AppNotification)).toHaveLength(1);
  expect(app.root.findByType(AppNotification).props.message).toBe("Work paused");
  expect(app.root.findByProps({ className: "notification-lane" }).findByType(AppNotification)).toBeDefined();
  expect(app.root.findByProps({ className: header.props.className })).toBe(header);
  expect(header.findByProps({ className: controls.props.className })).toBe(controls);
  expect(header.findByProps({ "aria-label": "Settings" }).props.href).toBe("/settings.html");
});

test.each(["Enter", " "])("transient notification is keyboard reachable and %s dismisses after the existing animation", key => {
  const close = vi.fn(); let widget!: ReactTestRenderer;
  act(() => { widget = create(<AppNotification message="Work resumed" type="success" onClose={close} />); }); renderers.add(widget);
  const alert = widget.root.findByProps({ role: "alert" });
  expect(alert.props.tabIndex).toBe(0);
  const preventDefault = vi.fn(); act(() => { alert.props.onKeyDown({ key, preventDefault }); });
  expect(preventDefault).toHaveBeenCalledOnce(); expect(close).not.toHaveBeenCalled();
  act(() => { vi.advanceTimersByTime(300); }); expect(close).toHaveBeenCalledOnce();
});

test("transient notification retains its three-second timeout plus closing animation", () => {
  const close = vi.fn(); let widget!: ReactTestRenderer;
  act(() => { widget = create(<AppNotification message="Work resumed" type="success" onClose={close} />); }); renderers.add(widget);
  act(() => { vi.advanceTimersByTime(2999); }); expect(close).not.toHaveBeenCalled();
  act(() => { vi.advanceTimersByTime(1); }); expect(widget.root.findByProps({ role: "alert" }).props.className).toContain("slide-out");
  act(() => { vi.advanceTimersByTime(300); }); expect(close).toHaveBeenCalledOnce();
});

test("Main ratio settles original credit and preserves cumulative session Work when the revised ratio is persisted", async () => {
  const original = timer({ mode: "working", workStartTime: T0 - 3 * MINUTE, sessionStartedAt: T0 - 3 * MINUTE,
    totalWorkTime: 12, savedBreakMinutes: -2 });
  await saveState(original);
  const app = await mount("main"); const before = createFullBackup();
  await act(async () => { app.root.findByType(ratioType).props.onBreakFractionChange(1 / 5); });
  expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!)).toEqual({ ...original, breakGraceEndsAt: null, breakLimitAt: null, breakBudgetMinutes: null, breakEndBalance: null, runStartedAt: original.workStartTime, workStartTime: T0, totalWorkTime: 15, savedBreakMinutes: -1, breakFraction: 1 / 5 });
  const after = createFullBackup();
  expect(after.productivity.tasks[0].actualFocusMinutes).toBe(before.productivity.tasks[0].actualFocusMinutes + 3);
  expect(after.productivity.sessionHistory).toEqual(before.productivity.sessionHistory);
  expect(app.root.findByType(ratioType).props.currentBreakFraction).toBe(1 / 5);
  expect(app.root.findByType(TimerDisplay).props.currentSessionTime).toBe(15 * 60);
});

test("active estimate editing remains available while task creation is collapsed", async () => {
  const app = await mount("main");
  await click(app, "Edit estimate");
  const manager = app.root.findByProps({ className: "task-management" });
  expect(app.root.findByProps({ className: "task-create" }).props.open).toBe(false);
  const editor = app.root.findByProps({ placeholder: "e.g. 1h 30m" });
  expect(manager.findAll(node => node === editor)).toHaveLength(0);
  await act(async () => { editor.props.onChange("90m"); });
  await click(app, "Save estimate");
  expect(loadProductivity().tasks[0].estimateMinutes).toBe(90);
  expect(loadProductivity().timelineEvents.filter(event => event.type === "estimate_changed")).toHaveLength(1);
});

test("the active-task summary remains available across productivity views while Away", async () => {
  await saveState(timer({ mode: "paused", sessionStartedAt: T0, totalWorkTime: 10 }));
  const app = await mount("main");
  for (const view of ["Tasks", "Dashboard", "Analytics", "History", "Task history", "Timeline"]) {
    await click(app, view);
    const active = app.root.findAll(node => typeof node.type === "string" && typeof node.props.className === "string" && node.props.className.split(" ").includes("active-task-panel"));
    expect(active).toHaveLength(1);
    expect(active[0].props.hidden).not.toBe(true);
    expect(active[0].findAll(node => node.props.hidden === true)).toHaveLength(0);
    expect(Boolean(app.root.findByProps({ className: "task-management" }).props.hidden)).toBe(view !== "Tasks");
  }
});

test("headline stats sample timer transitions between display ticks without negative live time", async () => {
  const app = await mount("main");
  vi.setSystemTime(T0 + 750);
  await click(app, "Start Session");
  const stats = () => app.root.findAllByType(SessionStatsDisplay)[0].props.stats;
  expect(stats()).toEqual({ workTime: 0, breakTime: 0, efficiency: 0 });
  vi.setSystemTime(T0 + 1125);
  await click(app, "Take Break");
  expect(stats()).toEqual({ workTime: 375 / MINUTE, breakTime: 0, efficiency: 100 });
});

test("long Tasks live in a bounded panel and active task stays outside task management", async () => {
  const base = productivity(); base.tasks[0].title = "Active qual task";
  saveProductivity({ ...base, tasks: Array.from({ length: 80 }, (_, index) => ({ ...base.tasks[0],
    id: index === 0 ? "task-1" : `task-${index + 1}`, title: index === 0 ? "Active qual task" : `Qual task ${index}` })) });
  const app = await mount("main");
  const management = app.root.findByProps({ className: "task-management" });
  expect(management.type).toBe("section"); expect(management.props.hidden).toBe(false);
  expect(management.props["aria-label"]).toBe("Tasks");
  expect(management.findByProps({ className: "task-create" }).props.open).toBe(false);
  const list = management.findByProps({ "aria-label": "Task list" });
  expect(list.props.className).toContain("task-list-window"); expect(list.props.tabIndex).toBe(0);
  expect(list.findAll(node => typeof node.props.className === "string" && node.props.className.split(" ").includes("task-row"))).toHaveLength(80);
  const active = app.root.findAll(node => typeof node.props.className === "string" && node.props.className.includes("active-task-panel"))[0];
  expect(active).toBeDefined(); expect(management.findAll(node => node === active)).toHaveLength(0);
  expect(button(app, "Clear Break Wallet")).toBeDefined();
});

test("rendered Reset Session preserves lifetime and starts the next session from zero", async () => {
  await saveState(timer({ mode: "paused", sessionStartedAt: T0 - 45 * MINUTE, totalWorkTime: 30, totalBreakTime: 10 }));
  const app = await mount("main");
  const stats = () => app.root.findAllByType(SessionStatsDisplay).map(node => node.props.stats);
  const before = stats(); expect(before[0]).toEqual(before[1]);
  await click(app, "End Session");
  expect(stats()[0]).toEqual(before[0]);
  expect(stats()[1]).toEqual(before[1]);
  await click(app, "Start Session");
  expect(stats()[0].workTime).toBe(0); expect(stats()[1]).toEqual(before[1]);
});

test.each([[60, "1h 0m", "available"], [0, "0s", "available"], [-18, "-18m", "debt"]])(
  "wallet presents %s minutes as a distinct value with %s and %s",
  async (balance, value, state) => {
    await saveState(timer({ savedBreakMinutes: balance as number }));
    const app = await mount("main"); const before = createFullBackup();
    const wallet = app.root.findAll(node => typeof node.type === "string" && node.props.className?.split(" ").includes("break-wallet"));
    expect(wallet).toHaveLength(1);
    expect(wallet[0].findByType("h2").children[0]).toBe("Break Wallet ");
    expect(wallet[0].findByProps({ className: "wallet-value" }).props.children).toBe(value);
    expect(wallet[0].findByProps({ className: "wallet-state" }).props.children).toBe(state);
    expect(wallet[0].props["data-state"]).toBe(state);
    expect(wallet[0].findAll(node => node.children.some(child => typeof child === "string" && child.includes("Break balance")))).toHaveLength(0);
    expect(wallet[0].findAll(node => node.props.className?.split(" ").includes("timer-value"))).toHaveLength(0);
    expect(createFullBackup()).toEqual(before);
  },
);

test("timer face contains digits and the associated state in every mode, independently of wallet and controls", async () => {
  const app = await mount("main"); const props = app.root.findByType(TimerDisplay).props;
  for (const [mode, label] of [["idle", "Ready to start"], ["working", "Working"], ["breaking", "Breaking"], ["paused", "Away"], ["off_duty", "Off Duty"]] as const) {
    let display!: ReactTestRenderer;
    await act(async () => { display = create(<TimerDisplay {...props} state={timer({ mode })} currentSessionTime={2752} />); });
    renderers.add(display);
    const face = display.root.findAll(node => typeof node.type === "string" && node.props.className?.split(" ").includes("timer-face"))[0];
    const digit = face.findAll(node => node.props.className?.split(" ").includes("timer-value"));
    const state = face.findAll(node => node.props.className?.split(" ").includes("timer-mode"));
    expect(digit).toHaveLength(1); expect(digit[0].props.children).toBe("45:52");
    expect(state).toHaveLength(1); expect(state[0].children).toEqual([label]);
    expect(face.findAll(node => node.props.className?.split(" ").includes("break-wallet"))).toHaveLength(0);
    expect(face.findAllByType("button")).toHaveLength(0);
  }
});

test("timer scale follows the actual formatted digit count without changing its value", async () => {
  const app = await mount("main");
  const props = app.root.findByType(TimerDisplay).props;
  for (const [seconds, expected] of [[0, "0:00"], [3600, "1:00:00"], [360000, "100:00:00"]] as const) {
    let display!: ReactTestRenderer;
    await act(async () => { display = create(<TimerDisplay {...props} currentSessionTime={seconds} />); });
    renderers.add(display);
    const value = display.root.findAll(node => typeof node.type === "string" && node.props.className?.split(" ").includes("timer-value"))[0];
    expect(value.props.children).toBe(expected);
    expect(value.props.style["--timer-length"]).toBe(expected.length);
  }
});

test("matched headline cards retain Session details without permanent Lifetime explanation", async () => {
  const app = await mount("main"); const before = createFullBackup();
  const pair = app.root.findByProps({ className: "stats-pair" });
  const cards = pair.findAllByType(SessionStatsDisplay);
  expect(cards.map(card => card.props.title)).toEqual(["Session Stats", "Lifetime Stats"]);
  expect(cards.map(card => card.findAll(node => typeof node.type === "string" && node.props.className?.split(" ").includes("headline-stats-card")).length)).toEqual([1, 1]);
  const details = cards[0].findByProps({ className: "session-details" });
  expect(details.props.open).not.toBe(true); expect(details.findByType("summary").props.children).toBe("Session details");
  expect(details.findAllByType("dt").map(node => node.props.children)).toEqual(["Accounted Work + Break", "Elapsed since session start"]);
  expect(cards[1].findAllByType("p")).toHaveLength(0);
  expect(text(app)).not.toContain("Saved history + current session + manual Work and Break.");
  expect(createFullBackup()).toEqual(before);
});

test("Analytics keeps Focus metrics separate from historical Break metrics, without live wallet or filler", async () => {
  const app = await mount("main"); const before = createFullBackup();
  await click(app, "Dashboard"); await click(app, "Analytics");
  const overview = app.root.findByProps({ "aria-label": "At-a-glance" });
  expect(overview.findAllByProps({ className: "metric" })).toHaveLength(4);
  expect(overview.findAllByProps({ className: "text-xs text-gray-500" }).map(node => node.props.children)).toEqual(["Total focus", "Focus intervals", "Average interval", "Longest interval"]);
  const work = app.root.findByProps({ "aria-label": "Work patterns" });
  for (const label of ["Away time", "Away share"]) expect(text(app)).toContain(label);
  expect(work.findAllByProps({ className: "metric" })).toHaveLength(5);
  const wallet = app.root.findByProps({ "aria-label": "Break & Wallet" });
  for (const label of ["Manual focus", "Manual Break"]) expect(wallet.findAllByProps({ className: "text-xs text-gray-500" }).some(node => node.props.children === label)).toBe(true);
  const workspace = app.root.findByProps({ className: "workspace-content" });
  expect(workspace.findAll(node => node.children.includes("Current break balance"))).toHaveLength(0);
  expect(workspace.findAll(node => node.children.some(child => typeof child === "string" && /NaN|Infinity/.test(child)))).toHaveLength(0);
  expect(text(app)).toContain("Insufficient accounting data");
  expect(text(app)).not.toContain("Break earned at ratio");
  expect(createFullBackup()).toEqual(before);
});

test("presentation styles retain 45/55, give the timer priority, match stats and let metric rows grow", () => {
  const css = readFileSync(new URL("../src/frontend/style.css", import.meta.url), "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rules(".main-layout")).toContain("minmax(0, 9fr) minmax(0, 11fr)");
  expect(rules(".working-column")).toContain("overflow: visible");
  expect(rules(".working-column .timer-card")).toContain("minmax(0, 2fr) minmax(10.5rem, 1fr)");
  expect(rules(".timer-readout")).toContain("align-self: stretch");
  expect(rules(".working-column .timer-face")).toContain("width: 100%");
  expect(rules(".working-column .timer-face")).toContain("display: flex");
  expect(rules(".working-column .timer-face")).toContain("justify-content: center");
  expect(rules(".working-column .timer-card")).toContain("gap: 0.4rem");
  expect(rules(".working-column .timer-card")).toContain("padding: 0.6rem");
  expect(rules(".timer-readout")).toContain("container-type: inline-size");
  expect(rules(".working-column .timer-value")).toContain("clamp(3rem, 22cqw, 5rem)");
  expect(rules(".working-column .timer-value")).toContain("var(--timer-length)");
  expect(rules(".working-column .timer-mode")).toContain("font-size: 1.25rem");
  expect(rules(".wallet-value")).toContain("2rem");
  expect(rules(".timer-actions")).toContain("grid-area: actions");
  expect(rules(".break-wallet")).toContain("min-height: 13rem");
  expect(rules(".stats-pair")).toContain("grid-auto-rows: 1fr");
  expect(rules(".working-column .stats-pair")).toContain("align-items: stretch");
  expect(rules(".analytics-metrics")).toContain("display: grid");
  expect(rules(".analytics-metrics")).toContain("repeat(auto-fit, minmax(min(100%, 5.5rem), 1fr))");
  expect(rules(".analytics-metrics > .metric")).not.toContain("flex:");
});

test("balanced Analytics grids retain every At-a-glance and Work patterns metric", async () => {
  const app = await mount("main");
  await click(app, "Dashboard"); await click(app, "Analytics");
  for (const [section, labels] of [
    ["At-a-glance", ["Total focus", "Focus intervals", "Average interval", "Longest interval"]],
    ["Work patterns", ["Away time", "Away share", "Pauses", "Resumes", "Task switches"]],
  ] as const) {
    const grid = app.root.findByProps({ "aria-label": section }).findByProps({ className: "analytics-metrics" });
    expect(grid.findAllByProps({ className: "metric" }).map(n => n.children[1].props.children)).toEqual(labels);
  }
  expect(app.root.findAllByProps({ className: "hour-bar" })).toHaveLength(24);
  expect(app.root.findByProps({ "aria-label": "Task performance" })).toBeDefined();
  expect(app.root.findByProps({ "aria-label": "Break & Wallet" })).toBeDefined();
});

test("wallet reset and Adjust Time belong to their cards with stats at the rail's bottom", async () => {
  const app = await mount("main");
  const rail = app.root.findByProps({ className: "working-column" });
  expect(rail.findAllByProps({ className: "rail-actions" })).toHaveLength(0);
  const timerCard = rail.findAll(node => typeof node.type === "string" && node.props.className?.split(" ").includes("timer-card"));
  expect(timerCard).toHaveLength(1);
  expect(timerCard[0].findAll(node => typeof node.type === "string" && node.props.className?.split(" ").includes("timer-readout"))).toHaveLength(1);
  expect(timerCard[0].findAll(node => typeof node.type === "string" && node.props.className?.split(" ").includes("break-wallet"))).toHaveLength(1);
  const wallet = timerCard[0].find(node => typeof node.type === "string" && node.props.className?.split(" ").includes("break-wallet"));
  const clear = wallet.findByProps({ "aria-label": "Clear Break Wallet" });
  expect(clear.props.children).toBe("Clear");
  expect(wallet.findByProps({ "aria-label": "About manual Break Wallet reset" })).toBeTruthy();
  const stats = rail.findAllByType(SessionStatsDisplay);
  expect(stats[0].findAllByType("button").map(node => node.props.children)).toContain("Adjust Time");
  expect(stats[1].findAllByType("button").map(node => node.props.children)).not.toContain("Adjust Time");
  const bottom = rail.children.at(-1);
  expect(typeof bottom === "string" ? bottom : bottom?.findByProps({ className: "stats-pair" })).toBe(rail.findByProps({ className: "stats-pair" }));
  expect(rail.findAllByType(SessionStatsDisplay).map(node => node.props.title)).toEqual(["Session Stats", "Lifetime Stats"]);
  for (const stats of rail.findAllByType(SessionStatsDisplay)) {
    expect(stats.findAllByType("details").flatMap(detail => detail.findAllByProps({ className: "text-sm text-gray-600" }))).toHaveLength(0);
    expect(stats.findAllByProps({ className: "text-sm text-gray-600" }).map(node => node.props.children)).toEqual(["Work Time", "Break Time", "Efficiency"]);
  }
  expect(rail.findAllByProps({ className: "getting-started" })).toHaveLength(0);
  expect(app.root.findByProps({ className: "getting-started" }).props.open).not.toBe(true);
});

test("School YouTube stays collapsed below navigation and the selected right-side workspace", async () => {
  const app = await mount("main"); const before = createFullBackup();
  const browser = app.root.findByProps({ className: "task-browser" });
  const school = browser.findByProps({ className: "school-youtube-access" });
  const orderedRegions = () => browser.findAll(node => typeof node.type === "string" && ["productivity-nav", "workspace-content", "school-youtube-access"].includes(node.props.className)).map(node => node.props.className);
  expect(school.props.open).not.toBe(true);
  expect(orderedRegions()).toEqual(["productivity-nav", "workspace-content", "school-youtube-access"]);
  for (const label of ["Dashboard", "History", "Task history", "Timeline", "Tasks"]) {
    await click(app, label);
    expect(orderedRegions()).toEqual(["productivity-nav", "workspace-content", "school-youtube-access"]);
    expect(browser.findByProps({ className: "school-youtube-access" })).toBe(school);
    expect(school.props.open).not.toBe(true);
  }
  expect(createFullBackup()).toEqual(before);
});

test("workspace selection replaces Tasks, Analytics and History while the working rail stays stable", async () => {
  await saveState(timer({ mode: "paused", sessionStartedAt: T0 - 45 * MINUTE, totalWorkTime: 30, totalBreakTime: 10 }));
  const app = await mount("main");
  const rail = app.root.findByProps({ className: "working-column" });
  expect(rail.findAllByType(TimerDisplay)).toHaveLength(1);
  expect(rail.findAllByType(SessionStatsDisplay)).toHaveLength(2);
  expect(rail.findAllByType(ratioType)).toHaveLength(1);
  const stats = rail.findAllByType(SessionStatsDisplay).map(node => node.props.stats);
  const timerNode = rail.findByType(TimerDisplay);
  for (const [label, view] of [["Tasks", "tasks"], ["Dashboard", "dashboard"], ["History", "history"]]) {
    await click(app, label);
    const workspace = app.root.findByProps({ className: "workspace-content" });
    expect(workspace.props["data-view"]).toBe(view);
    expect(workspace.props.role).toBe("region"); expect(workspace.props.tabIndex).toBe(0);
    const selected = workspace.findAll(node => typeof node.type === "string" && node.props["data-workspace-view"] && !node.props.hidden);
    expect(selected).toHaveLength(1); expect(selected[0].props["data-workspace-view"]).toBe(view);
    expect(app.root.findByProps({ className: "working-column" })).toBe(rail);
    expect(rail.findByType(TimerDisplay)).toBe(timerNode);
    expect(rail.findAllByType(SessionStatsDisplay).map(node => node.props.stats)).toEqual(stats);
    expect(workspace.findAllByType(HistoryView)).toHaveLength(view === "history" ? 1 : 0);
    expect(workspace.findAll(node => typeof node.props.className === "string" && node.props.className.includes("active-task-panel"))).toHaveLength(0);
  }
  const analytics = app.root.findByProps({ className: "productivity-nav" });
  expect(analytics.findAllByType("button").filter(node => node.props["aria-pressed"])).toHaveLength(1);
});

test("task creation is compact within the task panel, closes after save/cancel, and retains validation", async () => {
  const app = await mount("main");
  const panel = app.root.findByProps({ className: "task-management" });
  const creation = app.root.findByProps({ className: "task-create" });
  expect(creation.type).toBe("details"); expect(creation.props.open).toBe(false);
  expect(creation.findByType("summary").props.children).toBe("+ Add Task");
  expect(panel.findAll(node => typeof node.type === "string" && node.props.className?.includes("bg-white"))).toHaveLength(0);
  await act(async () => { creation.props.onToggle({ currentTarget: { open: true } }); });
  expect(creation.props.open).toBe(true);
  await act(async () => { app.root.findByProps({ placeholder: "Task title" }).props.onChange({ target: { value: "Workspace task" } }); });
  await act(async () => { app.root.findByProps({ placeholder: "Estimate (e.g. 1h 30m)" }).props.onChange("invalid"); });
  await click(app, "Add task"); expect(creation.props.open).toBe(true); expect(loadProductivity().tasks).toHaveLength(1);
  await act(async () => { app.root.findByProps({ placeholder: "Estimate (e.g. 1h 30m)" }).props.onChange("30m"); });
  await click(app, "Add task"); expect(creation.props.open).toBe(false);
  expect(loadProductivity().tasks).toHaveLength(2); expect(loadProductivity().tasks[1]).toMatchObject({ title: "Workspace task", estimateMinutes: 30 });
  await act(async () => { creation.props.onToggle({ currentTarget: { open: true } }); });
  const before = createFullBackup(); await click(app, "Cancel");
  expect(creation.props.open).toBe(false); expect(createFullBackup()).toEqual(before);
});

test("Analytics retains its ranges and breakdowns; History inspects native and manual records independently", async () => {
  const store = applyManualCommand(productivity({ sessionHistory: [{ id: "native", intent: null,
    startedAt: new Date(T0 - 60 * MINUTE).toISOString(), endedAt: new Date(T0 - 30 * MINUTE).toISOString(), workTime: 20, breakTime: 10 }] }),
    { action: "add", id: "manual", entryId: "entry", data: { kind: "work", date: "2026-09-30", minutes: 15, ratio: 3, taskId: null, taskTitle: null, note: "Historical correction" } }, T0, 0);
  saveProductivity(store); const app = await mount("main"); const before = createFullBackup();
  await click(app, "Dashboard"); await click(app, "Analytics");
  for (const range of ["Today", "7d", "30d", "Month", "Year", "All"]) { await click(app, range); }
  for (const phrase of ["Recent Behavior Score", "Focus by task", "Focus by category"]) expect(text(app)).toContain(phrase);
  expect(app.root.findAllByType(HistoryView)).toHaveLength(0);
  await click(app, "History");
  const workspace = app.root.findByProps({ className: "workspace-content" });
  expect(workspace.findAllByType(HistoryView)).toHaveLength(1);
  for (const phrase of ["Adjustment history", "Historical correction", "2026-09-30", "Total Work", "35m"]) expect(text(app)).toContain(phrase);
  expect(createFullBackup()).toEqual(before);
});

test("Adjust Time opens a bounded accessible overlay and closes without changing data", async () => {
  const app = await mount("main"); const before = createFullBackup();
  await click(app, "Adjust Time");
  const overlay = app.root.findByProps({ role: "dialog" });
  expect(overlay.props["aria-modal"]).toBe(true);
  expect(overlay.props.className).toBe("workspace-overlay");
  expect(overlay.findAllByProps({ className: "overlay-content" })).toHaveLength(1);
  expect(overlay.findAllByProps({ "aria-label": "Adjust Time entry" })).toHaveLength(1);
  await click(app, "Close"); expect(app.root.findAllByProps({ role: "dialog" })).toHaveLength(0);
  expect(createFullBackup()).toEqual(before);
});

test("Settings backup export and restore retain the full existing payload", async () => {
  const settings = await mount("settings");
  const expected = createFullBackup();
  await click(settings, "Export full backup");
  expect(JSON.parse(await blobs[0].text())).toEqual(expected);
  saveProductivity(productivity({ dailyGoalMinutes: 999, checkInDates: ["2026-09-01"] }));
  await act(async () => { settings.root.findByProps({ "aria-label": "Restore full backup" }).props.onChange({
    currentTarget: { files: [{ text: async () => JSON.stringify(expected) }], value: "qual.json" },
  }); });
  expect(createFullBackup()).toEqual(expected); expect(redirect).toHaveBeenCalledExactlyOnceWith("/");
});

test("malformed restore still rejects before changing data and shows English recovery copy", async () => {
  const settings = await mount("settings"); const expected = createFullBackup();
  await act(async () => { settings.root.findByProps({ "aria-label": "Restore full backup" }).props.onChange({
    currentTarget: { files: [{ text: async () => "{}" }], value: "qual.json" },
  }); });
  expect(createFullBackup()).toEqual(expected); expect(redirect).not.toHaveBeenCalled();
  expect(text(settings)).toContain("Could not restore the backup. Check the backup file.");
});

test("focus CSV moved to Settings preserves quoting and minute precision", async () => {
  const store = productivity({ segments: [{ taskId: "task-1", startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + MINUTE / 2).toISOString() }] });
  store.tasks[0].title = 'A, "quoted" task'; saveProductivity(store);
  const settings = await mount("settings"); await click(settings, "Export focus CSV");
  expect(await blobs[0].text()).toBe(`task,title,category,startedAt,endedAt,minutes\n"task-1","A, ""quoted"" task","Work","${new Date(T0).toISOString()}","${new Date(T0 + MINUTE / 2).toISOString()}","0.50"`);
});

test("TagTime stays inactive even when an old backup has enabled pings", async () => {
  const backup = createFullBackup(); backup.localStorage.tagtime_enabled = "true"; backup.localStorage.tagtime_gap = "2700";
  restoreFullBackup(JSON.stringify(backup));
  const app = await mount("main"); const settings = await mount("settings");
  expect(text(app) + text(settings)).not.toContain("TagTime");
  expect(startTagTimeScheduler).not.toHaveBeenCalled();
  expect(createFullBackup().localStorage.tagtime_enabled).toBe("true");
});

function day(index: number): BehaviorDay {
  const at = T0 - index * 1440 * MINUTE; const date = new Date(at);
  return { aggregation: "day", date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
    startedAt: new Date(at).toISOString(), endedAt: new Date(at + 60 * MINUTE).toISOString(), final: index > 0,
    behaviorScore: { version: 1, total: 100, breakDiscipline: 30, focusContinuity: 25, debtRecovery: 20, taskStability: 15, workRestBalance: 10,
      computedAt: new Date(at + 60 * MINUTE).toISOString(), metrics: { focusMinutes: 60, breakMinutes: 10, awayCount: 1,
        maxDebtMinutes: 0, endDebtMinutes: 0, microFocusSegments: 0, taskSwitches: 0, longestWorkMinutes: 60 } } };
}
test("active screens and scored-day breakdowns contain no known Latin or public promotion", async () => {
  saveProductivity(productivity({ behaviorDays: Array.from({ length: 20 }, (_, index) => day(index)) }));
  const app = await mount("main"); const settings = await mount("settings");
  let rendered = text(settings);
  for (const label of ["Tasks", "Dashboard", "Analytics", "History", "Task history", "Timeline"]) { await click(app, label); rendered += text(app); }
  for (const phrase of ["Versio nova", "Notae emissionis", "Renovationes", "Computatio", "Copia integra", "Exporta", "Restitue", "Restitutio", "Aestimatio", "puncta contra", "Scala heuristica",
    "Dies aestimati", "dies historicus", "dies hodiernus", "Sine debito", "debiti reliqui", "segmenta Focus", "Work continuum",
    "Limen inertiae", "Windows actiones", "applicatione Windows", "Praeferentia", "Studio Kare", "nbbaier", "Cloud Sync", "saved to the server", "A Third Time Timer"]) expect(rendered).not.toContain(phrase);
  expect(rendered).toContain("Scored days"); expect(rendered).toContain("points vs. the previous 10 days");
});

test("Settings configuration edits retain newer persisted behavior and historical data", async () => {
  const settings = await mount("settings");
  const newer = productivity({ behaviorDays: [day(0)], checkInDates: ["2026-09-30"], segments: [
    { taskId: null, startedAt: "2026-09-01T12:00:00.000Z", endedAt: "2026-09-01T13:00:00.000Z" },
  ] }); saveProductivity(newer);
  await click(settings, "Dark");
  expect(loadProductivity()).toMatchObject({ ...newer, appearance: "dark" });
  expect(text(settings)).not.toContain("TagTime");
});

test("appearance still updates the current page immediately from Settings", async () => {
  const settings = await mount("settings");
  await click(settings, "Dark");
  expect(document.documentElement.classList.toggle).toHaveBeenLastCalledWith("thirdtimer-dark", true);
  await click(settings, "Light");
  expect(document.documentElement.classList.toggle).toHaveBeenLastCalledWith("thirdtimer-dark", false);
});

test("source attribution is retained outside working UI", () => {
  const notice = readFileSync(new URL("../NOTICE.md", import.meta.url), "utf8");
  for (const phrase of ["Studio Kare", "nbbaier's work", "https://studiokare.nl", "https://val.town/x/nbbaier/thirdTimer", "Nico Baier", "ISC"]) expect(notice).toContain(phrase);
});


test("Latin task titles remain user-authored text without translating persisted data", async () => {
  const store = productivity(); store.tasks[0].title = "Versio nova";
  saveProductivity(store);
  const before = loadProductivity();
  const app = await mount("main");
  expect(text(app)).toContain("Versio nova");
  await click(app, "Task history");
  await click(app, "Tasks");
  expect(loadProductivity().tasks[0].title).toBe("Versio nova");
  expect(loadProductivity()).toEqual(before);
});


test("Dashboard owns Overview and all Analytics content without a duplicate task browser", async () => {
  const store = productivity(); store.tasks[0] = { ...store.tasks[0], title: "Task only in browser", dueDate: "2026-09-30" }; saveProductivity(store);
  const app = await mount("main"); const before = createFullBackup();
  const nav = app.root.findByProps({ className: "productivity-nav" });
  expect(nav.findAllByType("button").map(node => node.props.children)).toEqual(["Tasks", "Dashboard", "History", "Task history", "Timeline"]);
  await click(app, "Dashboard");
  const workspace = app.root.findByProps({ className: "workspace-content" });
  expect(workspace.props["data-view"]).toBe("dashboard");
  expect(text(app)).toContain("Overdue:");
  expect(text(app)).toContain("Focus today");
  expect(workspace.findByProps({ className: "task-management" }).props.hidden).toBe(true);
  const overview = workspace.findByProps({ "aria-label": "Dashboard overview" });
  expect(overview.findAll(node => node.children.includes("Task only in browser"))).toHaveLength(0);
  await click(app, "Dashboard"); await click(app, "Analytics");
  for (const phrase of ["Focus by task", "Focus by category", "Time of day", "Recent Behavior Score", "Analyze My Data"]) expect(text(app)).toContain(phrase);
  for (const range of ["Today", "7d", "30d", "Month", "Year", "All"]) await click(app, range);
  await click(app, "Overview"); expect(workspace.props["data-view"]).toBe("dashboard");
  expect(createFullBackup()).toEqual(before);
});

test("History summary stats and controls share workspace dark-theme surfaces", async () => {
  saveProductivity(productivity({ sessionHistory: [{ id: "theme-history", intent: null, startedAt: new Date(T0 - 30 * MINUTE).toISOString(), endedAt: new Date(T0).toISOString(), workTime: 20, breakTime: 10 }] }));
  const app = await mount("main"); await click(app, "History");
  const history = app.root.findByType(HistoryView);
  expect(history.findAllByProps({ className: "metric history-summary-stat" })).toHaveLength(3);
  expect(history.findAll(node => node.type === "div" && node.props.className?.includes("bg-gray-50"))).toHaveLength(0);
  const css = readFileSync("src/frontend/style.css", "utf8");
  expect(css).toContain(".thirdtimer-dark .metric");
  expect(css).toContain(".thirdtimer-dark .workspace-content .workspace-tabs button");
  expect(css).toContain(".thirdtimer-dark .workspace-content button:disabled");
  expect(css).toContain(".thirdtimer-dark .workspace-content .bg-gray-50");
});
