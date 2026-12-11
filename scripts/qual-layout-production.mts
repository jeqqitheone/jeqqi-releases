import assert from "node:assert/strict";
import { mkdir,writeFile,readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { productivity,timer,T0 } from "../quals/fixtures.ts";
import { salahDefaults } from "../src/frontend/utils/salah.ts";

delete process.env.JEQQI_DEV_WALLET;
const {preview}=await import("vite");
const server=await preview({configFile:"vite.config.mts",preview:{host:"127.0.0.1",port:1422,strictPort:true}});
const browser=await chromium.launch({channel:"msedge",headless:true});
const context=await browser.newContext({viewport:{width:1382,height:726},timezoneId:"America/New_York"});
const page=await context.newPage(),errors:string[]=[];
const checks:string[]=[],inventory:unknown[]=[],measurements:unknown[]=[];
const pass=(name:string)=>{checks.push(name);console.log(`PASS ${name}`);};
page.on("pageerror",error=>errors.push(error.message));
const output="src-tauri/target/element-layout-production";await mkdir(output,{recursive:true});
const oldLayout=JSON.parse(await readFile("quals/fixtures-dev-layout-before-restoration.json","utf8"));
const store=productivity(),state=timer({mode:"working",workStartTime:T0,runStartedAt:T0,sessionStartedAt:T0,sessionId:"rendered-qual",savedBreakMinutes:30});
store.tasks.push({...store.tasks[0],id:"task-2",title:"Secundum"});
const salah=salahDefaults();salah.settings.showTimes=true;salah.settings.enabled=false;
await context.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort());
await context.addInitScript(({store,state,salah,oldLayout})=>{
 const initialize=localStorage.getItem("rendered-qual.initialized")===null;
 initialize&&Object.entries({"jeqqi.dev.layout.v1":JSON.stringify(oldLayout),thirdtimer_productivity_v1:JSON.stringify(store),"jeqqi.timerState":JSON.stringify(state),"jeqqi.timerStateVersion":"1","jeqqi.salah":JSON.stringify(salah),"rendered-qual.initialized":"1"}).forEach(([key,value])=>localStorage.setItem(key,value));
 const storageCalls:string[]=[];
 Object.defineProperty(window,"__layoutStorageCalls",{value:storageCalls});
 const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
 Storage.prototype.getItem=function(key:string){key.startsWith("jeqqi.dev.")&&storageCalls.push(`read:${key}`);return read.call(this,key);};
 Storage.prototype.setItem=function(key:string,value:string){key.startsWith("jeqqi.dev.")&&storageCalls.push(`write:${key}`);return write.call(this,key,value);};
 const callbacks=new Map<number,unknown>();let next=0;
 const app=window as unknown as {isTauri:boolean;__TAURI_INTERNALS__:unknown;__qualCalls:string[]};app.isTauri=true;app.__qualCalls=[];
 app.__TAURI_INTERNALS__={metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:(callback:unknown)=>{callbacks.set(++next,callback);return next;},unregisterCallback:(id:number)=>callbacks.delete(id),invoke:async(command:string)=>{
  app.__qualCalls.push(command);
  const replies:Record<string,unknown>={cold_turkey_dev_control:{dev:false,canEnableReal:false,realEnabled:false,runtimeId:"rendered-qual"},cold_turkey_info:{dev:false,executable:null,uiRunning:false,error:null},system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},connections_status:{config:{canvasOrigin:null,notionDatabase:null,notionDataSource:null,googleClientId:null,firebaseProject:null,firebaseApiKey:null,oauthBackend:null},canvas:false,notion:false,google:false,dev:false},google_identity:null,updater_info:{version:"0.1.12",availability:"ready"},"plugin:notification|is_permission_granted":false,salah_guard_get:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:false,fresh:false,revision:1},salah_guard_dev:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:false,fresh:false,revision:1},"plugin:event|listen":1,"plugin:event|unlisten":null};
  assertBrowser(command in replies,`Unexpected qualification IPC: ${command}`);return replies[command];
 }};
 function assertBrowser(value:boolean,message:string){if(!value)throw new Error(message);}
}, {store,state,salah,oldLayout});
await page.clock.setFixedTime(new Date(T0));
try {
 for(const route of ["/","/settings.html","/adaptive.html"]) {
  await page.goto(`http://127.0.0.1:1422${route}`);await page.locator(".brand-logo, .settings-header, .visual-schedule-workspace").first().waitFor();
  assert.equal(await page.locator("[data-layout-id], [data-layout-context], [data-layout-parent-id], [data-layout-transparent], [data-layout-source-parent], .dev-layout").count(),0);
  await page.keyboard.press("Control+Shift+D");await page.keyboard.press("Control+Shift+L");await page.keyboard.press("Control+Shift+0");
  assert.equal(await page.locator(".dev-layout").count(),0);
  assert.deepEqual(await page.evaluate(()=>(window as unknown as {__layoutStorageCalls:string[]}).__layoutStorageCalls),[]);
  for(const icon of await page.locator('[data-info-help] > button').all()) {
   const shape=await icon.evaluate(element=>{const r=element.getBoundingClientRect(),s=getComputedStyle(element);return {width:r.width,height:r.height,radius:s.borderRadius,padding:s.padding};});
   assert(Math.abs(shape.width-shape.height)<.1,`Information icon must be circular: ${JSON.stringify(shape)}`);
   assert.equal(shape.radius,"50%");assert.equal(shape.padding,"0px");
  }
  pass(`Production ${route}: no Dev metadata, editor, shortcuts or layout-storage access`);
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({checks,errors},null,2));
} finally {
 await context.close();await browser.close();await new Promise<void>((resolve,reject)=>server.httpServer.close(error=>error?reject(error):resolve()));
}
