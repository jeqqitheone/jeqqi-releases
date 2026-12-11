import React from "react";
import {act,create} from "react-test-renderer";
import {expect,test,vi} from "vitest";
import {readFileSync} from "node:fs";
import {ColdTurkeySection} from "../src/frontend/components/ColdTurkeySection.tsx";
import {nextProtection,protectionSettings,protectionDefaults,saveProtectionSettings,loadProtectionSettings,protectionObservation,readProtection} from "../src/frontend/utils/work-protection.ts";
import {createFullBackup,restoreFullBackup} from "../src/frontend/utils/data-backup.ts";
import {saveProductivity} from "../src/frontend/utils/productivity.ts";
import {getPreferences} from "../src/frontend/utils/settings-api.ts";
import {productivity,timer,T0} from "./fixtures.ts";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));

test.each([["working","Blocked"],["breaking","Unblocked"],["paused","Blocked"],["tracking_paused","Blocked"],["idle","Unblocked"],["off_duty","Unblocked"]] as const)("%s has one fixed policy %s independent of debt, weekday and legacy exceptions",(mode,expected)=>{expect(nextProtection(mode)).toBe(expected);expect(nextProtection(mode,true)).toBe("Blocked");});
test("default is disabled; malformed options and surprise fields fail instead of being normalized",()=>{
 expect(protectionSettings({})).toEqual(protectionDefaults);
 for(const value of [{...protectionDefaults,version:2},{...protectionDefaults,enabled:1},{...protectionDefaults,blockName:"-stop"},{...protectionDefaults,password:"synthetic"}])expect(()=>protectionSettings({work_protection_v1:JSON.stringify(value)})).toThrow();
});
test("new preferences round-trip without changing any deployed legacy setting or productivity information",async()=>{
 saveProductivity(productivity());const old={cold_turkey:JSON.stringify({enabled:false,blockName:"",allowPositiveBreak:true,blockAway:true,blockPause:true,allowOffDuty:true,unrestrictedWeekends:true}),unrelated:"preserve"};localStorage.setItem("jeqqi.preferences",JSON.stringify(old));
 await saveProtectionSettings({...protectionDefaults,enabled:true});const prefs=await getPreferences();for(const [key,value]of Object.entries(old))expect(prefs[key]).toBe(value);
 const backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));expect(await loadProtectionSettings()).toEqual({...protectionDefaults,enabled:true});for(const [key,value]of Object.entries(old))expect((await getPreferences())[key]).toBe(value);
});
test("observation is read-only and contains no balance, debt, task records or credentials",()=>{
 const state=timer({mode:"off_duty",sessionEndedAt:T0,sessionId:"session"}),before=JSON.stringify(state);
 expect(protectionObservation(state,false)).toEqual({session:"session",mode:"off_duty",boundary:T0,endedAt:T0,salah:false});expect(JSON.stringify(state)).toBe(before);
});
test("browser cannot simulate a successful protected controller connection",async()=>{expect((await readProtection()).available).toBe(false);});
test("Settings shows honest setup status and no bypass or real-command controls",async()=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",false);let r!:ReturnType<typeof create>;await act(async()=>{r=create(<ColdTurkeySection/>);});
 const text=JSON.stringify(r.toJSON());for(const label of ["Cold Turkey Work Protection","Protected block","Controller status","Current enforcement","Next state","Setup required"])expect(text).toContain(label);
 expect(r.root.findByProps({"aria-label":"Cold Turkey Work Protection"}).props.disabled).toBe(true);expect(r.root.findAllByType("button").map(b=>b.props["aria-label"]).filter(Boolean)).toEqual(["About Work Protection setup","About Work Protection recovery"]);expect(text).not.toContain("School YouTube");act(()=>r.unmount());
});
test("active native capabilities cannot invoke the old direct Cold Turkey command",()=>{
 const capability=JSON.parse(readFileSync("src-tauri/capabilities/default.json","utf8"));expect(capability.permissions).not.toContain("allow-cold-turkey-request");expect(capability.permissions).toContain("allow-work-protection");
 const bridge=readFileSync("src-tauri/src/work_protection.rs","utf8");expect(bridge).toContain('identifier!="com.jeqqi.desktop.dev"');expect(bridge).not.toContain("Command::new");
});
