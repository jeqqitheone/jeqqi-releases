import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { CheckInControl } from "../src/frontend/components/CheckInControl.tsx";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { startTagTimeScheduler } from "../src/frontend/utils/tagtime-scheduler.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { T0, MINUTE, productivity, timer } from "./fixtures.ts";
import type { BehaviorDay } from "../src/shared/types.ts";

const capture = vi.hoisted(() => ({ element: null as unknown }));
const account = vi.hoisted(() => ({ user: null as null | { id: string; email: string },
  request: vi.fn(async () => ({ success: true })), change: vi.fn(async () => ({ success: true })), logout: vi.fn() }));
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
const button = (renderer: ReactTestRenderer, label: string) => renderer.root.findAllByType("button").find(node => node.props.children === label)!;
const click = async (renderer: ReactTestRenderer, label: string) => { await act(async () => { button(renderer, label).props.onClick(); }); };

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

test("main has one live timer, while configuration and maintenance have one Settings home", async () => {
  const app = await mount("main");
  for (const label of ["Dashboard", "Analytics", "Task history", "Timeline", "Tasks"]) {
    await click(app, label);
    expect(app.root.findAllByType(TimerDisplay)).toHaveLength(1);
    expect(app.root.findAllByType("button").some(node => ["Export", "Appearance"].includes(node.props.children))).toBe(false);
    expect(text(app)).not.toContain("Break Fraction");
  }
  const settings = await mount("settings");
  expect(settings.root.findAllByType(TimerDisplay)).toHaveLength(0);
  expect(settings.root.findAllByProps({ id: "data-management" })).toHaveLength(1);
  for (const label of ["Export full backup", "Export focus CSV", "Wipe All Data"]) expect(button(settings, label)).toBeDefined();
  expect(settings.root.findByProps({ "aria-label": "Restore full backup" })).toBeDefined();
  for (const label of ["Appearance", "Daily focus goal (minutes)", "Focus checkpoints"]) expect(text(settings)).toContain(label);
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
  for (const label of ["Tasks", "Dashboard", "Analytics", "Task history", "Timeline"]) { await click(app, label); rendered += text(app); }
  for (const phrase of ["Computatio", "Copia integra", "Exporta", "Restitue", "Restitutio", "Aestimatio", "puncta contra", "Scala heuristica",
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
