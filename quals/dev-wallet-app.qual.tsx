import { devPresentation } from "../src/frontend/utils/dev-presentation.ts";
import React, { type ComponentProps } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { loadState, saveState } from "../src/frontend/utils/state-persistence.ts";
import { endWalletSandbox, walletSandboxActive } from "../src/frontend/utils/accounting-storage.ts";
import { timer, productivity } from "./fixtures.ts";
import {nativeSalahFixture} from "./native-salah-fixture.ts";

const captured = vi.hoisted(() => ({ element: null as unknown, calls: [] as string[],salah:null as unknown as ReturnType<typeof nativeSalahFixture> }));
vi.mock("@tauri-apps/api/event",()=>({listen:(name:string,handler:(event:{payload:unknown})=>void)=>captured.salah.listen(name,handler)}));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { captured.element = element; } }) }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true, invoke: vi.fn(async (command: string,args?:Record<string,unknown>) => {
  captured.calls.push(command);
  if(command.startsWith("salah_guard_"))return captured.salah.invoke(command,args);
  const replies: Record<string, unknown> = {
    cold_turkey_dev_control: { dev: true, canEnableReal: true, realEnabled: false, runtimeId: "qual" },
    cold_turkey_info: { dev: true, executable: null, uiRunning: false, error: null },
    system_idle: { observedAt: Date.now(), lastInputAt: Date.now(), idleMillis: 0 },
  };
  expect(command in replies).toBe(true);
  return replies[command];
}) }));
vi.mock("../src/frontend/components/DevLayout.tsx", () => ({ DevLayout: () => null }));
vi.mock("react-dom", () => ({ createPortal: (element: React.ReactNode) => element }));
vi.mock("../src/frontend/components/WorkspaceOverlay.tsx",()=>({WorkspaceOverlay:({children}:{children:React.ReactNode})=>children}));
let r: ReactTestRenderer | undefined;
beforeEach(async () => {
  captured.salah=nativeSalahFixture();
  devPresentation.initialize(()=>{},localStorage);devPresentation.tests(true);
  vi.stubGlobal("__JEQQI_DEV_WALLET__", true);
  vi.stubGlobal("window", { setTimeout, location: { search: "", href: "http://qual.invalid/" } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", vi.fn()); vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("Audio", class extends EventTarget { volume = 1; duration = 1; loop = false; pause() {} removeAttribute() {} load() {} async play() { this.dispatchEvent(new Event("playing")); } });
  captured.calls.length = 0;
  await saveState(timer({ mode: "off_duty", savedBreakMinutes: 120 }));
  saveProductivity(productivity());
  await import("../src/frontend/index.tsx");
});
afterEach(() => {
  act(() => r?.unmount()); r = undefined;
  if (walletSandboxActive()) endWalletSandbox();
});
async function mount() {
  await act(async () => { r = create(captured.element as React.ReactElement); });
  // Resolving the lazy module is part of the actual App render, rather than a standalone control harness.
  await act(async () => { await import("../src/frontend/components/DevSalahGate.tsx"); });
  await act(async () => { await import("../src/frontend/components/DevWalletTest.tsx"); });
}
const display = () => r!.root.findByType(TimerDisplay).props as ComponentProps<typeof TimerDisplay>;
const button = (label: string) => r!.root.findAllByType("button").find(node => node.props.children === label || node.props["aria-label"] === label)!;
async function click(label: string) { await act(async () => button(label).props.onClick()); }
async function action(name: "onStartWork" | "onTakeBreak" | "onOffDuty") { await act(async () => display()[name]()); }

test("Dev wallet control drives the main wallet/grace timer, isolates all qualification records, and restores saved data", async () => {
  await mount();
  const priorStore = loadProductivity();
  const priorTimer = await loadState();
  const savedStore = localStorage.getItem("thirdtimer_productivity_v1");
  const savedTimer = localStorage.getItem("jeqqi.timerState");
  await click("Set to 30 sec");
  expect(display().savedBreakMinutes).toBe(0.5);
  expect(loadProductivity().timelineEvents).toEqual(priorStore.timelineEvents);
  expect(loadProductivity().manualEntries).toEqual(priorStore.manualEntries);
  await action("onStartWork"); await action("onTakeBreak");
  await act(async () => vi.advanceTimersByTimeAsync(30_000));
  expect(display().state.mode).toBe("breaking");
  expect(display().savedBreakMinutes).toBe(0);
  await act(async () => vi.advanceTimersByTimeAsync(59_000));
  expect(display().savedBreakMinutes).toBe(0);
  await act(async () => vi.advanceTimersByTimeAsync(2_000));
  expect(display().savedBreakMinutes).toBeCloseTo(-1 / 60);
  expect(loadProductivity().timelineEvents.filter(event => event.type === "debt_began")).toHaveLength(1);
  expect(localStorage.getItem("thirdtimer_productivity_v1")).toBe(savedStore);
  expect(localStorage.getItem("jeqqi.timerState")).toBe(savedTimer);
  await action("onOffDuty");
  await click("Restore previous Dev wallet");
  expect(display().savedBreakMinutes).toBe(120);
  expect(loadProductivity().timelineEvents).toEqual(priorStore.timelineEvents);
  expect(loadProductivity().segments).toEqual(priorStore.segments);
  expect(loadProductivity().manualEntries).toEqual(priorStore.manualEntries);
  expect(await loadState()).toEqual(priorTimer);
  expect(captured.calls).not.toContain("cold_turkey_request");
});

test("production build flag excludes the control from the actual App", async () => {
  vi.stubGlobal("__JEQQI_DEV_WALLET__", false);
  await mount();
  expect(JSON.stringify(r!.toJSON())).not.toContain("Dev Break Wallet Test State");
  expect(walletSandboxActive()).toBe(false);
});

test("reloading an active synthetic test discards its balance and restores the saved Dev wallet", async () => {
  await mount();
  await click("Set to -30 sec");
  expect(display().savedBreakMinutes).toBe(-0.5);
  act(() => r!.unmount());
  // A full document reload discards the memory-only sandbox module; emulate that boundary explicitly.
  endWalletSandbox();
  await mount();
  expect(display().savedBreakMinutes).toBe(120);
  expect(loadProductivity().timelineEvents.some(event => event.type === "debt_began")).toBe(false);
});
