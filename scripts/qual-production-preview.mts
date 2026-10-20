import assert from "node:assert/strict";
import { mkdir,writeFile,rm,readFile } from "node:fs/promises";
import { readFileSync,existsSync } from "node:fs";
import { resolve,relative } from "node:path";
import { chromium } from "playwright-core";
import { productivity,timer,T0 } from "../quals/fixtures.ts";
import { salahDefaults } from "../src/frontend/utils/salah.ts";
import { defaults,selectPreset } from "../src/frontend/utils/personalization.ts";
import { TEMPLATE_KEY,TEMPLATE_REVISION,TEMPLATE_ARCHIVE_KEY } from "../src/frontend/utils/layout-template.ts";

const production=process.argv.includes("--production"),built=production||process.argv.includes("--built"),port=1431;
const finalMain=true,polish=process.argv.includes("--polish");
const themes=polish?["Light","JEQQI Default","Purple Night","Custom"]:["Purple Night"];
const template=process.argv.includes("--template")||finalMain,legacy=process.argv.includes("--legacy"),before=process.argv.includes("--before");
const fixture=JSON.parse(await readFile("quals/fixtures-template-legacy-layout.json","utf8"));
const migrated=JSON.parse(await readFile("quals/fixtures-preview-profile.json","utf8"));
production?delete process.env.JEQQI_DEV_WALLET:process.env.JEQQI_DEV_WALLET="1";
const {createServer,preview}=await import("vite");
const oldSource={name:"archived-template-source",enforce:"pre" as const,load(id:string){const file=resolve(finalMain?"src-tauri/target/final-main-before":"src-tauri/target/template-before",relative(process.cwd(),id.split("?")[0]));return before&&existsSync(file)&&/\.(tsx?|css)$/.test(file)?readFileSync(file,"utf8"):undefined;}};
const server=built?await preview({configFile:"vite.config.mts",preview:{host:"127.0.0.1",port,strictPort:true}}):await createServer({configFile:"vite.config.mts",plugins:[oldSource],server:{host:"127.0.0.1",port,strictPort:true}});
await ("listen" in server?server.listen():Promise.resolve());
const browser=await chromium.launch({channel:"msedge",headless:true}),errors:string[]=[],checks:string[]=[],measurements:unknown[]=[];
const output=template?`src-tauri/target/${polish?"final-polish":"production-preview"}-${before?"before":production?"production":built?"built":"source"}-${legacy?"legacy":"fresh"}`:`src-tauri/target/dashboard-${production?"production":built?"built":"source"}`;
await mkdir(output,{recursive:true});await rm(`${output}/results.json`,{force:true});
const pass=(s:string)=>{checks.push(s);console.log(`PASS ${s}`);};
try {
 for(const theme of themes)for(const legacy of [false,true])for(const showTimes of [true,false])for(const size of polish?[{width:1916,height:1006},{width:1382,height:850},{width:1000,height:760}]:finalMain?[{width:1916,height:1006},{width:1920,height:1030},{width:1382,height:850},{width:1000,height:760}]:before?[{width:1916,height:1006},{width:1382,height:726}]:[{width:1916,height:1006},{width:1920,height:1030},{width:1382,height:850},{width:1382,height:726},{width:1000,height:760},{width:1382,height:650},{width:800,height:650},{width:640,height:560},{width:390,height:844}]){
  const context=await browser.newContext({viewport:size,timezoneId:"America/New_York"});
  const store=productivity(),state=timer({mode:"working",workStartTime:T0,runStartedAt:T0,sessionStartedAt:T0,sessionId:"dashboard-qual",savedBreakMinutes:255,totalWorkTime:175});
  store.tasks[0].title="Prepare the assignment and review the reading notes";store.tasks[0].dueDate="2026-10-01";store.tasks[0].dueTime="23:59";
  if(template){store.tasks[0].title="aaaaaaaaaaa";store.tasks[0].estimateMinutes=null;store.tasks[0].actualFocusMinutes=175.1;state.mode="tracking_paused";state.workStartTime=null;state.runStartedAt=null;state.trackingPausedAt=T0;state.sessionStartedAt=T0-6000;state.totalWorkTime=.1;state.breakFraction=1/6;}
  polish&&Object.assign(store.tasks[0],{estimateMinutes:120,actualFocusMinutes:45});
  const salah=salahDefaults();salah.settings.showTimes=showTimes;salah.settings.enabled=false;
  const personal=theme==="Light"?defaults():selectPreset(defaults(),theme==="Custom"?"Purple Night":theme);
  theme==="Custom"&&Object.assign(personal.theme,{preset:"Custom",colors:{...personal.theme.colors,panel:"#173843",accent:"#ff8a33"}});
  await context.route("**/*",r=>new URL(r.request().url()).hostname==="127.0.0.1"?r.continue():r.abort());
  await context.addInitScript(({store,state,salah,personal,production,legacy,fixture,before,migrated})=>{
   const initialize=localStorage.getItem("dashboard.qual.init")===null;
   false&&initialize&&legacy&&!before&&sessionStorage.setItem("jeqqi.dev.layout.session.v1",JSON.stringify({editing:true,expanded:true,position:null,view:{x:50000,y:-10000,zoom:3}}));
   initialize&&Object.entries({...(legacy?migrated:{}),thirdtimer_productivity_v1:JSON.stringify(store),"jeqqi.timerState":JSON.stringify(state),"jeqqi.timerStateVersion":"1","jeqqi.salah":JSON.stringify(salah),"jeqqi.personalization.v1":JSON.stringify(personal),"dashboard.qual.init":"1"}).forEach(([k,v])=>localStorage.setItem(k,v));
   const callbacks=new Map<number,unknown>();let next=0;
   Object.assign(window,{isTauri:true,__TAURI_INTERNALS__:{metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:(c:unknown)=>{callbacks.set(++next,c);return next;},unregisterCallback:(id:number)=>callbacks.delete(id),invoke:async(c:string)=>{
    const replies:Record<string,unknown>={cold_turkey_dev_control:{dev:!production,canEnableReal:!production,realEnabled:false,runtimeId:"dashboard-qual"},cold_turkey_info:{dev:!production,executable:null,uiRunning:false,error:null},system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},updater_info:{version:"0.1.12",availability:"ready"},"plugin:notification|is_permission_granted":false,salah_guard_get:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},salah_guard_dev:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},"plugin:event|listen":1,"plugin:event|unlisten":null};
    if(!(c in replies))throw new Error(`Unexpected qualification IPC: ${c}`);return replies[c];
   }}});
  },{store,state,salah,personal,production,legacy,fixture,before,migrated});
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));
  await page.goto(`http://127.0.0.1:${port}`);await page.locator(".active-task-panel").waitFor();await page.waitForTimeout(350);

  const geometry=()=>page.evaluate(()=>{
   const selectors=[".main-header",".main-layout",".main-focus-control",".active-task-panel",".timer-card",".break-wallet",".ratio-card",".headline-stats-card:first-child",".headline-stats-card:last-child",".productivity-nav",".tasks-toolbar",".task-periods",".workspace-frame"];
   return Object.fromEntries(selectors.map(s=>{const e=document.querySelector<HTMLElement>(s)!;const r=e.getBoundingClientRect();return [s,{x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,scroll:e.scrollHeight-e.clientHeight,wide:e.scrollWidth-e.clientWidth}];}));
  });
  const initial=await geometry();
  measurements.push({theme,legacy,showTimes,size,initial});await writeFile(`${output}/measurements.json`,JSON.stringify(measurements,null,2));
  for(const enabled of production?[false]:[true,false,true,false]){
   if(!production){await page.waitForFunction(()=>document.documentElement.dataset.devFeatures!==undefined);if(await page.locator('html').getAttribute('data-dev-features')!==(enabled?'on':'off'))await page.keyboard.press('Control+Shift+D');await page.waitForTimeout(100);}
   const g=await geometry();
   assert.deepEqual(g,initial,"Presentation toggle must not change ordinary geometry");
   for(const [s,r] of Object.entries(g)){
    assert(r.x>=-1&&r.y>=-1&&r.x+r.width<=size.width+1&&r.bottom<=size.height+1,`${s} outside viewport ${JSON.stringify(r)}`);
    assert(r.wide<=1,`${s} horizontal overflow ${r.wide}`);
   }
   for(const s of ['.main-layout','.timer-card','.break-wallet','.ratio-card','.headline-stats-card:first-child','.headline-stats-card:last-child'])assert(g[s].scroll<=1,`${s} scrolls ${g[s].scroll}`);
   assert(Math.abs(g['.workspace-frame'].bottom-(size.height-8))<2,'Tasks outer frame must reach usable bottom');
   assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1),'Root must fit');
   const leaks=await page.evaluate(()=>Array.from(document.querySelectorAll<HTMLElement>('.active-task-panel,.timer-card,.ratio-card,.headline-stats-card')).flatMap(p=>{
    const r=p.getBoundingClientRect(),walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),bad:string[]=[];let n:Node|null;
    while(n=walker.nextNode()){if(!n.textContent?.trim()||!n.parentElement!.checkVisibility()||n.parentElement!.closest('.sr-only,[role=tooltip]'))continue;const range=document.createRange();range.selectNodeContents(n);const b=range.getBoundingClientRect();if(b.width&&(b.left<r.left-1||b.right>r.right+1||b.top<r.top-1||b.bottom>r.bottom+1))bad.push(n.textContent!);}return bad;
   }));assert.deepEqual(leaks,[],'Essential text must be contained');
   if(polish){
    const detail=await page.evaluate(()=>{
     const box=(s:string)=>document.querySelector(s)!.getBoundingClientRect(),controls=['.getting-started > button','.account-control > button','.header-settings'].map(s=>({r:box(s).toJSON(),font:((e:Element)=>{const c=getComputedStyle(e);return [c.fontFamily,c.fontSize,c.fontWeight,c.color];})(document.querySelector(s)!)}));
     const frame=document.querySelector('.workspace-frame')!,style=getComputedStyle(frame),track=box('.active-task-progress .task-progress-track'),fill=box('.active-task-progress .task-progress-fill');
     return {gap:box('.workspace-frame').top-Math.max(box('.check-in-control').bottom,box('.calendar-widget').bottom),controls,track:track.toJSON(),fill:fill.toJSON(),focused:box('.active-task-progress .text-sm').toJSON(),elapsed:box('.active-task-progress .task-elapsed').toJSON(),frame:box('.workspace-frame').toJSON(),corners:[style.borderTopLeftRadius,style.borderTopRightRadius,style.borderBottomLeftRadius,style.borderBottomRightRadius],borders:[style.borderTopWidth,style.borderRightWidth,style.borderBottomWidth,style.borderLeftWidth],inner:getComputedStyle(document.querySelector('.workspace-content')!).backgroundColor,trackColor:getComputedStyle(document.querySelector('.task-progress-track')!).backgroundColor,fillColor:getComputedStyle(document.querySelector('.task-progress-fill')!).backgroundColor};
    });
    const [help,login,gear]=detail.controls;
    assert(detail.gap>=12,`Utility cards need at least 12px breathing room: ${JSON.stringify({theme,enabled,size,showTimes,detail})}`);
    assert(Math.abs((login.r.x-help.r.right)-(gear.r.x-login.r.right))<1,'Header controls need equal gaps');
    assert.deepEqual(help.font,login.font,'Text controls must have matching font/weight/color');
    assert(Math.max(...detail.controls.map(c=>c.r.y+c.r.height/2))-Math.min(...detail.controls.map(c=>c.r.y+c.r.height/2))<1,'Three controls must be vertically centered');
    assert(detail.track.height>=6&&detail.track.width>100&&detail.track.y>=detail.focused.bottom&&detail.elapsed.y>=detail.track.bottom,'Visible progress belongs between Focused and Elapsed');
    assert(Math.abs(detail.fill.width/(detail.track.width-2*(theme==='Light'?0:1))-.375)<.02,'Existing focus/estimate ratio must drive fill');
    assert(detail.fillColor!==detail.trackColor,'Track and fill must be visibly distinct');
    assert(detail.corners.every(r=>parseFloat(r)>=6)&&new Set(detail.corners).size===1&&detail.borders.every(b=>b==='1px'),'Four equal rounded corners and continuous border widths');
    assert.equal(detail.inner,'rgba(0, 0, 0, 0)','Inner workspace must not paint over rounded corners');
    measurements.push({theme,legacy,showTimes,size,enabled,polish:detail});
   }
   if(!production)assert.equal(await page.locator('.dev-layout:visible').count(),enabled?1:0);
   await page.screenshot({path:`${output}/${theme.replaceAll(" ","-")}-${legacy?'migrated':'fresh'}-${size.width}x${size.height}-${showTimes?'visible':'hidden'}-${enabled?'on':'off'}.png`});
   pass(`${theme}: ${legacy?'Migrated':'Fresh'} ${size.width}x${size.height}, Salah ${showTimes}, Dev ${enabled}: root, left, controls and frame fit; geometry stable`);
  }
  if(!production){
   const before=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
   await page.keyboard.press('Control+Shift+D');
   const grip=page.getByRole('button',{name:'Dev toolbar',exact:true}),r=await grip.boundingBox();assert(r);await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(r.x+60,r.y+30);await page.mouse.up();
   await page.locator('.dev-toolbar-menu > summary').click();await page.getByRole('button',{name:'Preview Production Layout',exact:true}).click();await page.waitForTimeout(50);
   assert.equal(await page.locator('.dev-layout:visible').count(),0);assert.deepEqual(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage))),before,'Toolbar/toggles must not write application/layout data');
   await page.keyboard.press('Control+Shift+D');await page.locator('.dev-toolbar-menu > summary').click();await page.getByRole('button',{name:'Dev Break Wallet Test State',exact:true}).click();await page.getByRole('dialog').waitFor();await page.getByRole('button',{name:'Dev Feature Tests',exact:true}).click();await page.keyboard.press('Control+Shift+D');assert.equal(await page.locator('.dev-layout:visible').count(),0,'Preview must close nested testing portals');
   assert.deepEqual(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage))),before);
   pass('Toolbar drag, menu preview, shortcut reversal and nested Dev testing removal preserve all persisted data');
  }
  await page.evaluate(()=>{const k='thirdtimer_productivity_v1',s=JSON.parse(localStorage.getItem(k)!);s.tasks=Array.from({length:100},(_,i)=>({...s.tasks[0],id:`task-${i}`,title:`Assignment ${i+1}`,manualOrder:i}));localStorage.setItem(k,JSON.stringify(s));});
  await page.reload();await page.locator('.task-row').first().waitFor();await page.waitForTimeout(150);
  const list=page.locator('.task-list-window'),fixed=await geometry();await list.hover();await page.mouse.wheel(0,500);await page.waitForTimeout(150);assert(await list.evaluate(e=>e.scrollTop)>0,'Wheel must scroll list');assert.deepEqual(await geometry(),fixed,'Wheel must not move header/left/filter panels');
  await list.evaluate(e=>e.scrollTop=e.scrollHeight);assert(await list.locator('.task-row').last().evaluate(e=>{const r=e.getBoundingClientRect(),p=e.closest('.task-list-window')!.getBoundingClientRect();return r.bottom<=p.bottom+1&&r.top>=p.top;}),'Last task must be reachable');
  pass('100 tasks: local wheel, stationary ordinary panels, final task reachable');
  if(production)assert.equal(await page.locator('.dev-layout,[data-layout-id]').count(),0);
  if(!production&&size.width===1000){
   await page.goto(`http://127.0.0.1:${port}/settings.html`);await page.locator('.settings-header').waitFor();await page.waitForFunction(()=>document.documentElement.dataset.devFeatures==='off');
   assert.equal(await page.getByRole('button',{name:'Test Salah Mode',exact:true}).count(),0);assert.equal(await page.locator('.cold-turkey-dev:visible,.school-youtube-dispatch:visible,.dev-layout:visible').count(),0);
   await page.keyboard.press('Control+Shift+D');await page.getByRole('button',{name:'Test Salah Mode',exact:true}).waitFor();await page.keyboard.press('Control+Shift+D');
   assert.equal(await page.getByRole('button',{name:'Test Salah Mode',exact:true}).count(),0);pass('Settings simulations and privileged Dev controls hide together and restore by shortcut');
  }
  await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({checks,errors,measurements},null,2));console.log(`${checks.length} production-preview rendered groups passed.`);
}finally{await browser.close();await server.close();}
