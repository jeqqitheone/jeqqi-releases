import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach,beforeEach, expect, test, vi } from "vitest";
import { PrayerSettings } from "../src/frontend/components/PrayerSettings.tsx";
import { loadSalah, saveSalah, salahDefaults } from "../src/frontend/utils/salah.ts";
import { SalahBar } from "../src/frontend/components/SalahBar.tsx";
import { salahCountdown } from "../src/frontend/components/SalahGate.tsx";
let r: ReactTestRenderer;
beforeEach(()=>vi.stubGlobal("window",new EventTarget()));
afterEach(()=>act(()=>r?.unmount()));
test("minimum and intervention are numeric, valid Enter/blur commits survive remount and invalid edits do not persist",()=>{
 act(()=>{r=create(<PrayerSettings/>);});
 const input=(label:string)=>r.root.findByProps({"aria-label":label});
 for(const [label,value,key] of [["Minimum Salah pause","30","minimumMinutes"],["Prayer detection window","47","interventionMinutes"]] as const){
  expect(input(label).props.type).toBe("number");
  act(()=>input(label).props.onChange({currentTarget:{value}}));
  act(()=>input(label).props.onBlur());
  expect(loadSalah().settings[key]).toBe(Number(value));
 }
 act(()=>input("Minimum Salah pause").props.onChange({currentTarget:{value:"14"}}));
 act(()=>input("Minimum Salah pause").props.onBlur());
 expect(loadSalah().settings.minimumMinutes).toBe(30);expect(r.root.findAllByProps({role:"alert"}).length).toBeGreaterThan(0);
 act(()=>r.unmount());act(()=>{r=create(<PrayerSettings/>);});
 expect(input("Minimum Salah pause").props.value).toBe("30");
 expect(r.root.findAllByType("summary").some(e=>e.props.children==="Advanced")).toBe(true);
});
test("location selection commits canonical identity and closes results; typing and Escape preserve it",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>({ok:true,json:async()=>({results:[{id:1,name:"London",country:"United Kingdom",latitude:51.5085,longitude:-.1257,timezone:"Europe/London"}]})})));
 act(()=>{r=create(<PrayerSettings/>);});
 const input=()=>r.root.findByProps({"aria-label":"Search location"});
 act(()=>input().props.onChange({currentTarget:{value:"London"}}));
 expect(loadSalah().settings.location).toContain("Leesburg");
 await act(async()=>r.root.findByProps({"aria-label":"Search location form"}).props.onSubmit({preventDefault(){}}));
 expect(r.root.findAllByProps({role:"option"})).toHaveLength(1);
 act(()=>input().props.onKeyDown({key:"Enter",preventDefault(){}}));
 expect(loadSalah().settings).toMatchObject({location:"London, United Kingdom",latitude:51.5085,longitude:-.1257,timezone:"Europe/London"});
 expect(r.root.findAllByProps({role:"option"})).toHaveLength(0);expect(input().props.value).toBe("London, United Kingdom");
 act(()=>input().props.onChange({currentTarget:{value:"Paris"}}));
 act(()=>input().props.onKeyDown({key:"Escape",preventDefault(){}}));
 expect(loadSalah().settings.location).toBe("London, United Kingdom");
});
test("countdown includes seconds at every scale and only the countdown owns a second ticker",()=>{
 expect(salahCountdown((2*3600+14*60+37)*1000)).toBe("2h 14m 37s");
 expect(salahCountdown((3*60+9)*1000)).toBe("3m 09s");expect(salahCountdown(42000)).toBe("42s");
 const state=salahDefaults();state.settings.enabled=true;saveSalah(state);
 act(()=>{r=create(<SalahBar/>);});
 expect(r.root.findAllByProps({role:"timer"})).toHaveLength(1);
 const before=JSON.stringify(r.toJSON());act(()=>vi.advanceTimersByTime(1000));expect(JSON.stringify(r.toJSON())).not.toBe(before);
});
test("header visibility and lock enablement remain independent after loading a legacy profile",()=>{
 const state=salahDefaults();state.settings.enabled=true;saveSalah(state);act(()=>{r=create(<PrayerSettings/>);});
 act(()=>r.root.findByProps({"aria-label":"Enforce Salah pause"}).props.onChange({currentTarget:{checked:false}}));expect(loadSalah().settings.enabled).toBe(false);expect(loadSalah().settings.showTimes).toBe(true);
});
test("the manual coordinate/timezone override is retained, rejects invalid values and persists valid changes",()=>{
 act(()=>{r=create(<PrayerSettings/>);});const field=(name:string)=>r.root.findByProps({"aria-label":`Coordinates ${name}`});
 act(()=>field("latitude").props.onChange({currentTarget:{value:"999"}}));act(()=>r.root.findByProps({"aria-label":"Coordinates form"}).props.onSubmit({preventDefault(){}}));expect(loadSalah().settings.latitude).toBe(39.11566);expect(r.root.findAllByProps({role:"alert"}).length).toBeGreaterThan(0);
 for(const [name,value] of [["location","London"],["latitude","51.5"],["longitude","0"],["timezone","Europe/London"]])act(()=>field(name).props.onChange({currentTarget:{value}}));
 act(()=>r.root.findByProps({"aria-label":"Coordinates form"}).props.onSubmit({preventDefault(){}}));expect(loadSalah().settings).toMatchObject({location:"London",latitude:51.5,longitude:0,timezone:"Europe/London"});act(()=>r.unmount());act(()=>{r=create(<PrayerSettings/>);});expect(field("timezone").props.value).toBe("Europe/London");
});
test("location arrows, Escape, focus exit and outside pointer dismiss without changing the confirmed location",async()=>{
 const events=new EventTarget();vi.stubGlobal("document",events);vi.stubGlobal("fetch",vi.fn(async()=>({ok:true,json:async()=>({results:[{id:1,name:"London",country:"United Kingdom",latitude:51.5,longitude:0,timezone:"Europe/London"},{id:2,name:"Paris",country:"France",latitude:48.8,longitude:2.3,timezone:"Europe/Paris"}]})})));
 act(()=>{r=create(<PrayerSettings/>,{createNodeMock:element=>element.props.className==="location-search"?{contains:()=>false}:null});});
 const input=()=>r.root.findByProps({"aria-label":"Search location"}),search=async()=>{await act(async()=>r.root.findByProps({"aria-label":"Search location form"}).props.onSubmit({preventDefault(){}}));};
 const key=(key:string)=>act(()=>input().props.onKeyDown({key,preventDefault(){}}));
 await search();key("ArrowDown");expect(r.root.findAllByProps({role:"option"})[1].props["aria-selected"]).toBe(true);key("ArrowUp");expect(r.root.findAllByProps({role:"option"})[0].props["aria-selected"]).toBe(true);key("Escape");expect(r.root.findAllByProps({role:"option"})).toHaveLength(0);expect(loadSalah().settings.location).toContain("Leesburg");
 await search();act(()=>events.dispatchEvent(new Event("pointerdown")));expect(r.root.findAllByProps({role:"option"})).toHaveLength(0);
 await search();act(()=>r.root.findByProps({className:"location-search"}).props.onBlur({currentTarget:{contains:()=>false},relatedTarget:null}));expect(r.root.findAllByProps({role:"option"})).toHaveLength(0);
});
