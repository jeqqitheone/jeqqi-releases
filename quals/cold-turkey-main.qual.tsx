import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { saveProductivity } from "../src/frontend/utils/productivity.ts";
import { DEFAULT_COLD_TURKEY, saveColdTurkeySettings } from "../src/frontend/utils/cold-turkey-policy.ts";
import { timer, productivity } from "./fixtures.ts";

const native = vi.hoisted(() => ({ enabled: false, request: vi.fn(), element: null as unknown }));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { native.element = element; } }) }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => false, invoke: vi.fn() }));
vi.mock("../src/frontend/utils/tagtime-scheduler.ts", () => ({ startTagTimeScheduler: vi.fn() }));
vi.mock("../src/frontend/utils/cold-turkey-adapter.ts", async original => ({
  ...await original<typeof import("../src/frontend/utils/cold-turkey-adapter.ts")>(),
  coldTurkeyDevControl: async (enabled: boolean | null = null) => {
    native.enabled = enabled ?? native.enabled;
    return { dev: true, realEnabled: native.enabled, canEnableReal: true };
  },
  coldTurkeyAdapter: () => async (name: string, action: string) => {
    native.request(name, action, native.enabled);
    return { success: true, mock: !native.enabled, exitCode: native.enabled ? 0 : null, error: null };
  },
}));
const elements = new Map<string, React.ReactElement>();
let r: ReactTestRenderer;
beforeEach(async () => {
  native.enabled = false; native.request.mockClear();
  vi.stubGlobal("window", { setTimeout, location: { search: "", href: "http://dev.invalid/" } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", vi.fn()); vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("Notification", Object.assign(vi.fn(), { permission: "granted" }));
  await saveState(timer({ savedBreakMinutes: 0.5 })); saveProductivity(productivity());
  await saveColdTurkeySettings({ ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Block", unrestrictedWeekends: false });
});
afterEach(() => { act(() => r.unmount()); });
async function mount(page: "main" | "settings") {
  if (!elements.has(page)) {
    await (page === "main" ? import("../src/frontend/index.tsx") : import("../src/frontend/settings.tsx"));
    elements.set(page, native.element as React.ReactElement);
  }
  await act(async () => { r = create(elements.get(page)!); });
}
const click = async (label: string) => {
  await act(async () => { r.root.findAllByType("button").find(node => node.props.children === label)!.props.onClick(); });
};
const tick = async (ms = 1000) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

test("actual Settings opt-in survives page remount and actual Main uses authoritative live wallet with fake real receipts", async () => {
  await mount("settings");
  expect(JSON.stringify(r.toJSON())).toContain("commands are simulated");
  const prefs = localStorage.getItem("jeqqi.preferences");
  await act(async () => { await r.root.findByProps({ "aria-label": "Allow real Cold Turkey control for this Dev session" }).props.onChange({ target: { checked: true } }); });
  expect(native.enabled).toBe(true); expect(localStorage.getItem("jeqqi.preferences")).toBe(prefs);
  await act(async () => r.unmount()); await mount("main"); native.request.mockClear();
  await click("Start Session"); await tick();
  expect(native.request.mock.calls).toEqual([["Qual Block", "start", true]]);
  await click("Take Break"); await tick();
  expect(native.request.mock.calls.at(-1)).toEqual(["Qual Block", "stop", true]);
  await tick(30000);
  expect(native.request.mock.calls.at(-1)).toEqual(["Qual Block", "start", true]);
  expect(native.request).toHaveBeenCalledTimes(3);
  await tick(5000); expect(native.request).toHaveBeenCalledTimes(3);
  await act(async () => r.unmount()); await mount("settings");
  expect(r.root.findByProps({ "aria-label": "Allow real Cold Turkey control for this Dev session" }).props.checked).toBe(true);
  expect(JSON.stringify(r.toJSON())).toContain("REAL Cold Turkey control");
});

test("actual Main Work remains simulated without explicit Dev-session permission", async () => {
  await mount("main"); native.request.mockClear();
  await click("Start Session"); await tick();
  expect(native.request.mock.calls).toEqual([["Qual Block", "start", false]]);
});
