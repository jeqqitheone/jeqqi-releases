import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "playwright-core";
import {createServer} from "vite";
import {resolve} from "node:path";
import {salahDefaults} from "../src/frontend/utils/salah.ts";
import {prayerDay,prayerDate} from "../src/frontend/utils/prayer-times.ts";
import {defaults,PRESETS,selectPreset} from "../src/frontend/utils/personalization.ts";

delete process.env.JEQQI_DEV_WALLET;
const output="src-tauri/target/prayer-alerts-rendered",checks:string[]=[],errors:string[]=[],audioMeasurements:unknown[]=[];
await mkdir(output,{recursive:true});
const deps=`/@fs/${resolve("node_modules/.vite/deps").replaceAll("\\","/")}`;
const html=`<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root"></div><script type="module">
import React from '${deps}/react.js';
import client from '${deps}/react-dom_client.js';
import {PrayerAlertProvider} from '/components/PrayerAlerts.tsx';
import {PrayerSettings} from '/components/PrayerSettings.tsx';
client.createRoot(document.getElementById('root')).render(React.createElement(PrayerAlertProvider,null,React.createElement(PrayerSettings)));
</script></body></html>`;
const server=await createServer({configFile:"vite.config.mts",server:{host:"127.0.0.1",port:1441,strictPort:true},plugins:[{name:"prayer-alert-qual-page",configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url!=="/__qual/prayer-alerts")return next();res.setHeader("Content-Type","text/html");res.end(html);});}}]});
await server.listen();
const browser=await chromium.launch({channel:"msedge",headless:true,args:["--autoplay-policy=no-user-gesture-required"]});
const flags=[false,true].flatMap(lock=>[false,true].flatMap(audio=>[false,true].flatMap(notice=>[false,true].map(header=>({lock,audio,notice,header})))));
try{
 for(const f of flags){
  const context=await browser.newContext({viewport:{width:1000,height:760},timezoneId:"America/New_York"});
  await context.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort());
  const state=salahDefaults();state.settings={...state.settings,enabled:f.lock,notificationsEnabled:f.notice,adhanEnabled:f.audio,showTimes:f.header,adhanVolume:37};
  const prayer=prayerDay(state.settings,prayerDate(state.settings,Date.parse("2026-10-29T14:00:00Z")))[1];state.configuredAt=prayer.at-1000;
  await context.addInitScript(({state})=>{
   localStorage.setItem("jeqqi.salah",JSON.stringify(state));
   const callbacks=new Map<number,Function>(),listeners=new Map<string,number[]>();let next=0;
   const q=window as any;q.isTauri=true;q.__qual={calls:[],clips:[],emit:(name:string)=>listeners.get(name)?.forEach(id=>callbacks.get(id)?.({payload:Date.now()}))};
   q.__TAURI_INTERNALS__={metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},transformCallback:(cb:Function)=>{callbacks.set(++next,cb);return next;},unregisterCallback:(id:number)=>callbacks.delete(id),invoke:async(command:string,args:any={})=>{
    q.__qual.calls.push({command,args});
    switch(command){case "prayer_notification_status":return {enabled:true,setting:"enabled",shell:5,appId:"com.jeqqi.desktop",productName:"J.E.Q.Q.I.",executable:"C:/fixture/jeqqi.exe",historyCount:0,historyMatches:0,historyError:null};case "plugin:notification|is_permission_granted":return true;case "plugin:notification|notify":return;case "plugin:event|listen":listeners.set(args.event,[...listeners.get(args.event)??[],args.handler]);return args.handler;case "plugin:event|unlisten":return;default:throw Error(`Unexpected qual IPC ${command}`);}
   }};
   const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){q.__qual.clips.push(this);return play.call(this);};
  },{state});
  const page=await context.newPage();page.on("pageerror",e=>{errors.push(e.message);console.error(e.message);});await page.clock.install({time:new Date(prayer.at-1000)});
  await page.goto("http://127.0.0.1:1441/__qual/prayer-alerts");await page.getByRole("button",{name:"Test Salah Notification",exact:true}).waitFor();
  for(const label of ["Prayer-time notifications","Play Adhan","Enforce Salah pause","Show Salah times in header"])assert.equal(await page.getByRole("checkbox",{name:label,exact:true}).count(),1);
  await page.clock.runFor(2000);
  await page.waitForFunction(({audio,notice})=>{const q=(window as any).__qual;return q.clips.length===+audio&&q.calls.filter((c:any)=>c.command==="plugin:notification|notify").length===+notice;},f);
  const info=await page.evaluate(()=>{const q=(window as any).__qual;return {audio:q.clips.map((a:HTMLAudioElement)=>({src:a.currentSrc||a.src,volume:a.volume,loop:a.loop})),toasts:q.calls.filter((c:any)=>c.command==="plugin:notification|notify"),stored:localStorage.getItem("jeqqi.salah"),claims:JSON.parse(localStorage.getItem("jeqqi.prayer-alerts.v1")??"null")};});
  assert.equal(info.stored,JSON.stringify(state));assert.equal(await page.locator(".salah-overlay,.dev-layout").count(),0);
  for(const toast of info.toasts){assert.equal(toast.args.options.title,"Dhuhr — It is time for Salah");assert.match(toast.args.options.body,/\nQur'an \d+:\d+$/);assert(!/excerpt|Sahih International/i.test(toast.args.options.body));assert(!("sound" in toast.args.options));}
  if(f.audio){await page.waitForFunction(()=>{const a=(window as any).__qual.clips[0];return a.readyState>=2&&!a.paused&&a.duration>0;});const a=await page.evaluate(()=>{const a=(window as any).__qual.clips[0];return {duration:a.duration,readyState:a.readyState,volume:a.volume,loop:a.loop,src:a.currentSrc};});assert.equal(a.volume,.37);assert.equal(a.loop,false);audioMeasurements.push(a);}
  await page.evaluate(()=>(window as any).__qual.emit("jeqqi-prayer-clock"));await page.clock.runFor(1000);
  assert.equal(await page.evaluate(()=>(window as any).__qual.clips.length),+f.audio);
  assert.equal(await page.evaluate(()=>(window as any).__qual.calls.filter((c:any)=>c.command==="plugin:notification|notify").length),+f.notice);
  await page.getByRole("checkbox",{name:"Test without audio"}).check();await page.getByRole("button",{name:"Test Salah Notification",exact:true}).click();await page.getByRole("status").filter({hasText:"Notification request accepted"}).waitFor();
  assert.equal(await page.evaluate(()=>(window as any).__qual.calls.filter((c:any)=>c.command==="plugin:notification|notify").length),+f.notice+1);
  const label=`Browser real media engine / mocked native IPC: ${JSON.stringify(f)}`;checks.push(label);console.log(`PASS ${label}`);await context.close();
 }
 assert.deepEqual(errors,[]);
 await writeFile(`${output}/results.json`,JSON.stringify({checks,errors,audioMeasurements,nativeWindowsToastVerified:false,nativeSpeakerOutputVerified:false},null,2));
 console.log(JSON.stringify({checks:checks.length,errors,audioMeasurements:audioMeasurements.length}));
}finally{await browser.close();await server.close();}
