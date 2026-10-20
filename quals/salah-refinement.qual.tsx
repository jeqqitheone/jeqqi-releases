import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,beforeEach,expect,test,vi } from "vitest";
import { readFileSync,readdirSync } from "node:fs";
import { join } from "node:path";
import { SalahBar } from "../src/frontend/components/SalahBar.tsx";
import { PrayerSettings } from "../src/frontend/components/PrayerSettings.tsx";
import { SalahOverlay } from "../src/frontend/components/SalahGate.tsx";
import { beginSalah,loadSalah,saveSalah,salahDefaults,toggleSalahMute,validateSalah } from "../src/frontend/utils/salah.ts";
import { adhanAllowed,prayerDefaults,SALAHS,validatePrayerSettings } from "../src/frontend/utils/prayer-times.ts";
import { SALAH_REMINDERS,selectSalahReminder } from "../src/frontend/utils/salah-reminders.ts";
import { productivity,timer,T0 } from "./fixtures.ts";
import { createFullBackup,restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));
let r:ReactTestRenderer;
beforeEach(()=>{
 const events=new EventTarget();
 vi.stubGlobal("window",{addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events),matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})});
 vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});
});
afterEach(()=>act(()=>r?.unmount()));
test.each(SALAHS)("%s mute synchronizes both surfaces, persists, and preserves the scheduling cutoff",name=>{
 const state=salahDefaults();state.settings.showTimes=true;state.configuredAt=T0-500;saveSalah(state);
 act(()=>{r=create(<><SalahBar/><PrayerSettings/></>);});
 const buttons=(label:string)=>r.root.findAllByProps({"aria-label":label});
 expect(buttons(`Mute ${name} athan`)).toHaveLength(2);
 act(()=>buttons(`Mute ${name} athan`)[0].props.onClick());
 expect(buttons(`Unmute ${name} athan`)).toHaveLength(2);
 expect(loadSalah().configuredAt).toBe(T0-500);
 expect(SALAHS.map(prayer=>adhanAllowed(loadSalah().settings,prayer))).toEqual(SALAHS.map(prayer=>prayer!==name));
 const backup=createFullBackup();act(()=>r.unmount());localStorage.clear();restoreFullBackup(JSON.stringify(backup));
 act(()=>{r=create(<><SalahBar/><PrayerSettings/></>);});expect(buttons(`Unmute ${name} athan`)).toHaveLength(2);
 act(()=>buttons(`Unmute ${name} athan`)[1].props.onClick());expect(buttons(`Mute ${name} athan`)).toHaveLength(2);
});
test("legacy audio defaults remain enabled and malformed mute preferences fail loudly",()=>{
 expect(SALAHS.every(name=>adhanAllowed(prayerDefaults(),name))).toBe(true);
 expect(adhanAllowed({...prayerDefaults(),adhanEnabled:false},"Fajr")).toBe(false);
 expect(()=>validatePrayerSettings({...prayerDefaults(),mutedPrayers:{Fajr:"yes"} as never})).toThrow();
 expect(()=>validatePrayerSettings({...prayerDefaults(),mutedPrayers:{Fajr:false} as never})).toThrow();
});
test("audio preferences do not alter a captured lock or accounting",()=>{
 const state=beginSalah(salahDefaults(),productivity(),timer(),{key:"2026-10-01:Asr",name:"Asr",date:"2026-10-01",at:T0},T0);saveSalah(state);
 toggleSalahMute("Asr");expect(loadSalah().active).toEqual(state.active);expect(adhanAllowed(loadSalah().settings,"Asr")).toBe(false);
});
test("the reminder pool preserves the original 30, adds all 30 exact new strings and reaches every random bucket",()=>{
 const original:string[]=JSON.parse(readFileSync("quals/fixtures-salah-reminders.json","utf8")),added:string[]=JSON.parse(readFileSync("quals/fixtures-additional-salah-reminders.json","utf8")),pool=[...original,...added].map(text=>text.replace(/^“/,"").replace(/”(?= — Qur'an |$)/,""));
 expect(SALAH_REMINDERS).toEqual(pool);expect(pool).toHaveLength(60);expect(new Set(pool).size).toBe(60);
 pool.forEach((quote,index)=>expect(selectSalahReminder(()=>(index+.5)/pool.length)).toBe(quote));
 expect(selectSalahReminder(()=>.999999)).toBe(pool.at(-1));expect(()=>selectSalahReminder(()=>1)).toThrow();
});
test("one random selection is durable through recovery and overlay ticks; invalid quotes are rejected",()=>{
 const random=vi.spyOn(Math,"random").mockReturnValue(.8);
 const state=beginSalah(salahDefaults(),productivity(),timer(),{key:"2026-10-01:Asr",name:"Asr",date:"2026-10-01",at:T0},T0);saveSalah(state);
 expect(random).toHaveBeenCalledOnce();expect(state.active!.reminder).toBe(SALAH_REMINDERS[48]);
 act(()=>{r=create(<SalahOverlay lock={loadSalah().active!} now={T0} onAcknowledge={()=>{}}/>);});
 for(const now of [T0+1000,T0+10000,T0+900000])act(()=>r.update(<SalahOverlay lock={loadSalah().active!} now={now} onAcknowledge={()=>{}}/>));
 expect(r.root.findByType("blockquote").children).toEqual([SALAH_REMINDERS[48]]);expect(random).toHaveBeenCalledOnce();
 expect(()=>validateSalah({...state,active:{...state.active!,reminder:"unapproved"}})).toThrow();random.mockRestore();
});
test("main shell bounds overflow, desktop panels scroll, and the Dev entry stays outside the editable header",()=>{
 const css=readFileSync("src/frontend/components/continuation-layout.css","utf8");
 expect(css).toContain("html:has(.main-screen)");expect(css).toContain("overflow: clip");
 expect(css).toContain('grid-template-areas:"debt debt" "active browser" "working browser"');
 expect(css).toContain(".main-layout > .working-column { overflow: visible");
 expect(css).not.toContain("minmax(18rem,auto)");
 expect(readFileSync("src/frontend/components/FreeformEditor.tsx","utf8")).toContain('className="dev-layout dev-layout-recovery dev-layout-entry"');
 const editor=readFileSync("src/frontend/components/FreeformEditor.tsx","utf8");
 expect(editor).toContain('toolNode(event.target');expect(editor).toContain('.salah-overlay');expect(editor).toContain('["click","dblclick","dragstart"]');
});
test("all frontend source surfaces exclude the stray Latin UI vocabulary and malformed replacement characters",()=>{
 const files=(directory:string):string[]=>readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(directory,entry.name)):[join(directory,entry.name)]);
 const forbidden=/\b(?:Fenestra|Configuratio|Causa|Causam|Ordinem|Monitiones|Permissionem|Provisor|Quinque|Umbra|Umbrae|Septima|Quaere|Coordinatae|Synchronizatio|simulationis|syntheticum|synthetica|Gradus|Mutationes|Renovatio|Proxima|intervalla|requiritur|nondum|completus|Localia|Externa|Instrumenta)\b|\uFFFD/;
 for(const file of files("src/frontend").filter(file=>/\.(?:tsx?|html)$/.test(file))){
  const source=readFileSync(file,"utf8").replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\r\n]*/g,"");
  expect(source,file).not.toMatch(forbidden);
 }
});
