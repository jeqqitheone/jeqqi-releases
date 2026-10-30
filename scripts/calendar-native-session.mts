import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdir,writeFile,access} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright-core";
import {createServer} from "node:net";
const portProbe=createServer();await new Promise<void>(done=>portProbe.listen(0,"127.0.0.1",done));
const port=(portProbe.address() as {port:number}).port;await new Promise<void>((done,reject)=>portProbe.close(error=>error?reject(error):done()));
const executable=resolve(process.argv[2]),label=process.argv[3]??`calendar-native-${Date.now()}`,output=resolve("src-tauri/target/calendar-native",label);
assert(/^calendar-native-\d+$/.test(label));
assert(executable.startsWith(resolve("src-tauri/target/isolated-dev/release")));
await mkdir(output,{recursive:true});
const child=spawn(executable,["--jeqqi-qual-profile",label],{env:{...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:`--remote-debugging-port=${port}`},stdio:"ignore"});
await writeFile("src-tauri/target/calendar-native/current.json",JSON.stringify({pid:child.pid,executable,label,output,port}));
const pause=(ms:number)=>new Promise(done=>setTimeout(done,ms));
let ready=false;
for(let i=0;i<100&&!ready;i++){assert.equal(child.exitCode,null);ready=await fetch(`http://127.0.0.1:${port}/json/version`).then(r=>r.ok,()=>false);await pause(200);}
assert(ready);
const browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`),context=browser.contexts()[0],page=context.pages()[0]??await context.waitForEvent("page");
await page.waitForURL("http://tauri.localhost/**");await page.waitForFunction(()=>document.querySelector('.calendar-expand'));
const identity=await page.evaluate(async()=>{const t=window as any;const dev=await t.__TAURI__.core.invoke("cold_turkey_dev_control",{enabled:null});const guard=await t.__TAURI__.core.invoke("salah_guard_get");return {dev,guard,store:JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!)};});
assert(identity.dev.dev&&!identity.dev.realEnabled&&identity.guard.dev&&identity.guard.record===null&&identity.store.tasks.length===0);
console.log(`READY ${output}`);
await writeFile(`${output}/ready.json`,JSON.stringify(identity,null,2));
for(let i=0;i<10800&&child.exitCode===null;i++){const stop=await access(`${output}/stop`).then(()=>true,()=>false);if(stop)break;await pause(1000);}
await browser.close();
