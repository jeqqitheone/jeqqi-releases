import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createServer} from "node:net";
import {resolve} from "node:path";
import {chromium} from "playwright-core";

const prepared=JSON.parse(await readFile("src-tauri/target/current-toast-package.json","utf8"));
const verified=JSON.parse(await readFile(prepared.verification??resolve(prepared.output,"post-install-verification.json"),"utf8"));
assert.equal(verified.aumid,"com.jeqqi.desktop.dev");assert.equal(verified.status,"verified");assert.equal(createHash("sha256").update(await readFile(verified.installed)).digest("hex").toUpperCase(),verified.installedSha256);
const listener=createServer();await new Promise<void>(done=>listener.listen(0,"127.0.0.1",done));const port=(listener.address() as {port:number}).port;await new Promise<void>(done=>listener.close(()=>done()));
const label=`toast-native-${Date.now()}`,output=resolve("src-tauri/target",label);
await mkdir(output,{recursive:true});
const child=spawn(verified.installed,["--jeqqi-qual-profile",label],{env:{...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:`--remote-debugging-port=${port}`},stdio:["ignore","pipe","pipe"],windowsHide:false});
let logs="";child.stdout.on("data",b=>logs+=b);child.stderr.on("data",b=>logs+=b);
await writeFile("src-tauri/target/current-toast-native.json",JSON.stringify({pid:child.pid,executable:verified.installed,label,output,port,profile:resolve("src-tauri/target/qualification-profiles",label)},null,2));
const pause=(ms:number)=>new Promise(done=>setTimeout(done,ms));let ready=false;
for(let n=0;n<100&&!ready;n++){assert.equal(child.exitCode,null);ready=await fetch(`http://127.0.0.1:${port}/json/version`).then(r=>r.ok,()=>false);await pause(200);}
assert(ready);
const browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`),page=browser.contexts()[0].pages()[0];
await page.waitForURL("http://tauri.localhost/**");await page.waitForFunction(()=>document.querySelector(".brand-logo"));
const state=await page.evaluate(async()=>{const app=window as any;return {status:await app.__TAURI__.core.invoke("prayer_notification_status",{probe:null}),dev:await app.__TAURI__.core.invoke("cold_turkey_dev_control",{enabled:null}),guard:await app.__TAURI__.core.invoke("salah_guard_get"),store:JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!),timer:JSON.parse(localStorage.getItem("jeqqi.timerState")??"null")};});
assert(state.dev.dev&&!state.dev.realEnabled&&state.guard.dev&&state.guard.record===null&&state.store.tasks.length===0);
await writeFile(`${output}/ready.json`,JSON.stringify(state,null,2));console.log(JSON.stringify({ready:true,output,label,port,status:state.status}));
while(child.exitCode===null)await pause(1000);
await writeFile(`${output}/native.log`,logs);console.log(`Disposable native app exited: ${child.exitCode}`);await browser.close();
