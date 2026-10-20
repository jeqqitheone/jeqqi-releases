import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,beforeEach,expect,test,vi } from "vitest";
import { DevSalahGate } from "../src/frontend/components/DevSalahGate.tsx";
import { DevSalahSettings } from "../src/frontend/components/DevSalahSettings.tsx";
import { DevSalah } from "../src/frontend/components/DevSalah.tsx";
import { SalahBar } from "../src/frontend/components/SalahBar.tsx";
import { AdhanTest } from "../src/frontend/components/AdhanTest.tsx";
import { resetDevSalahState } from "../src/frontend/utils/dev-salah.ts";
import { beginSalah,loadSalah,saveSalah,salahDefaults } from "../src/frontend/utils/salah.ts";
import { prayerDate,prayerDay,SALAHS } from "../src/frontend/utils/prayer-times.ts";
import { createFullBackup } from "../src/frontend/utils/data-backup.ts";
import { persistAccounting } from "../src/frontend/utils/accounting-persistence.ts";
import { loadProductivity } from "../src/frontend/utils/productivity.ts";
import { productivity,timer } from "./fixtures.ts";
import { AppErrorBoundary } from "../src/frontend/components/AppErrorBoundary.tsx";
import {nativeSalahFixture} from "./native-salah-fixture.ts";
const native=vi.hoisted(()=>({allowed:true,invoke:vi.fn(),transport:null as unknown as ReturnType<typeof nativeSalahFixture>}));
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>true,invoke:async(command:string,args?:Record<string,unknown>)=>{native.invoke(command);return native.transport.invoke(command,args);}}));
vi.mock("@tauri-apps/api/event",()=>({listen:(name:string,handler:(event:{payload:unknown})=>void)=>native.transport.listen(name,handler)}));
class Clip {static clips:Clip[]=[];static pending:Promise<void>|null=null;volume=1;loop=false;pause=vi.fn();play=vi.fn(async()=>{await Clip.pending;});constructor(readonly src:string){Clip.clips.push(this);}}
let r:ReactTestRenderer;
beforeEach(()=>{
 native.allowed=true;native.transport=nativeSalahFixture(()=>native.allowed);native.invoke.mockClear();Clip.clips=[];Clip.pending=null;vi.stubGlobal("Audio",Clip);vi.stubGlobal("__JEQQI_DEV_WALLET__",true);
 vi.stubGlobal("window",Object.assign(new EventTarget(),{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})}));
 vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});
});
afterEach(()=>act(()=>r?.unmount()));
function setup(){const state=salahDefaults();state.settings.enabled=true;state.settings.showTimes=true;const prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now()))[4];state.configuredAt=prayer.at-60000;saveSalah(state);persistAccounting(productivity(),timer());return {state,prayer};}
const button=(name:string)=>r.root.findAllByType("button").find(node=>node.children.join("")===name)!;
test("the compiled Dev gate launches during Isha without a real lock, playback or schedule polling",async()=>{
 const {prayer}=setup();vi.setSystemTime(prayer.at+60000);vi.resetModules();const {SalahGate}=await import("../src/frontend/components/SalahGate.tsx");
 const before=createFullBackup();await act(async()=>{r=create(<SalahGate><SalahBar/></SalahGate>);});
 expect(loadSalah().active).toBeNull();expect(JSON.stringify(r.toJSON())).toContain("Isha");expect(JSON.stringify(r.toJSON())).toContain("Fajr");
 act(()=>vi.advanceTimersByTime(20*60000));expect(loadSalah().active).toBeNull();expect(Clip.clips).toHaveLength(0);expect(createFullBackup()).toEqual(before);
 expect(native.invoke.mock.calls.every(([command])=>["cold_turkey_dev_control","salah_guard_get","salah_guard_dev"].includes(command))).toBe(true);
});
test.each(["idle","working","breaking","paused","tracking_paused","off_duty"] as const)("stale Dev %s lock is removed before children mount without a history/reward grant",async mode=>{
 const {state,prayer}=setup();const previous=timer({mode,workStartTime:mode==="working"?prayer.at-60000:null,breakStartTime:mode==="breaking"?prayer.at-60000:null,trackingPausedAt:mode==="tracking_paused"?prayer.at-60000:null,savedBreakMinutes:20});
 const active=beginSalah(state,productivity(),previous,prayer,prayer.at);saveSalah(active);persistAccounting(active.active!.store,active.active!.frozen);vi.setSystemTime(prayer.at+60000);
 const child=vi.fn(()=>{expect(loadSalah().active).toBeNull();return <div>ordinary</div>;});
 await act(async()=>{r=create(<DevSalahGate>{React.createElement(child)}</DevSalahGate>);});
 expect(child).toHaveBeenCalled();expect(loadSalah().history).toEqual(active.history);expect(loadSalah().settings).toMatchObject(state.settings);
 const restored=JSON.parse(localStorage.getItem("jeqqi.timerState")!);expect(restored.mode).toBe(mode);expect(restored.savedBreakMinutes).toBe(active.active!.frozen.savedBreakMinutes);expect(restored.totalWorkTime).toBe(active.active!.frozen.totalWorkTime);expect(restored.totalBreakTime).toBe(active.active!.frozen.totalBreakTime);
 const store=loadProductivity();expect(store.timelineEvents.filter(event=>event.type.startsWith("salah_"))).toHaveLength(0);expect(store.economy?.grants??[]).toEqual(active.active!.store.economy?.grants??[]);expect(store.segments).toEqual(active.active!.store.segments);
 act(()=>r.unmount());await act(async()=>{r=create(<DevSalahGate><div>ordinary</div></DevSalahGate>);});expect(loadSalah().active).toBeNull();expect(loadProductivity().timelineEvents.filter(event=>event.type.startsWith("salah_"))).toHaveLength(0);
});
test("a reset cannot write with the production build flag or a denied native permission",()=>{
 setup();const before=createFullBackup(),access=vi.fn(()=>{throw Error("denied");});expect(()=>resetDevSalahState(access)).toThrow("denied");expect(createFullBackup()).toEqual(before);
 vi.stubGlobal("__JEQQI_DEV_WALLET__",false);expect(()=>resetDevSalahState(()=>{})).toThrow();expect(createFullBackup()).toEqual(before);
});
test("a Dev-flagged frontend with a non-Dev native identity cannot clear any saved lock",async()=>{
 const {state,prayer}=setup();saveSalah(beginSalah(state,productivity(),timer(),prayer,prayer.at));vi.setSystemTime(prayer.at+1000);const before=localStorage.getItem("jeqqi.salah"),child=vi.fn(()=> <div>ordinary</div>);
 native.allowed=false;vi.spyOn(console,"error").mockImplementation(()=>{});
 await act(async()=>{r=create(<AppErrorBoundary><DevSalahGate>{React.createElement(child)}</DevSalahGate></AppErrorBoundary>);});
 expect(child).not.toHaveBeenCalled();expect(localStorage.getItem("jeqqi.salah")).toBe(before);expect(r.root.findAllByProps({role:"alert"})).toHaveLength(1);
});
test.each(SALAHS)("crossing the real %s boundary in Dev leaves the app accessible",async name=>{
 const {state}=setup(),prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now())).find(prayer=>prayer.name===name)!;vi.setSystemTime(prayer.at-1000);
 const before=createFullBackup();await act(async()=>{r=create(<DevSalahGate><SalahBar/></DevSalahGate>);});act(()=>vi.advanceTimersByTime(2000));
 expect(loadSalah().active).toBeNull();expect(Clip.clips).toHaveLength(0);expect(createFullBackup()).toEqual(before);expect(JSON.stringify(r.toJSON())).toContain(name);
});
test("a production audio preview does not respond to the Dev reset event",async()=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",false);act(()=>{r=create(<AdhanTest volume={50}/>);});await act(async()=>button("Test Adhan").props.onClick());
 act(()=>window.dispatchEvent(new Event("jeqqi-dev-salah-reset")));expect(Clip.clips[0].pause).not.toHaveBeenCalled();expect(button("Stop Test")).toBeDefined();
});
test("Simulate Isha locks only its fixture and the always-available reset cancels pending audio and restores its prior mode",async()=>{
 setup();const before=createFullBackup();let reject!:(error:Error)=>void;Clip.pending=new Promise<void>((_,failure)=>{reject=failure;});
 await act(async()=>{r=create(<><DevSalahSettings/><AdhanTest volume={50}/></>);});expect(button("Reset Dev Salah State").props.disabled).toBe(false);
 act(()=>button("Test Salah Mode").props.onClick());act(()=>r.root.findByProps({"aria-label":"Simulation mode"}).props.onChange({currentTarget:{value:"breaking"}}));
 act(()=>r.root.findByProps({"aria-label":"Include Adhan"}).props.onChange({currentTarget:{checked:true}}));
 act(()=>button("Test Adhan").props.onClick());await act(async()=>button("Simulate Isha").props.onClick());expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(1);expect(Clip.clips).toHaveLength(2);
 act(()=>vi.advanceTimersByTime(3000));await act(async()=>button("Reset Dev Salah State").props.onClick());
 expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(0);expect(r.root.findByProps({"aria-label":"Simulation mode"}).props.value).toBe("breaking");Clip.clips.forEach(clip=>expect(clip.pause).toHaveBeenCalled());
 await act(async()=>reject(Error("cancelled")));expect(JSON.stringify(r.toJSON())).not.toContain("Could not play");expect(createFullBackup()).toEqual(before);
 act(()=>vi.advanceTimersByTime(60000));expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(0);expect(createFullBackup()).toEqual(before);
 act(()=>r.unmount());act(()=>{r=create(<DevSalah requireAccess={()=>{}}/>);});expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(0);
});
