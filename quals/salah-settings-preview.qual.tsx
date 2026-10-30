import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,beforeEach,expect,test,vi } from "vitest";
import { PrayerSettings } from "../src/frontend/components/PrayerSettings.tsx";
import { SalahGate } from "../src/frontend/components/SalahGate.tsx";
import { beginSalah,saveSalah,salahDefaults,loadSalah } from "../src/frontend/utils/salah.ts";
import { createFullBackup } from "../src/frontend/utils/data-backup.ts";
import { productivity,timer,T0 } from "./fixtures.ts";
import { prayerDay,prayerDate } from "../src/frontend/utils/prayer-times.ts";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));
let r:ReactTestRenderer;
beforeEach(()=>{vi.stubGlobal("window",new EventTarget());vi.stubGlobal("document",{activeElement:null,documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});});
afterEach(()=>act(()=>r?.unmount()));
test("normal Salah controls remain outside Advanced and technical controls remain available inside",()=>{
 act(()=>{r=create(<PrayerSettings/>);});const advanced=r.root.findByProps({className:"prayer-advanced"});expect(advanced.props.open).not.toBe(true);
 for(const label of ["Show Salah times in header","Enforce Salah pause","Calculation method","Asr calculation","Minimum Salah pause","Mute Fajr athan"]){const field=r.root.findAll(node=>typeof node.type==="string"&&node.props["aria-label"]===label)[0];expect(field).toBeDefined();expect(advanced.findAll(node=>node===field)).toHaveLength(0);}
 expect(advanced.findByProps({"aria-label":"Prayer detection window"})).toBeDefined();expect(advanced.findByProps({"aria-label":"High-latitude rule"})).toBeDefined();expect(advanced.findByProps({"aria-label":"Coordinates form"})).toBeDefined();
 expect(r.root.findByProps({className:"prayer-lock-duration"}).findByType("strong").children).toEqual(["Lock duration:"]);
});
test("Salah block preview shows the real panel and captured minimum without persisting a lock or changing the session",()=>{
 const state=salahDefaults();state.settings.minimumMinutes=30;saveSalah(state);const before=createFullBackup();act(()=>{r=create(<PrayerSettings/>);});
 const button=(label:string)=>r.root.findAllByType("button").find(node=>node.props.children===label)!;
 act(()=>button("Test Salah block").props.onClick());expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(1);expect(r.root.findByProps({className:"salah-panel"})).toBeDefined();expect(JSON.stringify(r.toJSON())).toContain("30m 00s");
 expect(loadSalah().active).toBeNull();act(()=>vi.advanceTimersByTime(1000));expect(JSON.stringify(r.toJSON())).toContain("29m 59s");expect(createFullBackup()).toEqual(before);
 act(()=>button("Close").props.onClick());expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(0);expect(createFullBackup()).toEqual(before);
});
test("an enforced production lock exposes neither the preview nor its Close control",()=>{
 saveSalah(beginSalah(salahDefaults(),productivity(),timer(),{key:"2026-10-01:Asr",name:"Asr",date:"2026-10-01",at:T0},T0));
 act(()=>{r=create(<SalahGate><PrayerSettings/></SalahGate>);});expect(r.root.findAllByType("button")).toHaveLength(0);expect(r.root.findAllByProps({className:"prayer-settings"})).toHaveLength(0);
});
test("a real prayer boundary replaces an open preview with the enforced lock",()=>{
 const state=salahDefaults();state.settings.enabled=true;state.settings.adhanEnabled=false;const prayer=prayerDay(state.settings,prayerDate(state.settings,T0))[2];state.configuredAt=prayer.at-2000;saveSalah(state);vi.setSystemTime(prayer.at-1000);
 act(()=>{r=create(<SalahGate><PrayerSettings/></SalahGate>);});act(()=>r.root.findAllByType("button").find(node=>node.props.children==="Test Salah block")!.props.onClick());
 expect(r.root.findAllByType("button").some(node=>node.props.children==="Close")).toBe(true);
 act(()=>vi.advanceTimersByTime(1000));expect(loadSalah().active!.occurrence.key).toBe(prayer.key);expect(r.root.findAllByProps({className:"prayer-settings"})).toHaveLength(0);expect(r.root.findAllByType("button")).toHaveLength(0);
});
