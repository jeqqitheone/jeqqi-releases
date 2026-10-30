import assert from "node:assert/strict";
import {readFile,writeFile} from "node:fs/promises";
import {chromium} from "playwright-core";

const session=JSON.parse(await readFile("src-tauri/target/current-toast-native.json","utf8"));
assert(/^toast-native-\d+$/.test(session.label)&&session.profile.includes("qualification-profiles"));
const label=process.argv[2]??"inspection";assert(/^[a-z0-9-]+$/.test(label));
const browser=await chromium.connectOverCDP(`http://127.0.0.1:${session.port}`),page=browser.contexts()[0].pages().find(p=>p.url().startsWith("http://tauri.localhost"))!;
const state=await page.evaluate(async()=>{
 const app=window as any;
 return {url:location.href,store:JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!),timer:JSON.parse(localStorage.getItem("jeqqi.timerState")??"null"),preferences:JSON.parse(localStorage.getItem("jeqqi.taskBrowser")??"null"),salah:JSON.parse(localStorage.getItem("jeqqi.salah")??"null"),diagnostics:JSON.parse(localStorage.getItem("jeqqi.prayer-notification-diagnostics.v1")??"null"),status:await app.__TAURI__.core.invoke("prayer_notification_status",{probe:null}),guard:await app.__TAURI__.core.invoke("salah_guard_get"),dev:await app.__TAURI__.core.invoke("cold_turkey_dev_control",{enabled:null}),geometry:{width:innerWidth,height:innerHeight,outerScroll:document.documentElement.scrollHeight>innerHeight+1},tasks:Array.from(document.querySelectorAll(".task-row .task-title")).map(e=>e.textContent),pointerTrace:app.__taskPointerTrace??null};
});
assert(state.dev.dev&&!state.dev.realEnabled&&state.store.tasks.length===3&&state.store.tasks.every((t:any)=>t.title.startsWith("Synthetic ")));
await writeFile(`${session.output}/${label}.json`,JSON.stringify(state,null,2));
console.log(JSON.stringify({label,url:state.url,mode:state.timer?.mode,preferences:state.preferences,tasks:state.tasks,status:state.status,diagnostics:state.diagnostics,geometry:state.geometry}));
process.exit(0);
