import {installCosmeticProfile} from './cosmetic-fixture.ts';
import React from "react";
import { readFileSync } from "node:fs";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { PresentationToast, useTaskCelebration } from "../src/frontend/components/TaskCelebration.tsx";
import { defaults, savePersonalization } from "../src/frontend/utils/personalization.ts";

let r: ReactTestRenderer;
let runtime: ReturnType<typeof useTaskCelebration>;
function Harness() { runtime = useTaskCelebration(false); return runtime.event && <PresentationToast summary={runtime.event.summary} presentation={runtime.event} onClose={runtime.close} />; }
beforeEach(() => { savePersonalization(defaults()); });
afterEach(() => act(() => r?.unmount()));
async function streak() { await act(async () => { r = create(<Harness />); }); await act(async () => runtime.show("", "check-in:today", "streakLogged")); }

test("streak confirmation uses a compact pill without a default media area or repeated copy", async () => {
  await streak();
  expect(r.root.findByProps({ className: "notification task-celebration streak-toast" }).props["data-kind"]).toBe("streakLogged");
  expect(r.root.findByType("strong").children.join("")).toBe("Streak logged");
  expect(r.root.findAllByType("img")).toHaveLength(0);
  expect(r.root.findAllByProps({ role: "status" })).toHaveLength(1);
  expect(JSON.stringify(r.toJSON())).not.toContain("All tasks complete");
});

test("silent check-in confirmation dismisses at two seconds without touching stored check-ins", async () => {
  const before = localStorage.getItem("productivity");
  await streak();
  await act(async () => vi.advanceTimersByTimeAsync(1999)); expect(runtime.event).not.toBeNull();
  await act(async () => vi.advanceTimersByTimeAsync(1)); expect(runtime.event).toBeNull();
  expect(localStorage.getItem("productivity")).toBe(before);
});

test.each([0.5, 20])("selected %ss streak audio leaves a readable two-second confirmation", async seconds => {
  class Clip extends EventTarget {
    duration = seconds; volume = 1; loop = true;
    pause = vi.fn(); removeAttribute = vi.fn(); load = vi.fn();
    play = vi.fn(async () => { this.dispatchEvent(new Event("playing")); setTimeout(() => this.dispatchEvent(new Event("ended")), seconds * 1000); });
    constructor(readonly src: string) { super(); }
  }
  vi.stubGlobal("Audio", Clip);
  const state = defaults(); state.sounds.streakLogged = { mode: "custom", asset: { id: "a".repeat(64), name: "streak.wav", mime: "audio/wav", size: 4 } }; savePersonalization(state);
  const assets = await import("../src/frontend/utils/personalization-assets.ts");
  vi.spyOn(assets.assetRepository, "get").mockResolvedValue(new Blob(["wave"], { type: "audio/wav" }));
  await streak();
  await act(async () => vi.advanceTimersByTimeAsync(1999)); expect(runtime.event).not.toBeNull();
  await act(async () => vi.advanceTimersByTimeAsync(1)); expect(runtime.event).toBeNull();
});

test("the streak lane uses header/focus anchors while general toast placement and motion remain separate", () => {
  const css = readFileSync("src/frontend/style.css", "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].trim() === selector).map(m => m[2]).join(";");
  const compact = rules(".streak-toast");
  expect(compact).toContain("width: max-content"); expect(compact).toContain("padding: 0.3rem 0.5rem");
  expect(compact).not.toMatch(/overflow(?:-[xy])?:|height:|max-height:/);
  const lane = rules(".notification-lane:has(> .streak-toast)");
  expect(lane).toContain("anchor(--streak-header bottom, 5rem)"); expect(lane).toContain("anchor(--streak-focus bottom, 5rem)");
  expect(rules(".streak-toast .task-celebration-copy")).toContain("display: flex");
  expect(rules(".streak-toast .task-celebration-copy p:empty")).toContain("display: none");
  expect(rules(".streak-toast .task-celebration-gif")).toContain("max-height: 1.25rem");
  expect(css).toContain('html[data-jeqqi-motion="Off"]'); expect(css).toContain("prefers-reduced-motion: reduce");
});

beforeEach(()=>installCosmeticProfile(188));
