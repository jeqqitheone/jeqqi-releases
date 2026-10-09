/** @jsxImportSource react */
import React from "react";
import { expect, test, vi } from "vitest";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { LifetimeWorkCorrection, LifetimeCorrectionHistory } from "../src/frontend/components/LifetimeWorkCorrection.tsx";
import { correctLifetimeWork } from "../src/frontend/utils/lifetime-corrections.ts";
import { productivity, timer, T0, MINUTE, TASK_ID } from "./fixtures.ts";
import { behaviorDate } from "../src/frontend/utils/behavior-days.ts";

const stamp = (at: number) => new Date(at).toISOString();
const now = T0 + 86400000;
function setup() {
  vi.stubGlobal("document", { activeElement: null });
  const store = productivity({ timelineEvents: [
    { id: "past-start", type: "focus_started", timestamp: stamp(T0), metadata: { behaviorVersion: 1, breakFraction: 1 / 3, taskId: TASK_ID, balanceMinutes: 0 } },
    { id: "past-end", type: "focus_stopped", timestamp: stamp(T0 + 30 * MINUTE), metadata: { behaviorVersion: 1, breakFraction: 1 / 3, taskId: TASK_ID, balanceMinutes: 10 } },
  ], segments: [{ taskId: TASK_ID, startedAt: stamp(T0), endedAt: stamp(T0 + 30 * MINUTE) }] });
  const timerState = timer({ mode: "tracking_paused", trackingPausedAt: now, sessionStartedAt: now, sessionId: "current", savedBreakMinutes: 2, totalWorkTime: 35 });
  const onApply = vi.fn(); let renderer!: ReactTestRenderer;
  act(() => { renderer = create(<LifetimeWorkCorrection store={store} timerState={timerState} now={now} onApply={onApply} />); });
  return { store, timerState, onApply, renderer };
}
const button = (renderer: ReactTestRenderer, label: string) => renderer.root.findAllByType("button").find(node => node.props.children === label || node.props["aria-label"] === label)!;
const click = (renderer: ReactTestRenderer, label: string) => act(() => button(renderer, label).props.onClick());
const submit = (renderer: ReactTestRenderer) => act(() => renderer.root.findByType("form").props.onSubmit({ preventDefault: vi.fn() }));
const text = (renderer: ReactTestRenderer) => JSON.stringify(renderer.toJSON());

test("Lifetime Stats action explains past-only correction through the accessible info control", () => {
  const app = setup();
  expect(button(app.renderer, "Adjust Lifetime Work")).toBeDefined();
  expect(text(app.renderer)).toContain("Your current session is left unchanged.");
  click(app.renderer, "Adjust Lifetime Work");
  expect(app.renderer.root.findByProps({ role: "dialog" }).props["aria-modal"]).toBe(true);
  expect(text(app.renderer)).toContain("Historical Work available:");
  expect(app.renderer.root.findByProps({ "aria-label": "Date" }).props.value).toBe(behaviorDate(T0));
  expect(app.onApply).not.toHaveBeenCalled();
});

test("preview presents original earning reversal and resulting debt without changing stored records", () => {
  const app = setup(); const before = structuredClone(app.store);
  click(app.renderer, "Adjust Lifetime Work");
  act(() => app.renderer.root.findByProps({ "aria-label": "Remove tracked Work" }).props.onChange({ target: { value: "15m" } }));
  submit(app.renderer);
  expect(text(app.renderer)).toContain("Historical Work corrected");
  expect(text(app.renderer)).toContain("-5m");
  expect(text(app.renderer)).toContain("-3m");
  expect(app.store).toEqual(before); expect(app.onApply).not.toHaveBeenCalled();
});

test("repeated rapid confirmation dispatches one immutable command and preserves the optional note", () => {
  const app = setup(); click(app.renderer, "Adjust Lifetime Work");
  act(() => app.renderer.root.findByProps({ "aria-label": "Note" }).props.onChange({ target: { value: "Exact owner correction note" } }));
  submit(app.renderer);
  const confirm = button(app.renderer, "Apply correction");
  act(() => { confirm.props.onClick(); confirm.props.onClick(); });
  expect(app.onApply).toHaveBeenCalledTimes(1);
  expect(app.onApply.mock.calls[0][0]).toMatchObject({ date: behaviorDate(T0), taskId: TASK_ID, minutes: 5, note: "Exact owner correction note" });
  expect(app.renderer.root.findAllByProps({ role: "dialog" })).toHaveLength(0);
});

test("over-removal and current-session dates keep the editor disabled", () => {
  const app = setup(); click(app.renderer, "Adjust Lifetime Work");
  act(() => app.renderer.root.findByProps({ "aria-label": "Remove tracked Work" }).props.onChange({ target: { value: "31m" } }));
  expect(button(app.renderer, "Preview").props.disabled).toBe(true);
  act(() => app.renderer.root.findByProps({ "aria-label": "Date" }).props.onChange({ target: { value: behaviorDate(now) } }));
  expect(button(app.renderer, "Preview").props.disabled).toBe(true);
  expect(app.onApply).not.toHaveBeenCalled();
});

test("closing or canceling a preview cannot apply accounting", () => {
  const app = setup(); click(app.renderer, "Adjust Lifetime Work"); submit(app.renderer);
  click(app.renderer, "Cancel"); expect(app.renderer.root.findAllByType("form")).toHaveLength(1);
  click(app.renderer, "Close"); expect(app.onApply).not.toHaveBeenCalled();
});

test("correction history shows the historical scope, original reversal, note and wallet consequence once", () => {
  const app = setup();
  const result = correctLifetimeWork(app.store, app.timerState, { id: "history", date: behaviorDate(T0), taskId: TASK_ID, minutes: 15, note: "Owner note" }, now);
  let history!: ReactTestRenderer; act(() => { history = create(<LifetimeCorrectionHistory store={result.store} />); });
  expect(text(history).match(/Historical Work corrected/g)).toHaveLength(1);
  expect(text(history)).toContain(behaviorDate(T0)); expect(text(history)).toContain("Opus");
  expect(text(history)).toContain("-15m"); expect(text(history)).toContain("-5m");
  expect(text(history)).toContain("Owner note"); expect(text(history)).toContain("Wallet:");
});
