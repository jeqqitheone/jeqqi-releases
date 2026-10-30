import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {readFile} from "node:fs/promises";
import {defaults,selectPreset} from "../src/frontend/utils/personalization.ts";
const session=JSON.parse(await readFile("src-tauri/target/calendar-native/current.json","utf8"));
const browser=await chromium.connectOverCDP(`http://127.0.0.1:${session.port}`),page=browser.contexts()[0].pages().find(p=>p.url().startsWith("http://tauri.localhost"))!;
assert(session.label.startsWith("calendar-native-")&&session.output.includes("target\\calendar-native\\"));
const fixture=selectPreset(defaults(),"Purple Night");
await page.evaluate(({fixture})=>{
 const store=JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!);
 if(store.tasks.length!==0)throw new Error("Disposable empty profile required");
 localStorage.setItem("jeqqi.personalization.v1",JSON.stringify(fixture));
 localStorage.setItem("jeqqi.calendar.v1",JSON.stringify({version:1,notes:Array.from({length:12},(_,i)=>({id:`native-note-${i}`,date:`2026-10-${String(22+i%9).padStart(2,"0")}`,text:`Synthetic native reminder ${i+1}: calendar accessibility and scrolling fixture. No owner records are used.`}))}));
}, {fixture});
await page.reload();await page.locator(".calendar-expand").waitFor();console.log("Disposable native calendar fixtures ready; no Work session started.");await browser.close();
