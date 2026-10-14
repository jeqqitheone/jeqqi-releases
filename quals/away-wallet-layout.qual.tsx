import React from "react";
import { readFileSync } from "node:fs";
import { act, create } from "react-test-renderer";
import { expect, test, vi } from "vitest";
import { AwayReasonChooser } from "../src/frontend/components/ActionButtons.tsx";
import { popoverPosition } from "../src/frontend/utils/popover-position.ts";
import { debtForecastDuration } from "../src/frontend/components/EconomyNotices.tsx";

test.each(["Food", "Bathroom", "Ibadah", "Gym", "School", "Interruption", "Needed to step away", "Skip"])("floating Away chooser preserves %s selection", reason => {
  const select = vi.fn(); let app!: ReturnType<typeof create>;
  act(() => { app = create(<AwayReasonChooser onSelect={select}/>); });
  try {
    expect(app.root.findByProps({role:"dialog"}).props.popover).toBe("auto");
    const button = app.root.findAllByType("button").find(n => n.props.children === reason)!;
    act(() => button.props.onClick()); expect(select).toHaveBeenCalledExactlyOnceWith(reason, undefined);
  } finally { act(() => app.unmount()); }
});
test("Other retains the existing detail/save path", () => {
  const select = vi.fn(); let app!: ReturnType<typeof create>;
  act(() => { app = create(<AwayReasonChooser onSelect={select}/>); });
  try {
    act(() => app.root.findAllByType("button").find(n => n.props.children === "Other")!.props.onClick());
    expect(select).not.toHaveBeenCalled();
    act(() => app.root.findByType("input").props.onChange({target:{value:"  detail  "}}));
    act(() => app.root.findAllByType("button").find(n => n.props.children === "Save")!.props.onClick());
    expect(select).toHaveBeenCalledExactlyOnceWith("Other", "detail");
  } finally { act(() => app.unmount()); }
});
test("reopening the dismissed chooser focuses its first reason without scrolling", () => {
  const focus=vi.fn(),show=vi.fn(),bounds={x:0,y:0,left:0,top:0,right:600,bottom:400,width:600,height:400};
  const pane={getBoundingClientRect:()=>bounds};
  const control={closest:()=>pane,getBoundingClientRect:()=>({...bounds,width:60,height:30}),focus:vi.fn()};
  const panel={showPopover:show,matches:()=>true,getBoundingClientRect:()=>({...bounds,width:272,height:150}),style:{},querySelector:()=>({focus}),addEventListener:vi.fn(),removeEventListener:vi.fn()};
  vi.stubGlobal("ResizeObserver",class {observe(){} disconnect(){}});
  vi.stubGlobal("innerWidth",640); vi.stubGlobal("innerHeight",560);
  vi.stubGlobal("window",{addEventListener:vi.fn(),removeEventListener:vi.fn()});
  let app!: ReturnType<typeof create>;
  try {
    act(()=>{app=create(<AwayReasonChooser onSelect={vi.fn()}/>,{createNodeMock:e=>e.props.className?.includes("away-reason-anchor")?control:panel});});
    expect(focus).toHaveBeenCalledExactlyOnceWith({preventScroll:true});
    act(()=>app.root.findByProps({"aria-haspopup":"dialog"}).props.onClick());
    expect(show).toHaveBeenCalledTimes(2); expect(focus).toHaveBeenCalledTimes(2);
    expect(focus).toHaveBeenLastCalledWith({preventScroll:true});
  } finally {act(()=>app?.unmount());vi.unstubAllGlobals();}
});
test.each([
  {x:8,y:8,width:60,height:25}, {x:400,y:250,width:60,height:25}, {x:180,y:120,width:60,height:25},
])("popover stays within its pane for anchor %j", anchor => {
  const bounds={x:8,y:8,width:460,height:300},size={width:260,height:150};
  const p=popoverPosition(anchor,size,bounds);
  expect(p.left).toBeGreaterThanOrEqual(bounds.x); expect(p.top).toBeGreaterThanOrEqual(bounds.y);
  expect(p.left+size.width).toBeLessThanOrEqual(bounds.x+bounds.width);
  expect(p.top+size.height).toBeLessThanOrEqual(bounds.y+bounds.height);
});
test("placement prefers above, then an available side without going offscreen", () => {
  const bounds={x:0,y:0,width:600,height:500},size={width:200,height:150};
  expect(popoverPosition({x:100,y:300,width:50,height:30},size,bounds)).toEqual({left:100,top:144});
  expect(popoverPosition({x:100,y:10,width:50,height:30},size,bounds)).toEqual({left:156,top:10});
});
test.each([[.7,"42s"],[21.9,"21m 54s"],[401.2666667,"6h 41m"],[2400.9,"40h"]])("forecast displays %s minutes compactly without altering input", (minutes, expected) => {
  expect(debtForecastDuration(minutes as number)).toBe(expected);
});
test("overlay is transient, theme aware, keyboard visible and excluded from editor content measurement", () => {
  const css=readFileSync("src/frontend/components/away-reason.css","utf8");
  expect(css).toContain("position: fixed"); expect(css).toContain("::backdrop { background: transparent");
  expect(css).toContain(":focus-visible"); expect(css).toContain("--jeqqi-panel");
  const editor=readFileSync("src/frontend/components/DevLayout.tsx","utf8");
  expect(editor).toContain('clone.querySelectorAll("[data-transient-ui]").forEach(node => node.remove())');
  const forecast=readFileSync("src/frontend/components/economy-notices.css","utf8");
  expect(forecast).toContain("grid-template-rows: repeat(4, 1rem)"); expect(forecast).toContain("height: 4.15rem");
  expect(forecast).toContain("white-space: nowrap"); expect(forecast).not.toMatch(/overflow\s*:\s*(?:auto|scroll)/);
});
