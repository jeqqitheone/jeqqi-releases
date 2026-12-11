import {installCosmeticProfile} from './cosmetic-fixture.ts';
import React from "react";
import { readFileSync } from "node:fs";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { usePersonalizationAppearance } from "../src/frontend/hooks/usePersonalization.ts";
import { contrast, defaults, headerThemeVariables, PRESETS, savePersonalization, selectPreset, setColor } from "../src/frontend/utils/personalization.ts";

const css = readFileSync("src/frontend/style.css", "utf8");
const renderers: ReactTestRenderer[] = [];
beforeEach(() => {
  vi.stubGlobal("document", { documentElement: { setAttribute: vi.fn(), style: { setProperty: vi.fn() } } });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) });
});
afterEach(() => act(() => { renderers.splice(0).forEach(r => r.unmount()); }));
function Appearance() { usePersonalizationAppearance(); return null; }

test("live accent/panel changes update header colors through the existing theme subscription", async () => {
  let state = selectPreset(defaults(), "JEQQI Default"); savePersonalization(state);
  await act(async () => { renderers.push(create(<Appearance />)); });
  const set = vi.mocked(document.documentElement.style.setProperty);
  expect(set).toHaveBeenCalledWith("--jeqqi-header-panel-ring", "#93c5fd");
  state = setColor(setColor(state, "accent", "#123456"), "panel", "#ffffff");
  await act(async () => savePersonalization(state));
  expect(set).toHaveBeenCalledWith("--jeqqi-panel", "#ffffff");
  expect(set).toHaveBeenCalledWith("--jeqqi-accent", "#123456");
  expect(set.mock.calls.filter(([name])=>name==="--jeqqi-header-success-ring").at(-1)).toEqual(["--jeqqi-header-success-ring", headerThemeVariables(state.theme.colors)["--jeqqi-header-success-ring"]]);
  expect(set).toHaveBeenCalledWith("--jeqqi-header-panel-ring", "#123456");
});

test.each(Object.keys(PRESETS))("%s header text and focus rings meet contrast thresholds", name => {
  const colors = PRESETS[name], variables = headerThemeVariables(colors);
  for (const [key, value] of Object.entries(variables)) {
    const surface = key.split("-")[4] as "background" | "panel" | "accent" | "success";
    expect(contrast(value, colors[surface])).toBeGreaterThanOrEqual(key.endsWith("ring") ? 3 : 4.5);
  }
});

test("readable lettering is preserved rather than recolored for theme consistency", () => {
  const colors = { ...PRESETS["JEQQI Default"], panel: "#767676", accent: "#767676" };
  const preserved = headerThemeVariables(colors);
  expect(preserved["--jeqqi-header-panel-text"]).toBe("#ffffff");
  expect(preserved["--jeqqi-header-accent-text"]).toBe("#ffffff");
  expect(contrast("#000000", colors.panel)).toBeGreaterThan(contrast("#ffffff", colors.panel));
  expect(headerThemeVariables(PRESETS["Blue + White"])["--jeqqi-header-panel-text"]).toBe("#000000");
});

test("JEQQI Default retains its background, green check-in and blue selected Focus", () => {
  const v = headerThemeVariables(PRESETS["JEQQI Default"]);
  expect(PRESETS["JEQQI Default"]).toMatchObject({ background: "#111827", panel: "#1f2937", accent: "#93c5fd", success: "#86efac" });
  expect(v["--jeqqi-header-success-text"]).toBe("#000000");
  expect(contrast(v["--jeqqi-header-accent-text"], PRESETS["JEQQI Default"].accent)).toBeGreaterThanOrEqual(4.5);
});

test("all header surfaces and disclosure popup consume theme colors without layout changes", () => {
  const header = css.match(/html\[data-jeqqi-theme="true"\][^{]*(?:header|check-in|getting-started|main-focus-control)[^{]*\{[^}]*\}/g)!.join("\n");
  expect(header).toContain(".header-controls :is(button, input)");
  expect(header).toContain('.header-action:is(:active, [aria-pressed="true"])');
  expect(header).toContain(".check-in-control button");
  expect(header).toContain(".getting-started > ul");
  for (const role of ["background", "panel", "accent", "success"]) expect(header).toContain(`var(--jeqqi-${role})`);
  expect(header).not.toMatch(/#[\da-f]{3,8}\b|height:|grid-template/);
});

test("Settings, account, Focus and disclosure retain visible themed keyboard/hover/pressed outlines", () => {
  const header = css.slice(css.indexOf("html[data-jeqqi-theme=\"true\"] .main-header { background: var(--jeqqi-background)"));
  expect(header).toContain(":is(a, button, input, summary):focus-visible");
  expect(header).toContain("outline: 2px solid var(--jeqqi-header-background-ring) !important");
  expect(header).toContain("outline-offset: 2px");
  expect(header).toContain(":is(a, button, summary):hover:not(:disabled)");
  expect(header).toContain(":is(a, button, summary):active:not(:disabled)");
  expect(header).toContain(".getting-started[open] > summary");
  expect(header).toContain("box-shadow: none !important");
});

test("Settings, Log in and Focus share an explicit borderless idle treatment", () => {
  const main = readFileSync("src/frontend/index.tsx", "utf8");
  const account = readFileSync("src/frontend/components/AccountControl.tsx", "utf8");
  expect(main).toContain("<AccountControl authUser={authUser} /><SettingsLink />");
  expect(readFileSync("src/frontend/components/SettingsLink.tsx", "utf8")).toContain('className="header-action header-settings');
  expect(main).toContain('className="header-action text-xs text-gray-500"');
  expect(account).toContain('className="header-action text-gray-400"');
  expect(css).toContain(".header-controls :is(button, input):not(.header-action)");
  expect(css).toContain(".header-controls button:not(.header-action)");
  const themed = css.slice(css.indexOf('html[data-jeqqi-theme="true"] :is(.main-header, .main-focus-control) .header-action {'));
  expect(themed).toContain("background: var(--jeqqi-background) !important");
  expect(themed).toContain("border-color: transparent !important");
  expect(themed).toContain("color: inherit !important");
  expect(themed).toContain("box-shadow: none !important");
  expect(themed).toContain(".header-action:hover");
  expect(themed).toContain("var(--jeqqi-header-panel-ring)");
  expect(themed).toContain('.header-action:is(:active, [aria-pressed="true"])');
});

test("the fire check-in has a compact hit target and shakes only with allowed motion", () => {
  expect(css).toContain(".check-in-fire > span { display: inline-block; }");
  expect(css).toContain('.check-in-logged .check-in-fire > span { animation: check-in-shake 280ms ease-out; }');
  expect(css).toContain("@keyframes check-in-shake");
  expect(css).not.toContain("check-in-pop");
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[^}]*\.check-in-fire > span[^}]*animation: none !important/);
});

beforeEach(()=>installCosmeticProfile(188));
