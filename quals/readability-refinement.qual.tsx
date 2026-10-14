import React from "react";
import { readFileSync } from "node:fs";
import { act, create } from "react-test-renderer";
import { expect, test } from "vitest";
import { InfoHelp } from "../src/frontend/components/WalletResetHelp.tsx";
import { BreakAnalyticsPanel } from "../src/frontend/components/BreakAnalyticsPanel.tsx";
import { prepareBreakHistory, summarizeBreakHistory } from "../src/frontend/utils/break-analytics.ts";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { T0, MINUTE, productivity, timer } from "./fixtures.ts";

test("shared interaction feedback does not draw a text-colored hover rectangle", () => {
  const css = readFileSync("src/frontend/components/interactive-theme.css", "utf8");
  expect(css).not.toContain("inset 0 0 0 1px currentColor");
  expect(css).not.toContain("outline: 2px solid currentColor");
  expect(css).toContain("color-mix(in srgb, var(--jeqqi-accent) 20%, transparent)");
  expect(css).toContain("outline: 2px solid var(--jeqqi-header-panel-ring)");
});

test("all info help variants share palette hooks and retain their accessible tooltip", () => {
  const app = create(<><InfoHelp label="Projected" text="Existing explanation" /><InfoHelp className="task-sort-help" label="About task sorting" text="Existing sorting explanation" /></>);
  try {
    const wrappers = app.root.findAllByProps({ "data-info-help": true });
    expect(wrappers).toHaveLength(2);
    for (const wrapper of wrappers) expect(wrapper.findByType("button").props["aria-describedby"]).toBe(wrapper.findByProps({ role: "tooltip" }).props.id);
    const css = readFileSync("src/frontend/components/ui-refinements.css", "utf8");
    for (const token of ["--jeqqi-accent-surface", "--jeqqi-accent-surface-text", "--jeqqi-accent-hover", "--jeqqi-header-panel-ring"]) expect(css).toContain(token);
    for (const state of [":hover", ":focus-visible", ":active"]) expect(css).toContain(`[data-info-help] > button${state}`);
    expect(css).toContain("border-radius: 50%");
  } finally { app.unmount(); }
});

test("history tables retain every field and add consistent named, scoped columns", () => {
  const store = productivity({ timelineEvents: [
    { id: "break", type: "break_started", timestamp: new Date(T0).toISOString(), metadata: { balanceAtStart: 0, ratio: 3 } },
    { id: "end", type: "break_ended", timestamp: new Date(T0 + 10 * MINUTE).toISOString(), metadata: { balanceAtEnd: -10 } },
  ] });
  const data = summarizeBreakHistory(prepareBreakHistory(store), null, T0 + 10 * MINUTE);
  const before = JSON.stringify(data), app = create(<BreakAnalyticsPanel data={data} />);
  try {
    const tables = app.root.findAllByType("table");
    expect(tables.map(n => n.props["aria-label"])).toEqual(["Debt by day", "Recorded ratio relationships"]);
    expect(tables.map(n => n.findAllByType("tbody")[0].findAllByType("tr").length)).toEqual([data.days.slice(-31).length, data.ratios.length]);
    for (const table of tables) {
      expect(table.props.className).toBe("break-history-table");
      expect(table.findAllByType("th").every(n => n.props.scope === "col")).toBe(true);
      expect(table.findAllByType("tbody")[0].findAllByType("tr").every(n => n.findAllByType("td").length === 5)).toBe(true);
    }
    expect(JSON.stringify(data)).toBe(before);
    const css = readFileSync("src/frontend/components/ui-refinements.css", "utf8");
    expect(css).toContain(".break-history-grid"); expect(css).toContain("@container break-history (min-width: 60rem)");
    expect(css).toContain("table-layout: fixed"); expect(css).toContain("font-variant-numeric: tabular-nums");
  } finally { app.unmount(); }
});

test("rounded task controls retain the existing add-subtask and delete actions", () => {
  let current = productivity();
  function Harness() { const [store, setStore] = React.useState(current); current = store; return <ProductivityHub store={store} setStore={setStore} timerState={timer()} breakBalance={0} />; }
  const app = create(<Harness />);
  try {
    const field = app.root.findAllByType("input").find(n => n.props.placeholder === "Add subtask")!;
    act(() => field.props.onInput({ target: { value: "Qual subtask" } }));
    const add = app.root.findAllByType("button").find(n => n.props.children === "Add")!;
    expect(add.props.className).toContain("task-inline-action");
    act(() => add.props.onClick()); expect(current.tasks[0].subtasks[0].title).toBe("Qual subtask");
    const remove = app.root.findAllByType("button").find(n => n.props.children === "Delete")!;
    expect(remove.props.className).toContain("task-inline-action");
    act(() => remove.props.onClick()); expect(current.tasks).toHaveLength(0);
    const css = readFileSync("src/frontend/components/ui-refinements.css", "utf8");
    expect(css).toContain(".task-create > summary"); expect(css).toContain(".task-inline-action"); expect(css).toContain("border-radius: .4rem");
  } finally { act(() => app.unmount()); }
});
