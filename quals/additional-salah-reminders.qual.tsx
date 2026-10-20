import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,beforeEach,expect,test,vi } from "vitest";
import { beginSalah,completeSalah,loadSalah,saveSalah,salahDefaults,validateSalah } from "../src/frontend/utils/salah.ts";
import { SALAH_REMINDERS,selectSalahReminder } from "../src/frontend/utils/salah-reminders.ts";
import { DevSalahSettings } from "../src/frontend/components/DevSalahSettings.tsx";
import { SalahOverlay } from "../src/frontend/components/SalahGate.tsx";
import { createFullBackup,restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { productivity,timer,T0 } from "./fixtures.ts";
import {nativeSalahFixture} from "./native-salah-fixture.ts";
const native=vi.hoisted(()=>({transport:null as unknown as ReturnType<typeof nativeSalahFixture>}));
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>true,invoke:(command:string,args?:Record<string,unknown>)=>native.transport.invoke(command,args)}));
vi.mock("@tauri-apps/api/event",()=>({listen:(name:string,handler:(event:{payload:unknown})=>void)=>native.transport.listen(name,handler)}));
let r:ReactTestRenderer;
beforeEach(()=>{
 native.transport=nativeSalahFixture();
 vi.stubGlobal("__JEQQI_DEV_WALLET__",true);
 vi.stubGlobal("window",Object.assign(new EventTarget(),{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})}));
 vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});
});
afterEach(()=>act(()=>r?.unmount()));
const occurrence=(date="2026-10-01")=>({key:`${date}:Asr`,name:"Asr" as const,date,at:T0});
const click=(text:string)=>act(async()=>r.root.findAllByType("button").find(node=>node.children.join("")===text)!.props.onClick());
test("a repeated random value cannot immediately repeat or select any of the eight recent reminders",()=>{
 const recent=[...SALAH_REMINDERS.slice(0,8)];
 for(let i=0;i<100;i++){
  const selected=selectSalahReminder(()=>0,recent);
  expect(recent.slice(0,8)).not.toContain(selected);recent.unshift(selected);
 }
 expect(()=>selectSalahReminder(()=>0,["unapproved"])).toThrow();
});
test("persisted and backed-up active and completed occurrences retain quotes and the recent exclusion window",()=>{
 vi.spyOn(Math,"random").mockReturnValue(0);
 const first=beginSalah(salahDefaults(),productivity(),timer(),occurrence(),T0);saveSalah(first);
 const activeBackup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(activeBackup));expect(loadSalah().active!.reminder).toBe(first.active!.reminder);
 const completed=completeSalah(loadSalah(),first.active!.minimumUntil).salah;expect(completed.history[0].reminder).toBe(first.active!.reminder);saveSalah(completed);
 const completedBackup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(completedBackup));expect(loadSalah()).toEqual(completed);
 const second=beginSalah(loadSalah(),productivity(),timer(),occurrence("2026-10-02"),T0+86400000);expect(second.active!.reminder).not.toBe(first.active!.reminder);
 expect(second.recentReminders).toEqual([second.active!.reminder,first.active!.reminder]);
});
test("legacy active locks gain history on acknowledgement and do not repeat on their next occurrence",()=>{
 vi.spyOn(Math,"random").mockReturnValue(0);
 const first=beginSalah(salahDefaults(),productivity(),timer(),occurrence(),T0);delete first.recentReminders;
 saveSalah(first);const completed=completeSalah(loadSalah(),first.active!.minimumUntil).salah;
 const second=beginSalah(completed,productivity(),timer(),occurrence("2026-10-02"),T0+86400000);expect(second.active!.reminder).not.toBe(first.active!.reminder);
 const older={...completed,history:completed.history.map(({reminder,...event})=>event)};delete older.recentReminders;expect(()=>validateSalah(older)).not.toThrow();
});
test("malformed recent or historical quotes fail validation before backup writes",()=>{
 const state=salahDefaults();saveSalah(state);const before=createFullBackup();
 for(const recentReminders of [["unapproved"],[SALAH_REMINDERS[0],SALAH_REMINDERS[0]],[...SALAH_REMINDERS.slice(0,9)]])expect(()=>validateSalah({...state,recentReminders})).toThrow();
 const completed=completeSalah(beginSalah(state,productivity(),timer(),occurrence(),T0),T0+15*60000).salah;
 const invalid={...completed,history:[{...completed.history[0],reminder:"unapproved"}]};
 expect(()=>restoreFullBackup(JSON.stringify({...before,localStorage:{...before.localStorage,"jeqqi.salah":JSON.stringify(invalid)}}))).toThrow();expect(createFullBackup()).toEqual(before);
});
test("a legacy lock without a quote records its existing fixed display on acknowledgement and excludes it next time",()=>{
 vi.spyOn(Math,"random").mockReturnValue(0);const active=beginSalah(salahDefaults(),productivity(),timer(),occurrence(),T0);delete active.recentReminders;delete active.active!.reminder;
 saveSalah(active);const completed=completeSalah(loadSalah(),active.active!.minimumUntil).salah;
 expect(completed.history[0].reminder).toBe(SALAH_REMINDERS[0]);expect(beginSalah(completed,productivity(),timer(),occurrence("2026-10-02"),T0+86400000).active!.reminder).not.toBe(SALAH_REMINDERS[0]);
});
test("new custom reminders are ordinary blockquotes and stay fixed through countdown ticks and remounts",()=>{
 const random=vi.spyOn(Math,"random").mockReturnValue(.999999),first=beginSalah(salahDefaults(),productivity(),timer(),occurrence(),T0);saveSalah(first);
 const mount=()=>act(()=>{r=create(<SalahOverlay lock={loadSalah().active!} now={T0} onAcknowledge={()=>{}}/>);});mount();
 for(let i=1;i<=20;i++)act(()=>r.update(<SalahOverlay lock={loadSalah().active!} now={T0+i*1000} onAcknowledge={()=>{}}/>));
 expect(r.root.findByType("blockquote").children).toEqual([SALAH_REMINDERS.at(-1)]);expect(r.root.findAllByProps({role:"alert"})).toHaveLength(0);expect(r.root.findAllByProps({role:"status"})).toHaveLength(0);
 act(()=>r.unmount());mount();expect(r.root.findByType("blockquote").children).toEqual([first.active!.reminder]);expect(random).toHaveBeenCalledOnce();
});
test("fresh Dev simulations use new reminders and retain variety across resets and reopenings without saved writes",async()=>{
 vi.spyOn(Math,"random").mockReturnValue(.999999);const before=createFullBackup();
 await act(async()=>{r=create(<DevSalahSettings/>);});await click("Test Salah Mode");await click("Simulate Isha");const first=r.root.findByType("blockquote").children[0];expect(first).toBe(SALAH_REMINDERS.at(-1));
 act(()=>vi.advanceTimersByTime(5000));expect(r.root.findByType("blockquote").children[0]).toBe(first);await click("Reset Dev Salah State");await click("Simulate Isha");const second=r.root.findByType("blockquote").children[0];expect(second).not.toBe(first);
 await click("Reset Dev Salah State");await click("Test Salah Mode");await click("Test Salah Mode");await click("Simulate Isha");expect([first,second]).not.toContain(r.root.findByType("blockquote").children[0]);expect(createFullBackup()).toEqual(before);
});
