import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium,type Page} from "playwright-core";
import {createServer,preview} from "vite";
import {salahDefaults} from "../src/frontend/utils/salah.ts";
import {displayNight} from "../src/frontend/utils/islamic-night.ts";
import {prayerTime} from "../src/frontend/utils/prayer-times.ts";
import {productivity,timer} from "../quals/fixtures.ts";
import {defaults,PRESETS,selectPreset,setColor} from "../src/frontend/utils/personalization.ts";
import {emptyLayout} from "../src/frontend/utils/dev-layout.ts";
import {TEMPLATE_KEY,TEMPLATE_REVISION} from "../src/frontend/utils/layout-template.ts";

const production=process.argv.includes("--production"),built=production||process.argv.includes("--built"),port=production?1460:built?1459:1458;
production?delete process.env.JEQQI_DEV_WALLET:process.env.JEQQI_DEV_WALLET="1";
const server=built?await preview({configFile:"vite.config.mts",preview:{host:"127.0.0.1",port,strictPort:true}}):await createServer({configFile:"vite.config.mts",server:{host:"127.0.0.1",port,strictPort:true}});
!built&&await (server as Awaited<ReturnType<typeof createServer>>).listen();
const browser=await chromium.launch({channel:"msedge",headless:true}),checks:unknown[]=[],errors:string[]=[];
const output=`src-tauri/target/islamic-night-rendered-${production?"production":built?"dev-built":"dev-source"}${process.argv.includes("--tooltips")?"-tooltip":""}${process.argv.includes("--quick")?"-quick":""}`;await mkdir(output,{recursive:true});
const at=Date.parse("2026-10-15T16:00:00Z");
const quick=process.argv.includes("--quick");
const tooltips=process.argv.includes("--tooltips"),tooltipChecks:unknown[]=[];
async function inspectTooltip(page:Page,label:string,hover=false) {
 const icon=page.getByRole("button",{name:"About Islamic midnight",exact:true});hover?await icon.hover():await icon.focus();
 const tip=page.getByRole("tooltip").filter({hasText:"Islamic midnight is the halfway point"});await tip.waitFor({state:"visible"});
 await page.waitForFunction(()=>document.querySelector('.salah-midnight [role="tooltip"]')?.getAttribute("data-help-placed")==="true");
 const result=await tip.evaluate(element=>{
  const r=element.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(element);
  const overlap=Array.from(document.querySelectorAll(".salah-time,.salah-next")).reduce((sum,prayer)=>{const b=prayer.getBoundingClientRect();return sum+Math.max(0,Math.min(r.right,b.right)-Math.max(r.left,b.left))*Math.max(0,Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top));},0),style=getComputedStyle(element);
  const icon=element.parentElement!.querySelector("button")!.getBoundingClientRect();
  return {text:element.textContent,width:r.width,height:r.height,x:r.x,y:r.y,right:r.right,bottom:r.bottom,lines:range.getClientRects().length,scrollX:element.scrollWidth-element.clientWidth,scrollY:element.scrollHeight-element.clientHeight,overlap,wrap:style.whiteSpace,background:style.backgroundColor,color:style.color,layer:element.matches(":popover-open"),side:element.getAttribute("data-help-side"),inline:element.getAttribute("style"),icon:{x:icon.x,y:icon.y,width:icon.width,height:icon.height},view:{width:innerWidth,height:innerHeight}};
 });
 assert.equal(result.text,"Islamic midnight is the halfway point between Maghrib and the following morning's Fajr.");
 assert(result.width>=260&&result.width<=320,JSON.stringify({label,result}));assert(result.lines>=2&&result.lines<=4,JSON.stringify({label,result}));
 assert(result.x>=7.5&&result.y>=7.5&&result.right<=result.view.width-7.5&&result.bottom<=result.view.height-7.5,JSON.stringify({label,result}));
 assert(result.scrollX<=1&&result.scrollY<=1,JSON.stringify({label,result}));assert.equal(result.overlap,0,JSON.stringify({label,result}));assert.equal(result.wrap,"normal");assert(result.layer);
 tooltipChecks.push({label,result});return result;
}
try {
 for(const theme of quick?[tooltips?"Purple Night":Object.keys(PRESETS)[0]]:[...Object.keys(PRESETS),...(tooltips?["Custom"]:[])])for(const size of quick?[{width:1920,height:1030},{width:1000,height:760}]:[{width:1920,height:1030},{width:1382,height:850},{width:1000,height:760}])for(const shown of quick?[true]:[true,false])for(const custom of production?[false]:[false,true]){
  const context=await browser.newContext({viewport:size,timezoneId:"America/New_York"});
  try {
   await context.route("**/*",r=>new URL(r.request().url()).hostname==="127.0.0.1"?r.continue():r.abort());
   const salah=salahDefaults();salah.settings={...salah.settings,enabled:true,showTimes:shown,ishaLockTiming:"first_third",notificationsEnabled:false,adhanEnabled:false};salah.configuredAt=at;
   const layout=emptyLayout();for(const bp of ["desktop","wide"] as const){layout[bp]["sv--main-tasks--salah-bar"]={dx:0,dy:0,width:460,height:null,padding:4};layout[bp]["sh--main-tasks--branding"]={dx:1,dy:0,width:null,height:null};}
   const raw=JSON.stringify(layout);
   await context.addInitScript(({salah,store,state,personal,production,custom,raw,templateKey,templateRevision})=>{
    const entries={thirdtimer_productivity_v1:JSON.stringify(store),"jeqqi.timerState":JSON.stringify(state),"jeqqi.timerStateVersion":"1","jeqqi.salah":JSON.stringify(salah),"jeqqi.personalization.v1":JSON.stringify(personal),[templateKey]:templateRevision,...(custom?{"jeqqi.dev.layout.v1":raw,"jeqqi.dev.layout.saved.v1":raw,"jeqqi.dev.layout.good.v1":raw,"jeqqi.dev.layout.revision":"element-2"}:{})};Object.entries(entries).forEach(([k,v])=>localStorage.setItem(k,v));
    const q=window as any;q.isTauri=true;q.__nightCalls=[];let next=0;
    q.__TAURI_INTERNALS__={metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:()=>++next,unregisterCallback:()=>{},invoke:async(command:string,args:unknown)=>{
     q.__nightCalls.push({command,args});const replies:Record<string,unknown>={cold_turkey_dev_control:{dev:!production,canEnableReal:!production,realEnabled:false,runtimeId:"night-qual"},cold_turkey_info:{dev:!production,executable:null,uiRunning:false,error:null},work_protection:{available:false,mock:true,state:null,error:null},connections_status:{config:{},canvas:false,notion:false,google:false,dev:!production},google_identity:null,system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},updater_info:{version:"0.1.13",availability:"ready"},"plugin:notification|is_permission_granted":false,salah_guard_get:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},salah_guard_dev:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},"plugin:event|listen":1,"plugin:event|unlisten":null};
     if(!(command in replies))throw Error(`Unexpected night qualification IPC: ${command}`);return replies[command];
    }};
    HTMLMediaElement.prototype.play=async()=>{throw Error("Audio playback is forbidden in this qualification");};
   },{salah,store:productivity(),state:timer(),personal:theme==="Custom"?setColor(selectPreset(defaults(),"Purple Night"),"panel","#30455d"):selectPreset(defaults(),theme),production,custom,raw,templateKey:TEMPLATE_KEY,templateRevision:TEMPLATE_REVISION});
   const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));await page.clock.setFixedTime(new Date(at));await page.goto(`http://127.0.0.1:${port}`);await page.locator(".task-browser").waitFor();await page.waitForTimeout(120);
   assert.equal(await page.locator(".salah-bar").count(),+shown);
   const dimensions=await page.evaluate(()=>{
    const rect=(e:Element)=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    const grid=document.querySelector(".salah-times"),style=grid?getComputedStyle(grid):null;
    return {grid:style?{width:style.width,height:style.height,rows:style.gridTemplateRows,columns:style.gridTemplateColumns,gap:style.gap}:null,scrollY:document.documentElement.scrollHeight-innerHeight,scrollX:document.documentElement.scrollWidth-innerWidth,bar:document.querySelector(".salah-bar")?rect(document.querySelector(".salah-bar")!):null,night:document.querySelector(".salah-night")?rect(document.querySelector(".salah-night")!):null,parts:Array.from(document.querySelectorAll(".salah-time,.salah-next,.salah-midnight,.salah-lock-time")).map(e=>({name:e.className,...rect(e)})),icons:Array.from(document.querySelectorAll(".salah-night [data-info-help] > button")).map(rect)};
   });
   quick&&await page.screenshot({path:`${output}/compact-diagnostic.png`});
   assert(dimensions.scrollY<=1&&dimensions.scrollX<=1,JSON.stringify({theme,size,shown,custom,dimensions}));
   if(shown){
    assert.equal(await page.locator(".salah-time").count(),5);assert.equal(await page.locator(".salah-midnight time").innerText(),prayerTime(salah.settings,displayNight(salah.settings,at)!.midnight));
    const b=dimensions.bar!;for(const p of dimensions.parts)assert(p.x>=b.x-1&&p.right<=b.right+1&&p.y>=b.y-1&&p.bottom<=b.bottom+1,JSON.stringify({theme,size,custom,b,p,grid:dimensions.grid}));
    for(let i=0;i<dimensions.parts.length;i++)for(let j=i+1;j<dimensions.parts.length;j++){const a=dimensions.parts[i],b=dimensions.parts[j];assert(Math.min(a.right,b.right)-Math.max(a.x,b.x)<=1||Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)<=1,JSON.stringify({theme,size,custom,a,b}));}
    assert(dimensions.icons.every(r=>Math.abs(r.width-r.height)<.1));
    theme==="Purple Night"&&await page.screenshot({path:`${output}/${size.width}-${custom?"custom":"default"}.png`});
    if(tooltips){
     await inspectTooltip(page,`${theme}/${size.width}/${custom?"saved-hover":"default-focus"}`,custom);
     theme==="Purple Night"&&await page.screenshot({path:`${output}/tooltip-${size.width}-${custom?"custom":"default"}.png`});
     if(theme==="Purple Night"&&!custom){
      const original=await page.locator(".salah-bar").getAttribute("style");
      for(const edge of ["center","left","right","bottom"]){
       await page.locator(".salah-bar").evaluate((element,edge)=>{const bar=element as HTMLElement;Object.assign(bar.style,{position:"fixed",width:"460px",height:"110px",minHeight:"0",zIndex:"1000",transform:"none",left:edge==="left"?"0px":edge==="right"?`${innerWidth-460}px`:`${(innerWidth-460)/2}px`,top:edge==="bottom"?`${innerHeight-110}px`:`${(innerHeight-110)/2}px`});},edge);
       await page.getByRole("button",{name:"About Islamic midnight",exact:true}).evaluate(element=>element.blur());await inspectTooltip(page,`${theme}/${size.width}/${edge}`);
      }
      await page.locator(".salah-bar").evaluate((element,original)=>element.setAttribute("style",original??""),original);
      await page.setViewportSize({width:size.width===1000?1382:1000,height:760});await page.waitForTimeout(100);
      await inspectTooltip(page,`${theme}/${size.width}/live-resize`);
     }
    }
   }
   if(custom)for(const key of ["jeqqi.dev.layout.v1","jeqqi.dev.layout.saved.v1","jeqqi.dev.layout.good.v1"])assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),raw,`Saved layout changed: ${key}`);
   const forbidden=await page.evaluate(()=>(window as any).__nightCalls.filter((c:any)=>["cold_turkey_request","salah_guard_begin","plugin:notification|notify"].includes(c.command)));assert.deepEqual(forbidden,[]);
   checks.push({theme,size,shown,custom,dimensions});
  }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({production,built,headless:true,checks,tooltipChecks,errors},null,2));console.log(`${checks.length} Islamic night header scenarios and ${tooltipChecks.length} tooltip placements passed.`);
}finally{await browser.close();if(!built)await (server as Awaited<ReturnType<typeof createServer>>).close();else await new Promise<void>((resolve,reject)=>server.httpServer.close(error=>error?reject(error):resolve()));}
