import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {preview} from "vite";
import {chromium} from "playwright-core";
import {productivity,timer,T0} from "../quals/fixtures.ts";
import {defaults,selectPreset,PRESETS} from "../src/frontend/utils/personalization.ts";
import {accessDefaults} from "../src/frontend/utils/protection-access.ts";
import {salahDefaults} from "../src/frontend/utils/salah.ts";

const output="src-tauri/target/work-protection-rendered";await mkdir(output,{recursive:true});
const server=await preview({configFile:"vite.config.mts",preview:{host:"127.0.0.1",port:1457,strictPort:true}});
const browser=await chromium.launch({channel:"msedge",headless:true,args:["--mute-audio"]}),checks:unknown[]=[],errors:string[]=[];
try {
 for(const theme of Object.keys(PRESETS))for(const size of [{width:1382,height:850},{width:1000,height:760}])for(const mode of ["disconnected","mock","service"]){
  const connected=mode!=="disconnected",mock=mode!=="service";
  const context=await browser.newContext({viewport:size,timezoneId:"America/New_York"});
  try {
   await context.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort());
   await context.addInitScript(({store,state,salah,personal,connected,mock,policy})=>{
    const entries={thirdtimer_productivity_v1:JSON.stringify(store),"jeqqi.timerState":JSON.stringify(state),"jeqqi.timerStateVersion":"1","jeqqi.salah":JSON.stringify(salah),"jeqqi.personalization.v1":JSON.stringify(personal),"jeqqi.preferences":JSON.stringify({work_protection_v1:JSON.stringify({version:1,enabled:connected,blockName:"J.E.Q.Q.I. Work Restrictions"})})};
    Object.entries(entries).forEach(([key,value])=>localStorage.setItem(key,value));
    const app=window as any;app.__qualCalls=[];let next=0;
    app.isTauri=true;app.__TAURI_INTERNALS__={metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:()=>++next,unregisterCallback:()=>{},invoke:async(command:string,args:unknown)=>{
     app.__qualCalls.push({command,args});
     const replies:Record<string,unknown>={work_protection:{available:connected,mock,...!mock?{access:{policy,revision:"a".repeat(64),active:null,pending:false,recovered:false,grants:1,targets:[{blockName:"Synthetic YouTube",sequence:5,desired:true,applied:true,pending:false,uncertain:false,code:"cli_process_exit_zero_unverified",auditCount:2}],logs:[{blockName:"Synthetic YouTube",entry:{id:1,at:Date.now(),blocked:true,outcome:"applied",code:"cli_process_exit_zero_unverified"}}]}}:{},state:connected?{blockName:"J.E.Q.Q.I. Work Restrictions",sequence:5,desired:true,applied:true,pending:false,uncertain:false,code:mock?"mock_process_exit_zero":"cli_process_exit_zero_unverified",auditCount:2}:null,error:connected?null:"Mock controller disconnected"},cold_turkey_dev_control:{dev:true,canEnableReal:true,realEnabled:false,runtimeId:"qual"},cold_turkey_info:{dev:true,executable:null,uiRunning:false,error:null},connections_status:{config:{canvasOrigin:null,notionDatabase:null,notionDataSource:null,googleClientId:null,firebaseProject:null,firebaseApiKey:null,oauthBackend:null},canvas:false,notion:false,google:false,dev:true},google_identity:null,system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},updater_info:{version:"0.1.13",availability:"ready"},"plugin:notification|is_permission_granted":false,salah_guard_get:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:true,fresh:false,revision:1},salah_guard_dev:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:true,fresh:false,revision:1},"plugin:event|listen":1,"plugin:event|unlisten":null};
     if(!(command in replies))throw new Error(`Unexpected isolated qualification IPC ${command}`);return replies[command];
    }};
   },{store:productivity(),state:timer(),salah:salahDefaults(),personal:selectPreset(defaults(),theme),connected,mock,policy:{...accessDefaults,disjointReviewed:true}});
   const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));await page.clock.setFixedTime(new Date(T0));
   await page.goto("http://127.0.0.1:1457/settings.html");
   await page.getByRole("tab",{name:"Integrations",exact:true}).click();
   const panel=page.locator(".work-protection-settings");await panel.waitFor();await panel.scrollIntoViewIfNeeded();await panel.locator(":scope > details > summary").click();
   await page.getByLabel("Cold Turkey Work Protection",{exact:true}).waitFor();
   await page.waitForFunction(expected=>document.querySelector(".work-protection-settings")?.textContent?.includes(expected),mock?"simulated receipt":"process receipt");
   if(!mock){await panel.getByText("Selective access diagnostics",{exact:true}).click();await panel.getByText("Recent sanitized controller log",{exact:true}).waitFor();assert((await panel.textContent())?.includes("Synthetic YouTube / applied / cli_process_exit_zero_unverified"));}
   assert.equal(await page.locator(".school-youtube-settings,.school-youtube-access,.school-panel-visibility").count(),0);
   assert.equal(await page.getByLabel("Cold Turkey Work Protection",{exact:true}).isChecked(),connected);
   assert.equal(await page.getByLabel("Cold Turkey Work Protection",{exact:true}).isDisabled(),connected);
   const bounds=await panel.evaluate(element=>{
    const r=element.getBoundingClientRect();return {width:r.width,overflow:element.scrollWidth-element.clientWidth,icons:Array.from(element.querySelectorAll("[data-info-help] > button")).map(icon=>{const box=icon.getBoundingClientRect();return {w:box.width,h:box.height,radius:getComputedStyle(icon).borderRadius};})};
   });
   await panel.screenshot({path:`${output}/latest.png`});
   assert(bounds.width>180,JSON.stringify({theme,size,bounds}));assert(bounds.overflow<=1,`Panel overflow: ${theme} ${size.width}: ${JSON.stringify(bounds)}`);assert.equal(bounds.icons.length,2);
   bounds.icons.forEach(icon=>{assert(Math.abs(icon.w-icon.h)<.1);assert.equal(icon.radius,"50%");});
   const editable=page.getByLabel("Allow YouTube during meals",{exact:true});
   assert.equal(await editable.isDisabled(),connected);
   if(!connected){
    await editable.check();await panel.getByRole("button",{name:"Save access proposal",exact:true}).click();
    await page.waitForFunction(()=>JSON.parse(JSON.parse(localStorage.getItem("jeqqi.preferences")!).work_protection_v1).access?.meals===true);
    const options=await page.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem("jeqqi.preferences")!).work_protection_v1));
    assert.equal(options.enabled,false);assert.equal(options.access.disjointReviewed,false);assert.equal(options.access.freeRecreation,false);
   }
   const calls=await page.evaluate(()=>(window as any).__qualCalls);
   assert.equal(calls.filter((c:any)=>c.command==="cold_turkey_request").length,0);
   assert(calls.filter((c:any)=>c.command==="work_protection").every((c:any)=>c.args.observation===null),"Settings must never send state transitions");
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("jeqqi.timerState")!).mode),"idle");
   theme==="Purple Night"&&size.width===1382&&await panel.screenshot({path:`${output}/${mode}.png`});
   checks.push({theme,size,connected,mock,bounds});
  }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({headless:true,syntheticOnly:true,checks,errors},null,2));console.log(`${checks.length} headless Settings scenarios passed; no native GUI or real Cold Turkey calls.`);
}finally{await browser.close();await new Promise<void>((resolve,reject)=>server.httpServer.close(error=>error?reject(error):resolve()));}
