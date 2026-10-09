import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { HelpText } from "../src/frontend/components/HelpText.tsx";
import { TUTORIAL_STEPS, tutorialPlacement, tutorialWidth, revealTutorialTarget, TUTORIAL_PREFERENCE } from "../src/frontend/utils/tutorial.ts";
import { SettingsLink } from "../src/frontend/components/SettingsLink.tsx";
import { hourLabel } from "../src/frontend/utils/hour-label.ts";

vi.mock("react-dom", () => ({ createPortal: (element: React.ReactNode) => element }));
const renderers = new Set<ReactTestRenderer>();
const keyHandlers = new Set<(event: KeyboardEvent) => void>();
let target: any;
let main: any;
let focus: ReturnType<typeof vi.fn>;
let onActiveChange: ReturnType<typeof vi.fn>;
beforeEach(() => {
  focus = vi.fn(); onActiveChange = vi.fn();
  main = { inert: false };
  target = { parentElement: null, hidden: false, getBoundingClientRect: () => ({ left: 30, top: 60, right: 90, bottom: 100, width: 60, height: 40 }), scrollTop: 0, scrollHeight: 40, clientHeight: 40, scrollWidth: 60, clientWidth: 60 };
  vi.stubGlobal("document", { body: {}, activeElement: { focus }, querySelector: (selector: string) => selector === ".main-screen" ? main : target,
    addEventListener: (event: string, handler: any) => event === "keydown" && keyHandlers.add(handler),
    removeEventListener: (event: string, handler: any) => event === "keydown" && keyHandlers.delete(handler) });
  vi.stubGlobal("window", { innerWidth: 1000, innerHeight: 760, addEventListener: vi.fn(), removeEventListener: vi.fn(), requestAnimationFrame: (fn: FrameRequestCallback) => { fn(0); return 1; }, cancelAnimationFrame: vi.fn() });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("getComputedStyle", () => ({ overflowY: "auto", overflowX: "hidden" }));
});
afterEach(() => { act(() => { for (const renderer of renderers) renderer.unmount(); }); renderers.clear(); keyHandlers.clear(); });
const button = (renderer: ReactTestRenderer, label: string) => renderer.root.findAllByType("button").find(node => node.props.children === label || node.props["aria-label"] === label)!;
const click = (renderer: ReactTestRenderer, label: string) => act(() => button(renderer, label).props.onClick());
function mount() { let renderer!: ReactTestRenderer; act(() => { renderer = create(<HelpText onActiveChange={onActiveChange} />); }); renderers.add(renderer); return renderer; }

test("Getting Started launches an inert explanatory spotlight with 11 broad concepts", () => {
  const renderer = mount(); expect(renderer.root.findAllByProps({ role: "dialog" })).toHaveLength(0);
  click(renderer, "Getting Started");
  expect(TUTORIAL_STEPS).toHaveLength(11);
  expect(TUTORIAL_STEPS.map(step => step.id)).toEqual(["check-in", "session", "ratio", "wallet", "tasks", "planning", "filter-sort", "adjust-time", "analytics-history", "focus", "settings"]);
  expect(renderer.root.findByProps({ role: "dialog" }).props["aria-modal"]).toBe(true);
  expect(renderer.root.findByProps({ className: "tutorial-spotlight" }).props["data-target"]).toBe("check-in");
  expect(main.inert).toBe(true); expect(onActiveChange).toHaveBeenLastCalledWith(true);
  expect(localStorage.getItem(TUTORIAL_PREFERENCE)).toBeNull();
});
test("Next, Back, Skip/Exit and restart preserve ordinary actions and save only UI preference", () => {
  localStorage.setItem("productivity", "untouched"); localStorage.setItem("timer", "untouched");
  const renderer = mount(); click(renderer, "Getting Started"); click(renderer, "Next");
  expect(renderer.root.findByProps({ className: "tutorial-spotlight" }).props["data-target"]).toBe("session");
  click(renderer, "Back"); expect(renderer.root.findByProps({ className: "tutorial-spotlight" }).props["data-target"]).toBe("check-in");
  click(renderer, "Skip / Exit"); expect(renderer.root.findAllByProps({ role: "dialog" })).toHaveLength(0);
  expect(JSON.parse(localStorage.getItem(TUTORIAL_PREFERENCE)!)).toMatchObject({ version: 1, status: "skipped" });
  expect(main.inert).toBe(false); expect(focus).toHaveBeenCalled();
  click(renderer, "Getting Started"); expect(renderer.root.findByProps({ className: "tutorial-spotlight" }).props["data-target"]).toBe("check-in");
  expect(localStorage.getItem("productivity")).toBe("untouched"); expect(localStorage.getItem("timer")).toBe("untouched");
});
test("finishing persists completion and reload never automatically launches", () => {
  const renderer = mount(); click(renderer, "Getting Started");
  for (let index = 1; index < TUTORIAL_STEPS.length; index++) click(renderer, "Next");
  click(renderer, "Exit"); expect(JSON.parse(localStorage.getItem(TUTORIAL_PREFERENCE)!)).toMatchObject({ status: "completed" });
  const reloaded = mount(); expect(reloaded.root.findAllByProps({ role: "dialog" })).toHaveLength(0);
});
test("Escape closes and keyboard focus remains in tutorial", () => {
  const renderer = mount(); click(renderer, "Getting Started");
  const preventDefault = vi.fn();
  for (const handler of keyHandlers) handler({ key: "Escape", preventDefault } as unknown as KeyboardEvent);
  expect(renderer.root.findAllByProps({ role: "dialog" })).toHaveLength(0); expect(preventDefault).toHaveBeenCalled();
});
test("popover chooses available space and stays within viewport", () => {
  const left = tutorialPlacement({ left: 8, top: 200, right: 40, bottom: 230 }, { width: 300, height: 160 }, { width: 1000, height: 760 });
  const right = tutorialPlacement({ left: 930, top: 200, right: 970, bottom: 230 }, { width: 300, height: 160 }, { width: 1000, height: 760 });
  expect(left.side).toBe("right"); expect(right.side).toBe("left");
  for (const result of [left, right]) { expect(result.left).toBeGreaterThanOrEqual(8); expect(result.top).toBeGreaterThanOrEqual(8); expect(result.left + 300).toBeLessThanOrEqual(992); }
});
test("hidden workspace target is temporarily revealed and only internal scrolling changes", () => {
  const parent = { hidden: true, parentElement: null, scrollTop: 0, scrollHeight: 500, clientHeight: 100, scrollWidth: 100, clientWidth: 100,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 }) };
  target.parentElement = parent; target.getBoundingClientRect = () => ({ left: 10, top: 200, right: 90, bottom: 230, width: 80, height: 30 });
  const restore = revealTutorialTarget(target); expect(parent.hidden).toBe(false); expect(parent.scrollTop).toBeGreaterThan(0);
  restore(); expect(parent.hidden).toBe(true); expect(parent.scrollTop).toBe(0);
});
test("tutorial is theme aware, honors all motion levels and has no native/action dispatch", () => {
  const css = readFileSync("src/frontend/components/tutorial.css", "utf8");
  for (const token of ["--jeqqi-panel", "--jeqqi-accent", "--jeqqi-panel-text", 'data-jeqqi-motion="Full"', 'data-jeqqi-motion="Reduced"', "prefers-reduced-motion", "focus-visible"]) expect(css).toContain(token);
  const source = readFileSync("src/frontend/components/SpotlightTutorial.tsx", "utf8");
  for (const forbidden of ["invoke(", "saveProductivity", "saveState", "onTaskChange", "TimerActions", "logCheckIn", "schoolBegin"]) expect(source).not.toContain(forbidden);
  expect(source).toContain("inert"); expect(source).toContain("Tab");
});
test("all Time of day labels use correct 12-hour AM/PM display", () => {
  expect(Array.from({ length: 24 }, (_, hour) => hourLabel(hour))).toEqual(["12 AM", "1 AM", "2 AM", "3 AM", "4 AM", "5 AM", "6 AM", "7 AM", "8 AM", "9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM", "5 PM", "6 PM", "7 PM", "8 PM", "9 PM", "10 PM", "11 PM"]);
});

test("Settings gear preserves its exact destination, theme hook and accessible label", () => {
  const renderer = create(<SettingsLink />); renderers.add(renderer);
  const link = renderer.root.findByType("a");
  expect(link.props.href).toBe("/settings.html"); expect(link.props["aria-label"]).toBe("Settings"); expect(link.props.title).toBe("Settings");
  expect(link.props.className).toContain("header-action header-settings"); expect(link.findByType("svg").props["aria-hidden"]).toBe("true");
  expect(link.children.filter(child => typeof child === "string")).toHaveLength(0);
});

test("a broad task spotlight gets a narrower popover instead of overlap on smaller desktop widths", () => {
  const rect = { left: 285, top: 92, right: 769, bottom: 554 };
  const viewport = { width: 776, height: 561 }; const width = tutorialWidth(rect, viewport);
  const placement = tutorialPlacement(rect, { width, height: 190 }, viewport);
  expect(width).toBe(261); expect(placement.side).toBe("left"); expect(placement.left + width).toBeLessThan(rect.left);
});

test("Tab and Shift+Tab wrap between tutorial controls without focusing ordinary UI", () => {
  const first = { focus: vi.fn() }; const last = { focus: vi.fn() };
  const dialog = { getBoundingClientRect: () => ({ height: 160 }), querySelector: () => first, querySelectorAll: () => [first, last] };
  let renderer!: ReactTestRenderer;
  act(() => { renderer = create(<HelpText />, { createNodeMock: element => element.props.className === "tutorial-popover" ? dialog : null }); });
  renderers.add(renderer); click(renderer, "Getting Started");
  const preventDefault = vi.fn();
  Object.assign(document, { activeElement: last });
  for (const handler of keyHandlers) handler({ key: "Tab", shiftKey: false, preventDefault } as unknown as KeyboardEvent);
  expect(first.focus).toHaveBeenCalledTimes(2); expect(preventDefault).toHaveBeenCalledOnce();
  Object.assign(document, { activeElement: first });
  for (const handler of keyHandlers) handler({ key: "Tab", shiftKey: true, preventDefault } as unknown as KeyboardEvent);
  expect(last.focus).toHaveBeenCalledOnce(); expect(preventDefault).toHaveBeenCalledTimes(2);
});
test("each supplied concept advances to its own authoritative target and concise description", () => {
  const renderer = mount(); click(renderer, "Getting Started");
  for (const [index, step] of TUTORIAL_STEPS.entries()) {
    expect(renderer.root.findByProps({ className: "tutorial-spotlight" }).props["data-target"]).toBe(step.id);
    expect(renderer.root.findByProps({ id: "tutorial-description" }).props.children).toBe(step.text);
    index < TUTORIAL_STEPS.length - 1 && click(renderer, "Next");
  }
});

test("step six uses a stable Tasks fallback without an active task", () => {
  const selectors:string[]=[];
  Object.assign(document,{querySelector:(selector:string)=>{selectors.push(selector);return selector===".main-screen"?main:selector===".active-task-panel"?null:target;}});
  const renderer=mount(); click(renderer,"Getting Started"); for(let i=0;i<5;i++)click(renderer,"Next");
  expect(selectors).toContain(".task-browser"); expect(TUTORIAL_STEPS[5].fallback).toBe(".task-browser");
  expect(renderer.root.findByProps({className:"tutorial-spotlight"}).props["data-target"]).toBe("planning");
  click(renderer,"Skip / Exit"); expect(main.inert).toBe(false);
});
test("Back and Next cross the removed School step directly between Focus and Settings",()=>{
  const renderer=mount();click(renderer,"Getting Started");for(let i=0;i<9;i++)click(renderer,"Next");
  click(renderer,"Next");expect(renderer.root.findByProps({className:"tutorial-spotlight"}).props["data-target"]).toBe("settings");
  click(renderer,"Back");expect(renderer.root.findByProps({className:"tutorial-spotlight"}).props["data-target"]).toBe("focus");
  expect(TUTORIAL_STEPS.some(step=>step.id==="school-youtube")).toBe(false);
});
