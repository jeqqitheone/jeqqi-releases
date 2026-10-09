import React from "react";
import { readFileSync } from "node:fs";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TaskCelebration, useTaskCelebration } from "../src/frontend/components/TaskCelebration.tsx";

class Clip extends EventTarget {
  static instances: Clip[] = [];
  static reject = false;
  static throwOnPlay = false;
  static duration = 8;
  duration = Clip.duration;
  loop = true;
  volume = 1;
  pause = vi.fn();
  removeAttribute = vi.fn();
  load = vi.fn();
  play = vi.fn(() => {
    if (Clip.throwOnPlay) throw new Error("Playback failed");
    if (Clip.reject) return Promise.reject(new Error("Autoplay denied"));
    this.dispatchEvent(new Event("playing"));
    return Promise.resolve();
  });
  constructor(readonly src: string) { super(); Clip.instances.push(this); }
}
let r: ReactTestRenderer;
let runtime: ReturnType<typeof useTaskCelebration>;
function Harness() {
  runtime = useTaskCelebration();
  return <>{runtime.event && <TaskCelebration summary={runtime.event.summary} onClose={runtime.close} />}</>;
}
beforeEach(() => {
  Clip.instances = []; Clip.reject = false; Clip.throwOnPlay = false; Clip.duration = 8;
  vi.stubGlobal("Audio", Clip);
  act(() => { r = create(<Harness />); });
});
afterEach(() => act(() => r.unmount()));
const show = (id = "task:completed") => act(() => runtime.show("2 tasks \u00b7 39s focused", id));
const text = () => JSON.stringify(r.toJSON());

test("local celebration shows the exact quote and summary and plays one non-looping clip", () => {
  show();
  expect(text()).toContain("All tasks complete");
  expect(text()).toContain("You\u2019re incredible. You did really well, all on your own.");
  expect(text()).toContain("2 tasks \u00b7 39s focused");
  for (const redundant of ["All actionable tasks completed.", "Tasks completed:", "focused Work"]) expect(text()).not.toContain(redundant);
  expect(r.root.findByType("img").props.src).toContain("goku-good-job.gif");
  expect(Clip.instances[0].src).toContain("goku-good-job.wav");
  expect(Clip.instances[0].loop).toBe(false); expect(Clip.instances[0].play).toHaveBeenCalledTimes(1);
  expect(r.root.findAllByProps({ "aria-modal": true })).toHaveLength(0);
});

test("normal playback outlives ordinary toast timeout and ended closes and releases the clip", async () => {
  show(); const clip = Clip.instances[0];
  await act(async () => vi.advanceTimersByTimeAsync(5000));
  expect(r.root.findAllByType(TaskCelebration)).toHaveLength(1);
  act(() => clip.dispatchEvent(new Event("ended")));
  expect(r.root.findAllByType(TaskCelebration)).toHaveLength(0);
  expect(clip.pause).toHaveBeenCalledTimes(1);
  expect(clip.removeAttribute).toHaveBeenCalledWith("src"); expect(clip.load).toHaveBeenCalledTimes(1);
  act(() => clip.dispatchEvent(new Event("playing")));
  expect(vi.getTimerCount()).toBe(0);
});

test("duplicate and overlapping events are consumed without audio overlap or later replay", () => {
  act(() => { runtime.show("summary", "one"); runtime.show("summary", "one"); runtime.show("other", "two"); });
  expect(Clip.instances).toHaveLength(1); expect(r.root.findAllByType(TaskCelebration)).toHaveLength(1);
  act(() => Clip.instances[0].dispatchEvent(new Event("ended")));
  act(() => { runtime.show("summary", "one"); runtime.show("other", "two"); });
  expect(Clip.instances).toHaveLength(1); expect(runtime.event).toBeNull();
  show("three"); expect(Clip.instances).toHaveLength(2);
});

test("rerender does not replay and a restored idle mount starts no celebration", () => {
  show(); act(() => r.update(<Harness />));
  expect(Clip.instances).toHaveLength(1); expect(Clip.instances[0].play).toHaveBeenCalledTimes(1);
  act(() => r.unmount()); act(() => { r = create(<Harness />); });
  expect(runtime.event).toBeNull(); expect(Clip.instances).toHaveLength(1);
});

test.each(["rejection", "throw", "error", "abort"])("audio %s leaves readable text then dismisses without breaking the caller", async mode => {
  Clip.reject = mode === "rejection"; Clip.throwOnPlay = mode === "throw";
  await act(async () => runtime.show("summary", "one"));
  ["error", "abort"].includes(mode) && act(() => Clip.instances[0].dispatchEvent(new Event(mode)));
  expect(text()).toContain("You\u2019re incredible.");
  await act(async () => vi.advanceTimersByTimeAsync(4100));
  expect(runtime.event).toBeNull();
});

test("unknown duration or hung playback cannot leave a stuck toast", async () => {
  Clip.duration = Number.NaN; show();
  await act(async () => vi.advanceTimersByTimeAsync(10100));
  expect(runtime.event).toBeNull();
  Clip.duration = 8; show("two");
  await act(async () => vi.advanceTimersByTimeAsync(13100));
  expect(runtime.event).toBeNull();
});

test("keyboard dismissal stops audio and teardown clears all resources", () => {
  show(); const clip = Clip.instances[0];
  act(() => r.root.findByType("button").props.onClick());
  expect(runtime.event).toBeNull(); expect(clip.pause).toHaveBeenCalledTimes(1); expect(vi.getTimerCount()).toBe(0);
  show("two"); act(() => r.unmount());
  expect(Clip.instances[1].pause).toHaveBeenCalledTimes(1); expect(vi.getTimerCount()).toBe(0);
});


test("late play rejection after teardown cannot schedule a ghost dismissal", async () => {
  let reject!: (error: Error) => void;
  vi.spyOn(Clip.prototype, "dispatchEvent");
  vi.stubGlobal("Audio", class extends Clip {
    play = vi.fn(() => new Promise<void>((_, fail) => { reject = fail; }));
  });
  show(); act(() => r.unmount());
  await act(async () => reject(new Error("Late autoplay denial")));
  expect(vi.getTimerCount()).toBe(0);
});

test("the GIF toast waits for actual playing, while a pending grant cannot stack another clip", () => {
  vi.stubGlobal("Audio", class extends Clip { play = vi.fn(async () => {}); });
  show();
  expect(runtime.event).toBeNull();
  expect(r.root.findAllByType(TaskCelebration)).toHaveLength(0);
  show(); show("overlap");
  expect(Clip.instances).toHaveLength(1);
  act(() => Clip.instances[0].dispatchEvent(new Event("playing")));
  expect(r.root.findAllByType(TaskCelebration)).toHaveLength(1);
  act(() => Clip.instances[0].dispatchEvent(new Event("ended")));
  expect(runtime.event).toBeNull();
});

test("Goku uses active bundled assets and scales media/text without an internal scrollbar", () => {
  const css = readFileSync("src/frontend/style.css", "utf8");
  const rule = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rule(".notification")).toContain("overflow: visible");
  expect(rule(".notification")).not.toMatch(/max-height:|overflow(?:-y)?:\s*(auto|scroll|hidden)/);
  expect(rule(".task-celebration")).not.toMatch(/overflow(?:-y)?:|max-height:/);
  expect(rule(".task-celebration .task-celebration-gif")).toContain("max-height: 5rem");
  expect(rule(".task-celebration .task-celebration-gif")).toContain("object-fit: contain");
  expect(rule(".task-celebration-copy")).toContain("min-width: 0");
  expect(rule(".task-celebration-summary")).toContain("white-space: normal");
  expect(rule(".task-celebration-summary")).not.toMatch(/overflow(?:-x|-y)?:\s*(auto|scroll|hidden)|max-height:/);
  const source = readFileSync("src/frontend/components/TaskCelebration.tsx", "utf8");
  expect(source).not.toContain("target/");
  expect(source).toContain("../assets/celebrations/goku-good-job.gif?url");
  expect(readFileSync("src/frontend/utils/presentation-events.ts", "utf8")).toContain("../assets/celebrations/goku-good-job.wav?url");
});
