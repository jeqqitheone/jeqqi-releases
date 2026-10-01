import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, describe, expect, test, vi } from "vitest";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { SystemIdleSettings } from "../src/frontend/components/SystemIdleSettings.tsx";
import { getSystemIdle, idleSettings } from "../src/frontend/utils/system-idle.ts";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(), isTauri: vi.fn(() => false) }));
const renderers = new Set<ReactTestRenderer>();
afterEach(() => { act(() => { for (const renderer of renderers) renderer.unmount(); }); renderers.clear(); vi.clearAllMocks(); });
async function mount(available = true) {
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(<SystemIdleSettings available={available} />); });
  renderers.add(renderer);
  return renderer;
}
describe("Official native idle bridge and settings", () => {
  test("browser operation does not invoke native commands", async () => {
    vi.mocked(isTauri).mockReturnValue(false);
    expect(await getSystemIdle()).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
  });
  test("desktop reads the Windows command through the official Tauri API", async () => {
    vi.mocked(isTauri).mockReturnValue(true);
    const snapshot = { observedAt: 10000, lastInputAt: 9000, idleMillis: 1000 };
    vi.mocked(invoke).mockResolvedValue(snapshot);
    expect(await getSystemIdle()).toEqual(snapshot);
    expect(invoke).toHaveBeenCalledExactlyOnceWith("system_idle");
  });
  test("settings defaults are visible, threshold choices exact, and changes preserve other preferences", async () => {
    localStorage.setItem("jeqqi.preferences", JSON.stringify({ arbitrary_existing: "kept" }));
    const renderer = await mount();
    expect(renderer.root.findByType("input").props.checked).toBe(true);
    expect(renderer.root.findByType("select").props.value).toBe(30);
    expect(renderer.root.findAllByType("option").map(option => option.props.value)).toEqual([15, 30, 45, 60, 90]);
    await act(async () => { renderer.root.findByType("select").props.onChange({ target: { value: "45" } }); });
    await act(async () => { renderer.root.findByType("input").props.onChange({ target: { checked: false } }); });
    const preferences = JSON.parse(localStorage.getItem("jeqqi.preferences")!);
    expect(preferences.arbitrary_existing).toBe("kept");
    expect(idleSettings(preferences)).toEqual({ enabled: false, minutes: 45 });
    expect(renderer.root.findByType("select").props.disabled).toBe(true);
  });
  test("browser controls are visibly disabled and remain present", async () => {
    const renderer = await mount(false);
    expect(renderer.root.findByType("input").props.disabled).toBe(true);
    expect(renderer.root.findByType("select").props.disabled).toBe(true);
  });
  test("saved settings reload", async () => {
    localStorage.setItem("jeqqi.preferences", JSON.stringify({ auto_off_duty: "false", auto_off_duty_minutes: "90" }));
    const renderer = await mount();
    expect(renderer.root.findByType("input").props.checked).toBe(false);
    expect(renderer.root.findByType("select").props.value).toBe(90);
  });
});
