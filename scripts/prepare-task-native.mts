import assert from "node:assert/strict";
import {readFile,writeFile} from "node:fs/promises";
import {chromium} from "playwright-core";
import {productivity,timer,T0} from "../quals/fixtures.ts";
import {validateProductivity} from "../src/frontend/utils/accounting-validation.ts";
import {browserDefaults} from "../src/frontend/utils/task-browser.ts";
import {localDateKey} from "../src/frontend/utils/calendar.ts";

const session=JSON.parse(await readFile("src-tauri/target/current-toast-native.json","utf8"));assert(/^toast-native-\d+$/.test(session.label));assert(session.profile.includes("qualification-profiles"));
const browser=await chromium.connectOverCDP(`http://127.0.0.1:${session.port}`),page=browser.contexts()[0].pages().find(p=>p.url().startsWith("http://tauri.localhost"))!;
const before=await page.evaluate(()=>({store:JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!),timer:JSON.parse(localStorage.getItem("jeqqi.timerState")??"null")}));assert.equal(before.store.tasks.length,0);assert(!["working","breaking"].includes(before.timer?.mode));
const store=productivity(),today=localDateKey(new Date());store.activeTaskId="task-a";store.tasks=["Alpha","Bravo","Charlie"].map((name,i)=>({...store.tasks[0],id:`task-${String.fromCharCode(97+i)}`,title:`Synthetic ${name}`,createdAt:new Date(T0+i).toISOString(),dueDate:today,dueTime:["18:00","20:00","22:00"][i],expectedEffort:([10,5,1] as const)[i],manualOrder:2-i}));validateProductivity(store);
const preferences={...browserDefaults(),sort:["due-soon","effort-high"]};
await writeFile(`${session.output}/task-fixture-before.json`,JSON.stringify(before,null,2));
await page.evaluate(({store,preferences,state})=>{localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify(store));localStorage.setItem("jeqqi.timerState",JSON.stringify(state));localStorage.setItem("jeqqi.taskBrowser",JSON.stringify(preferences));},{store,preferences,state:timer()});
await page.reload();await page.locator(".task-row").first().waitFor();
const evidence=await page.locator(".task-row").evaluateAll(rows=>rows.map(row=>({title:row.querySelector(".task-title")?.textContent,controls:Array.from(row.querySelectorAll<HTMLButtonElement>(".order-controls button")).map(button=>({label:button.getAttribute("aria-label"),disabled:button.disabled,draggable:button.draggable,cursor:getComputedStyle(button).cursor}))})));
await writeFile(`${session.output}/task-native-initial.json`,JSON.stringify({preferences,evidence},null,2));console.log(JSON.stringify(evidence));
// Only the diagnostic client exits; the separately launched application remains under native UI control.
process.exit(0);
