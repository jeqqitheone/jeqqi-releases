import { selectVariant } from "../src/frontend/utils/conditional-layout.ts";
import { TEMPLATE_KEY,TEMPLATE_REVISION } from "../src/frontend/utils/layout-template.ts";
import assert from "node:assert/strict";
import { mkdir,writeFile,readFile,rm } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { productivity,timer,T0 } from "../quals/fixtures.ts";
import { salahDefaults } from "../src/frontend/utils/salah.ts";

process.env.JEQQI_DEV_WALLET="1";
const built=process.argv.includes("--built");
const {createServer,preview}=await import("vite");
const server=built?await preview({configFile:"vite.config.mts",preview:{host:"127.0.0.1",port:1423,strictPort:true}}):await createServer({configFile:"vite.config.mts",server:{host:"127.0.0.1",port:1423,strictPort:true}});
await ("listen" in server?server.listen():Promise.resolve());
const browser=await chromium.launch({channel:"msedge",headless:true});
const context=await browser.newContext({viewport:{width:1382,height:726},timezoneId:"America/New_York"});
const page=await context.newPage(),errors:string[]=[];
const checks:string[]=[],inventory:unknown[]=[],measurements:unknown[]=[];
const pass=(name:string)=>{checks.push(name);console.log(`PASS ${name}`);};
page.on("pageerror",error=>errors.push(error.message));
const output=built?"src-tauri/target/startup-recovery-built":"src-tauri/target/startup-recovery-rendered";await mkdir(output,{recursive:true});await rm(resolve(output,"results.json"),{force:true});
const oldLayout=JSON.parse(await readFile("quals/fixtures-dev-layout-before-restoration.json","utf8"));
const store=productivity(),state=timer({mode:"working",workStartTime:T0,runStartedAt:T0,sessionStartedAt:T0,sessionId:"rendered-qual",savedBreakMinutes:30});
store.tasks.push({...store.tasks[0],id:"task-2",title:"Secundum"});
const salah=salahDefaults();salah.settings.showTimes=true;salah.settings.enabled=false;
await context.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort());
const zero={dx:0,dy:0,width:null,height:null};
const good={version:1,narrow:{},desktop:{"main-tasks--timer-mode":{...zero,fontSize:18}},wide:{}};
const variantGood={...good,desktop:{"sv--main-tasks--timer-mode":{...zero,fontSize:18},"sh--main-tasks--timer-mode":{...zero,fontSize:24}}};
const cases=[
 {name:"actual nine-override profile layout",layout:JSON.stringify(oldLayout),revision:null},
 {name:"truncated working and saved layouts, invalid session",layout:"{truncated",saved:"{invalid",good:JSON.stringify(good),session:"{invalid",revision:"element-1"},
 {name:"invalid region and valid sibling",layout:JSON.stringify({...good,desktop:{"main-tasks--timer-mode":{...zero,scale:99},"main-tasks--wallet-balance":{...zero,fontSize:24}}}),good:JSON.stringify(good),revision:"element-1"},
 {name:"unsupported version",layout:'{"version":99}',good:JSON.stringify(good),revision:"element-2"},
 {name:"legacy export wrapper",layout:JSON.stringify({version:1,overrides:{version:1,desktop:{"main-tasks--timer-mode":{...zero,fontSize:18}}}}),revision:"element-1"},
 {name:"invalid breakpoint",layout:JSON.stringify({...good,desktop:[]}),good:JSON.stringify(good),revision:"element-2"},
 {name:"backup storage unavailable",layout:"{invalid",revision:"element-1",deny:true},
 {name:"portable canvas without revision marker",layout:JSON.stringify({...good,desktop:{"main-tasks--branding":{...zero,canvas:{x:500,y:80,width:300,height:80,scaleX:1,scaleY:1,layer:8,originX:0,originY:0,basisWidth:300,basisHeight:80,frameWidth:1382,frameHeight:726,space:"canvas"}},"main-tasks--streak":{...zero,fontSize:500}}}),revision:null},
 {name:"damaged hidden variant with valid visible sibling",layout:JSON.stringify({...variantGood,desktop:{...variantGood.desktop,"sh--main-tasks--timer-mode":{...zero,fontSize:-1}}}),good:JSON.stringify(variantGood),revision:"element-2"},
 {name:"profile owner storage unavailable",layout:JSON.stringify(good),revision:"element-2",denyOwner:true},
];
await context.addInitScript(({store,state,salah,cases,templateKey,templateRevision})=>{
 localStorage.clear();sessionStorage.clear();const input=cases[Number(new URL(location.href).searchParams.get("qual")??0)];
 localStorage.setItem(templateKey,templateRevision);
 Object.entries({thirdtimer_productivity_v1:JSON.stringify(store),"jeqqi.timerState":JSON.stringify(state),"jeqqi.timerStateVersion":"1","jeqqi.salah":JSON.stringify(salah),"jeqqi.dev.layout.v1":input.layout,"jeqqi.dev.layout.saved.v1":input.saved,"jeqqi.dev.layout.good.v1":input.good,"jeqqi.dev.layout.revision":input.revision}).forEach(([key,value])=>value!=null&&localStorage.setItem(key,value));
 input.session!=null&&sessionStorage.setItem("jeqqi.dev.layout.session.v1",input.session);
 const write=Storage.prototype.setItem;
 Storage.prototype.setItem=function(key:string,value:string){
  const denied=(input.deny&&key.startsWith("jeqqi.dev.layout.startup-archive.v2"))||(input.denyOwner&&key==="jeqqi.dev.layout.owner.v1");
  assertBrowser(!denied,"Qualification: archive storage denied");return write.call(this,key,value);
 };
 const callbacks=new Map<number,unknown>();let next=0;
 const app=window as unknown as {isTauri:boolean;__TAURI_INTERNALS__:unknown};app.isTauri=true;
 app.__TAURI_INTERNALS__={metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:(callback:unknown)=>{callbacks.set(++next,callback);return next;},unregisterCallback:(id:number)=>callbacks.delete(id),invoke:async(command:string)=>{
  const replies:Record<string,unknown>={cold_turkey_dev_control:{dev:true,canEnableReal:true,realEnabled:false,runtimeId:"startup-qual"},cold_turkey_info:{dev:true,executable:null,uiRunning:false,error:null},system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},connections_status:{config:{canvasOrigin:null,notionDatabase:null,notionDataSource:null,googleClientId:null,firebaseProject:null,firebaseApiKey:null,oauthBackend:null},canvas:false,notion:false,google:false,dev:true},google_identity:null,updater_info:{version:"0.1.12",availability:"ready"},"plugin:notification|is_permission_granted":false,salah_guard_get:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:true,fresh:false,revision:1},salah_guard_dev:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:true,fresh:false,revision:1},"plugin:event|listen":1,"plugin:event|unlisten":null};
  assertBrowser(command in replies,`Unexpected qualification IPC: ${command}`);return replies[command];
 }};
 function assertBrowser(value:boolean,message:string){if(!value)throw new Error(message);}
},{store,state,salah,cases,templateKey:TEMPLATE_KEY,templateRevision:TEMPLATE_REVISION});
await page.clock.setFixedTime(new Date(T0));
try {
 for(const [index,input] of cases.entries()) {
  await page.goto(`http://127.0.0.1:1423/?qual=${index}`);await page.locator(".dev-layout-entry > button").waitFor();
  assert.equal(await page.getByRole("heading",{name:"J.E.Q.Q.I. encountered an error"}).count(),0);
  assert.equal(await page.locator(".task-row").count(),2);assert.equal(await page.locator(".salah-time").count(),5);
  const snapshot=await page.evaluate(()=>({archives:Object.keys(localStorage).filter(key=>key.startsWith("jeqqi.dev.layout.startup-archive.v2.")&&!key.endsWith(".last")).map(key=>({key,value:JSON.parse(localStorage.getItem(key)!)})),working:localStorage.getItem("jeqqi.dev.layout.v1"),good:localStorage.getItem("jeqqi.dev.layout.good.v1")}));
  assert.equal(await page.locator(".dev-layout-entry > button").isDisabled(),input.deny||input.denyOwner||false);
  assert.equal((input.deny||input.denyOwner)?snapshot.working:snapshot.archives[0].value.layout,input.layout);
  !input.deny&&!input.denyOwner&&assert.equal(snapshot.archives[0].value.session,input.session??null);
  input.good!=null&&assert.equal(snapshot.archives[0].value.good,input.good);
  input.good!=null&&assert.deepEqual(selectVariant(JSON.parse(snapshot.good!),"visible"),selectVariant(JSON.parse(input.good),"visible"));
  index===2&&assert.equal(selectVariant(JSON.parse(snapshot.working!),"visible").desktop["main-tasks--wallet-balance"].fontSize,24);
  index===7&&assert.equal(selectVariant(JSON.parse(snapshot.working!),"visible").desktop["main-tasks--branding"].canvas.x,500);
  index===7&&assert.equal(selectVariant(JSON.parse(snapshot.working!),"visible").desktop["main-tasks--streak"].fontSize,500);
  index===8&&assert.equal(JSON.parse(snapshot.working!).desktop["sh--main-tasks--timer-mode"].fontSize,24);
  await page.screenshot({path:`${output}/case-${index}.png`,fullPage:true});pass(input.name);
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({checks,errors},null,2));
} finally {await context.close();await browser.close();await (built?new Promise<void>((resolve,reject)=>server.httpServer!.close(error=>error?reject(error):resolve())):(server as import("vite").ViteDevServer).close());}
