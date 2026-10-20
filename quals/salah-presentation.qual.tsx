import React from "react";
import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {readFileSync} from "node:fs";
import {SALAH_MESSAGES,SALAH_REMINDERS,approvedSalahReminder,salahMessage,salahReminder,selectSalahReminder,unquoteSalahReminder} from "../src/frontend/utils/salah-reminders.ts";
import {SalahOverlay} from "../src/frontend/components/SalahGate.tsx";
import {beginSalah,completeSalah,loadSalah,saveSalah,salahDefaults,validateSalah} from "../src/frontend/utils/salah.ts";
import {persistSalahAccounting} from "../src/frontend/utils/salah-appearance.ts";
import {createFullBackup,restoreFullBackup} from "../src/frontend/utils/data-backup.ts";
import {productivity,timer,T0} from "./fixtures.ts";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));
const legacy:string[]=[...JSON.parse(readFileSync("quals/fixtures-salah-reminders.json","utf8")),...JSON.parse(readFileSync("quals/fixtures-additional-salah-reminders.json","utf8"))];
let root:ReactTestRenderer|undefined;
beforeEach(()=>{
 vi.stubGlobal("window",Object.assign(new EventTarget(),{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})}));
 vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});
});
afterEach(()=>act(()=>root?.unmount()));
test("all 60 identities and exact wording survive removal of only outer quotation marks",()=>{
 expect(SALAH_MESSAGES).toHaveLength(60);expect(new Set(SALAH_MESSAGES.map(m=>m.id)).size).toBe(60);
 legacy.forEach((old,index)=>{
  expect(approvedSalahReminder(old)).toBe(true);expect(approvedSalahReminder(SALAH_REMINDERS[index])).toBe(true);
  expect(salahMessage(old)).toBe(SALAH_MESSAGES[index]);expect(salahReminder(old)).toBe(SALAH_REMINDERS[index]);
  expect(SALAH_REMINDERS[index]).toBe(old.replace(/^\u201c/,"").replace(/\u201d(?= \u2014 Qur'an |$)/,""));
  expect(SALAH_REMINDERS[index]).not.toMatch(/^[“"]|[”"]$/);
  expect(selectSalahReminder(()=>(index+.5)/60)).toBe(SALAH_REMINDERS[index]);
 });
 expect(SALAH_MESSAGES.filter(m=>m.kind==="quran")).toHaveLength(23);
 expect(SALAH_MESSAGES.filter(m=>m.kind==="custom").every(m=>!("reference" in m))).toBe(true);
 expect(salahReminder(legacy[0])).toBe("And establish prayer for My remembrance. — Qur'an 20:14");
 expect(salahReminder(legacy[34])).toBe("Every soul will taste death... — Qur'an 3:185");
 expect(SALAH_REMINDERS[26]).toBe("Do not let 'just five more minutes' become the reason you miss Salah.");
});
test("outer quote normalization preserves apostrophes, references, ellipses and meaningful internal quotes",()=>{
 expect(unquoteSalahReminder('“Remember the word “pray”... Don\'t delay.”')).toBe('Remember the word “pray”... Don\'t delay.');
 expect(unquoteSalahReminder('"Do not say "later"."')).toBe('Do not say "later".');
 expect(unquoteSalahReminder('Do not say “later”.')).toBe('Do not say “later”.');
 expect(approvedSalahReminder("An unapproved reminder")).toBe(false);
});
test("legacy quoted occurrences display canonically without rewriting history or reselecting during recovery",()=>{
 const random=vi.spyOn(Math,"random").mockReturnValue(0);
 const state=beginSalah(salahDefaults(),productivity(),timer(),{key:"2026-10-01:Asr",name:"Asr",date:"2026-10-01",at:T0},T0);
 state.active!.reminder=legacy[0];state.recentReminders=[legacy[0]];saveSalah(state);
 const saved=localStorage.getItem("jeqqi.salah");
 act(()=>{root=create(<SalahOverlay lock={loadSalah().active!} now={T0} onAcknowledge={()=>{}}/>);});
 expect(root!.root.findByType("h1").children).toEqual(["It is time for Salah"]);
 expect(root!.root.findByType("cite").children).toEqual([" — Qur'an 20:14"]);
 expect(root!.root.findByType("blockquote").children[0]).toBe("And establish prayer for My remembrance.");
 expect(localStorage.getItem("jeqqi.salah")).toBe(saved);expect(random).toHaveBeenCalledOnce();
 expect(selectSalahReminder(()=>0,[legacy[0]])).not.toBe(SALAH_REMINDERS[0]);expect(()=>validateSalah(loadSalah())).not.toThrow();
 const completed=completeSalah(loadSalah(),state.active!.minimumUntil).salah;
 expect(completed.recentReminders).toEqual([SALAH_REMINDERS[0]]);expect(completed.history[0].key).toBe(state.active!.occurrence.key);
 expect(localStorage.getItem("jeqqi.salah")).toBe(saved);
});
test("Salah persistence restores only accounting and preserves the current appearance instead of the captured theme",()=>{
 const captured=productivity();captured.appearance="light";
 localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify({...captured,appearance:"dark"}));
 const frozen=beginSalah(salahDefaults(),captured,timer(),{key:"2026-10-01:Asr",name:"Asr",date:"2026-10-01",at:T0},T0).active!.frozen;persistSalahAccounting(captured,frozen);
 expect(JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).appearance).toBe("dark");
 expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!)).toEqual(frozen);
 expect(JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).tasks).toEqual(captured.tasks);
 expect(captured.appearance).toBe("light");
});
test("quoted historical reminders survive backup byte-for-byte and retain eight distinct recent exclusions",()=>{
 const state=salahDefaults();state.history=legacy.slice(0,8).map((reminder,index)=>({key:`2026-09-${20+index}:Asr`,name:"Asr",startedAt:T0-86400000,completedAt:T0-86400000+900000,excludedMinutes:15,reminder}));
 state.handled=state.history.map(event=>event.key);state.recentReminders=legacy.slice(0,8);saveSalah(state);
 const before=localStorage.getItem("jeqqi.salah"),backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));
 expect(localStorage.getItem("jeqqi.salah")).toBe(before);
 vi.spyOn(Math,"random").mockReturnValue(0);
 const next=beginSalah(loadSalah(),productivity(),timer(),{key:"2026-10-01:Asr",name:"Asr",date:"2026-10-01",at:T0},T0);
 expect(next.active!.reminder).toBe(SALAH_REMINDERS[8]);expect(next.history).toEqual(state.history);
 expect(completeSalah(next,T0+900000).salah.history.slice(0,8)).toEqual(state.history);
});
