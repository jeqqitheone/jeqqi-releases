import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { T0, productivity, timer } from "./fixtures.ts";

const renderers: ReactTestRenderer[] = [];
afterEach(() => act(() => renderers.splice(0).forEach(r => r.unmount())));
function mount(margin: number | null, actual = 30) {
  const store = productivity();
  const finish = T0 + (60 - actual) * (1 + 1 / 3) * 60000;
  const due = new Date(finish + (margin ?? 0) * 60000);
  store.tasks[0] = { ...store.tasks[0], actualFocusMinutes: actual,
    dueDate: margin === null ? null : `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`,
    dueTime: `${String(due.getHours()).padStart(2, "0")}:${String(due.getMinutes()).padStart(2, "0")}` };
  let r!: ReactTestRenderer;
  act(() => { r = create(<ProductivityHub store={store} setStore={() => {}} timerState={timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0 })} breakBalance={0} />); });
  renderers.push(r);
  return r;
}

test.each([
  [300, 120, "On track"], [120, 60, "Tight"], [60, 30, "Tight"],
  [0, 0, "Tight"], [-10, 0, "Projected late"], [null, undefined, "No due date"],
])("margin %s gives schedule hue %s while retaining %s and actual/estimate width", (margin, hue, label) => {
  const r = mount(margin);
  const bars = r.root.findAllByProps({ className: "task-progress-fill" });
  expect(bars).toHaveLength(2);
  for (const bar of bars) {
    expect(bar.props.style.width).toBe("50%");
    expect(bar.props.style["--schedule-hue"]).toBe(hue);
    expect(bar.props["data-scheduled"]).toBe(margin !== null);
  }
  expect(r.root.findByProps({ className: "active-task-panel" }).findByProps({ className: "task-schedule-badge" }).children).toContain(label);
});

test("color interpolates continuously rather than switching at badge boundaries", () => {
  const r = mount(90);
  expect(r.root.findByProps({ className: "active-task-panel" }).findByProps({ className: "task-progress-fill" }).props.style["--schedule-hue"]).toBe(45);
});

test("progress width can change without changing schedule pressure", () => {
  const r = mount(120, 15);
  const bar = r.root.findByProps({ className: "active-task-panel" }).findByProps({ className: "task-progress-fill" });
  expect(bar.props.style.width).toBe("25%");
  expect(bar.props.style["--schedule-hue"]).toBe(60);
});

test("presentation rules put fixed toasts at the top and remove column scrollers", () => {
  const css = readFileSync(new URL("../src/frontend/style.css", import.meta.url), "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rules(".notification-lane")).toContain("position: fixed");
  expect(rules(".notification-lane")).toContain("top: 10px");
  expect(rules(".notification-lane")).toContain("left: 50vw");
  expect(rules(".notification-lane")).toContain("z-index: 40");
  expect(rules(".notification")).not.toContain("anchor(--app-header bottom");
  expect(css).not.toContain(".settings-column");
  expect(rules(".settings-workspace")).toContain("repeat(3, minmax(0, 1fr))");
  expect(rules(".settings-advanced-content")).toContain("overflow-y: auto");
  expect(css).toContain('.task-progress-fill[data-scheduled="true"]');
  expect(css).toContain("--schedule-lightness: 60%");
});

test("desktop Settings has explicit spanning grid areas and readable two-column notification types", () => {
  const css = readFileSync(new URL("../src/frontend/style.css", import.meta.url), "utf8");
  expect(css).toContain('"timer notifications data"');
  expect(css).toContain('"timer appearance profile"');
  expect(css).toContain('"updates coldturkey profile"');
  expect(css).toContain('"updates coldturkey advanced"');
  expect(css).toMatch(/\.notification-types\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  expect(css).toContain(".settings-screen.settings-screen { height: 100dvh; }");
  expect(css).not.toMatch(/\.settings-workspace\s*\{[^}]*overflow(?:-y)?:\s*hidden/);
  expect(css).toContain("align-items: start");
});
