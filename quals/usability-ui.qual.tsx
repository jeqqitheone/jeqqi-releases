import React, { type ComponentProps } from "react";
import { readFileSync } from "node:fs";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { correctSession } from "../src/frontend/utils/session-corrections.ts";
import { applyManualCommand } from "../src/frontend/utils/manual-accounting.ts";
import { recordBehaviorBoundary } from "../src/frontend/utils/behavior-session.ts";
import { Notification, NotificationLane } from "../src/frontend/components/Notification.tsx";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { loadProductivity, saveProductivity, actualFocusMinutes } from "../src/frontend/utils/productivity.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { MINUTE, T0, productivity, timer, TASK_ID } from "./fixtures.ts";

const root = vi.hoisted(() => ({ element: null as unknown }));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { root.element = element; } }) }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => false, invoke: vi.fn() }));
const renderers: ReactTestRenderer[] = [];
const played: Array<{ src: string; volume: number }> = [];
beforeEach(() => {
  played.length = 0;
  vi.stubGlobal("window", { setTimeout, location: { search: "", href: "http://qual.invalid/" } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", vi.fn()); vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("Audio", class {
    volume = 1;
    constructor(readonly src: string) {}
    async play() { played.push({ src: this.src, volume: this.volume }); }
  });
});
afterEach(() => act(() => renderers.splice(0).forEach(r => r.unmount())));
async function mount() {
  await import("../src/frontend/index.tsx");
  let r!: ReactTestRenderer; await act(async () => { r = create(root.element as React.ReactElement); }); renderers.push(r); return r;
}
const display = (r: ReactTestRenderer) => r.root.findByType(TimerDisplay).props as ComponentProps<typeof TimerDisplay>;
const text = (r: ReactTestRenderer) => JSON.stringify(r.toJSON());
const button = (r: ReactTestRenderer, label: string) => r.root.findAllByType("button").find(n => n.props.children === label || n.props["aria-label"] === label)!;
async function click(r: ReactTestRenderer, label: string) { await act(async () => button(r, label).props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() })); }
async function action(r: ReactTestRenderer, name: "onStartWork" | "onTakeBreak" | "onPause" | "onResumeWork" | "onOffDuty") { await act(async () => display(r)[name]()); }
async function advance(minutes: number) {
  const step = Math.min(1000, minutes * MINUTE);
  vi.setSystemTime(Date.now() + minutes * MINUTE - step);
  await act(async () => vi.advanceTimersByTimeAsync(step));
}
async function openCorrection(r: ReactTestRenderer) { await click(r, "Adjust Time"); await click(r, "Subtract Work"); }
const cues = (name: string) => played.filter(item => item.src.includes(name));

test("weekday reset stays prohibited even when the disabled UI callback is invoked", async () => {
  await saveState(timer({ savedBreakMinutes: -8 })); saveProductivity(productivity());
  const r = await mount(); expect(button(r, "Clear Break Wallet").props.disabled).toBe(true);
  await click(r, "Clear Break Wallet"); await click(r, "Confirm");
  expect(display(r).savedBreakMinutes).toBe(-8);
  expect(text(r)).toContain("Saturday and Sunday");
});
test("intentional Start and Resume Work sound once, never on ticks or restored Work", async () => {
  const r = await mount(); await action(r, "onStartWork"); await advance(1);
  expect(cues("work-start")).toHaveLength(1);
  await action(r, "onPause"); await action(r, "onResumeWork");
  expect(cues("work-start")).toHaveLength(2);
  await advance(1); act(() => r.unmount()); await mount();
  expect(cues("work-start")).toHaveLength(2);
  expect(played.every(item => item.volume === 0.25)).toBe(true);
});
test("wallet-empty cue accompanies exact automatic Pause and does not replay", async () => {
  await saveState(timer({ savedBreakMinutes: 1 }));
  const r = await mount(); await action(r, "onStartWork"); await action(r, "onTakeBreak"); await advance(1.1);
  expect(display(r).state).toMatchObject({ mode: "tracking_paused", savedBreakMinutes: 0, totalBreakTime: 1 });
  expect(cues("wallet-empty")).toHaveLength(1);
  expect(loadProductivity().timelineEvents.filter(event => event.type === "wallet_empty")).toHaveLength(1);
  await advance(1); act(() => r.unmount()); await mount();
  expect(cues("wallet-empty")).toHaveLength(1);
});
test("restoring an already exhausted Break settles it without replaying an alarm", async () => {
  await saveState(timer({ mode: "breaking", breakStartTime: T0 - 2 * MINUTE, breakLimitAt: T0 - MINUTE, sessionStartedAt: T0 - 3 * MINUTE, savedBreakMinutes: 1 }));
  const r = await mount();
  expect(display(r).state).toMatchObject({ mode: "tracking_paused", savedBreakMinutes: 0, totalBreakTime: 1 });
  expect(played).toHaveLength(0);
});
test("current-session correction updates task focus, wallet and analytics without a transition cue", async () => {
  saveProductivity(productivity()); const r = await mount(); await action(r, "onStartWork"); await advance(12);
  await openCorrection(r);
  const correction = r.root.findByType("form");
  await act(async () => correction.findByProps({ "aria-label": "Duration" }).props.onChange({ target: { value: "5m" } }));
  await act(async () => r.root.findByType("form").props.onSubmit({ preventDefault: vi.fn() })); await click(r, "Confirm");
  expect(display(r).state.totalWorkTime).toBe(7);
  expect(display(r).currentSessionTime).toBe(7 * 60);
  expect(display(r).savedBreakMinutes).toBeCloseTo(7 / 3, 10);
  expect(actualFocusMinutes(loadProductivity(), TASK_ID)).toBe(14);
  expect(buildAnalyticsSummary(loadProductivity(), null).focus.totalMinutes).toBe(7);
  expect(cues("work-start")).toHaveLength(1);
  await action(r, "onOffDuty"); act(() => r.unmount()); const reloaded = await mount();
  expect(display(reloaded).state.totalWorkTime).toBe(7);
  expect(loadProductivity().sessionCorrections).toHaveLength(1);
});

function hub(store = productivity()) {
  let value = store; let r!: ReactTestRenderer; const messages: string[] = [];
  function Harness() { const [current, set] = React.useState(store); value = current; const [message, notify] = React.useState<string | null>(null); return <><NotificationLane>{message && <Notification message={message} type="success" onClose={() => notify(null)} />}</NotificationLane><ProductivityHub store={current} setStore={set} timerState={timer()} breakBalance={0} onAllTasksCompleted={message => { messages.push(message); notify(message); }} /></>; }
  act(() => { r = create(<Harness />); }); renderers.push(r); return { r, store: () => value, messages };
}
const rows = (r: ReactTestRenderer) => r.root.findAll(n => typeof n.type === "string" && n.props.className?.split(" ").includes("task-row"));

const words = (node: { children: unknown[] }): string => node.children.map(child => typeof child === "string" ? child : child !== null && typeof child === "object" && "children" in child ? words(child as { children: unknown[] }) : "").join("");
test("compact rows group scan information and editing controls contain no duplicate progress", () => {
  const app = hub(); const row = rows(app.r)[0];
  const detail = row.findByProps({ className: "task-detail-content" });
  const controls = detail.findByProps({ className: "task-edit-controls" });
  expect(words(controls)).not.toMatch(/Focused|estimated/);
  expect(words(row.findByProps({ className: "task-compact-metrics" }))).toContain("Focused 7 min / 1 h estimated");
  expect(words(detail)).toContain("Focused: 7 min / 1 h estimated");
  expect(row.findByType("summary").findByProps({ className: "task-schedule-badge" })).toBeTruthy();
  expect(row.findByType("details").props.open).toBe(false);
  expect(row.findByType("summary").children).toHaveLength(3);
  expect(controls.findByProps({ type: "range" }).props["aria-label"]).toBe("Expected Effort");
});
test("long expanded details are bounded separately and only one row is open", async () => {
  const store = productivity(); store.tasks = Array.from({ length: 12 }, (_, index) => ({ ...store.tasks[0], id: `row-${index}`, subtasks: Array.from({ length: 40 }, (_, order) => ({ id: `sub-${order}`, title: `Subtask ${order}`, order, completed: false })) }));
  const app = hub(store);
  for (const index of [0, 1]) await act(async () => rows(app.r)[index].findByType("summary").props.onClick({ preventDefault: vi.fn() }));
  expect(rows(app.r)).toHaveLength(12);
  expect(rows(app.r).filter(row => row.findByType("details").props.open)).toHaveLength(1);
  expect(rows(app.r)[1].findByProps({ className: "task-detail-content" }).props).toMatchObject({ tabIndex: 0, role: "region", "aria-label": "Task details: Opus" });
  await act(async () => rows(app.r)[1].findByType("summary").props.onClick({ preventDefault: vi.fn() }));
  expect(rows(app.r).every(row => !row.findByType("details").props.open)).toBe(true);
});
test("Active Task exposes progress, deadlines and estimate actions without disclosure", () => {
  const app = hub(); const panel = app.r.root.findByProps({ className: "active-task-panel" });
  expect(panel.findAllByType("details")).toHaveLength(0);
  expect(words(panel)).toContain("Opus");
  expect(words(panel)).toContain("Focused: 7 min / 1 h estimated");
  expect(words(panel)).toContain("Expected Effort: 5/10");
  expect(panel.findAllByType("dt").map(node => words(node))).toEqual(["Due", "Projected", "Margin"]);
  expect(panel.findAllByType("button").map(node => node.props.children)).toContain("Edit estimate");
  expect(panel.findByProps({ className: "task-schedule-badge" })).toBeTruthy();
});

test("Active Task groups title/status, focused progress/actions and aligned deadline metrics", () => {
  const store = productivity(); store.tasks[0] = { ...store.tasks[0], actualFocusMinutes: 161, estimateMinutes: 60, dueDate: "2026-09-30" };
  const app = hub(store); const panel = app.r.root.findByProps({ className: "active-task-panel" });
  const title = panel.findByProps({ className: "active-task-title-row" });
  expect(words(title)).toContain("Opus");
  expect(words(title.findByProps({ className: "task-schedule-badge" }))).toBe("Past due");
  const work = panel.findByProps({ className: "active-task-work" });
  expect(words(work.findByProps({ className: "active-task-progress" }))).toContain("Focused: 2 h 41 min / 1 h estimated (268%)");
  expect(words(work)).toContain("1 h 41 min over estimate");
  expect(work.findByProps({ className: "active-task-actions" }).findAllByType("button")).toHaveLength(5);
  expect(panel.findByProps({ className: "task-deadline-metadata" }).findAllByType("dt").map(words)).toEqual(["Due", "Projected", "Margin"]);
  const css = readFileSync("src/frontend/style.css", "utf8");
  expect(css).toContain('grid-template-areas: "identity" "progress" "metrics" "actions"');
  expect(css).toContain(".active-task-title-row");
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === ".productivity-shell > .active-task-panel").map(match => match[2]).join(";");
  expect(rules).not.toMatch(/max-height|overflow(?:-x|-y)?\s*:/);
});

test("upper-left Active Task recomposes narrow content without scroll/clipping", () => {
  const css = readFileSync("src/frontend/style.css", "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rules(".productivity-shell > .active-task-panel")).toContain('grid-template-areas: "identity" "progress" "metrics" "actions"');
  expect(rules(".productivity-shell > .active-task-panel")).toContain("grid-template-columns: minmax(0, 1fr)");
  expect(rules(".productivity-shell > .active-task-panel")).toContain("gap: 0.2rem");
  expect(rules(".active-task-work")).toContain("display: contents");
  expect(rules(".active-task-progress")).toContain("grid-area: progress");
  expect(rules(".active-task-actions")).toContain("grid-area: actions");
  expect(rules(".active-task-panel > .active-task-schedule")).toContain("align-self: start");
  expect(rules(".active-task-panel > .active-task-schedule")).not.toContain("align-items: center");
  expect(rules(".active-task-panel > .active-task-schedule")).not.toMatch(/border-left|padding-left/);
  expect(rules(".active-task-panel .task-deadline-metadata dd")).toContain("margin-top: 0.1rem");
  expect(rules(".active-task-progress .task-progress-track")).toContain("margin-top: 0.15rem");
  expect(rules(".active-task-progress .mt-1")).toContain("margin-top: 0.15rem");
  expect(rules(".active-task-actions")).toContain("margin-top: 0.15rem");
  expect(rules(".productivity-shell > .active-task-panel")).not.toMatch(/(?:max-)?height\s*:|overflow(?:-x|-y)?\s*:/);
});

test("Active Task uses the existing concise due date while preserving full date/time and schedule meaning", () => {
  const store = productivity(); store.tasks[0] = { ...store.tasks[0], dueDate: "2026-09-30", dueTime: "23:59" };
  const app = hub(store); const panel = app.r.root.findByProps({ className: "active-task-panel" });
  const due = panel.findByProps({ className: "task-deadline-metadata" }).findAllByType("dd")[0];
  expect(words(due)).toBe("09/30/2026 at 11:59 PM");
  expect(due.props.title).toBe("September 30, 2026 at 11:59 PM");
  const detailDue = rows(app.r)[0].findByProps({ className: "task-deadline-metadata" }).findAllByType("dd")[0];
  expect(words(detailDue)).toBe(due.props.title);
  expect(app.store()).toEqual(store);
});

test("task browser uses remaining desktop space and bounds only expanded content", () => {
  const css = readFileSync(new URL("../src/frontend/style.css", import.meta.url), "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rules(".main-layout")).toContain("grid-template-rows: auto minmax(0, 1fr)");
  expect(rules(".main-layout")).toContain('grid-template-areas: "active browser" "working browser"');
  expect(css).toContain('@media (min-width: 960px) and (min-height: 700px)');
  expect(rules(".main-screen.main-screen")).toContain("height: 100dvh");
  expect(rules(".main-screen.main-screen")).toContain("max-width: none");
  expect(rules(".main-screen.main-screen")).not.toMatch(/overflow[^;]*hidden/);
  expect(rules(".productivity-shell > .active-task-panel")).not.toMatch(/max-height|overflow(?:-x|-y)?\s*:/);
  expect(rules(".context-column, .productivity-shell")).toContain("display: contents");
  expect(rules(".task-browser > .school-youtube-access")).toContain("flex: none");
  expect(rules(".workspace-content")).toContain("calc(100dvh - 10rem)");
  expect(rules(".workspace-content")).toContain("flex: 1 1 0");
  expect(rules(".task-list-window")).not.toContain("max-height: 30rem");
  expect(rules(".task-list-window")).toContain("overflow-y: auto");
  expect(rules(".task-detail-content")).toContain("max-height: clamp(7rem, 22dvh, 11rem)");
  expect(rules(".task-detail-content")).toContain("overflow-y: auto");
  expect(rules(".task-detail-content")).toContain("overscroll-behavior: contain");
  expect(rules(".task-list-window .task-row")).toContain("padding: 0.25rem 0.4rem");
  expect(rules(".tasks-toolbar")).not.toMatch(/max-height|overflow(?:-x|-y)?\s*:/);
  expect(rules(".task-browser-popover")).toContain("position: absolute");
  expect(rules(".task-create-panel")).toContain("position: absolute");
  expect(rules(".task-list-window .task-row + .task-row")).toContain("margin-top: 0.25rem");
  expect(rules(".task-focus-summary")).toContain("min-width: 0");
  expect(rules(".task-due-summary")).toContain("flex: none");
});
test("left dashboard rail tightens actual card headings and control spacing without panel scrolling", () => {
  const css = readFileSync("src/frontend/style.css", "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rules(".working-column .ratio-card > .text-lg")).toContain("margin: 0");
  expect(rules(".working-column .ratio-card > .text-lg")).toContain("line-height: 1.25");
  expect(rules(".working-column .ratio-card p")).toContain("margin-top: 0.15rem");
  expect(rules(".working-column .timer-actions > .space-y-3 > * + *")).toContain("margin-top: 0.35rem");
  expect(rules(".working-column .headline-stats-card .text-lg")).toContain("line-height: 1.25");
  expect(rules(".working-column .headline-stats-card .text-2xl")).toContain("line-height: 1.25");
  for (const selector of [".working-column", ".working-column .timer-card", ".working-column .ratio-card", ".working-column .headline-stats-card", ".task-browser > .productivity-nav", ".task-browser > .school-youtube-access"]) {
    expect(rules(selector)).not.toMatch(/overflow(?:-x|-y)?\s*:|(?:max-)?height\s*:(?!\s*0\b)/);
  }
});

test("desktop shell keeps allocated heights and removes bottom action space without overflow masking", () => {
  const css = readFileSync("src/frontend/style.css", "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rules("body:has(.main-screen), #root:has(.main-screen)")).toContain("height: 100dvh");
  expect(rules("body:has(.main-screen), #root:has(.main-screen)")).toContain("min-height: 0");
  expect(rules("body:has(.main-screen), #root:has(.main-screen)")).toContain("margin: 0");
  expect(rules(".main-screen.main-screen")).toContain("min-height: 0");
  expect(rules(".workspace-content")).toContain("height: auto");
  expect(rules(".working-column .break-wallet")).toContain("gap: 0.2rem");
  expect(rules(".wallet-clear-button")).toContain("color: #991b1b");
  expect(rules(".session-stats-actions")).toContain("display: flex");
  expect(css).not.toContain(".rail-actions");
  for (const selector of ["body:has(.main-screen), #root:has(.main-screen)", ".main-screen.main-screen", ".working-column .break-wallet", ".session-stats-actions"]) expect(rules(selector)).not.toMatch(/overflow(?:-x|-y)?\s*:/);
});

test("batch-owned UI/diagnostics reject all resolved Latin strings and translation TODOs", () => {
  const paths = ["src/frontend/index.tsx", "src/frontend/components/ManualAccounting.tsx", "src/frontend/components/ProductivityHub.tsx", "src/frontend/components/ExpectedEffortSelector.tsx", "src/frontend/utils/task-effort.ts", "src/frontend/utils/timer-sounds.ts", "src/frontend/components/WalletResetHelp.tsx", "src/frontend/components/TaskBrowserControls.tsx"];
  const code = paths.map(path => readFileSync(path, "utf8")).join("\n");
  for (const latin of ["Crumena diebus Saturni et Solis tantum restitui potest.", "Corrige tempus sessionis", "Tempus recentissimum huius sessionis tantum subtrahetur. Ratio originalis servatur.", "Tempus corrigendum", "Duratio correctionis", "Subtrahe", "Elige durationem positivam quae tempus corrigibile non excedit.", "Correctio temporis sessionis", "crumena", "Omnia opera agenda perfecta sunt.", "Omnis labor", "Sonus temporis non praesto est."]) expect(code).not.toContain(latin);
  expect(code).not.toMatch(/TODO: human review of new Latin|TODO: human review of the Latin effort-filter/);
  expect(code).toContain("Manual Break Wallet reset is available on Saturday and Sunday.");
  expect(code).toContain("All actionable tasks completed.");
  expect(code).toContain("Trivial — almost no effort");
});
test("25 compact tasks use one accessible expansion while preserving selection", async () => {
  const store = productivity(); store.tasks = Array.from({ length: 25 }, (_, i) => ({ ...store.tasks[0], id: `task-${i + 1}`, title: `Task ${i + 1}` }));
  const app = hub(store); expect(rows(app.r)).toHaveLength(25);
  expect(rows(app.r).filter(row => row.findByType("details").props.open)).toHaveLength(0);
  for (const index of [0, 1]) await act(async () => rows(app.r)[index].findByType("summary").props.onClick({ preventDefault: vi.fn() }));
  expect(rows(app.r).filter(row => row.findByType("details").props.open)).toHaveLength(1);
  expect(rows(app.r)[1].findByType("summary").props["aria-expanded"]).toBe(true);
  expect(rows(app.r)[0].props.className).toContain("task-active");
  expect(app.r.root.findByProps({ "aria-label": "Task list" }).props.tabIndex).toBe(0);
});
test("row estimate edits preserve actual Work and preview hours rather than raw minutes", async () => {
  const app = hub(); const row = rows(app.r)[0];
  await act(async () => row.findByType("summary").props.onClick({ preventDefault: vi.fn() }));
  await act(async () => row.findAllByType("button").find(n => n.props.children === "Edit estimate")!.props.onClick());
  const editor = row.findByProps({ className: "task-estimate-editor" });
  await act(async () => editor.findByType("input").props.onInput({ target: { value: "6 h 30 m" } }));
  await act(async () => editor.findAllByType("button").find(n => n.props.children === "Save estimate")!.props.onClick());
  expect(app.store().tasks[0]).toMatchObject({ estimateMinutes: 390, actualFocusMinutes: 7 });
  expect(text(app.r)).toContain("6 h 30 min");
});
test("completion feedback and actionable acknowledgment occur only on completion", async () => {
  const store = productivity(); store.tasks[0] = { ...store.tasks[0], estimateMinutes: 360, actualFocusMinutes: 318 };
  store.tasks.push({ ...store.tasks[0], id: "future", dueDate: "2026-10-03", title: "Future" });
  const app = hub(store); expect(text(app.r)).not.toContain("All actionable tasks completed.");
  await act(async () => rows(app.r).find(row => words(row).includes("Opus"))!.findAllByType("button").find(button => button.props.children === "Complete")!.props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() }));
  expect(text(app.r)).toContain("Finished 42 min under estimate"); expect(text(app.r)).toContain("Estimated:");
  expect(app.r.root.findAllByType(Notification)).toHaveLength(1);
  expect(app.messages).toHaveLength(1);
  await advance(0.1);
  expect(app.r.root.findAllByType(Notification)).toHaveLength(1);
  expect(app.messages).toHaveLength(1);
  act(() => app.r.unmount()); const reload = hub(app.store());
  expect(reload.messages).toHaveLength(0);
  expect(reload.r.root.findAllByType(Notification)).toHaveLength(0);
});


test("rapid corrections use the latest ledger and cannot overwrite an earlier subtraction", async () => {
  saveProductivity(productivity()); const r = await mount(); await action(r, "onStartWork"); await advance(12);
  await openCorrection(r);
  await act(async () => r.root.findByType("form").props.onSubmit({ preventDefault: vi.fn() }));
  const correct = button(r, "Confirm").props.onClick;
  await act(async () => { correct(); correct(); });
  expect(display(r).state.totalWorkTime).toBe(2);
  expect(loadProductivity().sessionCorrections).toHaveLength(2);
  expect(actualFocusMinutes(loadProductivity(), TASK_ID)).toBe(9);
  expect(buildAnalyticsSummary(loadProductivity(), null).focus.totalMinutes).toBe(2);
});

test("Break correction through the app restores consumption and preserves the remaining deadline", async () => {
  saveProductivity(productivity()); await saveState(timer({ savedBreakMinutes: 10 }));
  const r = await mount(); await action(r, "onStartWork"); await action(r, "onTakeBreak"); await advance(4);
  await openCorrection(r);
  await click(r, "Subtract Break");
  const correction = r.root.findByType("form");
  await act(async () => correction.findByProps({ "aria-label": "Duration" }).props.onChange({ target: { value: "2m" } }));
  await act(async () => r.root.findByType("form").props.onSubmit({ preventDefault: vi.fn() })); await click(r, "Confirm");
  expect(display(r).state.totalBreakTime).toBe(2);
  expect(display(r).currentSessionTime).toBe(2 * 60);
  expect(display(r).savedBreakMinutes).toBe(8);
  expect(buildAnalyticsSummary(loadProductivity(), null).tracked.breakMinutes).toBe(2);
  await advance(8);
  expect(display(r).state).toMatchObject({ mode: "tracking_paused", totalBreakTime: 10, savedBreakMinutes: 0 });
  expect(buildAnalyticsSummary(loadProductivity(), null).tracked.breakMinutes).toBe(10);
  expect(cues("wallet-empty")).toHaveLength(1);
});

test("late Resume caps recorded Break history before a delayed expiry effect", async () => {
  await saveState(timer({ savedBreakMinutes: 1 })); const r = await mount();
  await action(r, "onStartWork"); await action(r, "onTakeBreak");
  vi.setSystemTime(T0 + 3 * MINUTE); await action(r, "onResumeWork");
  expect(display(r).state.totalBreakTime).toBe(1);
  expect(display(r).savedBreakMinutes).toBe(0);
  expect(buildAnalyticsSummary(loadProductivity(), null).tracked.breakMinutes).toBe(1);
  expect(cues("wallet-empty")).toHaveLength(1);
  expect(loadProductivity().timelineEvents.filter(event => event.type === "wallet_empty")).toHaveLength(1);
});


test("tags remain editable on a corrected task-history interval", async () => {
  const state = timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, sessionId: "tagged" });
  const result = correctSession(recordBehaviorBoundary(productivity(), state, "start", T0), state, "work", 5, T0 + 10 * MINUTE);
  vi.setSystemTime(T0 + 10 * MINUTE); const app = hub(result.store);
  await click(app.r, "Task history");
  await act(async () => app.r.root.findByProps({ "aria-label": "Interval tags" }).props.onChange({ target: { value: "reviewed" } }));
  expect(app.store().segments[0].tags).toEqual(["reviewed"]);
  expect(actualFocusMinutes(app.store(), TASK_ID)).toBe(12);
  expect(app.store().sessionCorrections).toEqual(result.store.sessionCorrections);
});


test("fractional effective wallet exhaustion cannot emit a floating-point debt event", async () => {
  const store = applyManualCommand(productivity(), { action: "add", id: "fraction", entryId: "fraction", data: { kind: "work", date: "2026-10-01", minutes: 0.6, ratio: 3, taskId: null, taskTitle: null, note: "" } }, T0, 0.1);
  saveProductivity(store); await saveState(timer({ savedBreakMinutes: 0.1 }));
  const r = await mount(); await action(r, "onStartWork"); await action(r, "onTakeBreak"); await advance(0.4);
  expect(display(r).state.mode).toBe("tracking_paused");
  expect(display(r).savedBreakMinutes).toBe(0);
  expect(loadProductivity().timelineEvents.filter(event => event.type === "debt_began")).toHaveLength(0);
  expect(cues("wallet-empty")).toHaveLength(1);
});

test("subtraction shares the Adjust Time form and disables ineligible current-session drafts", async () => {
  const r = await mount(); await click(r, "Adjust Time");
  await click(r, "Subtract Work");
  const overlay = r.root.findByProps({ role: "dialog", "aria-modal": true });
  expect(overlay.findAllByType("form")).toHaveLength(1);
  expect(button(r, "Preview").props.disabled).toBe(true);
  expect(overlay.findAllByProps({ "aria-label": "Date" })).toHaveLength(0);
  expect(overlay.findAllByProps({ "aria-label": "Correction duration" })).toHaveLength(0);
  expect(text(r)).not.toContain("Manual entries"); expect(text(r)).not.toContain("Remove tracked time");
  await click(r, "Add Work");
  expect(overlay.findAllByType("form")).toHaveLength(1);
  expect(overlay.findByProps({ "aria-label": "Date" })).toBeTruthy();
});

test("wallet restriction uses described hover/focus tooltip without a dashboard sentence", async () => {
  const r = await mount();
  const help = r.root.findByProps({ "aria-label": "About manual Break Wallet reset" });
  const wallet = r.root.find(node => node.type === "div" && node.props.className?.split(" ").includes("break-wallet"));
  expect(wallet.findByProps({ "aria-label": "About manual Break Wallet reset" })).toBe(help);
  const tooltip = r.root.findByProps({ role: "tooltip" });
  expect(help.props["aria-describedby"]).toBe(tooltip.props.id);
  expect(words(tooltip)).toBe("Manual Break Wallet reset is available on Saturday and Sunday.");
  expect(text(r)).not.toContain("Break Wallet can only be cleared");
  const css = readFileSync("src/frontend/style.css", "utf8");
  expect(css).toContain('.wallet-reset-help:hover > [role="tooltip"]');
  expect(css).toContain('.wallet-reset-help:focus-within > [role="tooltip"]');
});


test("unified Adjust Time exposes five selected actions through one contextual form", async () => {
  const r = await mount(); await action(r, "onStartWork"); await advance(12); await click(r, "Adjust Time");
  const actions = ["Add Work", "Subtract Work", "Add Break", "Subtract Break", "Adjust Break Wallet"];
  for (const label of actions) {
    await click(r, label);
    const panel = r.root.findByProps({ className: "manual-accounting-panel" });
    const selected = panel.findAllByType("button").filter(node => node.props["aria-pressed"] === true);
    expect(selected.map(node => node.props.children)).toEqual([label]);
    expect(panel.findAllByType("form")).toHaveLength(1);
    expect(panel.findAllByProps({ "aria-label": "Duration" })).toHaveLength(1);
    expect(panel.findAllByProps({ "aria-label": "Note" })).toHaveLength(1);
    expect(panel.findAllByProps({ "aria-label": "Date" })).toHaveLength(label.startsWith("Subtract") ? 0 : 1);
    expect(panel.findAllByProps({ "aria-label": "Task" })).toHaveLength(label === "Add Work" ? 1 : 0);
    expect(panel.findAllByProps({ "aria-label": "Work:Break ratio" })).toHaveLength(label === "Add Work" ? 1 : 0);
    expect(panel.findAllByProps({ "aria-label": "Wallet action" })).toHaveLength(label === "Adjust Break Wallet" ? 1 : 0);
    expect(words(panel)).not.toContain("Remove tracked time"); expect(words(panel)).not.toContain("Manual entries");
  }
});

test("subtraction preview preserves data until confirmation and unified history retains notes after reload", async () => {
  const store = applyManualCommand(productivity(), { action: "add", id: "addition", entryId: "added-work", data: { kind: "work", minutes: 3, ratio: 3, taskId: TASK_ID, taskTitle: "Opus", date: "2026-10-01", note: "Added note" } }, T0, 0);
  saveProductivity(store); const r = await mount(); await action(r, "onStartWork"); await advance(12);
  await click(r, "Adjust Time"); await click(r, "Subtract Work");
  await act(async () => r.root.findByProps({ "aria-label": "Duration" }).props.onChange({ target: { value: "5m" } }));
  await act(async () => r.root.findByProps({ "aria-label": "Note" }).props.onChange({ target: { value: "Correction note" } }));
  const before = loadProductivity(); await act(async () => r.root.findByType("form").props.onSubmit({ preventDefault: vi.fn() }));
  expect(loadProductivity()).toEqual(before);
  expect(text(r)).toContain("Remove 5m of Work from the current session and reverse the associated break credit.");
  await click(r, "Confirm");
  expect(display(r).state.totalWorkTime).toBe(7);
  expect(loadProductivity().sessionCorrections?.at(-1)?.note).toBe("Correction note");
  act(() => r.unmount()); const restored = await mount(); await click(restored, "Adjust Time");
  const history = restored.root.findByProps({ className: "adjust-time-history" });
  expect(words(history)).toContain("Added Work"); expect(words(history)).toContain("Subtracted Work");
  expect(words(history)).toContain("Added note"); expect(words(history)).toContain("Correction note");
});


test.each(["Work", "Break"])("Subtract %s rejects excess duration and a preview expires safely when the session ends", async kind => {
  const r = await mount(); await action(r, "onStartWork"); await advance(12);
  await ({ Work: async () => {}, Break: async () => { await action(r, "onTakeBreak"); await advance(2); } }[kind as "Work" | "Break"])();
  await click(r, "Adjust Time"); await click(r, `Subtract ${kind}`);
  await act(async () => r.root.findByProps({ "aria-label": "Duration" }).props.onChange({ target: { value: "99m" } }));
  expect(button(r, "Preview").props.disabled).toBe(true);
  expect(loadProductivity().sessionCorrections ?? []).toHaveLength(0);
  await act(async () => r.root.findByProps({ "aria-label": "Duration" }).props.onChange({ target: { value: "1m" } }));
  await act(async () => r.root.findByType("form").props.onSubmit({ preventDefault: vi.fn() }));
  expect(text(r)).toContain(kind === "Work" ? "reverse the associated break credit" : "restore 1m to the Break Wallet");
  await action(r, "onOffDuty");
  expect(button(r, "Confirm").props.disabled).toBe(true);
  expect(text(r)).toContain("This correction is no longer available in the current session.");
  expect(loadProductivity().sessionCorrections ?? []).toHaveLength(0);
});


test("idle dashboard spans the freed Active Task row with a flexible timer and compact lower cards", async () => {
  saveProductivity(productivity({ activeTaskId: null }));
  const r = await mount();
  const layout = () => r.root.findByProps({ className: "main-layout" });
  expect(layout().props["data-active-task"]).toBe(false);
  expect(r.root.findAllByProps({ className: "active-task-panel" })).toHaveLength(0);
  expect(r.root.findAll(n => typeof n.type === "string" && n.props.className?.split(" ").includes("timer-card"))).toHaveLength(1);
  await act(async () => rows(r)[0].findByProps({ "aria-label": "Select Opus" }).props.onClick());
  expect(layout().props["data-active-task"]).toBe(true);
  expect(r.root.findAllByProps({ className: "active-task-panel" })).toHaveLength(1);
  const css = readFileSync("src/frontend/style.css", "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rules('.main-layout[data-active-task="false"] .working-column')).toContain("grid-row: 1 / -1");
  expect(rules('.main-layout[data-active-task="false"] .working-column')).toContain("align-self: stretch");
  expect(rules('.main-layout[data-active-task="false"] .timer-card')).toContain("flex: 1 1 0");
  expect(rules('.main-layout[data-active-task="false"] .timer-card')).toContain("grid-template-rows: minmax(0, 1fr) auto");
  expect(rules('.main-layout[data-active-task="false"] .timer-readout')).toContain("align-items: center");
  expect(rules('.main-layout[data-active-task="false"] .timer-value')).toContain("26cqw");
  for (const selector of ['.main-layout[data-active-task="false"] .working-column', '.main-layout[data-active-task="false"] .timer-card']) expect(rules(selector)).not.toMatch(/overflow(?:-x|-y)?\s*:|padding\s*:|(?:min-)?height\s*:(?!\s*0\b)/);
  expect(rules(".main-screen.main-screen")).toContain("height: 100dvh");
  expect(rules(".main-layout")).toContain('grid-template-areas: "active browser" "working browser"');
});

test("last actionable completion uses the top toast once, preserves statistics, expires and never replays", async () => {
  const store = productivity();
  store.tasks.push({ ...store.tasks[0], id: "second", title: "Second" });
  saveProductivity(store);
  const r = await mount();
  await action(r, "onStartWork"); await advance(2);
  const finish = async (title: string) => act(async () => rows(r).find(row => words(row).includes(title))!.findAllByType("button").find(b => b.props.children === "Complete")!.props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() }));
  await finish("Second");
  expect(text(r)).not.toContain("All actionable tasks completed.");
  const balance = display(r).savedBreakMinutes;
  await finish("Opus");
  const toast = r.root.findByType(Notification);
  expect(toast.props.type).toBe("success");
  expect(toast.props.message).toContain("Tasks completed: 2");
  expect(toast.props.message).toContain("2 min focused Work");
  expect(r.root.findByProps({ className: "notification-lane" }).findByType(Notification)).toBe(toast);
  expect(r.root.findByProps({ className: "task-browser" }).findAllByType(Notification)).toHaveLength(0);
  expect(r.root.findAllByProps({ className: "all-tasks-finished" })).toHaveLength(0);
  expect(display(r).savedBreakMinutes).toBe(balance);
  expect(loadProductivity().tasks.every(task => task.status === "completed")).toBe(true);
  expect(loadProductivity().timelineEvents.filter(event => event.type === "task_completed")).toHaveLength(2);
  await advance(0.01); expect(r.root.findByType(Notification).props.message).toBe(toast.props.message);
  await act(async () => vi.advanceTimersByTimeAsync(3400)); expect(r.root.findAllByType(Notification)).toHaveLength(0);
  await advance(0.1); expect(text(r)).not.toContain("All actionable tasks completed.");
  act(() => r.unmount()); const restored = await mount();
  expect(text(restored)).not.toContain("All actionable tasks completed.");
  expect(rows(restored)).toHaveLength(0);
});

test("filters and restored completed states cannot announce actionable completion", async () => {
  const app = hub();
  const { TaskBrowserControls } = await import("../src/frontend/components/TaskBrowserControls.tsx");
  const controls = app.r.root.findByType(TaskBrowserControls);
  act(() => controls.props.onChange({ ...controls.props.preferences, filters: { ...controls.props.preferences.filters, categories: ["School"] } }));
  expect(rows(app.r)).toHaveLength(0);
  expect(app.r.root.findAllByType(Notification)).toHaveLength(0);
  await advance(0.1);
  expect(app.r.root.findAllByType(Notification)).toHaveLength(0);
  act(() => app.r.unmount());
  const restored = hub(productivity({ activeTaskId: null, tasks: [{ ...productivity().tasks[0], status: "completed", completedAt: new Date(T0).toISOString() }] }));
  expect(restored.r.root.findAllByType(Notification)).toHaveLength(0);
  expect(text(restored.r)).not.toContain("All actionable tasks completed.");
});


test("completion toast supports existing manual dismissal and future-only completion cannot trigger it", async () => {
  const store = productivity(); store.tasks.push({ ...store.tasks[0], id: "future", title: "Future", dueDate: "2026-10-03" });
  const app = hub(store);
  await act(async () => rows(app.r).find(row => words(row).includes("Opus"))!.findAllByType("button").find(b => b.props.children === "Complete")!.props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() }));
  expect(app.messages).toHaveLength(1);
  expect(app.messages[0]).toContain("Tasks completed: 1");
  await act(async () => app.r.root.findByProps({ role: "alert" }).props.onKeyDown({ key: "Enter", preventDefault: vi.fn() }));
  await act(async () => vi.advanceTimersByTimeAsync(301));
  expect(app.r.root.findAllByType(Notification)).toHaveLength(0);
  await act(async () => rows(app.r)[0].findAllByType("button").find(b => b.props.children === "Complete")!.props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() }));
  expect(app.messages).toHaveLength(1);
  expect(app.r.root.findAllByType(Notification)).toHaveLength(0);
  expect(app.store().tasks.every(task => task.status === "completed")).toBe(true);
});


test("compact open row exposes one Complete beside status and Edit without an expanded duplicate", () => {
  const app = hub(); const row = rows(app.r)[0]; const summary = row.findByType("summary");
  const complete = summary.findByProps({ className: "task-complete" });
  expect(complete.type).toBe("button"); expect(complete.props.children).toBe("Complete");
  expect(complete.props.disabled).toBe(false);
  expect(row.findByType("details").props.open).toBe(false);
  expect(words(summary.findByProps({ className: "task-row-heading" }))).toContain("Edit");
  expect(summary.findAllByProps({ className: "task-schedule-badge" })).toHaveLength(1);
  expect(row.findByProps({ className: "task-detail-content" }).findAllByType("button").filter(b => b.props.children === "Complete")).toHaveLength(0);
  expect(row.findAllByType("button").filter(b => b.props.children === "Complete")).toHaveLength(1);
  const css = readFileSync("src/frontend/style.css", "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rules(".task-complete")).toContain("flex: none");
  expect(rules(".task-complete")).toContain("padding: 0 0.3rem");
  expect(rules(".task-list-window .task-row")).toContain("padding: 0.25rem 0.4rem");
  expect(rules(".thirdtimer-dark .task-complete")).toContain("background:");
});

test("compact Complete isolates the click and completes the correct non-active task without expanding or selecting", async () => {
  const store = productivity(); store.tasks.push({ ...store.tasks[0], id: "second", title: "Second" });
  const app = hub(store); const row = rows(app.r).find(row => words(row).includes("Second"))!;
  const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
  await act(async () => row.findByType("summary").findByProps({ className: "task-complete" }).props.onClick(event));
  expect(event.preventDefault).toHaveBeenCalledTimes(1); expect(event.stopPropagation).toHaveBeenCalledTimes(1);
  expect(app.store().activeTaskId).toBe(TASK_ID);
  expect(app.store().tasks.find(t => t.id === "second")!.status).toBe("completed");
  expect(app.store().tasks.find(t => t.id === TASK_ID)!.status).toBe("open");
  expect(rows(app.r).every(row => row.findByType("details").props.open === false)).toBe(true);
  expect(app.messages).toHaveLength(0);
  expect(loadProductivity().tasks.find(t => t.id === "second")!.status).toBe("completed");
});

test.each([[10, "3 min under estimate"], [4, "3 min over estimate"], [7, "exactly on estimate"]])("compact completion keeps estimate %s feedback: %s", async (estimateMinutes, feedback) => {
  const store = productivity(); store.tasks[0].estimateMinutes = estimateMinutes;
  const app = hub(store);
  await act(async () => rows(app.r)[0].findByType("summary").findByProps({ className: "task-complete" }).props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() }));
  expect(text(app.r)).toContain(feedback);
  expect(app.store().tasks[0].actualFocusMinutes).toBe(7);
  expect(app.messages).toHaveLength(1);
});

test("rapid compact activation disables the control and commits one completion and one final notification", async () => {
  const app = hub(); const control = rows(app.r)[0].findByType("summary").findByProps({ className: "task-complete" });
  const finish = control.props.onClick;
  const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
  await act(async () => { finish(event); finish(event); });
  await act(async () => finish(event));
  expect(app.store().timelineEvents.filter(e => e.type === "task_completed")).toHaveLength(1);
  expect(app.messages).toHaveLength(1);
  expect(app.store().activeTaskId).toBeNull();
  expect(app.store().tasks[0].status).toBe("completed");
  expect(loadProductivity().timelineEvents.filter(e => e.type === "task_completed")).toHaveLength(1);
});

test("completed compact rows have no Complete; existing Reopen remounts a usable completion control", async () => {
  const store = productivity(); store.tasks[0].status = "completed"; store.tasks[0].completedAt = new Date(T0).toISOString(); store.activeTaskId = null;
  const app = hub(store);
  const { TaskBrowserControls } = await import("../src/frontend/components/TaskBrowserControls.tsx");
  const controls = app.r.root.findByType(TaskBrowserControls);
  act(() => controls.props.onChange({ ...controls.props.preferences, filters: { ...controls.props.preferences.filters, completion: ["completed"] } }));
  const row = rows(app.r)[0];
  expect(row.findByType("summary").findAllByProps({ className: "task-complete" })).toHaveLength(0);
  expect(row.findAllByType("button").filter(b => b.props.children === "Complete")).toHaveLength(0);
  const reopen = row.findByProps({ className: "task-detail-content" }).findAllByType("button").find(b => b.props.children === "Reopen")!;
  await act(async () => reopen.props.onClick());
  const latest = app.r.root.findByType(TaskBrowserControls);
  act(() => latest.props.onChange({ ...latest.props.preferences, filters: { ...latest.props.preferences.filters, completion: ["open"] } }));
  await act(async () => rows(app.r)[0].findByType("summary").findByProps({ className: "task-complete" }).props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() }));
  expect(app.store().tasks[0].status).toBe("completed"); expect(app.messages).toHaveLength(1);
});


test("compact Complete stays disabled while a store commit is pending and dispatches it once", async () => {
  const initial = productivity();
  const writes: Array<React.SetStateAction<typeof initial>> = [];
  let flush!: () => void;
  function Harness() {
    const [store, set] = React.useState(initial);
    flush = () => writes.forEach(write => set(write));
    return <ProductivityHub store={store} setStore={write => writes.push(write)} timerState={timer()} breakBalance={0} />;
  }
  let r!: ReactTestRenderer; act(() => { r = create(<Harness />); }); renderers.push(r);
  const control = () => rows(r)[0].findByType("summary").findByProps({ className: "task-complete" });
  const finish = control().props.onClick;
  const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
  await act(async () => { finish(event); finish(event); });
  expect(control().props).toMatchObject({ disabled: true, "aria-busy": true });
  await act(async () => finish(event)); expect(writes).toHaveLength(1);
  await act(async () => flush()); expect(rows(r)).toHaveLength(0);
  expect(loadProductivity().timelineEvents.filter(e => e.type === "task_completed")).toHaveLength(1);
});
