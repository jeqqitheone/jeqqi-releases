import React from "react";
import { readFileSync } from "node:fs";
import { act, create } from "react-test-renderer";
import { expect, test } from "vitest";
import { InfoHelp } from "../src/frontend/components/WalletResetHelp.tsx";
import { BreakAnalyticsPanel } from "../src/frontend/components/BreakAnalyticsPanel.tsx";
import { prepareBreakHistory, summarizeBreakHistory } from "../src/frontend/utils/break-analytics.ts";
import { productivity, T0 } from "./fixtures.ts";

const css = readFileSync("src/frontend/components/ui-refinements.css", "utf8");
const layout = readFileSync("src/frontend/style.css", "utf8");

test("each shared icon has one custom description and no native tooltip", () => {
  const app = create(<><InfoHelp label="Projected" text="Projection help" /><InfoHelp label="Sorting" text="Sorting help" className="task-sort-help" /></>);
  try {
    const icons = app.root.findAllByProps({ "data-info-help": true });
    expect(icons).toHaveLength(2);
    expect(new Set(icons.map(n => n.props.style["--help-anchor"])).size).toBe(2);
    for (const icon of icons) {
      expect(icon.findAllByProps({ role: "tooltip" })).toHaveLength(1);
      const button = icon.findByType("button");
      expect(button.props["aria-label"]).toBeTruthy();
      expect(button.props["aria-describedby"]).toBe(icon.findByProps({ role: "tooltip" }).props.id);
      expect(button.props.title).toBeUndefined();
      expect(icon.findByType("svg").props["aria-hidden"]).toBe(true);
    }
  } finally { act(() => app.unmount()); }
});

test("Analytics info icons have no ancestor native-title path", () => {
  const app = create(<BreakAnalyticsPanel data={summarizeBreakHistory(prepareBreakHistory(productivity()), null, T0)} />);
  try {
    const icons = app.root.findAllByProps({ "data-info-help": true });
    expect(icons.length).toBeGreaterThan(10);
    for (const icon of icons) {
      let node = icon;
      while (node.parent) {
        expect(node.props.title).toBeUndefined();
        node = node.parent;
      }
    }
    const labels = app.root.findAllByProps({ className: "metric-label" });
    expect(labels.length).toBeGreaterThan(10);
    expect(labels.some(n => n.findAllByType("span").some(child => child.props.children === "Total debt repaid"))).toBe(true);
  } finally { act(() => app.unmount()); }
});

test("fixed icon geometry cannot inherit ratio-choice padding at the desktop breakpoint", () => {
  expect(layout).not.toContain(".working-column .ratio-card button { padding:");
  expect(layout).toContain(".working-column .ratio-card > .grid > button { padding:");
  expect(css).toContain("html body [data-info-help] {");
  expect(css).toContain("vertical-align: middle");
  expect(css).toContain("flex: none");
  expect(css).toContain("box-sizing: border-box");
  expect(css).toContain("[data-info-help] > button > svg");
});

test("hover and focus share one tooltip visibility rule and keep smart viewport positioning", () => {
  expect(layout).toMatch(/\.wallet-reset-help:hover > \[role="tooltip"\],[^{]*\.wallet-reset-help:focus-within > \[role="tooltip"\][^{]*\{ visibility: visible; \}/);
  expect(layout).toContain("position-anchor: var(--help-anchor)");
  expect(layout).toContain("position-try-order: most-width");
  expect(layout).toContain("position-try-fallbacks: flip-inline, flip-block, flip-inline flip-block");
});

test("dense wrapped Analytics labels reserve a nonshrinking aligned icon slot", () => {
  expect(css).toMatch(/\.break-analytics \.metric-label \{[^}]*display: flex;[^}]*align-items: flex-start;/);
  expect(css).toContain(".break-analytics .metric-label > span:first-child { min-width: 0; flex: 1 0 min-content; overflow-wrap: normal; }");
});

test("info circle, tooltip, hover, focus and active styling use shared theme tokens", () => {
  for (const token of ["--refine-surface", "--refine-text", "--refine-border", "--refine-ring", "--jeqqi-panel", "--jeqqi-panel-text"]) expect(css).toContain(token);
  expect(css).toContain('[data-info-help] > [role="tooltip"]');
  for (const state of [":hover", ":focus-visible", ":active"]) expect(css).toContain(`[data-info-help] > button${state}`);
  expect(css).toContain("outline: 2px solid var(--refine-ring)");
});

test("wallet heading stays on one line beside its shared icon without a square wrapper", () => {
  expect(layout).toMatch(/\.wallet-heading \{[^}]*display: flex;[^}]*align-items: center;[^}]*white-space: nowrap;/);
  expect(css).toMatch(/\.break-wallet \[data-info-help\] \{[^}]*background: transparent !important;[^}]*border: 0;[^}]*box-shadow: none;/);
  expect(css).toContain('.break-wallet [data-info-help] > button { color: var(--refine-text) !important; }');
  expect(css).toContain('.break-wallet [data-info-help] > [role="tooltip"] { color: var(--jeqqi-panel-text) !important; }');
});

test("wallet debt uses content height, readable width and aligned Clear help without scrolling", () => {
  expect(layout).toContain("min-height: 13rem");
  expect(layout).toContain('minmax(0, 2fr) minmax(10.5rem, 1fr)');
  expect(layout).not.toContain('.working-column .break-wallet { max-width: 7.5rem; }');
  expect(layout).toMatch(/\.wallet-reset-row \{[^}]*align-items: center;[^}]*justify-content: center;[^}]*gap: 0.35rem;/);
  const forecast = readFileSync("src/frontend/components/economy-notices.css", "utf8");
  expect(forecast).toContain('font-size: .75rem');
  expect(forecast).toContain('color: inherit');
  expect(forecast).not.toMatch(/\.debt-forecast[^{}]*\{[^}]*overflow/);
});
