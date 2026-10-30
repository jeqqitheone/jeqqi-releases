import React from "react";
import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {SalahGate} from "../src/frontend/components/SalahGate.tsx";
import {PrayerNotificationTest} from "../src/frontend/components/PrayerNotificationTest.tsx";
import {SalahBar} from "../src/frontend/components/SalahBar.tsx";
import {salahDefaults,saveSalah,loadSalah,toggleSalahMute} from "../src/frontend/utils/salah.ts";
import {prayerDay,prayerDate,SALAHS} from "../src/frontend/utils/prayer-times.ts";
import {persistAccounting} from "../src/frontend/utils/accounting-persistence.ts";
import {createFullBackup} from "../src/frontend/utils/data-backup.ts";
import {nativeSalahFixture,notificationStatusFixture} from "./native-salah-fixture.ts";
import {productivity,timer,MINUTE} from "./fixtures.ts";
const native=vi.hoisted(()=>({transport:null as unknown as ReturnType<typeof nativeSalahFixture>,invoke:vi.fn(),permission:vi.fn(async()=>true),attention:vi.fn()}));
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>true,invoke:(command:string,args:any)=>{native.invoke(command,args);return native.transport.invoke(command,args);}}));
vi.mock("@tauri-apps/api/event",()=>({listen:(name:string,handler:any)=>native.transport.listen(name,handler)}));
vi.mock("@tauri-apps/plugin-notification",()=>({isPermissionGranted:()=>native.permission(),sendNotification:vi.fn()}));
vi.mock("@tauri-apps/api/window",()=>({getCurrentWindow:()=>({requestUserAttention:native.attention}),UserAttentionType:{Informational:2}}));
class Clip {static clips:Clip[]=[];static fail=false;volume=1;loop=false;pause=vi.fn();onended:any=null;onerror:any=null;play=vi.fn(async()=>{if(Clip.fail)throw Error("Synthetic playback denied");});constructor(readonly src:string){Clip.clips.push(this);}}
let roots:ReactTestRenderer[]=[];
beforeEach(()=>{native.transport=nativeSalahFixture(()=>false);native.invoke.mockClear();native.permission.mockReset().mockResolvedValue(true);native.attention.mockClear();Clip.clips=[];Clip.fail=false;vi.stubGlobal("Audio",Clip);vi.stubGlobal("__JEQQI_DEV_WALLET__",false);vi.stubGlobal("window",Object.assign(new EventTarget(),{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})}));vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});});
afterEach(()=>act(()=>roots.splice(0).forEach(r=>r.unmount())));
async function mount(){let r!:ReactTestRenderer;await act(async()=>{r=create(<SalahGate><div className="working-fixture">Working normally</div><SalahBar/><PrayerNotificationTest/></SalahGate>);roots.push(r);});return r;}
function seed(flags:{lock:boolean;audio:boolean;notice:boolean;header:boolean},name:typeof SALAHS[number]="Dhuhr") {const state=salahDefaults();state.settings={...state.settings,enabled:flags.lock,adhanEnabled:flags.audio,notificationsEnabled:flags.notice,showTimes:flags.header,adhanVolume:37};const prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now())).find(p=>p.name===name)!;state.configuredAt=prayer.at-1000;saveSalah(state);persistAccounting(productivity(),timer({mode:"working",workStartTime:prayer.at-10*MINUTE,runStartedAt:prayer.at-10*MINUTE,sessionStartedAt:prayer.at-10*MINUTE,sessionId:"synthetic-working"}));vi.setSystemTime(prayer.at-1000);return prayer;}
const toasts=()=>native.invoke.mock.calls.filter(([command])=>command==="plugin:notification|notify");
const matrix=[false,true].flatMap(lock=>[false,true].flatMap(audio=>[false,true].flatMap(notice=>[false,true].map(header=>({lock,audio,notice,header})))));
test.each(matrix)("independent controls: lock=$lock audio=$audio toast=$notice header=$header",async flags=>{const prayer=seed(flags),before=createFullBackup();const r=await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(loadSalah().active!==null).toBe(flags.lock);expect(Clip.clips.length).toBe(Number(flags.audio));expect(toasts()).toHaveLength(Number(flags.notice));expect(r.root.findAllByProps({className:"salah-overlay"})).toHaveLength(Number(flags.lock));expect(loadSalah().settings).toMatchObject({enabled:flags.lock,adhanEnabled:flags.audio,notificationsEnabled:flags.notice,showTimes:flags.header});if(!flags.lock){expect(localStorage.getItem("thirdtimer_productivity_v1")).toBe(JSON.stringify(before.productivity));expect(localStorage.getItem("jeqqi.timerState")).toBe(JSON.stringify(before.timerState));expect(loadSalah().history).toHaveLength(0);expect(loadSalah().handled).toEqual([]);expect(r.root.findAllByProps({className:"salah-bar"})).toHaveLength(Number(flags.header));}flags.audio&&expect(Clip.clips[0].volume).toBe(.37);flags.notice&&expect(toasts()[0][1].options).toEqual({title:`${prayer.name} — It is time for Salah`,body:expect.stringMatching(/\nQur'an \d+:\d+$/)});});
test.each(SALAHS)("muted %s keeps its Windows toast and uninterrupted Work",async name=>{seed({lock:false,audio:true,notice:true,header:false},name);toggleSalahMute(name);const before=createFullBackup();await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(Clip.clips).toHaveLength(0);expect(toasts()).toHaveLength(1);expect(toasts()[0][1].options.title).toBe(`${name} — It is time for Salah`);expect(createFullBackup()).toEqual(before);});
test("failed Adhan cannot suppress the toast, start a lock or modify accounting",async()=>{seed({lock:false,audio:true,notice:true,header:false});Clip.fail=true;const before=createFullBackup();const r=await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(toasts()).toHaveLength(1);expect(loadSalah().active).toBeNull();expect(createFullBackup()).toEqual(before);expect(JSON.stringify(r.toJSON())).toContain("Could not play the athan");});
test("denied notification permission cannot suppress audio or create a lock",async()=>{seed({lock:false,audio:true,notice:true,header:false});native.permission.mockResolvedValue(false);const before=createFullBackup();await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(Clip.clips).toHaveLength(1);expect(toasts()).toHaveLength(0);expect(createFullBackup()).toEqual(before);});
test("one boundary is delivered once across repeated polling, clock rollback and remount",async()=>{const prayer=seed({lock:false,audio:true,notice:true,header:false});const one=await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));act(()=>one.unmount());vi.setSystemTime(prayer.at-1000);await mount();await act(async()=>vi.advanceTimersByTimeAsync(4000));expect(Clip.clips).toHaveLength(1);expect(toasts()).toHaveLength(1);expect(loadSalah().handled).toEqual([]);});
test("switching Adhan off or muting the currently playing prayer stops only its audio",async()=>{seed({lock:false,audio:true,notice:true,header:true});await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));act(()=>toggleSalahMute("Dhuhr"));expect(Clip.clips[0].pause).toHaveBeenCalledOnce();expect(toasts()).toHaveLength(1);});

test("two schedulers share one durable audio/toast claim and cannot duplicate a boundary",async()=>{seed({lock:false,audio:true,notice:true,header:false});await mount();await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(Clip.clips).toHaveLength(1);expect(toasts()).toHaveLength(1);});
test("cold startup after a prayer never replays its notification or Adhan",async()=>{const prayer=seed({lock:false,audio:true,notice:true,header:false});vi.setSystemTime(prayer.at+60000);await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(Clip.clips).toHaveLength(0);expect(toasts()).toHaveLength(0);});
test("advance notifications work with enforcement off, are silent and retain their legacy deduplication",async()=>{const prayer=seed({lock:false,audio:true,notice:true,header:false});const state=loadSalah();state.settings.advanceMinutes=[5];state.configuredAt=prayer.at-6*MINUTE;saveSalah(state);vi.setSystemTime(prayer.at-5*MINUTE-1000);await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(Clip.clips).toHaveLength(0);expect(toasts()).toHaveLength(1);expect(toasts()[0][1].options.title).toBe("Dhuhr in 5 minutes.");expect(loadSalah().active).toBeNull();});
test("a corrupt device delivery ledger is retained and never pauses Work or sends duplicate alerts",async()=>{seed({lock:false,audio:true,notice:true,header:false});localStorage.setItem("jeqqi.prayer-alerts.v1","truncated {");const before=createFullBackup();const r=await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(Clip.clips).toHaveLength(0);expect(toasts()).toHaveLength(0);expect(localStorage.getItem("jeqqi.prayer-alerts.v1")).toBe("truncated {");expect(createFullBackup()).toEqual(before);expect(r.root.findAllByProps({role:"status"}).length).toBeGreaterThan(0);});
test("notification errors leave audio and the enforced lock independent",async()=>{seed({lock:true,audio:true,notice:true,header:false});const original=native.transport.invoke;vi.spyOn(native.transport,"invoke").mockImplementation(async(command,args)=>command==="plugin:notification|notify"?Promise.reject(Error("Synthetic native toast failure")):original(command,args));const r=await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(Clip.clips).toHaveLength(1);expect(loadSalah().active).not.toBeNull();expect(JSON.stringify(r.toJSON())).toContain("Could not send the Windows notification");});
test("late queued delivery is cancelled when its settings are disabled before the claim completes",async()=>{seed({lock:false,audio:true,notice:true,header:false});let release!:()=>void;const ready=new Promise<void>(r=>release=r);vi.stubGlobal("navigator",{locks:{request:async(_name:string,action:()=>unknown)=>{await ready;return action();}}});await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));const state=loadSalah();state.settings.adhanEnabled=false;state.settings.notificationsEnabled=false;act(()=>saveSalah(state));await act(async()=>release());expect(Clip.clips).toHaveLength(0);expect(toasts()).toHaveLength(0);expect(localStorage.getItem("jeqqi.prayer-alerts.v1")).toBeNull();});

test.each([true,false])("manual production-safe notification, include audio=%s, leaves all portable data and real occurrence claims unchanged",async audio=>{
 seed({lock:false,audio:true,notice:false,header:false});const before=createFullBackup(),r=await mount();
 const test=r.root.findByType(PrayerNotificationTest);
 act(()=>test.findByType("select").props.onChange({currentTarget:{value:"Asr"}}));
 act(()=>test.findByType("input").props.onChange({currentTarget:{checked:!audio}}));
 await act(async()=>test.findByType("button").props.onClick());
 expect(toasts()).toHaveLength(1);expect(toasts()[0][1].options.title).toBe("Asr — It is time for Salah");
 expect(Clip.clips).toHaveLength(Number(audio));expect(createFullBackup()).toEqual(before);expect(localStorage.getItem("jeqqi.prayer-alerts.v1")).toBeNull();expect(native.attention).not.toHaveBeenCalled();
});
test("manual toast respects a muted prayer without suppressing its toast",async()=>{
 seed({lock:false,audio:true,notice:false,header:false});toggleSalahMute("Dhuhr");const r=await mount();
 await act(async()=>r.root.findByType(PrayerNotificationTest).findByType("button").props.onClick());
 expect(Clip.clips).toHaveLength(0);expect(toasts()).toHaveLength(1);expect(loadSalah().history).toEqual([]);
});
test.each([false,true])("native clock delivers a prayer while browser interval callbacks are throttled, enforcement=%s",async lock=>{
 const prayer=seed({lock,audio:true,notice:true,header:false});await mount();
 vi.setSystemTime(prayer.at+10);
 await act(async()=>native.transport.emit("jeqqi-prayer-clock",prayer.at+10));
 expect(Clip.clips).toHaveLength(1);expect(toasts()).toHaveLength(1);expect(native.attention).not.toHaveBeenCalled();
 expect(loadSalah().active!==null).toBe(lock);
 await act(async()=>native.transport.emit("jeqqi-prayer-clock",prayer.at+100));
 expect(Clip.clips).toHaveLength(1);expect(toasts()).toHaveLength(1);
});
test.each(["working","breaking","paused","off_duty"] as const)("informational alerts leave %s accounting byte-for-byte unchanged",async mode=>{
 const prayer=seed({lock:false,audio:true,notice:true,header:false});
 persistAccounting(productivity(),timer({mode,workStartTime:mode==="working"?prayer.at-1000:null,breakStartTime:mode==="breaking"?prayer.at-1000:null}));const before=createFullBackup();
 await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));expect(createFullBackup()).toEqual(before);expect(toasts()).toHaveLength(1);
});
test.each(["application","user","policy","manifest"] as const)("a Windows %s block overrides the desktop plugin's granted permission while preserving Adhan and Work",async block=>{
 seed({lock:false,audio:true,notice:true,header:false});const before=createFullBackup(),original=native.transport.invoke;
 vi.spyOn(native.transport,"invoke").mockImplementation(async(command,args)=>command==="prayer_notification_status"?{...notificationStatusFixture,enabled:false,setting:block,shell:5}:original(command,args));
 const r=await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));
 expect(toasts()).toHaveLength(0);expect(Clip.clips).toHaveLength(1);expect(createFullBackup()).toEqual(before);
 expect(r.root.findAllByProps({"data-windows-setting":block})).toHaveLength(1);
});
test("a Windows quiet-time hint is reported without suppressing audio or claiming toast visibility",async()=>{
 seed({lock:false,audio:true,notice:true,header:false});const before=createFullBackup(),original=native.transport.invoke;
 vi.spyOn(native.transport,"invoke").mockImplementation(async(command,args)=>command==="prayer_notification_status"?{...notificationStatusFixture,enabled:true,setting:"enabled",shell:6}:original(command,args));
 const r=await mount();await act(async()=>vi.advanceTimersByTimeAsync(2000));
 expect(toasts()).toHaveLength(1);expect(Clip.clips).toHaveLength(1);expect(createFullBackup()).toEqual(before);
 expect(JSON.stringify(r.toJSON())).toContain("Display is not confirmed");
});
