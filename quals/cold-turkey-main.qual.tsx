import React from "react";
import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {beforeEach,afterEach,expect,test,vi} from "vitest";
import {saveState} from "../src/frontend/utils/state-persistence.ts";
import {loadProductivity,saveProductivity} from "../src/frontend/utils/productivity.ts";
import {saveColdTurkeySettings,DEFAULT_COLD_TURKEY} from "../src/frontend/utils/cold-turkey-policy.ts";
import {protectionDefaults,saveProtectionSettings,nextProtection,type ProtectionObservation} from "../src/frontend/utils/work-protection.ts";
import {timer,productivity} from "./fixtures.ts";
const native=vi.hoisted(()=>({element:null as unknown,observations:[] as ProtectionObservation[],commands:vi.fn()}));
vi.mock("react-dom/client",()=>({createRoot:()=>({render:(element:unknown)=>{native.element=element;}})}));
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));
vi.mock("../src/frontend/utils/tagtime-scheduler.ts",()=>({startTagTimeScheduler:vi.fn()}));
vi.mock("../src/frontend/utils/cold-turkey-adapter.ts",async original=>({...await original<typeof import("../src/frontend/utils/cold-turkey-adapter.ts")>(),coldTurkeyDevControl:async()=>({dev:true,canEnableReal:true,realEnabled:false,runtimeId:"qual"}),coldTurkeyAdapter:()=>native.commands}));
vi.mock("../src/frontend/utils/work-protection.ts",async original=>({...await original<typeof import("../src/frontend/utils/work-protection.ts")>(),readProtection:vi.fn(async(observation:ProtectionObservation|null)=>{observation&&native.observations.push(structuredClone(observation));return {available:false,mock:true,state:null,error:"Synthetic controller offline"};})}));
let entry:React.ReactElement,r:ReactTestRenderer|undefined;
beforeEach(async()=>{
 native.observations.length=0;native.commands.mockClear();
 vi.stubGlobal("window",{setTimeout,location:{search:"",href:"http://qual.invalid/"}});
 vi.stubGlobal("document",{getElementById:()=>({}),documentElement:{classList:{toggle:vi.fn()}}});
 vi.stubGlobal("addEventListener",vi.fn());vi.stubGlobal("removeEventListener",vi.fn());
 vi.stubGlobal("Notification",Object.assign(vi.fn(),{permission:"denied"}));
 await saveState(timer({savedBreakMinutes:.5}));saveProductivity(productivity());
 await saveColdTurkeySettings({...DEFAULT_COLD_TURKEY,enabled:true,blockName:"Legacy unchanged"});
 await saveProtectionSettings({...protectionDefaults,enabled:true});
 await import("../src/frontend/index.tsx");entry??=native.element as React.ReactElement;
});
afterEach(()=>{act(()=>r?.unmount());r=undefined;});
const mount=async()=>{await act(async()=>{r=create(entry);});};
const click=async(label:string)=>{await act(async()=>{r!.root.findAllByType("button").find(b=>b.props.children===label)!.props.onClick();});await act(async()=>vi.advanceTimersByTimeAsync(2000));};

test("actual Work Break Work Pause Away Off Duty transitions only observe genuine timer state and never call legacy CLI",async()=>{
 await mount();await click("Start Session");expect(native.observations.at(-1)?.mode).toBe("working");
 await click("Take Break");expect(native.observations.at(-1)?.mode).toBe("breaking");
 await act(async()=>vi.advanceTimersByTimeAsync(60_000));expect(nextProtection(native.observations.at(-1)!.mode)).toBe("Unblocked");
 await click("Resume Work");expect(native.observations.at(-1)?.mode).toBe("working");
 await click("Away");expect(native.observations.at(-1)?.mode).toBe("paused");
 await click("Resume Work");expect(native.observations.at(-1)?.mode).toBe("working");
 await click("Pause Tracking");expect(native.observations.at(-1)?.mode).toBe("tracking_paused");
 await click("End Session");expect(native.observations.at(-1)?.mode).toBe("off_duty");expect(native.observations.at(-1)?.endedAt).not.toBeNull();
 expect(native.commands).not.toHaveBeenCalled();
});
test("controller failure adds no accounting event and disabled settings send no observations",async()=>{
 await saveProtectionSettings(protectionDefaults);await mount();await click("Start Session");
 expect(native.observations).toHaveLength(0);const before=loadProductivity();
 await act(async()=>vi.advanceTimersByTimeAsync(6000));const after=loadProductivity();
 expect(after.timelineEvents.filter(e=>e.type.includes("cold")||e.type.includes("protection"))).toEqual([]);
 expect(after.tasks).toEqual(before.tasks);expect(native.commands).not.toHaveBeenCalled();
});
