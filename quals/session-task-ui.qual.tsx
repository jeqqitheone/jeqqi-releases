import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { T0, productivity, timer } from "./fixtures.ts";

const renderers: ReactTestRenderer[] = [];
afterEach(() => act(() => renderers.splice(0).forEach(r => r.unmount())));
function mount(store = productivity(), state = timer()) {
  let current = store;
  let r!: ReactTestRenderer;
  function Harness() {
    const [value, setValue] = React.useState(store);
    current = value;
    return <ProductivityHub store={value} setStore={setValue} timerState={state} breakBalance={0} />;
  }
  act(() => { r = create(<Harness />); }); renderers.push(r);
  return { r, store: () => current };
}
const text = (r: ReactTestRenderer) => JSON.stringify(r.toJSON());
function click(r: ReactTestRenderer, label: string) { act(() => r.root.findAllByType("button").find(n => n.props.children === label || n.props["aria-label"] === label)!.props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() })); }

test("completed task leaves Tasks immediately and is retained in Task history with Reopen Task", () => {
  const app = mount();
  click(app.r, "Complete");
  expect(app.r.root.findAll(n => n.props.className?.split(" ").includes("task-row"))).toHaveLength(0);
  expect(app.store().tasks[0]).toMatchObject({ status: "completed", estimateMinutes: 60, actualFocusMinutes: 7 });
  click(app.r, "Task history");
  expect(text(app.r)).toContain("Opus");
  click(app.r, "Reopen Task");
  expect(app.store().tasks[0].status).toBe("open");
});

test.each([
  ["2026-10-02", "On track", "on-track"],
  ["2026-10-01", "Tight", "tight"],
  ["2026-09-30", "Past due", "past-due"],
  [null, "No due date", "neutral"],
])("due %s has one canonical status %s and structured metadata", (dueDate, label, tone) => {
  const store = productivity(); store.tasks[0].dueDate = dueDate; store.tasks[0].dueTime = `${String(new Date(T0 + 90 * 60000).getHours()).padStart(2, "0")}:30`;
  const app = mount(store, timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0 }));
  const active = app.r.root.findByProps({ className: "active-task-panel" });
  expect(active.findByProps({ "data-status": tone }).children).toContain(label);
  expect(active.findAllByType("dt").map(n => n.children[0])).toEqual(["Due", "Projected", "Margin"]);
  expect(active.findAll(n => n.props.className === "task-progress-fill")).toHaveLength(1);
});

test("default task card uses compact summary with date editors in details", () => {
  const app = mount();
  const row = app.r.root.findAll(n => n.props.className?.split(" ").includes("task-row"))[0];
  expect(row.findByType("details").props.open).toBe(false);
  expect(row.findByType("details").findByProps({ type: "date" })).toBeTruthy();
});
