import { devPresentation } from "../src/frontend/utils/dev-presentation.ts";
import { activateRewards } from "../src/frontend/utils/rewards.ts";
import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getDevWalletAccess } from "../src/frontend/utils/dev-wallet.ts";
import { endWalletSandbox, walletSandboxActive } from "../src/frontend/utils/accounting-storage.ts";
import { DevWalletTest } from "../src/frontend/components/DevWalletTest.tsx";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { applyManualCommand, manualWalletBalance } from "../src/frontend/utils/manual-accounting.ts";
import { persistAccounting } from "../src/frontend/utils/accounting-persistence.ts";
import { loadState, saveState } from "../src/frontend/utils/state-persistence.ts";
import { logEvent } from "../src/frontend/utils/event-log.ts";
import { startWork, takeBreak, startOffDuty, canResetWallet } from "../src/frontend/utils/timer-actions.ts";
import { breakBalanceAt } from "../src/frontend/utils/behavior-session.ts";
import { T0, productivity, timer } from "./fixtures.ts";

const native = vi.hoisted(() => ({ tauri: true, permission: { dev: true, canEnableReal: true, realEnabled: false, runtimeId: "qual" } }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => native.tauri, invoke: vi.fn(async () => native.permission) }));
vi.mock("react-dom",()=>({createPortal:(element:React.ReactNode)=>element}));
vi.mock("../src/frontend/components/WorkspaceOverlay.tsx",()=>({WorkspaceOverlay:({children}:{children:React.ReactNode})=>children}));
let r: ReactTestRenderer | undefined;
beforeEach(async () => {
  devPresentation.initialize(()=>{},localStorage);devPresentation.tests(true);
  vi.stubGlobal("__JEQQI_DEV_WALLET__", true);
  vi.stubGlobal("document",{body:{}});
  native.tauri = true;
  native.permission = { dev: true, canEnableReal: true, realEnabled: false, runtimeId: "qual" };
  await saveState(timer({ mode: "off_duty", savedBreakMinutes: 120 }));
  saveProductivity(productivity());
});
afterEach(() => {
  act(() => r?.unmount()); r = undefined;
  if (walletSandboxActive()) endWalletSandbox();
});
const snapshot = () => Object.fromEntries(Array.from({ length: localStorage.length }, (_, i) => {
  const key = localStorage.key(i)!; return [key, localStorage.getItem(key)];
}));
const idle = () => timer({ mode: "off_duty", savedBreakMinutes: 120 });

test.each([0, 30, -30, 75, -125])("isolated Dev sets %i seconds without changing saved timer, records or production sentinel", async seconds => {
  localStorage.setItem("production-profile-sentinel", "untouched");
  const before = snapshot();
  const access = (await getDevWalletAccess())!;
  const setup = access.set(seconds, idle(), loadProductivity());
  expect(manualWalletBalance(setup.store, setup.state.savedBreakMinutes)).toBeCloseTo(seconds / 60, 12);
  expect(setup.state.mode).toBe("idle");
  expect(setup.store).toEqual(loadProductivity());
  expect(setup.store.manualEntries).toEqual(productivity().manualEntries);
  expect(setup.store.timelineEvents).toEqual(productivity().timelineEvents);
  await saveState(setup.state);
  logEvent("work_started");
  saveProductivity({ ...setup.store, timelineEvents: [] });
  persistAccounting(loadProductivity(), setup.state);
  expect(await loadState()).toEqual(setup.state);
  expect(snapshot()).toEqual(before);
  const restored = access.restore(startOffDuty(setup.state, T0).newState);
  expect(restored.state).toEqual(idle());
  expect(restored.store).toEqual(activateRewards(productivity(), Date.now()));
  expect(snapshot()).toEqual(before);
});

test("synthetic balance respects manual wallet offsets without adding or deleting entries", async () => {
  const store = applyManualCommand(productivity(), { id: "credit", entryId: "credit", action: "add", data: { kind: "wallet_adjustment", delta: 7, date: "2026-10-01", note: "qual" } }, T0, 120);
  saveProductivity(store);
  const access = (await getDevWalletAccess())!;
  const result = access.set(-30, idle(), loadProductivity());
  expect(manualWalletBalance(result.store, result.state.savedBreakMinutes)).toBe(-0.5);
  expect(result.store.manualEntries).toEqual(store.manualEntries);
});

test("main timer paths exercise zero/grace/debt in a disposable sandbox, then restore previous wallet", async () => {
  const before = snapshot();
  const access = (await getDevWalletAccess())!;
  const setup = access.set(30, idle(), loadProductivity());
  const work = startWork(setup.state).newState;
  const breaking = takeBreak(work).newState;
  expect(breakBalanceAt(breaking, T0 + 30_000)).toBe(0);
  expect(breakBalanceAt(breaking, T0 + 89_000)).toBe(0);
  expect(breakBalanceAt(breaking, T0 + 91_000)).toBeCloseTo(-1 / 60);
  await saveState(breaking);
  const restored = access.restore(startOffDuty(breaking, T0 + 91_000).newState);
  expect(restored.state.savedBreakMinutes).toBe(120);
  expect(snapshot()).toEqual(before);
});

test.each([
  { build: false, tauri: true, dev: true, isolated: true },
  { build: true, tauri: true, dev: false, isolated: false },
  { build: true, tauri: true, dev: true, isolated: false },
  { build: true, tauri: false, dev: true, isolated: true },
])("production, non-isolated debug and browser preview cannot obtain or render wallet control: %j", async config => {
  vi.stubGlobal("__JEQQI_DEV_WALLET__", config.build); native.tauri = config.tauri;
  native.permission = { ...native.permission, dev: config.dev, canEnableReal: config.isolated };
  expect(await getDevWalletAccess()).toBeNull();
  await act(async () => { r = create(<DevWalletTest state={idle()} store={loadProductivity()} mock onChange={vi.fn()} />); });
  expect(r!.toJSON()).toBeNull();
  expect(walletSandboxActive()).toBe(false);
});

test("disabled production build invalidates even a previously acquired capability", async () => {
  const access = (await getDevWalletAccess())!;
  vi.stubGlobal("__JEQQI_DEV_WALLET__", false);
  const before = snapshot();
  expect(() => access.set(0, idle(), loadProductivity())).toThrow();
  expect(snapshot()).toEqual(before);
});

test.each([NaN, Infinity, 0.5])("invalid synthetic seconds fail loudly: %s", async seconds => {
  const access = (await getDevWalletAccess())!;
  expect(() => access.set(seconds, idle(), loadProductivity())).toThrow();
  expect(walletSandboxActive()).toBe(false);
});

test("setup and restore reject active tracking; repeated setup retains the original restore value", async () => {
  const access = (await getDevWalletAccess())!;
  expect(() => access.set(0, timer({ mode: "working" }), loadProductivity())).toThrow();
  const first = access.set(0, idle(), loadProductivity());
  const second = access.set(-30, first.state, first.store);
  expect(() => access.restore(timer({ mode: "breaking" }))).toThrow();
  expect(access.restore(second.state).state.savedBreakMinutes).toBe(120);
});

test("Dev UI exposes quick values, custom seconds and restore, labels test setup and disables active tracking", async () => {
  const onChange = vi.fn();
  await act(async () => { r = create(<DevWalletTest state={idle()} store={loadProductivity()} mock onChange={onChange} />); });
  const buttons = () => r!.root.findAllByType("button");
  for (const label of ["Set to 0", "Set to 30 sec", "Set to -30 sec", "Restore previous Dev wallet"]) expect(buttons().some(b => b.props.children === label)).toBe(true);
  await act(async () => buttons().find(b => b.props.children === "Set to 0")!.props.onClick());
  expect(onChange.mock.calls[0][0].state.savedBreakMinutes).toBe(0);
  expect(JSON.stringify(r!.toJSON())).toContain("Test setup");
  await act(async () => r!.update(<DevWalletTest state={timer({ mode: "breaking" })} store={loadProductivity()} mock onChange={onChange} />));
  expect(buttons().filter(b => b.props.className !== "dev-wallet-test-close").every(b => b.props.disabled)).toBe(true);
  expect(buttons().find(b => b.props.className === "dev-wallet-test-close")!.props.disabled).toBeUndefined();
});

test("real-control permission disables wallet qualification without sending any native control command", async () => {
  native.permission.realEnabled = true;
  await act(async () => { r = create(<DevWalletTest state={idle()} store={loadProductivity()} mock={false} onChange={vi.fn()} />); });
  expect(r!.root.findAllByType("button").filter(b => b.props.className !== "dev-wallet-test-close").every(b => b.props.disabled)).toBe(true);
  const set = () => r!.root.findAllByType("button").find(b => b.props.children === "Set to 0")!;
  expect(() => set().props.onClick()).toThrow();
  native.permission.realEnabled = false;
  const onChange = vi.fn();
  await act(async () => r!.update(<DevWalletTest state={idle()} store={loadProductivity()} mock onChange={onChange} />));
  await act(async () => set().props.onClick());
  expect(onChange.mock.calls[0][0].state.savedBreakMinutes).toBe(0);
});

test("weekend-only Clear rule remains independent of Dev wallet qualification", async () => {
  const access = (await getDevWalletAccess())!;
  access.set(0, idle(), loadProductivity());
  for (let day = 0; day < 7; day++) {
    const at = new Date(2026, 9, 4 + day, 12).getTime();
    expect(canResetWallet(at)).toBe(day === 0 || day === 6);
  }
});
