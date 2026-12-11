import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer,preview} from 'vite';
import {chromium} from 'playwright-core';
import {installUiFixture,uiFixture} from '../quals/ui-browser-fixture.ts';
import {adaptiveDefaults,activity,daily} from '../src/frontend/utils/adaptive-types.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {dayTimeline} from '../src/frontend/utils/schedule-canvas.ts';
import {wallTimes} from '../src/frontend/utils/adaptive-time.ts';
import {calendarPreferences} from '../src/frontend/utils/islamic-calendar.ts';
import {T0} from '../quals/fixtures.ts';
const built=process.argv.includes('--built'),port=1497,out=`src-tauri/target/v0.1.15-preparation/dst-${built?'built':'source'}`;
await mkdir(out,{recursive:true});
const server=built?await preview({configFile:'vite.config.mts',preview:{host:'127.0.0.1',port,strictPort:true}}):await createServer({configFile:'vite.config.mts',server:{host:'127.0.0.1',port,strictPort:true}});await ('listen'in server?server.listen():Promise.resolve());
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']}),results:unknown[]=[],errors:string[]=[];
try {
 for(const date of ['2026-11-01','2027-03-14'])for(const width of [1382,1000,390]){
  const fixture=uiFixture('tracking_paused'),s=adaptiveDefaults(),prayer=fixture.salah.settings,axis=dayTimeline(date,prayer.timezone);
  s.preferences.sleep.enabled=false;s.preferences.sleep.tahajjud=false;s.preferences.routines.forEach(a=>a.enabled=false);
  s.preferences.activities=[{...activity('gym','Gym','exercise'),mode:'fixed',time:'01:30',duration:date.endsWith('11-01')?15:120,minimum:15,maximum:180,recurrence:{...daily(),weekdays:[],dates:[date]}}];
  s.events=planSchedule(s.preferences,prayer,calendarPreferences(),date,1,[],T0).events;
  const context=await browser.newContext({viewport:{width,height:850},timezoneId:'America/New_York'});await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await context.addInitScript(installUiFixture,fixture);await context.addInitScript(raw=>localStorage.setItem('jeqqi.adaptive.v1',raw),JSON.stringify(s));
  const page=await context.newPage();page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));await page.goto(`http://127.0.0.1:${port}/`);await page.getByRole('button',{name:'View Schedule',exact:true}).click();await page.getByLabel('Schedule date',{exact:true}).fill(date);await page.getByRole('button',{name:'Day',exact:true}).click();
  const raw=()=>page.evaluate(()=>localStorage.getItem('jeqqi.adaptive.v1')),before=await raw(),block=page.locator('.schedule-block[data-activity-id="gym"]').first();
  const geometry=await block.evaluate(e=>({top:parseFloat((e as HTMLElement).style.top),height:parseFloat((e as HTMLElement).style.height)}));assert.equal(geometry.top,90*1.25);assert.equal(geometry.height,s.preferences.activities[0].duration*1.25);
  assert.equal(await page.locator(`[data-calendar-date="${date}"]`).evaluate(e=>parseFloat((e as HTMLElement).style.height)),axis.minutes*1.25);
  const labels=await page.locator('.schedule-zone-tick').allTextContents();assert(labels.includes('1:00 AM EDT')||date.endsWith('03-14'));assert(date.endsWith('11-01')?labels.includes('1:00 AM EST'):!labels.some(t=>t.startsWith('2:00 AM')));
  await block.scrollIntoViewIfNeeded();const face=block.locator('.schedule-block-face');await face.evaluate(e=>e.scrollIntoView({block:'center'}));const rect=(await face.boundingBox())!,x=rect.x+rect.width/2,y=rect.y+Math.min(rect.height/3,30);const hit=await page.evaluate(({x,y})=>({hit:Boolean(document.elementFromPoint(x,y)?.closest('.schedule-block-face')),element:document.elementFromPoint(x,y)?.outerHTML.slice(0,300)}),{x,y});assert(hit.hit,JSON.stringify({date,width,rect,hit}));
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+75,{steps:10});await page.mouse.up();const review=page.getByRole('dialog',{name:'Review schedule changes',exact:true});await review.waitFor();
  const expected=wallTimes(date,date.endsWith('11-01')?'01:30':'03:30',prayer.timezone).at(-1)!;assert.equal(Number(await page.locator('.schedule-block[data-activity-id="gym"][data-phase="proposed"]').getAttribute('data-start')),expected);assert.equal(await raw(),before);await review.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await raw(),before);
  await page.locator('.schedule-calendar-scroll').evaluate(e=>e.scrollTop=70);await page.getByRole('button',{name:`Add activity ${date} at ${date.endsWith('11-01')?'1:00 AM EST':'5:00 AM EDT'}`,exact:true}).click({position:{x:80,y:2}});const editor=page.getByRole('dialog',{name:'Edit scheduled activity',exact:true});await editor.waitFor();await editor.getByText('Advanced',{exact:true}).click();
  date.endsWith('11-01')&&assert.equal(await editor.getByLabel(/^Repeated clock time/).inputValue(),'later');await page.keyboard.press('Escape');assert.equal(await raw(),before);
  await page.getByRole('button',{name:'Week',exact:true}).click();assert(await page.locator('.schedule-zone-tick').count()>0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight),false);
  await page.screenshot({path:`${out}/${date}-${width}.png`});results.push({date,width,dayMinutes:axis.minutes,geometry,drag:true,cancelExact:true,repeatedCreation:true,week:true});await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();await writeFile(`${out}/results.json`,JSON.stringify({results,errors},null,2));}
console.log(`PASS ${results.length} DST pointer and geometry cases`);
