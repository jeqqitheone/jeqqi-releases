import assert from "node:assert/strict";
import { mkdir,writeFile,rm,readFile } from "node:fs/promises";
import { readFileSync,existsSync } from "node:fs";
import { resolve,relative } from "node:path";
import { chromium } from "playwright-core";
import { productivity,timer,T0 } from "../quals/fixtures.ts";
import { salahDefaults } from "../src/frontend/utils/salah.ts";
import { defaults,selectPreset } from "../src/frontend/utils/personalization.ts";
import { TEMPLATE_KEY,TEMPLATE_REVISION,TEMPLATE_ARCHIVE_KEY } from "../src/frontend/utils/layout-template.ts";

const production=process.argv.includes("--production"),built=production||process.argv.includes("--built"),port=1430;
const finalMain=process.argv.includes("--final-main"),polish=process.argv.includes("--polish");
const template=process.argv.includes("--template")||finalMain,legacy=process.argv.includes("--legacy"),before=process.argv.includes("--before");
const fixture=JSON.parse(await readFile("quals/fixtures-template-legacy-layout.json","utf8"));
production?delete process.env.JEQQI_DEV_WALLET:process.env.JEQQI_DEV_WALLET="1";
const {createServer,preview}=await import("vite");
const oldSource={name:"archived-template-source",enforce:"pre" as const,load(id:string){const file=resolve(finalMain?"src-tauri/target/final-main-before":"src-tauri/target/template-before",relative(process.cwd(),id.split("?")[0]));return before&&existsSync(file)&&/\.(tsx?|css)$/.test(file)?readFileSync(file,"utf8"):undefined;}};
const server=built?await preview({configFile:"vite.config.mts",preview:{host:"127.0.0.1",port,strictPort:true}}):await createServer({configFile:"vite.config.mts",plugins:[oldSource],server:{host:"127.0.0.1",port,strictPort:true}});
await ("listen" in server?server.listen():Promise.resolve());
const browser=await chromium.launch({channel:"msedge",headless:true}),errors:string[]=[],checks:string[]=[],measurements:unknown[]=[];
const output=template?`src-tauri/target/${polish?"final-polish-dashboard":finalMain?"final-main":"template"}-${before?"before":production?"production":built?"built":"source"}-${legacy?"legacy":"fresh"}`:`src-tauri/target/dashboard-${production?"production":built?"built":"source"}`;
await mkdir(output,{recursive:true});await rm(`${output}/results.json`,{force:true});
const pass=(s:string)=>{checks.push(s);console.log(`PASS ${s}`);};
try {
 for(const showTimes of [true,false])for(const size of finalMain?[{width:1916,height:1006},{width:1920,height:1030},{width:1382,height:850},{width:1000,height:760},{width:960,height:700},{width:640,height:560}]:before?[{width:1916,height:1006},{width:1382,height:726}]:[{width:1916,height:1006},{width:1920,height:1030},{width:1382,height:850},{width:1382,height:726},{width:1000,height:760},{width:1382,height:650},{width:800,height:650},{width:640,height:560},{width:390,height:844}]){
  const context=await browser.newContext({viewport:size,timezoneId:"America/New_York"});
  const store=productivity(),state=timer({mode:"working",workStartTime:T0,runStartedAt:T0,sessionStartedAt:T0,sessionId:"dashboard-qual",savedBreakMinutes:255,totalWorkTime:175});
  store.tasks[0].title="Prepare the assignment and review the reading notes";store.tasks[0].dueDate="2026-10-01";store.tasks[0].dueTime="23:59";
  if(template){store.tasks[0].title="aaaaaaaaaaa";store.tasks[0].estimateMinutes=null;store.tasks[0].actualFocusMinutes=175.1;state.mode="tracking_paused";state.workStartTime=null;state.runStartedAt=null;state.trackingPausedAt=T0;state.sessionStartedAt=T0-6000;state.totalWorkTime=.1;state.breakFraction=1/6;}
  const salah=salahDefaults();salah.settings.showTimes=showTimes;salah.settings.enabled=false;
  const personal=selectPreset(defaults(),"Purple Night");
  await context.route("**/*",r=>new URL(r.request().url()).hostname==="127.0.0.1"?r.continue():r.abort());
  await context.addInitScript(({store,state,salah,personal,production,legacy,fixture,before})=>{
   const initialize=localStorage.getItem("dashboard.qual.init")===null;
   initialize&&legacy&&!before&&sessionStorage.setItem("jeqqi.dev.layout.session.v1",JSON.stringify({editing:true,expanded:true,position:null,view:{x:50000,y:-10000,zoom:3}}));
   initialize&&Object.entries({...(legacy?{...fixture.checkpoints,"jeqqi.dev.layout.v1":fixture.layout,"jeqqi.dev.layout.saved.v1":fixture.saved,"jeqqi.dev.layout.good.v1":fixture.good,"jeqqi.dev.layout.revision":fixture.revision}:{}),thirdtimer_productivity_v1:JSON.stringify(store),"jeqqi.timerState":JSON.stringify(state),"jeqqi.timerStateVersion":"1","jeqqi.salah":JSON.stringify(salah),"jeqqi.personalization.v1":JSON.stringify(personal),"dashboard.qual.init":"1"}).forEach(([k,v])=>localStorage.setItem(k,v));
   const callbacks=new Map<number,unknown>();let next=0;
   Object.assign(window,{isTauri:true,__TAURI_INTERNALS__:{metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:(c:unknown)=>{callbacks.set(++next,c);return next;},unregisterCallback:(id:number)=>callbacks.delete(id),invoke:async(c:string)=>{
    const replies:Record<string,unknown>={cold_turkey_dev_control:{dev:!production,canEnableReal:!production,realEnabled:false,runtimeId:"dashboard-qual"},cold_turkey_info:{dev:!production,executable:null,uiRunning:false,error:null},system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},updater_info:{version:"0.1.12",availability:"ready"},"plugin:notification|is_permission_granted":false,salah_guard_get:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},salah_guard_dev:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:!production,fresh:false,revision:1},"plugin:event|listen":1,"plugin:event|unlisten":null};
    if(!(c in replies))throw new Error(`Unexpected qualification IPC: ${c}`);return replies[c];
   }}});
  },{store,state,salah,personal,production,legacy,fixture,before});
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));
  await page.goto(`http://127.0.0.1:${port}`);await page.locator(".active-task-panel").waitFor();await page.waitForTimeout(350);
  const measure=()=>page.evaluate(()=>{
   const box=(s:string)=>{const r=document.querySelector(s)!.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
   const active=box(".active-task-panel"),timer=box(".timer-card"),browser=box(".task-browser"),wallet=box(".break-wallet"),streak=box(".check-in-control"),calendar=box(".calendar-widget"),help=box(".getting-started > button"),account=box(".account-control > button"),gear=box(".header-settings");
   const escaped=Array.from(document.querySelectorAll<HTMLElement>(".active-task-panel dt,.active-task-panel dd,.active-task-title-row,.active-task-actions")).filter(e=>{const r=e.getBoundingClientRect();return r.left<active.x-1||r.right>active.right+1||r.top<active.y-1||r.bottom>active.bottom+1;}).map(e=>e.className||e.tagName);
   const overflow=Array.from(document.querySelectorAll<HTMLElement>(".timer-face,.break-wallet,.headline-stats-card,.ratio-card,.task-row")).filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className);
   const lower=Array.from(document.querySelectorAll<HTMLElement>(".ratio-card,.headline-stats-card")).map(e=>{const r=e.getBoundingClientRect();return {name:e.className,y:r.y,bottom:r.bottom,visible:e.checkVisibility()};});
   const leaks=Array.from(document.querySelectorAll<HTMLElement>(".active-task-panel,.timer-card,.break-wallet,.ratio-card,.headline-stats-card")).flatMap(panel=>{
    const p=panel.getBoundingClientRect(),walker=document.createTreeWalker(panel,NodeFilter.SHOW_TEXT),bad:string[]=[];let node:Node|null;
    while(node=walker.nextNode()){const parent=node.parentElement!;if(!node.textContent?.trim()||!parent.checkVisibility()||parent.closest(".sr-only,[role=tooltip]"))continue;const range=document.createRange();range.selectNodeContents(node);const r=range.getBoundingClientRect();if(r.width>0&&(r.left<p.left-1||r.right>p.right+1||r.top<p.top-1||r.bottom>p.bottom+1))bad.push(`${panel.classList[0]}: ${node.textContent!.trim()}`);}
    return bad;
   });
   return {active,timer,browser,wallet,streak,calendar,help,account,gear,escaped,overflow,lower,leaks,focus:box(".main-focus-control"),nav:box(".productivity-nav"),salah:document.querySelector(".salah-bar")?box(".salah-bar"):null,workspace:box(".workspace-content"),navButtons:Array.from(document.querySelectorAll(".productivity-nav button")).map(e=>{const r=e.getBoundingClientRect();return {text:e.textContent,x:r.x,y:r.y,right:r.right,bottom:r.bottom};}),timerInternalScroll:document.querySelector(".timer-card")!.scrollHeight>document.querySelector(".timer-card")!.clientHeight+1,scrollWidth:document.documentElement.scrollWidth,bodyWidth:innerWidth};
  });const geometry=await measure();
  const navigationPlacement=await page.locator(".productivity-nav").evaluate(nav=>{
   const box=(e:Element)=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
   const panels=()=>Array.from(document.querySelectorAll(".active-task-panel,.timer-card,.break-wallet,.workspace-frame,.salah-bar,.check-in-control,.calendar-widget")).map(e=>({selector:e.className,box:box(e)}));
   const current=panels(),buttons=Array.from(nav.querySelectorAll("button")).map(box),gap=getComputedStyle(nav).gap;
   const style=nav.style.alignContent;nav.style.alignContent="start";
   const previous=panels(),oldButtons=Array.from(nav.querySelectorAll("button")).map(box);nav.style.alignContent=style;
   const border=document.querySelector(".workspace-frame")!.getBoundingClientRect().top;
   return {otherPanelsUnchanged:JSON.stringify(current)===JSON.stringify(previous),movedDown:buttons[0].y-oldButtons[0].y,gap,panelGap:border-Math.max(...buttons.map(b=>b.y+b.height)),buttons};
  });
  assert(navigationPlacement.otherPanelsUnchanged,"Lowering navigation must not move or resize any established dashboard panel");
  if(size.width>=960&&size.height>=700)assert(Math.abs(geometry.navButtons[0].y-geometry.active.y)<1,`Navigation must share the Active Task top: ${JSON.stringify({nav:geometry.navButtons[0].y,active:geometry.active.y})}`);
  assert.deepEqual(geometry.navButtons.map(b=>b.text),["Tasks","Dashboard","History","Task history","Timeline"]);
  assert(navigationPlacement.panelGap>=3&&navigationPlacement.panelGap<=Math.max(12,Math.max(geometry.streak.bottom,geometry.calendar.bottom)-Math.max(...geometry.navButtons.map(b=>b.bottom))+12),"Navigation must leave a small gap above the workspace border");
  assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),"Navigation must not introduce an outer-page scrollbar");
  measurements.push({showTimes,size,geometry,navigationPlacement});await writeFile(`${output}/measurements.json`,JSON.stringify(measurements,null,2));
  await page.screenshot({path:`${output}/${size.width}x${size.height}-${showTimes?"visible":"hidden"}.png`,fullPage:true});
  if(before){pass(`Archived binary source + actual ${showTimes?"visible":"hidden"} layout: ${geometry.escaped.length} escaped Active Task sections at ${size.width}x${size.height}`);await context.close();continue;}
  if(legacy&&!production){const archived=await page.evaluate(({key,archive})=>({revision:localStorage.getItem(key),backup:JSON.parse(localStorage.getItem(archive)!)}),{key:TEMPLATE_KEY,archive:TEMPLATE_ARCHIVE_KEY});assert.equal(archived.revision,TEMPLATE_REVISION);assert.equal(archived.backup.records["jeqqi.dev.layout.v1"],fixture.layout);assert.equal(archived.backup.records["jeqqi.dev.layout.saved.v1"],fixture.saved);}
  if(finalMain&&size.width>=960&&size.height>=760){
   const fit=await page.locator(".main-layout").evaluate(e=>({height:e.clientHeight,total:e.scrollHeight,bottom:e.getBoundingClientRect().bottom,taskBottom:document.querySelector(".task-browser")!.getBoundingClientRect().bottom}));
   assert(fit.total<=fit.height+1,`Dashboard must fit without a main scrollbar: ${JSON.stringify(fit)}`);
   assert(Math.abs(fit.taskBottom-fit.bottom)<1,"Right workspace must reach the usable bottom");
  }
  assert.deepEqual(geometry.escaped,[],"Active task labels and controls must remain in their card");
  assert.deepEqual(geometry.leaks,[],"Every visible child text node must remain inside its intended panel");
  assert.equal(geometry.timerInternalScroll,false,"The timer must not need internal scrolling");
  assert(await page.locator(".timer-mode").evaluate(e=>e.getBoundingClientRect().bottom<=document.querySelector(".timer-actions")!.getBoundingClientRect().top+1),"Timer status and digits must stay above the action controls");
  if(template&&size.width>=1382&&size.height>=850)assert(geometry.lower.every(p=>p.visible&&p.bottom<=size.height-8+1),"Ratio and both stats must remain visible in normal/maximized desktop");
  assert.deepEqual(geometry.overflow,[],"Panel contents must fit their own widths");
  assert(Math.abs(geometry.help.y-geometry.account.y)<3&&Math.abs(geometry.gear.y-geometry.account.y)<3,"Utility buttons must share one row");
  assert(geometry.help.right<=geometry.account.x+1,"Getting Started and Log in must not overlap");
  for(const selector of [".getting-started > button",".account-control > button",".header-settings"]){
   assert(await page.locator(selector).first().evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),`${selector} must receive real pointer clicks`);
  }
  if(finalMain){for(const button of await page.locator(".productivity-nav button").all()){await button.scrollIntoViewIfNeeded();assert(await button.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),"Every workspace tab must receive real pointer clicks");}}
  assert(geometry.scrollWidth<=size.width+1,"No horizontal document overflow");
  assert(Math.abs(geometry.streak.width-geometry.calendar.width)<1&&Math.abs(geometry.streak.height-geometry.calendar.height)<1,"Right utility cards must be balanced");
  if(size.width>=960&&size.height>=700){
   assert(await page.locator(".workspace-content").first().evaluate(e=>e.getBoundingClientRect().top>=Math.max(...Array.from(document.querySelectorAll(".check-in-control,.calendar-widget")).map(t=>t.getBoundingClientRect().bottom))-1),"Right utility cards must stay above workspace controls in both Salah variants");
   assert(geometry.active.right<=geometry.browser.x,"Active task must be left of task browser");
   assert(geometry.active.bottom<=geometry.timer.y+1,"Active task must be above timer");
   assert(Math.abs(geometry.active.x-geometry.timer.x)<1&&Math.abs(geometry.active.width-geometry.timer.width)<1,"Left panels must share edges");
   assert(await page.locator(".main-focus-control").evaluate(e=>{const f=e.getBoundingClientRect(),a=document.querySelector(".active-task-panel")!.getBoundingClientRect();return Math.abs(f.x-a.x)<1&&a.top>=f.bottom&&a.top-f.bottom<=9;}),"Focus must sit directly above Active Task on the same left edge");
   assert(geometry.wallet.x>geometry.timer.x+geometry.timer.width*.5,"Wallet belongs inside the timer's right side");
  }
  else assert(geometry.active.bottom<=geometry.timer.y+1&&geometry.timer.bottom<=geometry.browser.y+1,"Small windows must stack whole panels in order");
  if(production)assert.equal(await page.locator(".dev-layout,[data-layout-id]").count(),0);
  else{
   const entry=page.locator(".dev-layout-entry > button");await entry.waitFor();
   assert(await entry.evaluate(e=>{const r=e.getBoundingClientRect();return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),"Dev entry must be reachable above panels");
   assert(size.width<1000||size.height<760||await page.locator(".main-layout").evaluate(e=>Math.abs(e.getBoundingClientRect().bottom-(innerHeight-8))<1),"Floating Dev tools must reserve no dashboard height at supported desktop sizes");
   await entry.click();await page.locator(".freeform-overlay").waitFor();await page.getByRole("button",{name:"Finish layout editing",exact:true}).click();
   if(size.width===1920&&showTimes){
    await entry.click();await page.getByRole("button",{name:"Element hierarchy",exact:true}).click();await page.locator(".freeform-hierarchy [data-region='task-workspace']").click();await page.getByRole("button",{name:"Element hierarchy",exact:true}).click();
    for(const [label,value] of Object.entries({X:0,Y:0,Width:size.width,Height:size.height,"Layer order":100}))await page.getByLabel(label,{exact:true}).fill(String(value));
    await page.getByRole("button",{name:"Finish layout editing",exact:true}).click();
    assert(await entry.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),"Dev entry must remain above a full-window customized panel");
    const savedCanvas=await page.evaluate(()=>localStorage.getItem("jeqqi.dev.layout.v1"));await page.reload();await entry.waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem("jeqqi.dev.layout.v1")),savedCanvas,"A new intentional layout must survive startup after template migration");
    await entry.click();await page.getByRole("button",{name:"Restore Default Layout",exact:true}).click();await page.getByRole("button",{name:"Finish layout editing",exact:true}).click();
    for(const [selector,baseline] of [[".active-task-panel",geometry.active],[".timer-card",geometry.timer],[".task-browser",geometry.browser],[".break-wallet",geometry.wallet]] as const){const restored=await page.locator(selector).boundingBox();assert(restored);for(const key of ["x","y","width","height"] as const)assert(Math.abs(restored[key]-baseline[key])<1,`${selector}: Restore Default Layout must recover the coded template geometry`);}
    pass("Dev entry remains clickable above a full-window panel at layer 100; editor and default restoration remain available");
   }
   await page.getByRole("button",{name:"Adjust Time",exact:true}).scrollIntoViewIfNeeded();
   assert(await page.getByRole("button",{name:"Adjust Time",exact:true}).evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),"Pinned Dev controls must not cover session actions");
  }
  if(size.width===1916){
   for(const [label,view] of [['Tasks','tasks'],['Dashboard','dashboard'],['History','history'],['Task history','taskHistory'],['Timeline','timeline']]){await page.locator('.productivity-nav').getByRole('button',{name:label,exact:true}).click();await page.locator(`.workspace-content[data-view="${view}"]`).waitFor();}
   await page.locator('.productivity-nav').getByRole('button',{name:'Tasks',exact:true}).click();pass(`All five navigation buttons open their correct sections, Salah ${showTimes?'visible':'hidden'}`);
  }
  if(!production&&size.width===1916&&showTimes){
   const entry=page.locator('.dev-layout-entry > button');await entry.click();await page.getByRole('button',{name:'Element hierarchy',exact:true}).click();await page.locator('.freeform-hierarchy [data-region="main-navigation"]').click();await page.getByRole('button',{name:'Element hierarchy',exact:true}).click();
   for(const [label,value] of Object.entries({X:600,Y:300,Width:500,Height:80}))await page.getByLabel(label,{exact:true}).fill(String(value));
   await page.getByRole('button',{name:'Finish layout editing',exact:true}).click();const saved=await page.evaluate(()=>localStorage.getItem('jeqqi.dev.layout.v1'));const before=await page.locator('.productivity-nav').boundingBox();assert(before&&Math.abs(before.x-600)<1&&Math.abs(before.y-300)<1);
   await page.reload();await entry.waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('jeqqi.dev.layout.v1')),saved);const after=await page.locator('.productivity-nav').boundingBox();assert.deepEqual(after,before);
   await entry.click();await page.getByRole('button',{name:'Restore Default Layout',exact:true}).click();await page.getByRole('button',{name:'Finish layout editing',exact:true}).click();pass('Explicit navigation canvas positions survive reload unchanged and default restoration remains available');
  }
  pass(`${production?"Production":"Dev"} ${size.width}x${size.height}, Salah ${showTimes?"visible":"hidden"}: contained text, balanced cards, correct panel geometry and control access`);
  if(size.width===1920){
   await page.evaluate(()=>{const key="thirdtimer_productivity_v1",store=JSON.parse(localStorage.getItem(key)!);store.activeTaskId=null;localStorage.setItem(key,JSON.stringify(store));});
   await page.reload();await page.locator(".timer-card").waitFor();await page.waitForTimeout(200);
   assert.equal(await page.locator(".active-task-panel").count(),0);
   const timerBox=await page.locator(".timer-card").boundingBox(),browserBox=await page.locator(".task-browser").boundingBox();assert(timerBox&&browserBox);
   assert(timerBox.x+timerBox.width<=browserBox.x&&timerBox.y>=browserBox.y,"Without an active task the timer must remain below Focus in the left column");
   await page.screenshot({path:`${output}/no-active-${showTimes?"visible":"hidden"}.png`,fullPage:true});
   pass(`${production?"Production":"Dev"}: no active task retains aligned timer and task workspace, Salah ${showTimes?"visible":"hidden"}`);
   if(template&&showTimes){
    await page.locator(".task-create > summary").click();await page.getByPlaceholder("Task title",{exact:true}).fill("Second task");await page.locator(".task-create-form input[type=date]").fill("2026-10-01");await page.getByRole("button",{name:"Add task",exact:true}).click();
    await page.getByRole("button",{name:"Sort",exact:true}).click();await page.getByLabel("Sort rule 1",{exact:true}).selectOption("due-soon");await page.getByRole("button",{name:"Add sort rule",exact:true}).click();await page.getByLabel("Sort rule 2",{exact:true}).selectOption("effort-high");await page.getByRole("button",{name:"Sort",exact:true}).click();
    const titles=()=>page.locator(".task-row .task-title").allTextContents(),original=await titles();assert.equal(original.length,2);
    await page.evaluate(()=>{(window as any).__nativeOrderDrags=0;document.addEventListener("dragstart",()=>{(window as any).__nativeOrderDrags++;},{capture:true});});
    const handleBox=await page.locator(".order-handle").nth(1).boundingBox(),dropBox=await page.locator(".task-row").first().boundingBox();assert(handleBox&&dropBox);
    await page.mouse.move(handleBox.x+handleBox.width/2,handleBox.y+handleBox.height/2);await page.mouse.down();await page.mouse.move(dropBox.x+100,dropBox.y+5,{steps:8});
    assert.equal(await page.locator(".task-row").first().getAttribute("data-order-drop"),"before","Pointer drag must show its insertion target");await page.mouse.up();
    assert.equal(await page.evaluate(()=>(window as any).__nativeOrderDrags),0,"Handle pointer dragging must not depend on Windows HTML5/OLE drag delivery");
    assert.deepEqual(await titles(),original.slice().reverse(),"Ordinary manual drag must reorder real task rows with layout editing OFF");
    const promoted=await page.evaluate(()=>JSON.parse(localStorage.getItem("jeqqi.taskBrowser")!));assert.deepEqual(promoted.sort,["manual"]);assert.equal(promoted.manualOrders.length,1);
    await page.locator(".task-row").first().getByRole("button",{name:"Move down",exact:true}).click();assert.deepEqual(await titles(),original);
    const cancelHandle=await page.locator(".order-handle").first().boundingBox(),cancelTarget=await page.locator(".task-row").nth(1).boundingBox();assert(cancelHandle&&cancelTarget);
    await page.mouse.move(cancelHandle.x+cancelHandle.width/2,cancelHandle.y+cancelHandle.height/2);await page.mouse.down();await page.mouse.move(cancelTarget.x+100,cancelTarget.y+cancelTarget.height-5,{steps:8});
    assert.equal(await page.locator(".task-row").nth(1).getAttribute("data-order-drop"),"after");await page.keyboard.press("Escape");await page.mouse.up();assert.deepEqual(await titles(),original);assert.equal(await page.locator(".order-preview,[data-order-drop]").count(),0,"Escape must remove pointer drag state without reordering");
    pass(`${production?"Production":"Dev"}: manual task drag and move controls work after template restoration`);
    if(finalMain){
     await page.evaluate(()=>{const key="thirdtimer_productivity_v1",store=JSON.parse(localStorage.getItem(key)!);const original=store.tasks[0];store.tasks=Array.from({length:60},(_,i)=>({...original,id:`page-task-${i}`,title:`Assignment ${i+1}`,manualOrder:i,category:i===59?"Personal":"Work",dueDate:i<20?"2026-10-01":i<40?"2026-10-02":null}));store.activeTaskId=null;localStorage.setItem(key,JSON.stringify(store));});
     await page.reload();const list=page.locator(".task-list-window"),pager=page.locator(".task-pagination");await pager.waitFor({state:"visible"});
     await list.locator(".task-edit > summary").first().click();assert(await list.locator(".task-detail-content textarea").first().isVisible(),"Expanded task editing must remain available inside the task list");await list.locator(".task-edit > summary").first().click();
     const edge=await list.evaluate(el=>{const b=el.getBoundingClientRect();return Array.from(el.querySelectorAll(".task-row")).findLastIndex(row=>row.getBoundingClientRect().bottom<=b.bottom);});
     const orderBefore=await page.evaluate(()=>JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).tasks.map((t:{id:string;manualOrder:number})=>({id:t.id,order:t.manualOrder})));
     await list.locator(".task-row").nth(edge).getByRole("button",{name:"Move down",exact:true}).click();
     const orderAfter=await page.evaluate(()=>JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).tasks.map((t:{id:string;manualOrder:number})=>({id:t.id,order:t.manualOrder})));
     assert.notDeepEqual(orderAfter,orderBefore,"Manual ordering must still cross the visible page boundary");
     const seen=new Set<string>();let turns=0;
     while(true){
      for(const title of await list.evaluate(el=>{const bounds=el.getBoundingClientRect();return Array.from(el.querySelectorAll(".task-row")).filter(row=>{const r=row.querySelector(".task-title")!.getBoundingClientRect();return r.top+r.height/2>=bounds.top&&r.top+r.height/2<bounds.bottom;}).map(row=>row.querySelector(".task-title")!.textContent!);}))seen.add(title);
      const next=pager.locator("button").last();if(await next.isDisabled())break;
      await next.click();await page.waitForTimeout(50);assert(++turns<60,"Pagination must terminate");
     }
     assert.equal(seen.size,60,"All tasks in all period groups must be reachable through the pager");
     const before=await list.evaluate(e=>e.scrollTop);await list.hover();await page.mouse.wheel(0,-300);await page.waitForTimeout(100);assert(await list.evaluate(e=>e.scrollTop)<before,"Wheel navigation remains local to the task list");
     assert(await page.locator(".main-layout").evaluate(e=>e.scrollHeight<=e.clientHeight+1),"Long lists must not expand the dashboard");
     await page.getByRole("button",{name:"Today",exact:true}).click();await page.waitForTimeout(100);assert.equal(await page.locator(".task-row").count(),20,"Period filters must still operate on all tasks");
     assert.equal(await list.evaluate(e=>e.scrollTop),0,"Changing period filters must return to the first page");
     await page.screenshot({path:`${output}/long-task-pages.png`,fullPage:true});
     await page.getByRole("button",{name:"All",exact:true}).click();await page.getByRole("button",{name:"Filter",exact:true}).click();await page.getByLabel("Category Personal",{exact:true}).check();await page.getByRole("button",{name:"Filter",exact:true}).click();await page.waitForTimeout(100);assert.equal(await page.locator(".task-row").count(),1);assert(await pager.isHidden(),"Pagination must disappear when filtered results fit");
     pass(`${production?"Production":"Dev"}: all 60 tasks remain accessible with viewport paging, wheel navigation and filters`);
    }

   }
  }
  if(finalMain&&size.width===1000&&size.height===760){
   await page.evaluate(()=>{const key="jeqqi.timerState",state=JSON.parse(localStorage.getItem(key)!);state.mode="working";state.workStartTime=Date.now();state.runStartedAt=Date.now();state.trackingPausedAt=null;localStorage.setItem(key,JSON.stringify(state));const store=JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!);store.tasks[0].estimateMinutes=60;store.tasks[0].actualFocusMinutes=7;store.tasks[0].title="Prepare the assignment and review the reading notes";localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify(store));});
   await page.reload();await page.locator(".timer-mode").filter({hasText:"Working"}).waitFor();await page.waitForTimeout(200);const working=await measure();assert.deepEqual(working.leaks,[],"Working controls, estimated task and multi-line title must remain contained");assert(await page.locator(".main-layout").evaluate(e=>e.scrollHeight<=e.clientHeight+1),"Working layout with an estimated task must fit at normal desktop size");await page.screenshot({path:`${output}/working-1000-${showTimes?"visible":"hidden"}.png`,fullPage:true});pass(`${production?"Production":"Dev"}: working mode with estimated multi-line task fits at 1000x760, Salah ${showTimes?"visible":"hidden"}`);
  }
  if(template&&showTimes&&size.width===1382&&size.height===850){
   await page.evaluate(()=>{const key="jeqqi.timerState",state=JSON.parse(localStorage.getItem(key)!);state.savedBreakMinutes=-15;localStorage.setItem(key,JSON.stringify(state));});await page.reload();await page.locator(".break-wallet[data-state=debt]").waitFor();
   const debt=await measure();assert.deepEqual(debt.leaks,[],"Debt forecast and clear controls must remain inside the wallet and timer");assert.equal(debt.timerInternalScroll,false);
   await page.getByRole("button",{name:"Clear Break Wallet",exact:true}).scrollIntoViewIfNeeded();assert(await page.getByRole("button",{name:"Clear Break Wallet",exact:true}).isVisible());await page.screenshot({path:`${output}/debt-forecast.png`,fullPage:true});pass(`${production?"Production":"Dev"}: debt forecast and wallet controls remain contained and reachable`);
  }
  await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({checks,errors,measurements},null,2));
}finally{await browser.close();await ("close" in server?server.close():new Promise<void>((resolve,reject)=>server.httpServer.close(e=>e?reject(e):resolve())));}
