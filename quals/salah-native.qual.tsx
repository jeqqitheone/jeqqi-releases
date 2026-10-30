import React from "react";
import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {SalahGate} from "../src/frontend/components/SalahGate.tsx";
import {SalahCompanion} from "../src/frontend/components/SalahCompanion.tsx";
import {nativeSalahFixture} from "./native-salah-fixture.ts";
import {beginSalah,loadSalah,salahDefaults,saveSalah} from "../src/frontend/utils/salah.ts";
import {createFullBackup} from "../src/frontend/utils/data-backup.ts";
import {persistAccounting} from "../src/frontend/utils/accounting-persistence.ts";
import {prayerDay,prayerDate} from "../src/frontend/utils/prayer-times.ts";
import {productivity,timer,T0,MINUTE} from "./fixtures.ts";
const native=vi.hoisted(()=>({transport:null as unknown as ReturnType<typeof nativeSalahFixture>,invoke:vi.fn(),notify:vi.fn(),attention:vi.fn()}));
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>true,invoke:(command:string,args?:Record<string,unknown>)=>{native.invoke(command,args);return native.transport.invoke(command,args);}}));
vi.mock("@tauri-apps/api/event",()=>({listen:(name:string,handler:(event:{payload:unknown})=>void)=>native.transport.listen(name,handler)}));
vi.mock("@tauri-apps/plugin-notification",()=>({isPermissionGranted:async()=>true,sendNotification:(value:unknown)=>native.notify(value)}));
vi.mock("@tauri-apps/api/window",()=>({getCurrentWindow:()=>({requestUserAttention:native.attention}),UserAttentionType:{Informational:2}}));
const roots:ReactTestRenderer[]=[];
beforeEach(()=>{
 native.transport=nativeSalahFixture(()=>false);native.invoke.mockClear();native.notify.mockClear();native.attention.mockClear();vi.stubGlobal("__JEQQI_DEV_WALLET__",false);
 vi.stubGlobal("window",Object.assign(new EventTarget(),{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})}));
 vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});
 vi.stubGlobal("Audio",class {play=vi.fn(async()=>{});pause=vi.fn();});
});
afterEach(()=>{act(()=>roots.splice(0).forEach(root=>root.unmount()));});
const mount=async(node:React.ReactNode)=>{let root!:ReactTestRenderer;await act(async()=>{root=create(node);roots.push(root);});return root;};
const seed=async(mode:Parameters<typeof timer>[0]["mode"]="working")=>{
 const at=T0,occurrence={key:"2026-10-01:Asr",name:"Asr" as const,date:"2026-10-01",at};
 const active=beginSalah(salahDefaults(),productivity(),timer({mode,workStartTime:mode==="working"?at-10*MINUTE:null,breakStartTime:mode==="breaking"?at-10*MINUTE:null,trackingPausedAt:mode==="tracking_paused"?at:null}),occurrence,at);
 await native.transport.invoke("salah_guard_begin",{salah:active,simulatedAt:null});saveSalah(active);persistAccounting(active.active!.store,active.active!.frozen);return active;
};
test.each(["working","breaking","paused","tracking_paused"] as const)("native recovery protects %s accounting, rejects repeated normal closes and requires explicit acknowledgment after minimum",async mode=>{
 const active=await seed(mode);const main=await mount(<SalahGate><button>Ordinary settings</button></SalahGate>);
 const before=createFullBackup(),key=active.active!.occurrence.key;
 for(let i=0;i<6;i++)await act(async()=>native.transport.invoke("salah_guard_dev",{action:"close"}).catch(()=>native.transport.emit("jeqqi-salah-view",{...native.transport.view(),closeBlocked:true})));
 expect(loadSalah().active!.minimumUntil).toBe(active.active!.minimumUntil);expect(createFullBackup()).toEqual(before);
 expect(JSON.stringify(main.toJSON())).toContain("Salah Mode is active. Complete your Salah pause and select I've prayed to resume using J.E.Q.Q.I.");
 expect(main.root.findAllByType("button")).toHaveLength(0);
 await act(async()=>vi.advanceTimersByTime(20*MINUTE));expect(loadSalah().active).not.toBeNull();expect(createFullBackup()).toEqual(before);
 await act(async()=>main.root.findByType("button").props.onClick());
 expect(loadSalah().active).toBeNull();expect(loadSalah().history.filter(e=>e.key===key)).toHaveLength(1);expect(loadSalah().history.at(-1)!.excludedMinutes).toBe(20);
 expect(main.root.findByType("button").children).toEqual(["Ordinary settings"]);expect(native.transport.view().record!.salah.active).toBeNull();
 expect(native.notify).not.toHaveBeenCalled();
});
test("two companion windows share one reminder and acknowledgment and ignore stale snapshots without audio or duplicate history",async()=>{
 const active=await seed();const main=await mount(<SalahGate><div>ordinary</div></SalahGate>),one=await mount(<SalahCompanion/>),two=await mount(<SalahCompanion/>);
 const reminderText=(root:ReactTestRenderer)=>root.root.findByType("blockquote").children.map(child=>typeof child==="string"?child:child.children.join("")).join("");
 expect(reminderText(one)).toBe(reminderText(two));expect(one.root.findByType("blockquote").props["data-reminder-id"]).toBe(two.root.findByType("blockquote").props["data-reminder-id"]);
 const stale=native.transport.view();await act(async()=>vi.advanceTimersByTime(15*MINUTE));
 expect(one.root.findByType("button").children).toEqual(["I've prayed"]);expect(two.root.findByType("button").children).toEqual(["I've prayed"]);
 await act(async()=>one.root.findByType("button").props.onClick());expect(loadSalah().history).toHaveLength(1);expect(loadSalah().history[0].key).toBe(active.active!.occurrence.key);
 expect(one.root.findAllByProps({role:"dialog"})).toHaveLength(0);expect(two.root.findAllByProps({role:"dialog"})).toHaveLength(0);
 act(()=>native.transport.emit("jeqqi-salah-view",stale));expect(two.root.findAllByProps({role:"dialog"})).toHaveLength(0);
 expect(JSON.stringify(main.toJSON())).toContain("ordinary");expect(native.notify).not.toHaveBeenCalled();
});
test("authoritative native recovery repairs missing local Salah state before settings or accounting can mount",async()=>{
 const active=await seed();localStorage.removeItem("jeqqi.salah");const child=vi.fn(()=>{expect(loadSalah().active).not.toBeNull();return <div>ordinary</div>;});
 const main=await mount(<SalahGate>{React.createElement(child)}</SalahGate>);expect(child).not.toHaveBeenCalled();expect(loadSalah().active).toEqual(active.active);
 expect(main.root.findAllByProps({role:"dialog"})).toHaveLength(1);expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!)).toEqual(active.active!.frozen);
});
test("a newly crossed prayer boundary invokes native persistence once and sends only the existing notification",async()=>{
 const settings=salahDefaults();settings.settings.enabled=true;settings.settings.adhanEnabled=false;const prayer=prayerDay(settings.settings,prayerDate(settings.settings,T0))[3];settings.configuredAt=prayer.at-60000;
 vi.setSystemTime(prayer.at-1000);saveSalah(settings);persistAccounting(productivity(),timer({mode:"off_duty"}));
 await mount(<SalahGate><div>ordinary</div></SalahGate>);await act(async()=>vi.advanceTimersByTime(1000));
 expect(loadSalah().active!.occurrence.key).toBe(prayer.key);expect(native.invoke.mock.calls.filter(([name])=>name==="salah_guard_begin")).toHaveLength(1);expect(native.invoke.mock.calls.filter(([name])=>name==="plugin:notification|notify")).toHaveLength(1);
 await act(async()=>vi.advanceTimersByTime(5000));expect(native.invoke.mock.calls.filter(([name])=>name==="plugin:notification|notify")).toHaveLength(1);expect(native.invoke.mock.calls.filter(([name])=>name==="salah_guard_begin")).toHaveLength(1);
});

test("the companion reports native read failures in English without changing Salah or accounting",async()=>{const before=createFullBackup();vi.spyOn(native.transport,"invoke").mockRejectedValue(new Error("Synthetic read failure"));const companion=await mount(<SalahCompanion/>);expect(JSON.stringify(companion.toJSON())).toContain("Unable to read Salah status.");expect(createFullBackup()).toEqual(before);});
