import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright-core";
const session=JSON.parse(await readFile("src-tauri/target/current-toast-native.json","utf8"));
assert(/^toast-native-\d+$/.test(session.label)&&session.profile.includes("qualification-profiles"));
const browser=await chromium.connectOverCDP(`http://127.0.0.1:${session.port}`),page=browser.contexts()[0].pages().find(p=>p.url()==="http://tauri.localhost/")!;
assert(page);
await page.evaluate(()=>{
 const app=window as any;app.__taskPointerTrace=[];
 for(const type of ["pointerdown","pointerup","dragstart","dragover","drop","dragend"]){
  document.addEventListener(type,event=>{
   const pointer=event as DragEvent,target=event.target as HTMLElement;
   app.__taskPointerTrace.push({type,x:pointer.clientX,y:pointer.clientY,target:target.tagName,label:target.getAttribute("aria-label"),title:target.closest(".task-row")?.querySelector(".task-title")?.textContent,types:Array.from(pointer.dataTransfer?.types??[])});
  },{capture:true});
 }
});
console.log("Native synthetic task pointer tracing ready; no UI input was injected.");process.exit(0);
