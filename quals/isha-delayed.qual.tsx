import React from "react";
import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {SalahGate} from "../src/frontend/components/SalahGate.tsx";
import {SalahBar} from "../src/frontend/components/SalahBar.tsx";
import {PrayerSettings} from "../src/frontend/components/PrayerSettings.tsx";
import {nativeSalahFixture} from "./native-salah-fixture.ts";
import {islamicNight} from "../src/frontend/utils/islamic-night.ts";
import {loadSalah,saveSalah,salahDefaults} from "../src/frontend/utils/salah.ts";
import {prayerDay,prayerTime} from "../src/frontend/utils/prayer-times.ts";
import {persistAccounting} from "../src/frontend/utils/accounting-persistence.ts";
import {productivity,timer,MINUTE} from "./fixtures.ts";
const native=vi.hoisted(()=>({transport:null as unknown as ReturnType<typeof nativeSalahFixture>,invoke:vi.fn(),play:vi.fn(async()=>{}),pause:vi.fn()}));
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>true,invoke:(c:string,a?:Record<string,unknown>)=>{native.invoke(c,a);return native.transport.invoke(c,a);}}));
vi.mock("@tauri-apps/api/event",()=>({listen:(n:string,h:(e:{payload:unknown})=>void)=>native.transport.listen(n,h)}));
vi.mock("@tauri-apps/plugin-notification",()=>({isPermissionGranted:async()=>true,requestPermission:vi.fn()}));
let root:ReactTestRenderer;
beforeEach(()=>{
 native.transport=nativeSalahFixture(()=>false);native.invoke.mockClear();native.play.mockClear();native.pause.mockClear();
 vi.stubGlobal("__JEQQI_DEV_WALLET__",false);vi.stubGlobal("Audio",class{play=native.play;pause=native.pause;});
 vi.stubGlobal("window",Object.assign(new EventTarget(),{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})}));
 vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});
});
afterEach(()=>act(()=>root?.unmount()));
function seed(mode:Parameters<typeof timer>[0]["mode"]="working",options={enabled:true,audio:true,notice:true}){
 const state=salahDefaults();state.settings={...state.settings,enabled:options.enabled,ishaLockTiming:"first_third",showTimes:true,adhanEnabled:options.audio,notificationsEnabled:options.notice};
 const prayer=prayerDay(state.settings,"2026-10-15")[4],night=islamicNight(state.settings,prayer.date)!;state.configuredAt=prayer.at-MINUTE;saveSalah(state);
 const start=prayer.at-10*MINUTE;persistAccounting(productivity(),timer({mode,workStartTime:mode==="working"?start:null,breakStartTime:mode==="breaking"?start:null,trackingPausedAt:mode==="tracking_paused"?start:null,runStartedAt:start,sessionStartedAt:start,sessionId:"synthetic-delayed",savedBreakMinutes:60}));
 vi.setSystemTime(prayer.at-1000);return {state,prayer,night};
}
const mount=async()=>{await act(async()=>{root=create(<SalahGate><SalahBar/></SalahGate>);});};
const jump=async(at:number)=>{vi.setSystemTime(at-1000);await act(async()=>vi.advanceTimersByTime(1000));};
const count=(name:string)=>native.invoke.mock.calls.filter(([command])=>command===name).length;
test.each(["working","breaking","paused","tracking_paused","off_duty","idle"] as const)("%s remains uninterrupted at Isha and freezes once only at the delayed boundary",async mode=>{
 const {prayer,night}=seed(mode),accounting=localStorage.getItem("jeqqi.timerState");await mount();await jump(prayer.at);
 expect(loadSalah().active).toBeNull();expect(localStorage.getItem("jeqqi.timerState")).toBe(accounting);expect(native.play).toHaveBeenCalledTimes(1);expect(count("plugin:notification|notify")).toBe(1);expect(count("salah_guard_begin")).toBe(0);
 expect(JSON.stringify(root.toJSON())).toContain(prayerTime(loadSalah().settings,night.midnight));
 await jump(Math.ceil(night.firstThird));expect(loadSalah().active!.occurrence).toEqual(prayer);expect(loadSalah().active!.previous.mode).toBe(mode);expect(count("salah_guard_begin")).toBe(1);
 await act(async()=>native.transport.emit("jeqqi-prayer-clock",Date.now()));await act(async()=>vi.advanceTimersByTime(2000));
 expect(count("salah_guard_begin")).toBe(1);expect(count("plugin:notification|notify")).toBe(1);expect(native.play).toHaveBeenCalledTimes(1);
 expect(loadSalah().active!.store.timelineEvents.filter(e=>e.type==="salah_started")).toHaveLength(1);
});
test.each([false,true].flatMap(enabled=>[false,true].flatMap(audio=>[false,true].map(notice=>({enabled,audio,notice}))))) ("lock/audio/toast remain independent: %j",async flags=>{
 const {prayer,night}=seed("working",flags);await mount();await jump(prayer.at);expect(loadSalah().active).toBeNull();expect(native.play).toHaveBeenCalledTimes(+flags.audio);expect(count("plugin:notification|notify")).toBe(+flags.notice);
 await jump(Math.ceil(night.firstThird));expect(count("salah_guard_begin")).toBe(+flags.enabled);expect(native.play).toHaveBeenCalledTimes(+flags.audio);expect(count("plugin:notification|notify")).toBe(+flags.notice);
});
test("the durable delayed lock restores with its original minimum and is acknowledged only once",async()=>{
 const {night}=seed();await mount();await jump(Math.ceil(night.firstThird));const active=loadSalah().active!;
 act(()=>root.unmount());await mount();expect(loadSalah().active!.startedAt).toBe(active.startedAt);expect(loadSalah().active!.minimumUntil).toBe(active.minimumUntil);
 expect(loadSalah().active!.store.timelineEvents.filter(e=>e.type==="salah_started")).toHaveLength(1);
 await jump(active.minimumUntil);await act(async()=>root.root.findAllByType("button").find(b=>b.children.includes("I've prayed"))!.props.onClick());
 expect(loadSalah().history).toHaveLength(1);expect(loadSalah().history[0].key).toBe(active.occurrence.key);expect(loadSalah().active).toBeNull();
 act(()=>root.unmount());await mount();expect(loadSalah().active).toBeNull();expect(loadSalah().history).toHaveLength(1);
});
test.each(["before","after","before-fajr","ended"] as const)("restart %s reconciles the delayed occurrence without replaying entry announcements",async phase=>{
 const {night}=seed();const at={before:Math.ceil(night.firstThird)-MINUTE,after:Math.ceil(night.firstThird)+MINUTE,"before-fajr":night.fajr-MINUTE,ended:night.fajr}[phase];
 vi.setSystemTime(at);await mount();expect(loadSalah().active!==null).toBe(phase==="after"||phase==="before-fajr");expect(native.play).not.toHaveBeenCalled();expect(count("plugin:notification|notify")).toBe(0);
});
test("muting Isha suppresses only its entry audio, while the toast and delayed lock still occur",async()=>{
 const {prayer,night}=seed(),state=loadSalah();state.settings.mutedPrayers={Fajr:false,Dhuhr:false,Asr:false,Maghrib:false,Isha:true};saveSalah(state);
 await mount();await jump(prayer.at);expect(native.play).not.toHaveBeenCalled();expect(count("plugin:notification|notify")).toBe(1);
 await jump(Math.ceil(night.firstThird));expect(count("salah_guard_begin")).toBe(1);expect(native.play).not.toHaveBeenCalled();expect(count("plugin:notification|notify")).toBe(1);
});
test("Isha timing is a persisted normal Salah setting and never changes the actual NEXT prayer",async()=>{
 const {prayer,night}=seed();await act(async()=>{root=create(<><PrayerSettings/><SalahBar/></>);});
 const select=root.root.findByProps({"aria-label":"ʿIshāʾ Lock Timing"});expect(select.props.value).toBe("first_third");
 expect(root.root.findByProps({className:"salah-next"}).findAllByType("span")[0].children).toContain("Isha");
 const time=root.root.findByProps({className:"salah-midnight"}).findByType("time");expect(time.props.dateTime).toBe(new Date(night.midnight).toISOString());
 await act(async()=>select.props.onChange({currentTarget:{value:"entry"}}));expect(loadSalah().settings.ishaLockTiming).toBe("entry");
 expect(root.root.findAllByProps({className:"salah-lock-time"})).toHaveLength(0);expect(prayerDay(loadSalah().settings,prayer.date)[4]).toEqual(prayer);
});
