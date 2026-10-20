import assert from "node:assert/strict";
import {mkdir,readFile,writeFile,rm} from "node:fs/promises";
import {chromium,type Page} from "playwright-core";
import {productivity,timer,T0} from "../quals/fixtures.ts";
import {beginSalah,salahDefaults} from "../src/frontend/utils/salah.ts";
import {SALAH_MESSAGES,SALAH_REMINDERS} from "../src/frontend/utils/salah-reminders.ts";
import {defaults,PRESETS,selectPreset,setDailyPalette,setColor,effectiveTheme,contrast,type Personalization} from "../src/frontend/utils/personalization.ts";

delete process.env.JEQQI_DEV_WALLET;
const built=process.argv.includes("--built"),output="src-tauri/target/salah-presentation";
const {createServer,preview}=await import("vite");
const server=built?await preview({configFile:"vite.config.mts",preview:{host:"127.0.0.1",port:1434,strictPort:true}}):await createServer({configFile:"vite.config.mts",server:{host:"127.0.0.1",port:1434,strictPort:true}});
await ("listen" in server?server.listen():Promise.resolve());
await mkdir(output,{recursive:true});
await rm(`${output}/results.json`,{force:true});
const browser=await chromium.launch({channel:"msedge",headless:true}),checks:string[]=[],errors:string[]=[],measurements:unknown[]=[];
const pass=(check:string)=>{checks.push(check);console.log(`PASS ${check}`);};
const legacy:string[]=JSON.parse(await readFile("quals/fixtures-salah-reminders.json","utf8"));
const cases=[...(["light","dark","system"] as const).map(appearance=>({name:appearance,appearance,colorScheme:"dark" as const,personal:defaults()})),{name:"system light",appearance:"system" as const,colorScheme:"light" as const,personal:defaults()},...Object.keys(PRESETS).map(name=>({name,appearance:"light" as const,colorScheme:"dark" as const,personal:selectPreset(defaults(),name)})),
 {name:"Custom bright",appearance:"dark" as const,personal:setColor(setColor(setColor(defaults(),"background","#ffe9a6"),"panel","#fffadc"),"accent","#ffffee")},
 {name:"Custom low contrast",appearance:"light" as const,personal:setColor(setColor(setColor(defaults(),"background","#777777"),"panel","#777777"),"accent","#777777")},
 {name:"Daily palette",appearance:"light" as const,personal:setDailyPalette(defaults(),true,T0)}];
const hex=(color:string)=>"#"+color.match(/[\d.]+/g)!.slice(0,3).map(value=>Math.round(+value).toString(16).padStart(2,"0")).join("");
const geometry=(page:Page)=>page.evaluate(()=>{
 const box=(element:Element)=>{const r=element.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
 const overlay=document.querySelector<HTMLElement>(".salah-overlay")!,panel=document.querySelector<HTMLElement>(".salah-panel")!,quote=panel.querySelector("blockquote")!,button=panel.querySelector("button")!;
 const style=getComputedStyle(panel),action=getComputedStyle(button),text=getComputedStyle(quote);
 const clipped=Array.from(panel.querySelectorAll("h1,p,blockquote,cite,button,.salah-minimum")).filter(element=>{const r=box(element),p=box(panel);return r.x<p.x-1||r.right>p.right+1||r.y<p.y-1||r.bottom>p.bottom+1;}).map(element=>element.tagName);
 return {background:getComputedStyle(overlay).backgroundColor,panel:style.backgroundColor,text:style.color,button:action.backgroundColor,buttonText:action.color,border:style.borderColor,quoteFont:text.fontSize,quote:quote.textContent,kind:quote.getAttribute("data-reminder-kind"),id:quote.getAttribute("data-reminder-id"),reference:quote.querySelector("cite")?.textContent??null,
  clipped,panelBox:box(panel),buttonBox:box(button),overlayScroll:overlay.scrollHeight>overlay.clientHeight+1,outerScroll:document.documentElement.scrollHeight>innerHeight+1,width:innerWidth,height:innerHeight,pseudo:[getComputedStyle(quote,"::before").content,getComputedStyle(quote,"::after").content]};
});
try{
 for(const theme of cases){
  const scheme="colorScheme" in theme?theme.colorScheme:"dark";
  const context=await browser.newContext({viewport:{width:1000,height:760},colorScheme:scheme});
  await context.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort());
  const captured=productivity();captured.appearance="light";
  const state=beginSalah(salahDefaults(),captured,timer(),{key:"2026-10-01:Asr",name:"Asr",date:"2026-10-01",at:T0},T0);state.active!.reminder=legacy[0];state.recentReminders=[legacy[0]];
  await context.addInitScript(({state,captured,theme,at})=>{
   localStorage.getItem("salah.presentation.initialized")===null&&Object.entries({"salah.presentation.initialized":"1",thirdtimer_productivity_v1:JSON.stringify({...captured,appearance:theme.appearance}),"jeqqi.personalization.v1":JSON.stringify(theme.personal),"jeqqi.salah":JSON.stringify(state)}).forEach(([key,value])=>localStorage.setItem(key,value));
   const callbacks=new Map<number,(value:unknown)=>void>(),listeners=new Map<string,number>();let next=0,revision=1;
   const view=()=>({record:{version:1,salah:state,simulated:false,clock_offset:0},now:at,closeBlocked:true,recovery:null,dev:false,fresh:false,revision:revision++});
   Object.assign(window,{isTauri:true,__presentationReminder:(text:string)=>{state.active!.reminder=text;const id=listeners.get("jeqqi-salah-view")!;callbacks.get(id)?.({event:"jeqqi-salah-view",id,payload:view()});},__TAURI_INTERNALS__:{metadata:{currentWindow:{label:location.pathname==="/salah.html"?"salah-screen-0":"main"},currentWebview:{label:location.pathname==="/salah.html"?"salah-screen-0":"main"}},transformCallback:(callback:(value:unknown)=>void)=>{callbacks.set(++next,callback);return next;},unregisterCallback:(id:number)=>callbacks.delete(id),invoke:async(command:string,args?:{event:string;handler:number})=>{
    if(command==="salah_guard_get"||command==="salah_guard_begin")return view();
    if(command==="plugin:event|listen"){listeners.set(args!.event,args!.handler);return args!.handler;}
    if(command==="plugin:event|unlisten")return null;
    throw new Error(`Unexpected presentation IPC: ${command}`);
   }}});
  },{state,captured,theme,at:T0+15*60000});
  const pages:Page[]=[];
  for(const route of ["/","/salah.html","/salah.html"]){const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));await page.clock.setFixedTime(new Date(T0+15*60000));await page.goto(`http://127.0.0.1:1434${route}`);await page.locator(".salah-panel button").waitFor();pages.push(page);}
  const shots=await Promise.all(pages.map(geometry));
  for(const shot of shots){
   assert.equal(shot.background,shots[0].background);assert.equal(shot.panel,shots[0].panel);assert.equal(shot.text,shots[0].text);assert.equal(shot.button,shots[0].button);
   assert(contrast(hex(shot.panel),hex(shot.text))>=4.5);assert(contrast(hex(shot.button),hex(shot.buttonText))>=4.5);
   assert.deepEqual(shot.clipped,[]);assert(!shot.overlayScroll&&!shot.outerScroll);assert.equal(shot.quote,SALAH_REMINDERS[0]);assert.equal(shot.kind,"quran");assert.equal(shot.reference," — Qur'an 20:14");assert(shot.pseudo.every(value=>value==="none"));
  }
  const active=effectiveTheme(theme.personal);
  assert.equal(hex(shots[0].background),active.enabled?active.colors.background:theme.appearance==="light"||theme.appearance==="system"&&scheme==="light"?"#f9fafb":"#111827");
  active.enabled&&assert.equal(hex(shots[0].panel),active.colors.panel);active.enabled&&assert.equal(hex(shots[0].button),active.colors.accent);
  for(const page of pages.slice(0,2)){await page.reload();await page.locator(".salah-panel button").waitFor();assert.equal((await geometry(page)).panel,shots[0].panel);}
  assert.equal(await pages[0].evaluate(()=>JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).appearance),theme.appearance);
  assert.equal(await pages[0].evaluate(()=>JSON.parse(localStorage.getItem("jeqqi.salah")!).active.minimumUntil),state.active!.minimumUntil);
  const button=pages[2].getByRole("button",{name:"I've prayed",exact:true});await button.focus();assert.notEqual(await button.evaluate(element=>getComputedStyle(element).outlineStyle),"none");await button.hover();
  await button.evaluate(element=>{(element as HTMLButtonElement).disabled=true;});const disabled=await geometry(pages[2]);assert(contrast(hex(disabled.button),hex(disabled.buttonText))>=4.5);await button.evaluate(element=>{(element as HTMLButtonElement).disabled=false;});
  for(const size of [{width:1920,height:1030},{width:640,height:560},{width:480,height:400}]){
   await pages[2].setViewportSize(size);
   for(const kind of ["quran","custom"]){
    const longest=SALAH_MESSAGES.filter(message=>message.kind===kind).reduce((a,b)=>a.text.length>=b.text.length?a:b);
    const display=longest.kind==="quran"?longest.text+" — "+longest.reference:longest.text;
    await pages[2].evaluate(display=>(window as unknown as {__presentationReminder:(text:string)=>void}).__presentationReminder(display),display);
    await pages[2].locator(`blockquote[data-reminder-id="${longest.id}"]`).waitFor();
    const shot=await geometry(pages[2]);assert.deepEqual(shot.clipped,[],`${theme.name} ${size.width} ${kind}`);assert(shot.panelBox.y>=0&&shot.panelBox.bottom<=size.height);assert(!shot.overlayScroll&&!shot.outerScroll);
   }
  }
  measurements.push({name:theme.name,...shots[0]});await pages[0].waitForFunction(()=>getComputedStyle(document.querySelector(".salah-overlay")!).opacity==="1");await pages[0].screenshot({path:`${output}/${theme.name.replace(/[^\w-]/g,"-")}.png`});
  const saved=await pages[0].evaluate(()=>localStorage.getItem("jeqqi.salah"));
  await pages[0].evaluate(personal=>{localStorage.setItem("jeqqi.personalization.v1",JSON.stringify(personal));window.dispatchEvent(new Event("focus"));},selectPreset(defaults(),"Red + Black"));
  for(const page of pages)await page.waitForFunction(()=>getComputedStyle(document.querySelector(".salah-overlay")!).backgroundColor==="rgb(8, 8, 8)");
  assert.equal(await pages[0].evaluate(()=>localStorage.getItem("jeqqi.salah")),saved);
  pass(`${theme.name}: Main + two companion themes, contrast, reload, buttons, live storage and long text`);await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({built,checks,errors,measurements},null,2));
}finally{await browser.close();await ("close" in server?server.close():Promise.resolve());}
