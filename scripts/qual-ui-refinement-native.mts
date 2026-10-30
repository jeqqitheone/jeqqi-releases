import assert from "node:assert/strict";
import {readFile,writeFile} from "node:fs/promises";
import {chromium} from "playwright-core";
import {productivity,timer} from "../quals/fixtures.ts";
import {salahDefaults} from "../src/frontend/utils/salah.ts";

const phase=(await readFile('src-tauri/target/current-ui-refinement.txt','utf8')).trim(),session=JSON.parse(await readFile(`${phase}/native-session.json`,'utf8'));
assert(/^refinement-native-\d+$/.test(session.label)&&session.profile.includes('qualification-profiles'));
const mode=process.argv[2];assert(['seed','windowed','maximized'].includes(mode));
const browser=await chromium.connectOverCDP(`http://127.0.0.1:${session.port}`),page=browser.contexts()[0].pages().find(p=>p.url().startsWith('http://tauri.localhost'))!;
if(mode==='seed'){
 const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!));assert.equal(before.tasks.length,0);
 const store=productivity();store.tasks[0].title='Synthetic UI refinement task';
 const state=timer({mode:'tracking_paused',trackingPausedAt:Date.now(),savedBreakMinutes:-30}),salah=salahDefaults();salah.settings.enabled=false;salah.settings.showTimes=true;salah.settings.notificationsEnabled=false;salah.settings.adhanEnabled=false;
 await page.evaluate(({store,state,salah})=>{for(const [key,value] of Object.entries({thirdtimer_productivity_v1:store,'jeqqi.timerState':state,'jeqqi.salah':salah}))localStorage.setItem(key,JSON.stringify(value));},{store,state,salah});await page.reload();await page.locator('.active-task-panel').waitFor();
}else{
 const rows=[];
 for(const showTimes of [true,false]){
  await page.evaluate(showTimes=>{const key='jeqqi.salah',s=JSON.parse(localStorage.getItem(key)!);s.settings.showTimes=showTimes;localStorage.setItem(key,JSON.stringify(s));window.dispatchEvent(new Event('jeqqi-salah'));},showTimes);
  await page.waitForTimeout(400);
  const result=await page.evaluate(async()=>{const app=window as any,a=document.querySelector('.active-task-panel')!.getBoundingClientRect(),n=document.querySelector('.productivity-nav button')!.getBoundingClientRect();return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,font:getComputedStyle(document.documentElement).fontSize,activeTop:a.y,tabTop:n.y,offset:n.y-a.y,outerScroll:document.documentElement.scrollHeight>innerHeight+1,timer:JSON.parse(localStorage.getItem('jeqqi.timerState')!),tasks:JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!).tasks,guard:await app.__TAURI__.core.invoke('salah_guard_get')};});
  assert(result.tasks.every((t:{title:string})=>t.title.startsWith('Synthetic ')));assert.equal(result.timer.mode,'tracking_paused');assert.equal(result.timer.totalWorkTime,0);assert.equal(result.timer.savedBreakMinutes,-30);assert.equal(result.guard.record,null);
  result.width>=960&&result.height>=700&&assert(Math.abs(result.offset)<1);assert(!result.outerScroll);rows.push({showTimes,...result});
 }
 await writeFile(`${phase}/native-${mode}.json`,JSON.stringify(rows,null,2));console.log(JSON.stringify({mode,rows:rows.map(({tasks,timer,guard,...rest})=>rest)}));
}
// Leave the native app open for the Computer Use observation.
process.exit(0);
