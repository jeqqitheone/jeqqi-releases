import {expect,test,vi} from "vitest";
import {notifySalah} from "../src/frontend/utils/prayer-alerts.ts";
import {prayerDiagnostics} from "../src/frontend/utils/prayer-diagnostics.ts";
import {notificationStatusFixture} from "./native-salah-fixture.ts";
const native=vi.hoisted(()=>({invoke:vi.fn(),permission:vi.fn(async()=>true)}));
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>true,invoke:(...args:unknown[])=>native.invoke(...args)}));
vi.mock("@tauri-apps/plugin-notification",()=>({isPermissionGranted:()=>native.permission()}));

test("an accepted native call is recorded separately from Notification Center and banner delivery",async()=>{
 native.invoke.mockImplementation(async(command:string,args:any)=>command==="prayer_notification_status"?{...notificationStatusFixture,historyMatches:args.probe?1:0}:undefined);
 expect(await notifySalah("Dhuhr")).toBe(true);
 expect(prayerDiagnostics().at(-1)).toMatchObject({source:"manual",permission:true,nativeInvoked:true,nativeAccepted:true,error:null,history:null,status:{appId:"com.jeqqi.desktop.dev"}});
 await vi.advanceTimersByTimeAsync(1200);
 expect(prayerDiagnostics().at(-1)?.history?.historyMatches).toBe(1);
 expect(prayerDiagnostics().at(-1)).not.toHaveProperty("displayed");
});
test("native submission errors remain visible in the per-attempt diagnostic record",async()=>{
 native.invoke.mockImplementation(async(command:string)=>{if(command==="plugin:notification|notify")throw Error("Synthetic Windows rejection");return {...notificationStatusFixture};});
 await expect(notifySalah("Asr")).rejects.toThrow("Synthetic Windows rejection");
 expect(prayerDiagnostics().at(-1)).toMatchObject({nativeInvoked:true,nativeAccepted:false,error:"Error: Synthetic Windows rejection"});
});
