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
  const wrappers = r.root.findAllByProps({"data-info-help":true});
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

test("Settings flows in independent natural-height columns", () => {
  const layout = readFileSync("src/frontend/components/settings-layout.css", "utf8");
  expect(layout).toContain("grid-template-columns:repeat(3,minmax(0,1fr))");
  expect(layout).toContain("height:auto");
  expect(layout).toContain("align-items:start");
  expect(css).not.toContain("settings-right-column");
  expect(layout).not.toMatch(/overflow(?:-y)?: (auto|scroll)/);
});
