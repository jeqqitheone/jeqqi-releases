import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { SchoolYoutubeSettings } from "../src/frontend/components/SchoolYoutubeSettings.tsx";
import type { SchoolYoutubeRuntime } from "../src/frontend/hooks/useSchoolYoutube.ts";
import { SchoolController } from "../src/frontend/utils/school-youtube-controller.ts";
import { coldTurkeyFlag, type ColdTurkeyAction } from "../src/frontend/utils/cold-turkey-sync.ts";
import { newSchoolStore, saveSchoolStore, loadSchoolStore, schoolTaskPatch, type SchoolStore } from "../src/frontend/utils/school-youtube.ts";
import { timer, productivity, T0, MINUTE } from "./fixtures.ts";

const renderers: ReactTestRenderer[] = [];
afterEach(() => { act(() => renderers.splice(0).forEach(renderer => renderer.unmount())); });
async function fixture(name: string, pending: SchoolStore["pending"] = null) {
  const store = newSchoolStore();
  saveSchoolStore({ ...store, settings: { ...store.settings, enabled: true, blockName: name }, pending });
  let now = T0;
  const adapter = vi.fn(async (blockName: string, action: ColdTurkeyAction) => ({ success: true, mock: false, exitCode: 0, error: null,
    dispatch: { blockName, action, args: [coldTurkeyFlag(action), blockName] as [string, string] } }));
  const controller = new SchoolController(adapter, () => now);
  const input = { task: schoolTaskPatch({ ...productivity().tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * MINUTE), state: timer({ mode: "working" }), adapterUsable: true, pending: false };
  const gate = { runtimeId: "name-qual", mock: false, generalName: "General Block" };
  const runtime = () => ({ status: controller.status, dev: false, error: null,
    eligibility: () => controller.eligibility(input), reconcile: () => controller.tick(input, gate),
    end: () => controller.end(input, gate), retry: () => controller.retry(input, gate) } as unknown as SchoolYoutubeRuntime);
  await controller.tick(input, gate);
  await controller.grant(15, "Lecture", input, gate);
  let renderer!: ReactTestRenderer;
  act(() => { renderer = create(<SchoolYoutubeSettings runtime={runtime()} generalName={gate.generalName} now={now} />); });
  renderers.push(renderer);
  const update = () => { act(() => renderer.update(<SchoolYoutubeSettings runtime={runtime()} generalName={gate.generalName} now={now} />)); };
  const active = () => renderer.root.find(node => node.type === "div" && Array.isArray(node.props.children) && node.props.children[0] === "Active saved block: ").findByType("code").props.children;
  const text = () => JSON.stringify(renderer.toJSON());
  return { renderer, controller, adapter, input, gate, active, text, update, runtime,
    setTime: (value: number) => { now = value; } };
}

test.each(["Study Videos", "Study videos", "Lecture  Notes", "Notes — Σχολή"])("saved configurable name %j is displayed and dispatched literally outside Dev diagnostics", async name => {
  const f = await fixture(name);
  expect(f.active()).toBe(JSON.stringify(name));
  expect(f.renderer.root.findByProps({ "aria-label": "School YouTube block name" }).props.value).toBe(name);
  expect(f.adapter.mock.calls).toEqual([[name, "grant_delay_break"]]);
  expect(loadSchoolStore().settings.blockName).toBe(name);
  expect(f.text()).not.toContain("School YouTube Dev diagnostics");
  expect(f.text()).toContain("Copy the block name exactly from Cold Turkey, including capitalization and spaces.");
  expect(f.text()).toContain("Grant process exited 0");
  expect(f.text()).toContain("External block state: Unverified");
});

test("a case-distinct pending replacement has its own name and effective time while the active name remains authoritative", async () => {
  const pending = { id: "pending-name", effectiveAt: T0 + MINUTE, patch: { blockName: "Study Videos" } };
  const f = await fixture("Study videos", pending);
  expect(f.renderer.root.findByProps({ "aria-label": "School YouTube block name" }).props.value).toBe("Study Videos");
  expect(f.active()).toBe(JSON.stringify("Study videos"));
  const panel = f.renderer.root.findByProps({ className: "school-youtube-pending" });
  const row = panel.findByType("li");
  expect(row.props.children[0]).toBe("Pending replacement block name");
  expect(row.findByType("code").props.children).toBe(JSON.stringify("Study Videos"));
  expect(f.text()).toContain(new Date(pending.effectiveAt).toLocaleString());
  expect(f.adapter.mock.calls).toEqual([["Study videos", "grant_delay_break"]]);
  expect(loadSchoolStore().pending).toEqual(pending);
  expect(f.text()).not.toContain("School YouTube Dev diagnostics");
});

test("an unsaved case-only draft edit cannot change the displayed active name or dispatch", async () => {
  const f = await fixture("Study Videos");
  act(() => f.renderer.root.findByProps({ "aria-label": "School YouTube block name" }).props.onChange({ target: { value: "Study videos" } }));
  expect(f.renderer.root.findByProps({ "aria-label": "School YouTube block name" }).props.value).toBe("Study videos");
  expect(f.active()).toBe(JSON.stringify("Study Videos"));
  expect(loadSchoolStore().settings.blockName).toBe("Study Videos");
  expect(f.adapter.mock.calls).toEqual([["Study Videos", "grant_delay_break"]]);
  expect(f.renderer.root.findAllByProps({ className: "school-youtube-pending" })).toHaveLength(0);
});

test("case-only Save retains the active name through Strict delay and the shared tick updates it when due", async () => {
  const f = await fixture("Study videos");
  act(() => f.renderer.root.findByProps({ "aria-label": "School YouTube block name" }).props.onChange({ target: { value: "Study Videos" } }));
  await act(async () => { await f.renderer.root.findAllByType("button").find(node => node.props.children === "Save")!.props.onClick(); });
  f.update();
  const pending = loadSchoolStore().pending!;
  expect(pending.patch.blockName).toBe("Study Videos");
  expect(pending.effectiveAt).toBe(T0 + 24 * 60 * MINUTE);
  expect(loadSchoolStore().settings.strict).toBe(true);
  expect(f.active()).toBe(JSON.stringify("Study videos"));
  await act(async () => { await f.renderer.root.findAllByType("button").find(node => node.props.children === "End access now")!.props.onClick(); });
  f.update();
  expect(f.adapter.mock.calls).toEqual([["Study videos", "grant_delay_break"], ["Study videos", "revoke_delay_break"]]);
  f.setTime(pending.effectiveAt - 1); await f.controller.tick(f.input, f.gate); f.update();
  expect(f.active()).toBe(JSON.stringify("Study videos"));
  f.setTime(pending.effectiveAt); await f.controller.tick(f.input, f.gate); f.update();
  expect(f.active()).toBe(JSON.stringify("Study Videos"));
  expect(f.adapter.mock.calls.at(-1)).toEqual(["Study videos", "revoke_delay_break"]);
  expect(loadSchoolStore().pending).toBe(null);
  expect(f.renderer.root.findAllByProps({ className: "school-youtube-pending" })).toHaveLength(0);
});

test("a pending non-name setting keeps the active name visible without inventing a name replacement", async () => {
  const f = await fixture("Study Videos", { id: "pending-cap", effectiveAt: T0 + MINUTE, patch: { dailyCap: 90 } });
  expect(f.active()).toBe(JSON.stringify("Study Videos"));
  expect(f.text()).toContain("Pending relaxation");
  expect(f.text()).not.toContain("Pending replacement block name");
  expect(loadSchoolStore().settings.dailyCap).toBe(60);
});
