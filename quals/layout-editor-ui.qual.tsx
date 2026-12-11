import React from "react";
import { act, create } from "react-test-renderer";
import { expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { DevLayout } from "../src/frontend/components/DevLayout.tsx";
const native = vi.hoisted(() => ({ tauri: true, permission: { dev: true, canEnableReal: true }, invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => native.tauri, invoke: async (command: string) => { native.invoke(command); return native.permission; } }));

test.each([[false,true,true,true],[true,false,true,true],[true,true,false,false],[true,true,true,false]])("production/browser/nonisolated cannot mount or load the layout editor %j", async (build, tauri, dev, canEnableReal) => {
  vi.stubGlobal("__JEQQI_DEV_WALLET__", build); native.tauri = tauri; native.permission = { dev, canEnableReal }; native.invoke.mockClear();
  const read = vi.spyOn(localStorage, "getItem"), write = vi.spyOn(localStorage, "setItem");
  let app: ReturnType<typeof create>;
  await act(async () => { app = create(<DevLayout />); });
  expect(app!.toJSON()).toBeNull(); expect(read).not.toHaveBeenCalled(); expect(write).not.toHaveBeenCalled();
  expect(native.invoke.mock.calls.every(([command]) => command === "cold_turkey_dev_control")).toBe(true);
  act(() => app!.unmount()); vi.unstubAllGlobals();
});

test("both entry points compile out the lazy editor in production; editor writes no domain state", () => {
  for (const file of ["index.tsx", "settings.tsx"]) {
    const source = readFileSync(`src/frontend/${file}`, "utf8");
    expect(source).toContain('const DevLayout = typeof __JEQQI_DEV_WALLET__ !== "undefined" && __JEQQI_DEV_WALLET__');
    expect(source).toContain('lazy(() => import("./components/DevLayout.tsx")');
  }
  const editor = readFileSync("src/frontend/components/FreeformEditor.tsx", "utf8");
  expect(editor).not.toMatch(/coldTurkeyAdapter|saveProductivity|saveState|notification-service|accounting-storage|school-youtube-(controller|storage)/);
  expect(editor).toContain("event.preventDefault();event.stopPropagation()");
  expect(editor).toContain('window.removeEventListener("resize",resize)');
  expect(editor).toContain("data-layout-selected");
  expect(editor).not.toContain("data-selected=");
  const css = readFileSync("src/frontend/components/dev-layout.css", "utf8");
  expect(css).toContain("background: transparent !important");
});

test("supported narrow shells are bounded before desktop overrides and long Active Task content stays internal", () => {
  const css = readFileSync("src/frontend/style.css", "utf8"), base = css.slice(0, css.indexOf("@media"));
  expect(base).toContain('body:has(:is(.main-screen, .settings-screen))');
  expect(base).toContain("height: 100dvh; min-height: 0");
  expect(base).toContain("grid-template-rows: auto auto minmax(0, 1fr)");
  expect(base).toContain(".main-layout { grid-area: main; overflow-y: auto");
  expect(readFileSync("src/frontend/components/settings-layout.css", "utf8")).toContain(".settings-workspace { display:block; overflow:visible;");
  expect(css).toContain("max-height: none; overflow: visible");
  expect(css).not.toMatch(/(?:body|#root)[^{}]*\{[^}]*overflow:\s*hidden/);
});

test("global editor entry, current-screen scope and navigation share one guarded implementation", () => {
  const editor = readFileSync("src/frontend/components/FreeformEditor.tsx", "utf8");
  expect(editor).toContain('className="dev-layout dev-layout-recovery dev-layout-entry"');
  expect(editor).not.toContain('const surface=');
  expect(editor).toContain('data-layout-screen={screen}');
  expect(editor).toContain('targetOverride');
  expect(editor).toContain('if(!interacting||toolNode');
  expect(editor).toContain('start(event,"move"');
  expect(editor).toContain('Element hierarchy');
  expect(editor).toContain('Restore Default Layout');
  expect(editor).not.toContain('clipRegion');
  expect(editor).not.toContain('fitRegion');
});

test("tabs own their theme states without a container fill; timer content and Dev overlay retain readable flow", () => {
  const theme = readFileSync("src/frontend/components/interactive-theme.css", "utf8");
  expect(theme).toContain('.productivity-nav { background: transparent !important');
  expect(theme).toContain('.productivity-nav button { background: var(--jeqqi-panel) !important');
  expect(theme).toContain('.productivity-nav button[aria-pressed="true"]');
  expect(theme).toContain('.productivity-nav button:focus-visible');
  const css = readFileSync("src/frontend/style.css", "utf8");
  expect(css).toContain('grid-template-areas: "readout wallet" "actions wallet"');
  expect(css).toMatch(/\.working-column \{[^}]*overflow: visible/);
  expect(css).toContain('html[data-jeqqi-timer="Large"] .working-column .timer-value');
  expect(css).toContain('.working-column .timer-card { padding-block: .4rem; }');
  const editor = readFileSync("src/frontend/components/FreeformEditor.tsx", "utf8");
  const painter=readFileSync("src/frontend/utils/freeform-dom.ts","utf8");
  expect(painter).toContain('e.showPopover()');
  expect(painter).toContain('"max-width":"none"');
  expect(painter).toContain('"max-height":"none"');
  expect(painter).toContain('overflow:"visible"');
  expect(painter).not.toContain('cloneNode');
  const dev = readFileSync("src/frontend/components/DevWalletTest.tsx", "utf8"), overlay = readFileSync("src/frontend/components/dev-wallet-test.css", "utf8");
  expect(dev).toContain('import "./dev-wallet-test.css"');
  expect(overlay).toMatch(/\.dev-wallet-test-body \{[^}]*position: fixed;[^}]*max-height: 60dvh; overflow: auto/);
  expect(css).not.toContain('.dev-wallet-test-body');
});
