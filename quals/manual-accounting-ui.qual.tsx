import React, { type ComponentProps } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { manualTotals, manualWalletOffset } from "../src/frontend/utils/manual-accounting.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { MINUTE, T0 as WEEKDAY_T0, productivity, timer, TASK_ID } from "./fixtures.ts";
// Reset accounting scenarios use an actual Saturday, without bypassing the calendar policy.
const T0 = WEEKDAY_T0 + 2 * 86400000;
beforeEach(() => vi.setSystemTime(T0));

const capture = vi.hoisted(() => ({ element: null as unknown }));
vi.mock("react-dom",()=>({createPortal:(element:React.ReactNode)=>element}));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { capture.element = element; } }) }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => false, invoke: vi.fn() }));
const renderers = new Set<ReactTestRenderer>();
beforeEach(async () => {
  vi.stubGlobal("window", { setTimeout: globalThis.setTimeout, location: { search: "", href: "http://dev.invalid/" } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", vi.fn()); vi.stubGlobal("removeEventListener", vi.fn());
  await saveState(timer()); saveProductivity(productivity());
});
afterEach(() => { act(() => { for (const app of renderers) app.unmount(); }); renderers.clear(); });
async function mount() {
  await import("../src/frontend/index.tsx");
  let app!: ReactTestRenderer; await act(async () => { app = create(capture.element as React.ReactElement); });
  renderers.add(app); return app;
}
const text = (app: ReactTestRenderer) => app.root.findAll(node => typeof node.type === "string").flatMap(node => node.children.filter(child => typeof child === "string")).join(" ");
const button = (app: ReactTestRenderer, label: string) => app.root.findAllByType("button").find(node => node.props.children === label || node.props["aria-label"] === label)!;
const click = async (app: ReactTestRenderer, label: string) => { await act(async () => { button(app, label).props.onClick(); }); };
const field = async (app: ReactTestRenderer, label: string, value: string) => { await act(async () => { app.root.findByProps({ "aria-label": label }).props.onChange({ target: { value } }); }); };
const preview = async (app: ReactTestRenderer) => { await act(async () => { app.root.findByProps({ "aria-label": "Adjust Time entry" }).props.onSubmit({ preventDefault: vi.fn() }); }); };
const display = (app: ReactTestRenderer) => app.root.findByType(TimerDisplay).props as ComponentProps<typeof TimerDisplay>;
async function addWork(app: ReactTestRenderer, duration = "90m") {
  await click(app, "Adjust Time"); await field(app, "Duration", duration); await preview(app); await click(app, "Confirm");
}

test("forgotten unpause correction changes 25m Work plus 25m Pause into 50m Work and resumes from that baseline",async()=>{
 const zero=productivity();zero.tasks[0].actualFocusMinutes=0;saveProductivity(zero);const app=await mount();await click(app,"Start Session");
 await act(async()=>vi.advanceTimersByTime(25*MINUTE));await click(app,"Pause Tracking");await act(async()=>vi.advanceTimersByTime(25*MINUTE));
 await addWork(app,"25m");expect(display(app).state.totalWorkTime).toBe(50);expect(display(app).state.mode).toBe("tracking_paused");
 expect(text(app).replace(/\s+/g," ")).not.toContain("Elapsed Unavailable");expect(text(app).replace(/\s+/g," ")).toContain("Elapsed 50 min");
 await click(app,"Resume Work");for(let i=0;i<30;i++)await act(async()=>vi.advanceTimersByTime(10000));
 expect(display(app).state.totalWorkTime+(Date.now()-display(app).state.workStartTime!)/MINUTE).toBe(55);
 expect(display(app).currentSessionTime).toBe(55*60);
 expect(text(app).replace(/\s+/g," ")).toContain("Elapsed 55 min");
});

test("one compact home defaults to today's date, current task and ratio; preview then rapid confirmation applies once", async () => {
  const app = await mount();
  expect(app.root.findAllByType("button").filter(node => node.props.children === "Adjust Time")).toHaveLength(1);
  expect(text(app)).not.toContain("Add Work");
  await click(app, "Adjust Time");
  expect(app.root.findByProps({ "aria-label": "Date" }).props.value).toBe("2026-10-03");
  expect(app.root.findByProps({ "aria-label": "Task" }).props.value).toBe(TASK_ID);
  expect(app.root.findByProps({ "aria-label": "Work:Break ratio" }).props.value).toBe("3");
  await field(app, "Duration", "1h 30m"); await preview(app);
  expect(manualTotals(loadProductivity()).focusMinutes).toBe(0);
  for (const phrase of ["Work added:", "Break earned:", "Opus", "3:1", "1h 30m", "30m"]) expect(text(app)).toContain(phrase);
  const confirm = button(app, "Confirm").props.onClick;
  await act(async () => { confirm(); confirm(); confirm(); });
  expect(loadProductivity().manualEntries).toHaveLength(1);
  expect(display(app).savedBreakMinutes).toBe(30);
  expect(display(app).state.totalWorkTime).toBe(0);
  await click(app, "Dashboard"); expect(text(app)).toContain("1 h 30 min / 2 h");
  await click(app, "Analytics"); expect(text(app)).toContain("1 h 30 min");
});

test("a rejected accounting write leaves Confirm retryable and the visible baseline unchanged until success",async()=>{
 const app=await mount();await click(app,"Start Session");await click(app,"Adjust Time");await field(app,"Duration","25m");await preview(app);
 const set=localStorage.setItem.bind(localStorage);let fail=true;
 vi.spyOn(localStorage,"setItem").mockImplementation((key,value)=>{if(key==="jeqqi.accountingTransaction"&&fail){fail=false;throw new Error("Storage write rejected");}set(key,value);});
 await click(app,"Confirm");expect(text(app)).toContain("Storage write rejected");expect(display(app).state.totalWorkTime).toBe(0);
 await click(app,"Confirm");expect(display(app).state.totalWorkTime).toBe(25);expect(loadProductivity().manualEntries).toHaveLength(1);
 expect(app.root.findAllByProps({"aria-label":"Manual accounting preview"})).toHaveLength(0);
});

test.each(["45m", "90m", "1h", "1h 30m", "2h 15m"])("Work form accepts existing duration syntax %s", async duration => {
  const app = await mount(); await addWork(app, duration);
  expect(loadProductivity().manualEntries).toHaveLength(1);
});

test("no active task defaults to No task; invalid input stays visible with no writes", async () => {
  saveProductivity(productivity({ activeTaskId: null })); const app = await mount(); await click(app, "Adjust Time");
  expect(app.root.findByProps({ "aria-label": "Task" }).props.value).toBe("");
  await field(app, "Duration", "nonsense"); await preview(app);
  expect(app.root.findAllByProps({ role: "alert" })).toHaveLength(1);
  expect(loadProductivity().manualEntries ?? []).toEqual([]);
  await field(app, "Duration", "60m"); await field(app, "Work:Break ratio", "0"); await preview(app);
  expect(loadProductivity().manualEntries ?? []).toEqual([]);
  await field(app, "Work:Break ratio", "2"); await preview(app); await click(app, "Confirm");
  expect(loadProductivity().manualEntries?.[0]).toMatchObject({ taskId: null, ratio: 2 });
});

test("manual Break preview/history, edit and deletion update only their net amounts", async () => {
  const app = await mount(); await click(app, "Adjust Time"); await click(app, "Add Break");
  await field(app, "Duration", "45m"); await field(app, "Note", "missed lunch"); await preview(app);
  expect(text(app)).toContain("Manual Break"); expect(text(app)).toContain("-45m");
  await click(app, "Confirm"); expect(display(app).savedBreakMinutes).toBe(-45);
  await click(app, "Adjust Time"); await click(app, "Edit"); await field(app, "Duration", "30m"); await preview(app); await click(app, "Confirm");
  expect(display(app).savedBreakMinutes).toBe(-30);
  await click(app, "Adjust Time"); await click(app, "Delete");
  expect(manualTotals(loadProductivity()).breakMinutes).toBe(30);
  await click(app, "Confirm"); expect(display(app).savedBreakMinutes).toBe(0);
  expect(manualTotals(loadProductivity()).breakMinutes).toBe(0);
});

test.each([[40, "subtract", "15m", 25], [-20, "add", "10m", -10]] as const)("wallet adjustment from %i stays separate from activity", async (balance, operation, duration, result) => {
  await saveState(timer({ savedBreakMinutes: balance })); const app = await mount();
  await click(app, "Adjust Time"); await click(app, "Adjust Break Wallet");
  await field(app, "Wallet action", operation); await field(app, "Duration", duration); await preview(app); await click(app, "Confirm");
  expect(display(app).savedBreakMinutes).toBe(result);
  expect(manualTotals(loadProductivity())).toEqual({ focusMinutes: 0, breakMinutes: 0, earnedBreakMinutes: 0 });
  expect(loadProductivity().timelineEvents).toEqual([]);
});

test.each([[47, "discard", "available Break"], [-18, "clear", "Break debt"]] as const)("reset %i requires neutral explicit preview and resets actual wallet", async (balance, verb, noun) => {
  await saveState(timer({ savedBreakMinutes: balance })); const app = await mount();
  await click(app, "Adjust Time"); await click(app, "Adjust Break Wallet"); await field(app, "Wallet action", "reset"); await preview(app);
  expect(text(app)).toContain("Reset Break Wallet to 0?");
  expect(text(app)).toContain(verb); expect(text(app)).toContain(noun); expect(text(app)).toContain("Result: 0m");
  expect(display(app).savedBreakMinutes).toBe(balance);
  await click(app, "Confirm"); expect(display(app).savedBreakMinutes).toBe(0);
  expect(loadProductivity().manualEntries?.[0]).toMatchObject({ kind: "wallet_reset", balanceBefore: balance });
});

test("backdated Work/edit/deletion persists, survives restore and leaves later native activity intact", async () => {
  const app = await mount(); await click(app, "Adjust Time"); await field(app, "Duration", "90m");
  await field(app, "Date", "2026-09-30"); await field(app, "Note", "yesterday"); await preview(app); await click(app, "Confirm");
  await act(async () => display(app).onStartWork());
  vi.setSystemTime(T0 + 30 * MINUTE); await act(async () => display(app).onOffDuty());
  expect(display(app).state).toMatchObject({ totalWorkTime: 30, savedBreakMinutes: 10 });
  expect(display(app).savedBreakMinutes).toBe(40);
  await click(app, "Adjust Time"); await click(app, "Edit"); await field(app, "Duration", "60m"); await preview(app); await click(app, "Confirm");
  expect(display(app).savedBreakMinutes).toBe(30);
  const backup = createFullBackup(); act(() => app.unmount()); renderers.delete(app);
  localStorage.clear(); restoreFullBackup(JSON.stringify(backup)); const reloaded = await mount();
  expect(display(reloaded).savedBreakMinutes).toBe(30);
  await click(reloaded, "Adjust Time"); expect(text(reloaded)).toContain("yesterday"); expect(text(reloaded)).toContain("2026-09-30");
  await click(reloaded, "Delete"); await click(reloaded, "Confirm");
  expect(display(reloaded).savedBreakMinutes).toBe(10);
  expect(display(reloaded).state.totalWorkTime).toBe(30);
  expect(loadProductivity().tasks[0].actualFocusMinutes).toBe(37);
});

test("Reset Session clears the complete wallet while preserving manual historical Focus", async () => {
  const app = await mount(); await addWork(app);
  await act(async () => display(app).onStartWork());
  vi.setSystemTime(T0 + 30 * MINUTE); await act(async () => display(app).onOffDuty());
  expect(display(app).savedBreakMinutes).toBe(40);
  await click(app, "Clear Break Wallet"); await click(app, "Confirm");
  expect(display(app).savedBreakMinutes).toBe(0);
  expect(display(app).state.mode).toBe("off_duty");
  expect(manualTotals(loadProductivity()).focusMinutes).toBe(90);
  expect(manualWalletOffset(loadProductivity())).toBe(0);
  const backup = createFullBackup(); act(() => app.unmount()); renderers.delete(app);
  localStorage.clear(); restoreFullBackup(JSON.stringify(backup)); const reloaded = await mount();
  expect(display(reloaded).savedBreakMinutes).toBe(0);
});

test("wallet reset during live Work uses confirmation-time balance, including fractional manual credits", async () => {
  const app = await mount(); await addWork(app, "112m");
  await act(async () => display(app).onStartWork());
  vi.setSystemTime(T0 + 32001); await act(async () => { vi.advanceTimersByTime(1000); });
  await click(app, "Adjust Time"); await click(app, "Adjust Break Wallet"); await field(app, "Wallet action", "reset"); await preview(app);
  vi.setSystemTime(T0 + 64007); await act(async () => { vi.advanceTimersByTime(1000); });
  const before = display(app).savedBreakMinutes;
  await click(app, "Confirm");
  expect(loadProductivity().manualEntries?.at(-1)).toMatchObject({ kind: "wallet_reset", balanceBefore: before });
  expect(display(app).savedBreakMinutes).toBe(0);
  expect(display(app).state.mode).toBe("working");
  vi.setSystemTime(T0 + 124007); await act(async () => { vi.advanceTimersByTime(1000); });
  expect(display(app).savedBreakMinutes).toBeCloseTo(1 / 3, 10);
});

test("complete native lifecycle and future Behavior components match a control run after manual corrections", async () => {
  async function run(corrected: boolean) {
    vi.setSystemTime(T0); await saveState(timer({ savedBreakMinutes: corrected ? -10 : 0 })); saveProductivity(productivity());
    const app = await mount();
    if (corrected) {
      await addWork(app);
      await click(app, "Adjust Time"); await click(app, "Add Break"); await field(app, "Duration", "45m"); await preview(app); await click(app, "Confirm");
      await click(app, "Adjust Time"); await click(app, "Adjust Break Wallet"); await field(app, "Wallet action", "reset"); await preview(app); await click(app, "Confirm");
    }
    const sequence = ["onStartWork", "onTakeBreak", "onResumeWork", "onPause", "onResumePausedWork", "onOffDuty", "onResumeOffDuty", "onOffDuty"] as const;
    for (const [index, action] of sequence.entries()) {
      vi.setSystemTime(T0 + index * 30 * MINUTE - 1000);
      await act(async () => { vi.advanceTimersByTime(1000); });
      await act(async () => display(app)[action]());
    }
    const state = structuredClone(display(app).state); const store = loadProductivity();
    act(() => app.unmount()); renderers.delete(app);
    return { state, store };
  }
  const control = await run(false); localStorage.clear(); const corrected = await run(true);
  expect({ ...corrected.state, savedBreakMinutes: corrected.state.savedBreakMinutes + 10, sessionId: control.state.sessionId }).toEqual(control.state);
  expect(corrected.state.sessionId).toEqual(expect.any(String));
  expect(corrected.state).toMatchObject({ mode: "off_duty", totalWorkTime: 30, totalBreakTime: 0 });
  const clean = (events: typeof control.store.timelineEvents) => events.map(({ id: _id, ...event }) => ({ ...event, metadata: event.metadata?.sessionId ? { ...event.metadata, sessionId: "session" } : event.metadata }));
  expect(clean(corrected.store.timelineEvents).map(event => event.type)).toEqual(clean(control.store.timelineEvents).map(event => event.type));
  expect(corrected.store.behaviorDays?.at(-1)?.behaviorScore?.metrics.focusMinutes).toEqual(control.store.behaviorDays?.at(-1)?.behaviorScore?.metrics.focusMinutes);
  expect(corrected.store.checkInDates).toEqual(control.store.checkInDates);
  expect(corrected.store.tasks[0].actualFocusMinutes).toBe(control.store.tasks[0].actualFocusMinutes);
});

test("Resume Work notification uses wallet corrections confirmed while already on Break", async () => {
  const app = await mount();
  await act(async () => display(app).onStartWork());
  await addWork(app);
  await act(async () => display(app).onTakeBreak());
  expect(display(app).savedBreakMinutes).toBe(30);
  await act(async () => display(app).onResumeWork());
  expect(text(app)).toContain("30m break time saved for later");
  expect(display(app).state).toMatchObject({ mode: "working", savedBreakMinutes: 0, totalWorkTime: 90, totalBreakTime: 0 });
});

test.each(["Work / wallet reset", "Break / wallet reset", "Work / Reset Session", "Break / Reset Session"])("pre-boundary %s edit/delete previews and rendered wallet remain zero", async scenario => {
  const work = scenario.startsWith("Work"); const app = await mount();
  await click(app, "Adjust Time");
  if (!work) await click(app, "Add Break");
  await field(app, "Duration", work ? "90m" : "45m"); await preview(app); await click(app, "Confirm");
  if (scenario.endsWith("Reset Session")) {
    await act(async () => display(app).onStartWork());
    await act(async () => display(app).onOffDuty());
    await click(app, "Clear Break Wallet"); await click(app, "Confirm");
  } else {
    await click(app, "Adjust Time"); await click(app, "Adjust Break Wallet");
    await field(app, "Wallet action", "reset"); await preview(app); await click(app, "Confirm");
  }
  expect(display(app).savedBreakMinutes).toBe(0);
  await click(app, "Adjust Time");
  const editable = () => app.root.findAllByType("button").find(node => node.props.children === "Edit" && !node.props.disabled)!;
  await act(async () => editable().props.onClick());
  await field(app, "Duration", work ? "60m" : "30m"); await preview(app);
  expect(text(app).replace(/\s+/g, " ")).toContain("Wallet correction: 0m"); expect(text(app)).toContain("Result: 0m");
  await click(app, "Confirm"); expect(display(app).savedBreakMinutes).toBe(0);
  expect(manualTotals(loadProductivity())[work ? "focusMinutes" : "breakMinutes"]).toBe(work ? 60 : 30);
  await click(app, "Adjust Time");
  const deleteEntry = editable().parent!.findAllByType("button").find(node => node.props.children === "Delete")!;
  await act(async () => deleteEntry.props.onClick());
  expect(text(app).replace(/\s+/g, " ")).toContain("Wallet correction: 0m"); expect(text(app)).toContain("Result: 0m");
  await click(app, "Confirm"); expect(display(app).savedBreakMinutes).toBe(0);
  expect(manualTotals(loadProductivity())[work ? "focusMinutes" : "breakMinutes"]).toBe(0);
});
