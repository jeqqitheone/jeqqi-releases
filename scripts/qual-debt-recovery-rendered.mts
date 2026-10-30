import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "playwright-core";
import {createServer} from "vite";
import {productivity,timer,T0,MINUTE} from "../quals/fixtures.ts";
import {configureRecovery,recoveryDefaults,recoveryLedgerBalance} from "../src/frontend/utils/debt-recovery.ts";
import {recordBehaviorBoundary,breakBalanceAt} from "../src/frontend/utils/behavior-session.ts";
import {manualWalletBalance} from "../src/frontend/utils/manual-accounting.ts";
import {salahDefaults} from "../src/frontend/utils/salah.ts";
import {defaults,selectPreset,PRESETS} from "../src/frontend/utils/personalization.ts";
process.env.JEQQI_DEV_WALLET="1";
const output="src-tauri/target/debt-recovery-rendered",errors:string[]=[],measurements:unknown[]=[],checks:string[]=[];
await mkdir(output,{recursive:true});
const server=await createServer({configFile:"vite.config.mts",server:{host:"127.0.0.1",port:1448,strictPort:true}});await server.listen();
const browser=await chromium.launch({channel:"msedge",headless:true});
const production=false,legacy=false,fixture={},before=false,port=1448;
const pass=(label:string)=>{checks.push(label);console.log(`PASS ${label}`);};
try {
 for(const preset of Object.keys(PRESETS))for(const size of [{width:1382,height:850},{width:1000,height:760}]) {
  const context=await browser.newContext({viewport:size,timezoneId:"America/New_York"});
  const now=T0+90*MINUTE,working=timer({mode:"working",sessionId:"debt-rendered",sessionStartedAt:T0,workStartTime:T0,runStartedAt:T0,savedBreakMinutes:-100});
  let store=configureRecovery(productivity({timelineEvents:[{id:"borrow",type:"break_started",timestamp:new Date(T0-100*MINUTE).toISOString(),metadata:{balanceAtStart:0,ratio:3}},{id:"borrow-end",type:"break_ended",timestamp:new Date(T0).toISOString(),metadata:{balanceAtEnd:-100}}]}),{...recoveryDefaults(),momentumEnabled:true,milestonesEnabled:true},T0);
  store=recordBehaviorBoundary(recordBehaviorBoundary(store,working,"start",T0),working,"stop",now);
  const state={...working,mode:"tracking_paused" as const,workStartTime:null,trackingPausedAt:now,totalWorkTime:90,savedBreakMinutes:breakBalanceAt(working,now)};
  const expected=manualWalletBalance(store,state.savedBreakMinutes),bonus=recoveryLedgerBalance(store);
  const salah=salahDefaults();salah.settings.enabled=false;salah.settings.showTimes=true;salah.settings.notificationsEnabled=false;salah.settings.adhanEnabled=false;
  const personal=selectPreset(defaults(),preset);
  await context.route("**/*",r=>new URL(r.request().url()).hostname==="127.0.0.1"?r.continue():r.abort());
  await context.addInitScript(({store,state,salah,personal,production,legacy,fixture,before})=>{
   const initialize=localStorage.getItem("dashboard.qual.init")===null;
   initialize&&legacy&&!before&&sessionStorage.setItem("jeqqi.dev.layout.session.v1",JSON.stringify({editing:true,expanded:true,position:null,view:{x:50000,y:-10000,zoom:3}}));
   initialize&&Object.entries({...(legacy?{...fixture.checkpoints,"jeqqi.dev.layout.v1":fixture.layout,"jeqqi.dev.layout.saved.v1":fixture.saved,"jeqqi.dev.layout.good.v1":fixture.good,"jeqqi.dev.layout.revision":fixture.revision}:{}),thirdtimer_productivity_v1:JSON.stringify(store),"jeqqi.timerState":JSON.stringify(state),"jeqqi.timerStateVersion":"1","jeqqi.salah":JSON.stringify(salah),"jeqqi.personalization.v1":JSON.stringify(personal),"dashboard.qual.init":"1"}).forEach(([k,v])=>localStorage.setItem(k,v));
   const callbacks=new Map<number,unknown>();let next=0;
   Object.assign(window,{isTauri:true,__TAURI_INTERNALS__:{metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:(c:unknown)=>{callbacks.set(++next,c);return next;},unregisterCallback:(id:number)=>callbacks.delete(id),invoke:async(c:string)=>{
    const replies:Record<string,unknown>={cold_turkey_dev_control:{dev:!production,canEnableReal:!production,realEnabled:false,runtimeId:"dashboard-qual"},cold_turkey_info:{dev:!production,executable:null,uiRunning:false,error:null},system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},updater_info:{version:"0.1.12",availability:"ready"},"plugin:notification|is_permission_granted":false,salah_guard_get:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},salah_guard_dev:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},connections_status:{config:{canvasOrigin:null,notionDatabase:null,notionDataSource:null,googleClientId:null,firebaseProject:null,firebaseApiKey:null,oauthBackend:null},canvas:false,notion:false,google:false,dev:true},google_identity:null,"plugin:event|listen":1,"plugin:event|unlisten":null};
    if(!(c in replies))throw new Error(`Unexpected qualification IPC: ${c}`);return replies[c];
   }}});
  },{store,state,salah,personal,production,legacy,fixture,before});
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));await page.clock.setFixedTime(new Date(now));
  await page.goto(`http://127.0.0.1:${port}`);await page.locator(".active-task-panel").waitFor();
  await page.getByRole("button",{name:"Dashboard",exact:true}).click();await page.getByRole("button",{name:"Analytics",exact:true}).click();
  await page.getByRole("region",{name:"Debt Overview",exact:true}).waitFor();
  const displayed=await page.locator('[data-debt-metric="Current Break Debt"] dd').innerText();
  assert(displayed.trim().length>0);assert(await page.locator('[data-debt-metric="Current recovery multiplier"]').innerText());
  await page.locator('summary').filter({hasText:/^Break and debt history$|^Historical borrowing$|^Patterns$|^Break ledger details$|^Debt details$/}).evaluateAll(nodes=>nodes.forEach(n=>(n.parentElement as HTMLDetailsElement).open=true));
  assert.equal(await page.locator('[data-metric="Median episode depth"]').count(),0);
  assert.equal(await page.locator('.debt-zero-details').count(),0);
  assert.equal(await page.locator('[data-metric="Net Work/Break activity"]').count(),1);
  const geometry=await page.locator('.debt-overview').evaluate(e=>({width:e.clientWidth,scrollWidth:e.scrollWidth,rect:e.getBoundingClientRect().toJSON(),items:Array.from(e.querySelectorAll('dd')).map(n=>({text:n.textContent,width:n.clientWidth,scroll:n.scrollWidth}))}));
  assert(geometry.scrollWidth<=geometry.width+1);assert(geometry.items.every(n=>n.scroll<=n.width+1));
  assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));
  await page.screenshot({path:`${output}/overview-${preset.replaceAll(/[^a-z0-9]/gi,'-')}-${size.width}.png`,fullPage:true});
  const workspace=page.locator('.workspace-content');await workspace.evaluate(e=>e.scrollTop=e.scrollHeight);await page.getByRole('table',{name:'Recorded ratio relationships'}).scrollIntoViewIfNeeded();
  await page.screenshot({path:`${output}/${preset.replaceAll(/[^a-z0-9]/gi,'-')}-${size.width}.png`,fullPage:true});
  const retained=await page.evaluate(()=>JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!));
  assert.deepEqual(retained.economy.recovery.claims,store.economy!.recovery!.claims);assert.equal(recoveryLedgerBalance(retained),bonus);
  measurements.push({preset,size,geometry,displayed,expected,bonus});pass(`Debt overview, historical details, accounting retention, internal scroll and theme ${preset} ${size.width}`);
  await context.close();
 }
 const context=await browser.newContext({viewport:{width:1000,height:760},timezoneId:"America/New_York"});
 const store=productivity(),state=timer({mode:"tracking_paused",trackingPausedAt:T0}),salah=salahDefaults(),personal=defaults();salah.settings.enabled=false;salah.settings.notificationsEnabled=false;
 await context.route("**/*",r=>new URL(r.request().url()).hostname==="127.0.0.1"?r.continue():r.abort());
  await context.addInitScript(({store,state,salah,personal,production,legacy,fixture,before})=>{
   const initialize=localStorage.getItem("dashboard.qual.init")===null;
   initialize&&legacy&&!before&&sessionStorage.setItem("jeqqi.dev.layout.session.v1",JSON.stringify({editing:true,expanded:true,position:null,view:{x:50000,y:-10000,zoom:3}}));
   initialize&&Object.entries({...(legacy?{...fixture.checkpoints,"jeqqi.dev.layout.v1":fixture.layout,"jeqqi.dev.layout.saved.v1":fixture.saved,"jeqqi.dev.layout.good.v1":fixture.good,"jeqqi.dev.layout.revision":fixture.revision}:{}),thirdtimer_productivity_v1:JSON.stringify(store),"jeqqi.timerState":JSON.stringify(state),"jeqqi.timerStateVersion":"1","jeqqi.salah":JSON.stringify(salah),"jeqqi.personalization.v1":JSON.stringify(personal),"dashboard.qual.init":"1"}).forEach(([k,v])=>localStorage.setItem(k,v));
   const callbacks=new Map<number,unknown>();let next=0;
   Object.assign(window,{isTauri:true,__TAURI_INTERNALS__:{metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:(c:unknown)=>{callbacks.set(++next,c);return next;},unregisterCallback:(id:number)=>callbacks.delete(id),invoke:async(c:string)=>{
    const replies:Record<string,unknown>={cold_turkey_dev_control:{dev:!production,canEnableReal:!production,realEnabled:false,runtimeId:"dashboard-qual"},cold_turkey_info:{dev:!production,executable:null,uiRunning:false,error:null},system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},updater_info:{version:"0.1.12",availability:"ready"},"plugin:notification|is_permission_granted":false,salah_guard_get:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},salah_guard_dev:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},connections_status:{config:{canvasOrigin:null,notionDatabase:null,notionDataSource:null,googleClientId:null,firebaseProject:null,firebaseApiKey:null,oauthBackend:null},canvas:false,notion:false,google:false,dev:true},google_identity:null,"plugin:event|listen":1,"plugin:event|unlisten":null};
    if(!(c in replies))throw new Error(`Unexpected qualification IPC: ${c}`);return replies[c];
   }}});
  },{store,state,salah,personal,production,legacy,fixture,before});
 const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));await page.goto(`http://127.0.0.1:${port}/settings.html`);
 const form=page.getByRole('form',{name:'Debt recovery settings'});await form.waitFor();
 assert.equal(await form.getByRole('checkbox',{name:'Focus Momentum',exact:true}).isChecked(),false);assert.equal(await form.getByRole('checkbox',{name:'Repayment Milestones',exact:true}).isChecked(),false);
 assert(await form.locator('.recovery-how').evaluate(e=>!(e as HTMLDetailsElement).open));assert(await form.locator('.recovery-customize').evaluate(e=>!(e as HTMLDetailsElement).open));
 assert((await form.locator('.recovery-live').innerText()).includes('No Break Debt'));
 await form.locator('.recovery-customize > summary').click();
 for(const info of await form.locator('[data-info-help] > button').all()){
  await info.scrollIntoViewIfNeeded();await info.hover();const circle=await info.boundingBox();assert(circle&&Math.abs(circle.width-circle.height)<.1);
  const tip=info.locator('..').locator('[role=tooltip]');await tip.waitFor({state:'visible'});const box=await tip.boundingBox();assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=1001&&box.y+box.height<=761,JSON.stringify(box));
  assert(await tip.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'Tooltip must escape panel clipping');
 }
 pass('Circular information icons and readable unclipped tooltip positions');
 await page.evaluate(()=>{const key='jeqqi.timerState',state=JSON.parse(localStorage.getItem(key)!);state.savedBreakMinutes=-30;localStorage.setItem(key,JSON.stringify(state));});await page.reload();await form.waitFor();await page.waitForFunction(()=>document.querySelector('.recovery-live')?.textContent?.includes('Normal Work still repays'));
 assert((await form.locator('.recovery-live').innerText()).includes('0 minutes'));
 await form.getByRole('checkbox',{name:'Focus Momentum',exact:true}).check();await form.locator('.recovery-customize > summary').click();await form.getByLabel('Maximum Repayment Multiplier',{exact:true}).fill('1.6');assert.equal(await form.getByRole('button',{name:'Save',exact:true}).isEnabled(),false);
 await form.getByLabel('Maximum Repayment Multiplier',{exact:true}).fill('1.4');await form.getByRole('button',{name:'Save',exact:true}).click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!).economy?.recovery?.settings.combinedCap===1.4);
 await page.reload();await form.waitFor();await form.locator('.recovery-customize > summary').click();assert.equal(await form.getByRole('checkbox',{name:'Focus Momentum',exact:true}).isChecked(),true);assert.equal(await form.getByRole('checkbox',{name:'Repayment Milestones',exact:true}).isChecked(),false);
 assert.equal(await form.getByLabel('Maximum Repayment Multiplier',{exact:true}).inputValue(),'1.4');
 await form.scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/settings.png`,fullPage:true});pass('Settings OFF defaults, invalid-cap rejection, synthetic save and reload');await context.close();
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({passed:checks.length,checks,errors,measurements},null,2));
}finally{await browser.close();await server.close();}
