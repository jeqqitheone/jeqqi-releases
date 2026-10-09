import React from "react";
import { readFileSync } from "node:fs";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test } from "vitest";
import { InfoHelp } from "../src/frontend/components/WalletResetHelp.tsx";

const css = readFileSync("src/frontend/style.css", "utf8");
const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].trim() === selector).map(m => m[2]).join(";");
let r: ReactTestRenderer;
afterEach(() => { r && act(() => r.unmount()); });

test("each info tooltip has a unique CSS anchor and retains its accessible description", () => {
  act(() => { r = create(<><InfoHelp label="Projected" text="When you're expected to finish based on your current pace." /><InfoHelp label="About task sorting" text="Rules apply from 1 to 3. Missing values sort last." className="task-sort-help" /></>); });
  const wrappers = r.root.findAllByType("span").filter(n => n.props.style);
  expect(new Set(wrappers.map(n => n.props.style["--help-anchor"])).size).toBe(2);
  wrappers.forEach(n => {
    expect(n.props.style["--help-anchor"]).toMatch(/^--jeqqi-help-[\w-]+$/);
    expect(n.findByType("button").props["aria-describedby"]).toBe(n.findByProps({ role: "tooltip" }).props.id);
  });
});

test("tooltip placement tries both sides and prefers available width, with a vertical fallback", () => {
  expect(css).toContain("anchor-name: var(--help-anchor)");
  expect(css).toContain("position-anchor: var(--help-anchor)");
  expect(css).toContain("position-area: top span-right");
  expect(css).toContain("position-try-order: most-width");
  expect(css).toContain("position-try-fallbacks: flip-inline, flip-block, flip-inline flip-block");
  expect(css).toContain('.wallet-reset-help:focus-within > [role="tooltip"]');
  expect(css).toContain('.task-sort-help:hover > [role="tooltip"]');
});

test("Analytics uses equal responsive columns rather than stretching the last item", () => {
  expect(rules(".analytics-metrics")).toContain("display: grid");
  expect(rules(".analytics-metrics")).toContain("repeat(auto-fit, minmax(min(100%, 5.5rem), 1fr))");
  expect(rules(".analytics-metrics > .metric")).not.toContain("flex:");
  expect(rules(".analytics-metrics > .metric")).toContain("min-width: 0");
});

test("Dev permission panel is compact, wraps without scrolling, and has no pale fixed background", () => {
  const panel = rules(".cold-turkey-dev");
  expect(panel).toContain("padding: 0.35rem 0.45rem");
  expect(panel).toContain("min-width: 0");
  expect(panel).toContain("background: transparent");
  expect(panel).not.toMatch(/#[\da-f]{3,8}|overflow(?:-[xy])?:|position:|(?:^|[; ])height:/);
  expect(rules(".cold-turkey-dev label")).toContain("minmax(0, 1fr)");
  const themed = rules('html[data-jeqqi-theme="true"] .cold-turkey-dev');
  expect(themed).toContain("var(--jeqqi-panel)");
  expect(themed).toContain("var(--jeqqi-panel-text)");
  expect(themed).toContain("var(--jeqqi-accent)");
  expect(css).toContain('.cold-turkey-dev input[type="checkbox"]:focus-visible');
});

test("Personalization uses the named Settings grid area only at the desktop breakpoint", () => {
  expect(rules(".settings-personalization")).not.toContain("grid-area:");
  const desktop = css.slice(css.indexOf("@media (min-width: 1100px)"), css.indexOf("#cold-turkey { font-size:"));
  expect(desktop).toContain(".settings-appearance, .settings-personalization { grid-area: appearance; }");
});

test("desktop Settings bounds expanded cards inside definite grid tracks", () => {
  const desktop = css.slice(css.indexOf("@media (min-width: 1100px)"), css.indexOf("#cold-turkey { font-size:"));
  expect(desktop).toContain("grid-template-rows: repeat(2, minmax(0, 2fr)) repeat(2, minmax(0, 1fr))");
  expect(desktop).toMatch(/\.settings-screen :is\([^}]*min-height: 0;[^}]*max-height: 100%;[^}]*overflow-y: auto;/);
  expect(desktop).toContain("overscroll-behavior: contain");
});


test("the right Settings column packs Data/Profile naturally and gives Advanced the remaining bounded height", () => {
  const desktop = css.slice(css.indexOf("@media (min-width: 1100px)"), css.indexOf("#cold-turkey { font-size:"));
  expect(rules(".settings-right-column")).toContain("display: contents");
  expect(desktop).toContain('.settings-right-column { grid-area: right;');
  expect(desktop).toContain('grid-template-rows: minmax(0, max-content) minmax(0, max-content) minmax(8rem, 1fr)');
  expect(desktop).toContain('gap: 0.6rem'); expect(desktop).toContain('height: 100%');
  expect(desktop).not.toContain('grid-area: profile'); expect(desktop).not.toContain('grid-area: advanced');
  expect(desktop).toContain('.settings-right-column > .settings-advanced { height: 100%; }');
  expect(desktop).toContain('.settings-advanced[open] { display: flex; flex-direction: column; }');
  expect(desktop).toContain('.settings-advanced[open]::details-content { display: flex; flex-direction: column; flex: 1; min-height: 0; }');
  expect(desktop).toMatch(/\.settings-advanced-content \{[^}]*flex: 1;[^}]*min-height: 0;[^}]*max-height: none;/);
});
