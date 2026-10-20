import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createWriteStream,existsSync} from "node:fs";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium,type Page} from "playwright-core";
import type {NativeSalahView} from "../src/frontend/utils/salah-native.ts";

declare global {interface Window {__TAURI__:{core:{invoke<T>(command:string,args?:Record<string,unknown>):Promise<T>}};__qualAudioPlays:number}}
const executable=resolve("src-tauri/target/isolated-dev/release/jeqqi-dev-salah-theme-reminders.exe");
assert(executable.startsWith(resolve("src-tauri/target/isolated-dev"))&&existsSync(executable));
const label=`native-salah-${Date.now()}`,profile=resolve("src-tauri/target/qualification-profiles",label),output=resolve("src-tauri/target/native-salah-qualification",label),port=9226;
assert(!existsSync(profile));await mkdir(output,{recursive:true});
const stdout=createWriteStream(`${output}/stdout.log`),stderr=createWriteStream(`${output}/stderr.log`);
const processChild=spawn(executable,["--jeqqi-qual-profile",label],{env:{...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:`--remote-debugging-port=${port}`},stdio:["ignore","pipe","pipe"]});
processChild.stdout!.pipe(stdout);processChild.stderr!.pipe(stderr);
await writeFile("src-tauri/target/native-salah-qualification/current.json",JSON.stringify({pid:processChild.pid,executable,profile,output,port}));
const pause=(ms:number)=>new Promise(done=>setTimeout(done,ms));
const checks:string[]=[],errors:string[]=[];let main:Page|undefined;
let browser:Awaited<ReturnType<typeof chromium.connectOverCDP>>|undefined;
const invoke=<T>(page:Page,command:string,args:Record<string,unknown>={})=>page.evaluate(({command,args})=>Promise.race([window.__TAURI__.core.invoke<T>(command,args),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error(`Native qualification IPC timed out: ${command}`)),15000))]),{command,args});
const pass=(s:string)=>{checks.push(s);console.log(`PASS ${s}`);};
try{
 let connected=false;
 for(let i=0;i<120;i++){
  assert.equal(processChild.exitCode,null,"Qualification process must remain running");
  connected=await fetch(`http://127.0.0.1:${port}/json/version`).then(r=>r.ok,()=>false);
  if(connected)break;await pause(250);
 }
 assert(connected,"Disposable WebView2 debugger must become available");
 browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
 const context=browser.contexts()[0];
 context.on("page",page=>page.on("pageerror",error=>errors.push(error.message)));
 for(let i=0;i<80;i++){main=context.pages().find(p=>p.url().startsWith("http://tauri.localhost"));if(main)break;await pause(100);}
 assert(main);main.on("pageerror",error=>errors.push(error.message));
 main.on("console",message=>message.type()==="error"&&console.log(`WEBVIEW ${message.text()}`));
 await main.waitForFunction(()=>typeof window.__TAURI__?.core.invoke==="function");
 const control=await invoke<{dev:boolean;realEnabled:boolean}>(main,"cold_turkey_dev_control",{enabled:null});
 assert(control.dev&&!control.realEnabled,"Only the isolated Dev identity without real Cold Turkey permission may qualify");
 assert.equal((await invoke<{availability:string}>(main,"updater_info")).availability,"dev");
 const view=await invoke<NativeSalahView>(main,"salah_guard_get");assert(view.dev&&view.record===null);
 const saved=await main.evaluate(()=>JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!));assert.equal(saved.tasks.length,0,"A new disposable profile must contain no owner tasks");
 pass("Fresh workspace-only profile; Dev identity; updater disabled; real Cold Turkey disabled");
 const audio=()=>{window.__qualAudioPlays=0;HTMLMediaElement.prototype.play=function(){window.__qualAudioPlays++;return Promise.resolve();};};
 await context.addInitScript(audio);await main.evaluate(audio);
 await main.getByRole("link",{name:"Settings",exact:true}).click();await main.getByRole("button",{name:"Test Salah Mode",exact:true}).waitFor();
 await main.getByRole("button",{name:"Test Salah Mode",exact:true}).click();await main.getByLabel("Include Adhan",{exact:true}).check();
 const settingsControl=await invoke<{runtimeId:string}>(main,"cold_turkey_dev_control",{enabled:null});
 await main.waitForFunction(runtime=>JSON.parse(localStorage.getItem("jeqqi.schoolYoutube.v1")??"null")?.runtimeId===runtime,settingsControl.runtimeId);
 const storage=await main.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
 await main.evaluate(()=>{const api=window as unknown as {__TAURI_INTERNALS__:{invoke:(command:string,args:unknown)=>Promise<unknown>}};const original=api.__TAURI_INTERNALS__.invoke;api.__TAURI_INTERNALS__.invoke=(command,args)=>original(command,args).catch(error=>{console.error(command,String(error));throw error;});});
 const names=["Fajr","Dhuhr","Asr","Maghrib","Isha"];
 let monitorCount=0;
 if(process.argv.includes("--pause-before-sim")){
  await writeFile(`${output}/minimize-check-ready.json`,JSON.stringify({pid:processChild.pid}));console.log(`MINIMIZE_CHECK_READY ${output}`);
  for(let i=0;i<180&&!existsSync(`${output}/start-simulations.json`);i++)await pause(1000);
  assert(existsSync(`${output}/start-simulations.json`));
 }
 for(const [index,name] of names.entries()){
  await main.getByRole("button",{name:`Simulate ${name}`,exact:true}).evaluate(button=>(button as HTMLButtonElement).click());
  await main.locator(".salah-overlay").waitFor();
  let active=await invoke<NativeSalahView>(main,"salah_guard_get");assert.equal(active.record!.salah.active!.occurrence.name,name);
  const original=active.record!.salah,deadline=original.active!.minimumUntil;
  let expectedMonitors=0;
  for(let i=0;i<100;i++){
   const topology=(await readFile(`${output}/stderr.log`,"utf8")).split("\n").filter(line=>line.startsWith("SalahMonitorTopology:")&&line.includes("Screen {")).at(-1)??"";
   expectedMonitors=(topology.match(/Screen \{/g)??[]).length;
   if(expectedMonitors>0&&context.pages().filter(p=>p.url().endsWith("/salah.html")).length===expectedMonitors)break;
   await pause(100);
  }
  const companions=context.pages().filter(p=>p.url().endsWith("/salah.html"));assert(expectedMonitors>=1);assert.equal(companions.length,expectedMonitors);monitorCount=Math.max(monitorCount,companions.length);
  for(const [screen,page] of companions.entries()){await page.locator(".salah-overlay").waitFor();assert.equal(await page.locator("blockquote").textContent(),await main.locator("blockquote").textContent());assert.equal(await page.evaluate(()=>window.__qualAudioPlays),0);index===0&&await page.screenshot({path:`${output}/monitor-${screen}.png`});}
  assert.equal(await main.getByRole("button",{name:"I've prayed",exact:true}).count(),0);
  await assert.rejects(invoke(main,"salah_guard_request_ack"));
  for(const action of ["close","quit","tray-exit"]){
   await invoke(main,"salah_guard_dev",{action});await main.getByText("Salah Mode is active. Complete your Salah pause and select I've prayed to resume using J.E.Q.Q.I.",{exact:true}).waitFor();
   active=await invoke<NativeSalahView>(main,"salah_guard_get");assert.equal(active.record!.salah.active!.minimumUntil,deadline);assert.deepEqual(active.record!.salah,original);assert.equal(processChild.exitCode,null);
  }
  for(const page of companions){await invoke(page,"salah_guard_dev",{action:"close"});assert((await invoke<NativeSalahView>(page,"salah_guard_get")).record!.salah.active);}
  pass(`${name}: native window, application/tray-dispatch exit and companion closing rejected; minimum unchanged`);
  if(index===0&&process.argv.includes("--pause-for-native")){
   await writeFile(`${output}/physical-check-ready.json`,JSON.stringify({pid:processChild.pid,companionCount:companions.length,deadline}));console.log(`PHYSICAL_CHECK_READY ${output}`);
   for(let i=0;i<180&&!existsSync(`${output}/continue.json`);i++)await pause(1000);
   assert(existsSync(`${output}/continue.json`),"Physical native check must signal continuation");
  }
  await invoke(companions[0],"salah_guard_dev",{action:"minimum"});
  for(const page of companions)await page.getByRole("button",{name:"I've prayed",exact:true}).waitFor();
  await invoke(main,"salah_guard_dev",{action:"close"});assert((await invoke<NativeSalahView>(main,"salah_guard_get")).record!.salah.active,"Elapsed minimum alone cannot unlock");
  await writeFile(`${output}/before-ack-${name}.json`,JSON.stringify(await invoke<NativeSalahView>(main,"salah_guard_get")));
  await companions[0].getByRole("button",{name:"I've prayed",exact:true}).evaluate(button=>(button as HTMLButtonElement).click());await main.locator(".salah-overlay").waitFor({state:"detached"});
  for(let i=0;i<80&&context.pages().some(p=>p.url().endsWith("/salah.html"));i++)await pause(100);
  assert(!context.pages().some(p=>p.url().endsWith("/salah.html")),"All monitor overlays must be removed after one acknowledgment");
  const done=await invoke<NativeSalahView>(main,"salah_guard_get");assert.equal(done.record!.salah.active,null);assert.equal(done.record!.salah.history.length,index+1);
  assert.equal(await main.evaluate(()=>window.__qualAudioPlays),index+1,"Only the main simulation plays one fresh adhan per occurrence");
  assert.equal(await main.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage)))),storage,"Native simulations and close attempts must not change saved accounting, rewards, streaks or settings");
  pass(`${name}: synchronized minimum + one acknowledgment removes every overlay, records once and plays adhan once`);
 }
 await invoke(main,"salah_guard_dev",{action:"reset"});assert.equal((await invoke<NativeSalahView>(main,"salah_guard_get")).record,null);pass("Reset Dev Salah State remains usable and clears only the native simulation");
 assert.deepEqual(errors,[]);
 await invoke(main,"salah_guard_quit");
 for(let i=0;i<80&&processChild.exitCode===null;i++)await pause(100);
 assert.equal(processChild.exitCode,0,"Normal application exit must succeed after acknowledgment/reset");pass("Ordinary native exit restored, exit code 0");
 await writeFile(`${output}/results.json`,JSON.stringify({checks,monitorCount,errors,profile,output,executable,processExitCode:processChild.exitCode,
  hardwareScope:"Live available-monitor overlays; physical disconnect, resolution and primary-monitor changes require separate hardware checks; topology changes also qualified with pure native geometry fixtures"},null,2));
 console.log(JSON.stringify({passed:true,checks:checks.length,monitorCount,output}));
}finally{
 if(processChild.exitCode===null){
  await (main?invoke(main,"salah_guard_dev",{action:"reset"}).then(()=>invoke(main!,"salah_guard_quit")).catch(()=>processChild.kill()):Promise.resolve(processChild.kill()));
 }
 await browser?.close().catch(()=>{});stdout.end();stderr.end();
}
