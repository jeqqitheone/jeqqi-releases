import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { applyManualCommand } from "../src/frontend/utils/manual-accounting.ts";
import * as historical from "../src/frontend/utils/break-analytics.ts";
import { T0, MINUTE, productivity, timer } from "./fixtures.ts";

const renderers = new Set<ReactTestRenderer>();
afterEach(() => { act(() => { for (const app of renderers) app.unmount(); }); renderers.clear(); });
const text = (app: ReactTestRenderer) => app.root.findAll(node => typeof node.type === "string").flatMap(node => node.children.filter(child => typeof child === "string")).join(" ");
const click = (app: ReactTestRenderer, label: string) => act(() => app.root.findAllByType("button").find(node => node.props.children === label)!.props.onClick());
const fixture = () => productivity({ timelineEvents: [
  { id: "start", type: "break_started", timestamp: new Date(T0).toISOString(), metadata: { balanceAtStart: 0, ratio: 3 } },
  { id: "stop", type: "break_ended", timestamp: new Date(T0 + 10 * MINUTE).toISOString(), metadata: { balanceAtEnd: -10 } },
  { id: "off", type: "off_duty_started", timestamp: new Date(T0 + 10 * MINUTE).toISOString(), metadata: { balanceAtEnd: -10 } },
] });
function mount(store = productivity()) {
  let app!: ReactTestRenderer;
  act(() => { app = create(<ProductivityHub store={store} setStore={vi.fn()} timerState={timer({ savedBreakMinutes: -99 })} breakBalance={-99} />); });
  renderers.add(app); click(app, "Dashboard"); click(app, "Analytics"); return app;
}

test("historical metrics occupy the existing Analytics workspace alongside a separate live Debt Overview", () => {
  const app = mount(fixture());
  expect(app.root.findAllByProps({ "data-workspace-view": "dashboard" })).toHaveLength(1);
  for (const label of ["Break Overview", "Break earned", "Break taken", "Break utilization", "Break overrun", "Net Work/Break activity", "Debt",
    "Debt episodes", "Deepest debt", "Total time below zero", "Average debt depth", "Total debt repaid",
    "Average repayment duration", "Longest repayment duration", "Debt episodes fully repaid", "Unresolved episodes", "Patterns"])
    expect(text(app)).toContain(label);
  for (const phrase of ["Current Break Balance", "Current Break balance", "Break earned at ratio", "-99", "Renovatio", "Tempus", "Debitum"])
    expect(text(app)).not.toContain(phrase);
});

test("import-only Focus stays broad Focus and wallet analytics clearly report insufficient data", () => {
  const app = mount(productivity({ segments: [{ taskId: null, startedAt: new Date(T0 - 60 * MINUTE).toISOString(), endedAt: new Date(T0).toISOString() }] }));
  expect(text(app)).toContain("1 h"); expect(text(app)).toContain("Insufficient accounting data");
  expect(text(app)).toContain("Imported Focus does not create Break or debt history.");
});

test("legacy Work without ratio or balance metadata does not display invented zero earnings", () => {
  const app = mount(productivity({ timelineEvents: [
    { id: "old-start", type: "focus_started", timestamp: new Date(T0 - 60 * MINUTE).toISOString() },
    { id: "old-stop", type: "focus_stopped", timestamp: new Date(T0 - 30 * MINUTE).toISOString() },
  ] }));
  const metric = app.root.findAll(node => node.props["data-metric"] === "Break earned")[0];
  expect(metric.findByType("strong").children[0]).toBe("Not recorded");
  expect(metric.findByType("strong").findByProps({ role: "tooltip" }).children.join("")).toBe("Some older records don't contain enough detail to calculate this accurately.");
  expect(text(app)).toContain("Activity totals are incomplete; utilization is unavailable.");
});

test("existing period buttons filter historical activity", () => {
  const old = fixture(); old.timelineEvents = old.timelineEvents.map(event => ({ ...event, timestamp: new Date(Date.parse(event.timestamp) - 10 * 1440 * MINUTE).toISOString() }));
  const app = mount(old);
  expect(text(app)).toContain("No accounting activity in this period");
  click(app, "All"); expect(text(app)).toContain("10m");
  click(app, "Today"); expect(text(app)).toContain("No accounting activity in this period");
});

test("corrections are labelled separately and never called Work repayment", () => {
  vi.setSystemTime(T0 + 20 * MINUTE);
  const corrected = applyManualCommand(fixture(), { action: "add", id: "adjust", entryId: "adjust", data: {
    kind: "wallet_adjustment", delta: 10, date: "2026-10-01", note: "" } }, T0 + 15 * MINUTE);
  const app = mount(corrected);
  expect(text(app)).toContain("Resolved by adjustment"); expect(text(app)).toContain("Manual correction");
  const group = app.root.findByProps({ "aria-label": "Historical borrowing" });
  const repayment = group.findAll(node => node.props["data-metric"] === "Debt episodes fully repaid")[0];
  expect(repayment.findByType("strong").children).toEqual(["0"]);
});

test("timer ticks and Behavior Day-only renders do not re-prepare or rescan debt history", () => {
  const prepare = vi.spyOn(historical, "prepareBreakHistory"); const summarize = vi.spyOn(historical, "summarizeBreakHistory");
  const data = fixture(); const app = mount(data);
  const preparations = prepare.mock.calls.length; const summaries = summarize.mock.calls.length;
  act(() => { vi.advanceTimersByTime(1000); });
  act(() => { app.update(<ProductivityHub store={{ ...data, behaviorDays: [] }} setStore={vi.fn()} timerState={timer()} breakBalance={0} />); });
  expect(prepare).toHaveBeenCalledTimes(preparations); expect(summarize).toHaveBeenCalledTimes(summaries);
  prepare.mockRestore(); summarize.mockRestore();
});

test("new manual postings refresh the cutoff immediately without waiting for the next timer tick", () => {
  const original = productivity({ timelineEvents: [{ id: "baseline", type: "off_duty_started", timestamp: new Date(T0 - MINUTE).toISOString(), metadata: { balanceAtEnd: 0 } }] });
  const app = mount(original); vi.setSystemTime(T0 + 20 * MINUTE);
  const posted = applyManualCommand(original, { action: "add", id: "post", entryId: "post", data: { kind: "break", date: "2026-10-01", minutes: 10, note: "" } }, Date.now());
  act(() => { app.update(<ProductivityHub store={posted} setStore={vi.fn()} timerState={timer()} breakBalance={-10} />); });
  const metric = app.root.findAll(node => node.props["data-metric"] === "Debt episodes")[0];
  expect(metric.findByType("strong").children).toEqual(["1"]);
});
