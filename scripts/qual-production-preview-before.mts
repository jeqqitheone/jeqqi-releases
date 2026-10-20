import assert from "node:assert/strict";
import { mkdir,writeFile,rm,readFile } from "node:fs/promises";
import { readFileSync,existsSync } from "node:fs";
import { resolve,relative } from "node:path";
import { chromium } from "playwright-core";
import { productivity,timer,T0 } from "../quals/fixtures.ts";
import { salahDefaults } from "../src/frontend/utils/salah.ts";
import { defaults,selectPreset } from "../src/frontend/utils/personalization.ts";
import { TEMPLATE_KEY,TEMPLATE_REVISION,TEMPLATE_ARCHIVE_KEY } from "../src/frontend/utils/layout-template.ts";

const production=process.argv.includes("--production"),built=production||process.argv.includes("--built"),port=1433;
const finalMain=true;
const template=process.argv.includes("--template")||finalMain,legacy=process.argv.includes("--legacy"),before=process.argv.includes("--before");
const fixture=JSON.parse(await readFile("quals/fixtures-template-legacy-layout.json","utf8"));
const migrated=JSON.parse(await readFile("quals/fixtures-preview-profile.json","utf8"));
production?delete process.env.JEQQI_DEV_WALLET:process.env.JEQQI_DEV_WALLET="1";
const {createServer,preview}=await import("vite");
const oldSource={name:"archived-template-source",enforce:"pre" as const,load(id:string){const file=resolve(finalMain?"src-tauri/target/production-preview-baseline":"src-tauri/target/template-before",relative(process.cwd(),id.split("?")[0]));return before&&existsSync(file)&&/\.(tsx?|css)$/.test(file)?readFileSync(file,"utf8"):undefined;}};
const server=built?await preview({configFile:"vite.config.mts",preview:{host:"127.0.0.1",port,strictPort:true}}):await createServer({configFile:"vite.config.mts",plugins:[oldSource],server:{host:"127.0.0.1",port,strictPort:true}});
await ("listen" in server?server.listen():Promise.resolve());
const browser=await chromium.launch({channel:"msedge",headless:true}),errors:string[]=[],checks:string[]=[],measurements:unknown[]=[];
const output=template?`src-tauri/target/production-preview-${before?"before":production?"production":built?"built":"source"}-${legacy?"legacy":"fresh"}`:`src-tauri/target/dashboard-${production?"production":built?"built":"source"}`;
await mkdir(output,{recursive:true});await rm(`${output}/results.json`,{force:true});
const pass=(s:string)=>{checks.push(s);console.log(`PASS ${s}`);};
try {
 for(const legacy of [false])for(const showTimes of [true,false])for(const size of finalMain?[{width:1916,height:1006},{width:1920,height:1030},{width:1382,height:850},{width:1000,height:760},{width:1382,height:726},{width:640,height:560}]:before?[{width:1916,height:1006},{width:1382,height:726}]:[{width:1916,height:1006},{width:1920,height:1030},{width:1382,height:850},{width:1382,height:726},{width:1000,height:760},{width:1382,height:650},{width:800,height:650},{width:640,height:560},{width:390,height:844}]){
  const context=await browser.newContext({viewport:size,timezoneId:"America/New_York"});
  const store=productivity(),state=timer({mode:"working",workStartTime:T0,runStartedAt:T0,sessionStartedAt:T0,sessionId:"dashboard-qual",savedBreakMinutes:255,totalWorkTime:175});
  store.tasks[0].title="Prepare the assignment and review the reading notes";store.tasks[0].dueDate="2026-10-01";store.tasks[0].dueTime="23:59";
  if(template){store.tasks[0].title="aaaaaaaaaaa";store.tasks[0].estimateMinutes=null;store.tasks[0].actualFocusMinutes=175.1;state.mode="tracking_paused";state.workStartTime=null;state.runStartedAt=null;state.trackingPausedAt=T0;state.sessionStartedAt=T0-6000;state.totalWorkTime=.1;state.breakFraction=1/6;}
  const salah=salahDefaults();salah.settings.showTimes=showTimes;salah.settings.enabled=false;
  const personal=selectPreset(defaults(),"Purple Night");
  await context.route("**/*",r=>new URL(r.request().url()).hostname==="127.0.0.1"?r.continue():r.abort());
  await context.addInitScript(({store,state,salah,personal,production,legacy,fixture,before,migrated})=>{
   const initialize=localStorage.getItem("dashboard.qual.init")===null;
   false&&initialize&&legacy&&!before&&sessionStorage.setItem("jeqqi.dev.layout.session.v1",JSON.stringify({editing:true,expanded:true,position:null,view:{x:50000,y:-10000,zoom:3}}));
   initialize&&Object.entries({...(legacy?migrated:{}),thirdtimer_productivity_v1:JSON.stringify(store),"jeqqi.timerState":JSON.stringify(state),"jeqqi.timerStateVersion":"1","jeqqi.salah":JSON.stringify(salah),"jeqqi.personalization.v1":JSON.stringify(personal),"dashboard.qual.init":"1"}).forEach(([k,v])=>localStorage.setItem(k,v));
   const callbacks=new Map<number,unknown>();let next=0;
   Object.assign(window,{isTauri:true,__TAURI_INTERNALS__:{metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:(c:unknown)=>{callbacks.set(++next,c);return next;},unregisterCallback:(id:number)=>callbacks.delete(id),invoke:async(c:string)=>{
    const replies:Record<string,unknown>={cold_turkey_dev_control:{dev:!production,canEnableReal:!production,realEnabled:false,runtimeId:"dashboard-qual"},cold_turkey_info:{dev:!production,executable:null,uiRunning:false,error:null},system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},updater_info:{version:"0.1.10",availability:"ready"},"plugin:notification|is_permission_granted":false};
    if(!(c in replies))throw new Error(`Unexpected qualification IPC: ${c}`);return replies[c];
   }}});
  },{store,state,salah,personal,production,legacy,fixture,before,migrated});
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));
  await page.goto(`http://127.0.0.1:${port}`);await page.locator(".active-task-panel").waitFor();await page.waitForTimeout(350);


 await page.locator(".dev-layout-entry > button").waitFor();await page.waitForTimeout(100);
 const geometry=await page.evaluate(()=>({root:{height:document.documentElement.clientHeight,scroll:document.documentElement.scrollHeight},main:{height:document.querySelector('.main-layout')!.clientHeight,scroll:document.querySelector('.main-layout')!.scrollHeight},stats:Array.from(document.querySelectorAll('.headline-stats-card')).map(e=>({bottom:e.getBoundingClientRect().bottom})),devReserved:getComputedStyle(document.querySelector('.main-screen')!).paddingBottom}));
 measurements.push({size,showTimes,geometry});await page.screenshot({path:`${output}/${size.width}x${size.height}-${showTimes?'visible':'hidden'}.png`,fullPage:true});await context.close();
 }
 await writeFile(`${output}/results.json`,JSON.stringify({measurements,errors},null,2));console.log(JSON.stringify(measurements));
}finally{await browser.close();await server.close();}
