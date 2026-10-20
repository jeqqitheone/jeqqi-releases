import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,beforeEach,expect,test,vi } from "vitest";
import { SalahGate } from "../src/frontend/components/SalahGate.tsx";
import { SalahBar } from "../src/frontend/components/SalahBar.tsx";
import { beginSalah,configureSalah,loadSalah,saveSalah,salahDefaults } from "../src/frontend/utils/salah.ts";
import { prayerDate,prayerDay,SALAHS } from "../src/frontend/utils/prayer-times.ts";
import { productivity,timer } from "./fixtures.ts";
import { persistAccounting } from "../src/frontend/utils/accounting-persistence.ts";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));
let r:ReactTestRenderer;
beforeEach(()=>{
 const events=new EventTarget();vi.stubGlobal("window",Object.assign(events,{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})}));
 vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});
});
afterEach(()=>act(()=>r?.unmount()));
function setup(){const state=salahDefaults();state.settings.enabled=true;state.settings.showTimes=true;state.settings.adhanEnabled=false;const prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now()))[4];state.configuredAt=prayer.at-60000;saveSalah(state);persistAccounting(productivity(),timer());return {state,prayer};}
test("production cold start after Isha does not fabricate a lock from the intervention window",()=>{
 const {prayer}=setup();vi.setSystemTime(prayer.at+60000);act(()=>{r=create(<SalahGate><SalahBar/></SalahGate>);});
 expect(loadSalah().active).toBeNull();expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(0);
 expect(JSON.stringify(r.toJSON())).toContain("Isha");expect(JSON.stringify(r.toJSON())).toContain("Fajr");
 act(()=>vi.advanceTimersByTime(5000));expect(loadSalah().active).toBeNull();
});
test("production observes a running prayer boundary, restores its durable lock, and never duplicates it",()=>{
 const {prayer}=setup();vi.setSystemTime(prayer.at-1000);act(()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});expect(loadSalah().active).toBeNull();
 act(()=>vi.advanceTimersByTime(1000));expect(loadSalah().active!.occurrence.key).toBe(prayer.key);
 const stored=loadSalah();act(()=>vi.advanceTimersByTime(5000));act(()=>r.unmount());act(()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});
 expect(loadSalah()).toEqual(stored);expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(1);
 expect(loadSalah().active!.store.timelineEvents.filter(event=>event.type==="salah_started")).toHaveLength(1);
});
test("a production persisted active lock restores independently of the startup clock",()=>{
 const {state,prayer}=setup();saveSalah(beginSalah(state,productivity(),timer(),prayer,prayer.at));vi.setSystemTime(prayer.at+1000);
 act(()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(1);expect(loadSalah().active).not.toBeNull();
});
test.each(SALAHS)("a cold start after %s stays nonblocking through rerender, focus and setting changes",name=>{
 const {state}=setup(),prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now())).find(prayer=>prayer.name===name)!;
 vi.setSystemTime(prayer.at+60000);act(()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});
 for(const patch of [{location:"Confirmed location",latitude:39.1},{method:"MuslimWorldLeague" as const},{madhab:"Hanafi" as const}]){
  const current=loadSalah();saveSalah(configureSalah(current,{...current.settings,...patch},Date.now()));
  act(()=>{r.update(<SalahGate><div>ordinary again</div></SalahGate>);window.dispatchEvent(new Event("focus"));vi.advanceTimersByTime(1000);});
  expect(loadSalah().active).toBeNull();
 }
 act(()=>r.unmount());act(()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});expect(loadSalah().active).toBeNull();
});
test("a prayer crossed while backgrounded is enforced once and cannot be recreated after acknowledgement",()=>{
 const {prayer}=setup();vi.setSystemTime(prayer.at-1000);act(()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});
 vi.setSystemTime(prayer.at+60000);act(()=>vi.advanceTimersByTime(1000));expect(loadSalah().active!.occurrence.key).toBe(prayer.key);
 act(()=>vi.advanceTimersByTime(15*60000));act(()=>r.root.findByType("button").props.onClick());expect(loadSalah().history).toHaveLength(1);
 act(()=>r.update(<SalahGate><div>ordinary again</div></SalahGate>));act(()=>vi.advanceTimersByTime(1000));expect(loadSalah().active).toBeNull();
 act(()=>r.unmount());act(()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});expect(loadSalah().active).toBeNull();expect(loadSalah().history).toHaveLength(1);
});
