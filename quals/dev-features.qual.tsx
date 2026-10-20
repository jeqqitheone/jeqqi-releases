import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DevFeatureTests } from "../src/frontend/components/DevFeatureTests.tsx";
import { getDevFeatureAccess } from "../src/frontend/utils/dev-features.ts";
import { defaults, loadPersonalization, savePersonalization } from "../src/frontend/utils/personalization.ts";
const native = vi.hoisted(() => ({ tauri: true, permission: { dev: true, canEnableReal: true, realEnabled: false }, invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => native.tauri, invoke: async (command: string) => { native.invoke(command); return native.permission; } }));
vi.mock("react-dom", () => ({ createPortal: (element: React.ReactNode) => element }));
let r: ReactTestRenderer | undefined;
beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("__JEQQI_DEV_WALLET__", true); native.tauri = true;
  native.permission = { dev: true, canEnableReal: true, realEnabled: false }; native.invoke.mockClear();
  vi.stubGlobal("document", { activeElement: null }); savePersonalization(defaults());
});
afterEach(() => act(() => { r?.unmount(); r = undefined; }));
const snapshot = () => Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>{const k=localStorage.key(i)!;return [k,localStorage.getItem(k)];}));
const button = (label: string) => r!.root.findAllByType("button").find(n=>n.props.children===label)!;
const click = async (label: string) => act(async()=>button(label).props.onClick?.());
async function mount(onTutorial=vi.fn()) { await act(async()=>{r=create(<DevFeatureTests onTutorial={onTutorial}/>);}); return onTutorial; }
test.each([[false,true,true,true],[true,false,true,true],[true,true,false,false],[true,true,true,false]])("production/browser/nonisolated cannot obtain or render harness %j", async(build,tauri,dev,canEnableReal)=>{
  vi.stubGlobal("__JEQQI_DEV_WALLET__",build); native.tauri=tauri; native.permission={...native.permission,dev,canEnableReal};
  expect(await getDevFeatureAccess()).toBeNull(); await mount(); expect(r!.toJSON()).toBeNull();
});
test("capability rejects invocation after build guard changes", async()=>{
  const guard=(await getDevFeatureAccess())!; vi.stubGlobal("__JEQQI_DEV_WALLET__",false);
  expect(guard).toThrow(); expect(native.permission.realEnabled).toBe(false);
});
test("pure calculator, inert theme controls and sandbox completion/cleanup never write accounting or native requests",async()=>{
  await mount(); await click("Dev Feature Tests"); const before=snapshot();
  for(const label of ["Accent","Success","Warning","Danger","Neutral","Selected","Link/action","+ Add Task","Start Session"]) await click(label);
  await click("Preview Reward"); expect(JSON.stringify(r!.toJSON())).toContain("1m 30s");
  await click("Create Effort Reward Sandbox Task");
  const effort=r!.root.findAllByType("input").at(-1)!;
  await act(async()=>effort.props.onChange({target:{value:"2"}}));
  expect(JSON.stringify(r!.toJSON())).toContain("Reward Effort = ");
  await click("Preview/complete in sandbox test mode"); expect(button("Preview/complete in sandbox test mode").props.disabled).toBe(true);
  expect(JSON.stringify(r!.toJSON())).toContain("1m 30s");
  await click("Delete/Reset Reward Sandbox"); expect(r!.root.findAllByType("button").some(n=>n.props.children==="Preview/complete in sandbox test mode")).toBe(false);
  expect(snapshot()).toEqual(before); expect(native.invoke.mock.calls.every(([name])=>name==="cold_turkey_dev_control")).toBe(true);
});
test("tutorial simulations request presentation targets without creating tasks; visibility edits only the same preference",async()=>{
  const onTutorial=await mount(); const before=snapshot(); await click("Dev Feature Tests");
  await click("Simulate Step 6 with NO Active Task"); expect(onTutorial).toHaveBeenLastCalledWith(expect.objectContaining({index:5,target:".task-browser"})); expect(snapshot()).toEqual(before);
  await click("Dev Feature Tests"); await click("Simulate Step 6 WITH Active Task"); expect(onTutorial).toHaveBeenLastCalledWith(expect.objectContaining({index:5,target:".dev-tutorial-task"})); expect(snapshot()).toEqual(before);
  await click("Dev Feature Tests"); await click("Hide panel"); expect(loadPersonalization().schoolPanelVisible).toBe(false);
  await click("Show panel"); expect(loadPersonalization().schoolPanelVisible).toBe(true);
  expect(Object.keys(snapshot())).toEqual(Object.keys(before)); expect(native.permission.realEnabled).toBe(false);
});
test("synthetic analysis preview/reset and local preset cycling do not write real state or dispatch commands",async()=>{
 await mount();await click("Dev Feature Tests");const before=snapshot();
 await click("Preview Analysis");expect(JSON.stringify(r!.toJSON())).toContain("Summary");
 await act(async()=>r!.root.findByProps({"aria-label":"Analysis scenario"}).props.onChange({target:{value:"Heavy Break Debt"}}));
 await click("Preview Analysis");expect(JSON.stringify(r!.toJSON())).toContain("Break Debt");
 await click("Reset Analysis Preview");expect(r!.root.findAll(n=>n.props.className==="analysis-report")).toHaveLength(0);
 expect(snapshot()).toEqual(before);expect(native.invoke.mock.calls.every(([name])=>name==="cold_turkey_dev_control")).toBe(true);
});

test("Elapsed scenarios are in-memory previews and leave accounting and native control untouched",async()=>{
 await mount();await click("Dev Feature Tests");const before=snapshot();native.invoke.mockClear();
 await click("Task Elapsed Test");expect(JSON.stringify(r!.toJSON())).toContain("1 h 35 min");expect(JSON.stringify(r!.toJSON())).toContain("50");
 await click("Task Switching Test");expect(JSON.stringify(r!.toJSON())).toContain("30 min");
 await click("Reset");expect(snapshot()).toEqual(before);expect(native.invoke).not.toHaveBeenCalled();
});
