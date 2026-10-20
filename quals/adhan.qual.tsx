import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,beforeEach,expect,test,vi } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { AdhanTest } from "../src/frontend/components/AdhanTest.tsx";
import { DevSalah } from "../src/frontend/components/DevSalah.tsx";
import { SalahGate } from "../src/frontend/components/SalahGate.tsx";
import { loadSalah,saveSalah,salahDefaults } from "../src/frontend/utils/salah.ts";
import { prayerDate,prayerDay,SALAHS } from "../src/frontend/utils/prayer-times.ts";
import { createFullBackup } from "../src/frontend/utils/data-backup.ts";
import { productivity,timer } from "./fixtures.ts";
import { persistAccounting } from "../src/frontend/utils/accounting-persistence.ts";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));
class Clip {
 static clips:Clip[]=[];static fail=false;static pending:Promise<void>|null=null;
 volume=1;loop=true;onended:(()=>void)|null=null;onerror:(()=>void)|null=null;
 pause=vi.fn();play=vi.fn(async()=>{if(Clip.fail)throw Error("denied");await Clip.pending;});
 constructor(readonly src:string){Clip.clips.push(this);}
}
let r:ReactTestRenderer;
beforeEach(()=>{Clip.clips=[];Clip.fail=false;Clip.pending=null;vi.stubGlobal("Audio",Clip);vi.stubGlobal("window",{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})});vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});});
afterEach(()=>act(()=>r?.unmount()));
test("the bundled Aqsa WAV matches the imported source hash and byte length",()=>{
 const bytes=readFileSync("src/frontend/assets/salah/aqsa-athan.wav");expect(bytes.length).toBe(7289900);expect(createHash("sha256").update(bytes).digest("hex")).toBe("133c6f7e80699c7c7120bb8f372d73925d0f83048ad37fd2862c70c1f9884016");
});
test("Test Adhan honors only its volume, Stop Test pauses, and neither operation changes accounting",async()=>{
 const before=createFullBackup();act(()=>{r=create(<AdhanTest volume={37}/>);});
 await act(async()=>r.root.findByType("button").props.onClick());
 expect(Clip.clips[0]).toMatchObject({volume:.37,loop:false});expect(Clip.clips[0].src).toContain("aqsa-athan");expect(Clip.clips[0].play).toHaveBeenCalledOnce();
 expect(r.root.findByType("button").props.children).toBe("Stop Test");act(()=>r.root.findByType("button").props.onClick());expect(Clip.clips[0].pause).toHaveBeenCalledOnce();expect(createFullBackup()).toEqual(before);
});
test.each([true,false])("fresh occurrence audio=%s starts at most once; restart/ticks never replay or unlock",async enabled=>{
 const state=salahDefaults();state.settings.enabled=true;state.settings.adhanEnabled=enabled;state.settings.adhanVolume=23;const prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now()))[2];state.configuredAt=prayer.at-1000;saveSalah(state);persistAccounting(productivity(),timer());vi.setSystemTime(prayer.at-1000);
 await act(async()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});await act(async()=>vi.advanceTimersByTime(1000));
 expect(loadSalah().active).not.toBeNull();expect(Clip.clips.length).toBe(Number(enabled));enabled&&expect(Clip.clips[0].play).toHaveBeenCalledOnce();
 act(()=>vi.advanceTimersByTime(2000));act(()=>r.unmount());await act(async()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});await act(async()=>vi.advanceTimersByTime(1000));act(()=>vi.advanceTimersByTime(2000));expect(Clip.clips.length).toBe(Number(enabled));expect(loadSalah().active).not.toBeNull();
});
test("playback rejection does not prevent the durable Salah lock",async()=>{
 Clip.fail=true;const state=salahDefaults();state.settings.enabled=true;const prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now()))[2];state.configuredAt=prayer.at-1000;saveSalah(state);persistAccounting(productivity(),timer());vi.setSystemTime(prayer.at-1000);
 await act(async()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});await act(async()=>vi.advanceTimersByTime(1000));expect(loadSalah().active).not.toBeNull();expect(JSON.stringify(r.toJSON())).toContain("Could not play the athan");
});
test.each(SALAHS)("muting %s suppresses automatic audio while preserving its enforced lock",async name=>{
 const state=salahDefaults();state.settings.enabled=true;state.settings.mutedPrayers={Fajr:false,Dhuhr:false,Asr:false,Maghrib:false,Isha:false};state.settings.mutedPrayers[name]=true;
 const prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now())).find(prayer=>prayer.name===name)!;state.configuredAt=prayer.at-1000;saveSalah(state);persistAccounting(productivity(),timer());vi.setSystemTime(prayer.at-1000);
 await act(async()=>{r=create(<SalahGate><div>ordinary</div></SalahGate>);});await act(async()=>vi.advanceTimersByTime(1000));expect(loadSalah().active!.occurrence.name).toBe(name);expect(Clip.clips).toHaveLength(0);
 expect(r.root.findAllByType("button")).toHaveLength(0);act(()=>vi.advanceTimersByTime(5000));expect(Clip.clips).toHaveLength(0);expect(loadSalah().active).not.toBeNull();
});
test.each(["reset","acknowledge"])("Dev %s stops pending playback immediately and a cancelled failure cannot affect the next simulation",async action=>{
 let reject!:(error:Error)=>void;Clip.pending=new Promise<void>((_,failure)=>{reject=failure;});
 const before=createFullBackup();act(()=>{r=create(<DevSalah requireAccess={()=>{}}/>);});
 const button=(label:string)=>r.root.findAllByType("button").find(node=>node.children.join("")===label)!;
 act(()=>r.root.findByProps({"aria-label":"Include Adhan"}).props.onChange({currentTarget:{checked:true}}));act(()=>button("Simulate Fajr").props.onClick());expect(Clip.clips).toHaveLength(1);
 act(()=>action==="reset"?button("Reset Dev Salah State").props.onClick():(button("Simulate minimum elapsed").props.onClick()));
 action==="acknowledge"&&act(()=>button("I've prayed").props.onClick());expect(Clip.clips[0].pause).toHaveBeenCalledOnce();
 act(()=>r.root.findByProps({"aria-label":"Include Adhan"}).props.onChange({currentTarget:{checked:false}}));act(()=>button("Simulate Dhuhr").props.onClick());
 await act(async()=>reject(Error("cancelled playback")));expect(JSON.stringify(r.toJSON())).not.toContain("Could not play the athan");expect(createFullBackup()).toEqual(before);
});
