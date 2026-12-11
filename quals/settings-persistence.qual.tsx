import {installCosmeticProfile} from './cosmetic-fixture.ts';
import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,beforeEach,expect,test,vi } from "vitest";
import { PrayerSettings } from "../src/frontend/components/PrayerSettings.tsx";
import { PersonalizationSettings } from "../src/frontend/components/PersonalizationSettings.tsx";
import { COLOR_KEYS,EVENT_LABELS,SOUND_EVENTS,TOAST_EVENTS,loadPersonalization } from "../src/frontend/utils/personalization.ts";
import { createFullBackup,restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { loadSalah } from "../src/frontend/utils/salah.ts";
import { SystemIdleSettings } from "../src/frontend/components/SystemIdleSettings.tsx";
import { BreakGraceSettings } from "../src/frontend/components/BreakGraceSettings.tsx";
import { CalendarSettings } from "../src/frontend/components/CalendarSettings.tsx";
import { TimerFocusSettings,AppearanceSettings } from "../src/frontend/components/ProductivitySettings.tsx";
import { loadProductivity } from "../src/frontend/utils/productivity.ts";
import { loadIdleSettings } from "../src/frontend/utils/system-idle.ts";
import { loadGraceSeconds } from "../src/frontend/utils/break-grace.ts";
let r:ReactTestRenderer;
beforeEach(()=>{const w=Object.assign(new EventTarget(),{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})});vi.stubGlobal("window",w);vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),classList:{toggle:vi.fn()},style:{setProperty:vi.fn()}}});});
afterEach(()=>act(()=>r?.unmount()));
const mount=(element:React.ReactElement)=>act(()=>{r=create(element);});
const change=(label:string,value:string|boolean)=>act(()=>r.root.findAll(node=>typeof node.type==="string"&&node.props["aria-label"]===label)[0].props.onChange({currentTarget:{value,checked:value},target:{value,checked:value}}));
function reload(element:React.ReactElement) {act(()=>r.unmount());const backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));mount(element);}
test.each([
 ["Calculation method","MuslimWorldLeague","method"], ["Asr calculation","Hanafi","madhab"], ["High-latitude rule","SeventhOfTheNight","highLatitude"],
 ["Show Salah times in header",true,"showTimes"], ["Enforce Salah pause",true,"enabled"], ["Play Adhan",false,"adhanEnabled"], ["Adhan volume","41","adhanVolume"],
] as const)("Prayer setting %s commits to storage, remounts and survives a serialized restart/backup",(label,value,key)=>{
 mount(<PrayerSettings/>);change(label,value);const expected=key==="adhanVolume"?41:value;expect(loadSalah().settings[key]).toBe(expected);reload(<PrayerSettings/>);expect(loadSalah().settings[key]).toBe(expected);
 const field=r.root.findAll(node=>typeof node.type==="string"&&node.props["aria-label"]===label)[0];expect(field.props[typeof value==="boolean"?"checked":"value"]).toBe(expected);
});
test("idle enable/threshold and grace commit through real controls and survive restart/backup",async()=>{
 await act(async()=>{r=create(<><SystemIdleSettings available/><BreakGraceSettings/></>);});
 await act(async()=>r.root.findByType("select").props.onChange({target:{value:"45"}}));
 await act(async()=>r.root.findAllByType("input").find(node=>node.props.type==="checkbox")!.props.onChange({target:{checked:false}}));
 await act(async()=>r.root.findByProps({"aria-label":"Break Debt Grace Period"}).props.onChange({target:{value:"91"}}));
 expect(await loadIdleSettings()).toEqual({enabled:false,minutes:45});expect(await loadGraceSeconds()).toBe(91);
 await act(async()=>reload(<><SystemIdleSettings available/><BreakGraceSettings/></>));expect(r.root.findByType("select").props.value).toBe(45);expect(r.root.findByProps({"aria-label":"Break Debt Grace Period"}).props.value).toBe(91);
});
test("week start, daily goal, checkpoints and appearance persist through real UI commits",async()=>{
 mount(<><CalendarSettings/><TimerFocusSettings/><AppearanceSettings/></>);change("Week starts on","0");
 const daily=()=>r.root.findAllByType("input").find(node=>node.props.type==="number"&&node.props.value==="120")!;
 const goal=r.root.findAllByType("label").find(node=>node.children.some(child=>typeof child==="string"&&child.startsWith("Daily focus goal")))!.findByType("input");
 act(()=>goal.props.onInput({target:{value:"120"}}));
 const checkpoint=r.root.findAllByType("input").find(node=>node.props.type==="checkbox")!;act(()=>checkpoint.props.onChange());
 act(()=>r.root.findAllByType("button").find(node=>node.props.children==="Dark")!.props.onClick());
 const expected=loadProductivity();expect(expected).toMatchObject({weekStartsOn:0,dailyGoalMinutes:120,appearance:"dark"});reload(<><CalendarSettings/><TimerFocusSettings/><AppearanceSettings/></>);expect(loadProductivity()).toEqual(expected);expect(daily()).toBeDefined();
});
test.each(TOAST_EVENTS)("%s custom toast mode and text persist through restart/backup",key=>{
 mount(<PersonalizationSettings/>);change(`${EVENT_LABELS[key]} text`,"custom");change(`${EVENT_LABELS[key]} custom text`,"Verba humana");expect(loadPersonalization().toasts[key].text).toEqual({mode:"custom",value:"Verba humana"});reload(<PersonalizationSettings/>);expect(r.root.findByProps({"aria-label":`${EVENT_LABELS[key]} custom text`}).props.value).toBe("Verba humana");
});
test("daily random palette persists the selected day and scheme through restart/backup",()=>{
 mount(<PersonalizationSettings/>);change("Daily Random Palette",true);const state=loadPersonalization();expect(state.dailyPalette?.enabled).toBe(true);reload(<PersonalizationSettings/>);expect(loadPersonalization().dailyPalette).toEqual(state.dailyPalette);expect(r.root.findByProps({"aria-label":"Daily Random Palette"}).props.checked).toBe(true);
});
test.each(["Minimum Salah pause","Prayer detection window","Fajr","Dhuhr","Asr","Maghrib","Isha"])("numeric %s survives committed blur and restart",label=>{
 mount(<PrayerSettings/>);change(label,"30");act(()=>r.root.findAll(node=>node.type==="input"&&node.props["aria-label"]===label)[0].props.onBlur());reload(<PrayerSettings/>);expect(r.root.findAll(node=>node.type==="input"&&node.props["aria-label"]===label)[0].props.value).toBe("30");
});
test.each([5,10,15])("%s-minute reminder persists across remount/backup",minutes=>{mount(<PrayerSettings/>);change(`${minutes} minutes before`,true);reload(<PrayerSettings/>);expect(loadSalah().settings.advanceMinutes).toContain(minutes);expect(r.root.findByProps({"aria-label":`${minutes} minutes before`}).props.checked).toBe(true);});
test.each([
 ["Theme preset","Forest"], ["Panel style","Square"], ["Timer size","Large"], ["Motion","Reduced"],
 ...COLOR_KEYS.map(key=>[`${key} color`,"#abcdef"]),
 ...SOUND_EVENTS.map(key=>[`${EVENT_LABELS[key]} audio`,"none"]),
 ...TOAST_EVENTS.map(key=>[`${EVENT_LABELS[key]} visual`,"none"]),
] as Array<[string,string]>)("Personalization %s commits through UI and survives restart/backup",async(label,value)=>{
 mount(<PersonalizationSettings/>);change(label,value);await act(async()=>{});const committed=loadPersonalization();reload(<PersonalizationSettings/>);expect(loadPersonalization()).toEqual(committed);expect(r.root.findAll(node=>typeof node.type==="string"&&node.props["aria-label"]===label)[0].props.value).toBe(value);
});

beforeEach(()=>installCosmeticProfile(188));
