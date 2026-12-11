import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer,preview} from 'vite';
import {chromium} from 'playwright-core';
import {installUiFixture,uiFixture} from '../quals/ui-browser-fixture.ts';
import {T0} from '../quals/fixtures.ts';
import {adaptiveDefaults,activity,MINUTE} from '../src/frontend/utils/adaptive-types.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {activityRecord} from '../src/frontend/utils/adaptive-actions.ts';
import {calendarPreferences} from '../src/frontend/utils/islamic-calendar.ts';

const built=process.argv.includes('--built'),out=`src-tauri/target/adaptive-runtime-rendered/${built?'built':'source'}`;
await mkdir(out,{recursive:true});
const server=built?await preview({configFile:'vite.config.mts',preview:{host:'127.0.0.1',port:1480,strictPort:true}}):await createServer({configFile:'vite.config.mts',server:{host:'127.0.0.1',port:1480,strictPort:true}});await ('listen' in server?server.listen():Promise.resolve());
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
const errors:string[]=[],results:unknown[]=[];
try {
 for(const pauseOnStart of [false,true]){
  const data=uiFixture('working'),s=adaptiveDefaults();s.preferences.enabled=true;s.preferences.sleep.enabled=false;s.preferences.sleep.tahajjud=false;s.preferences.routines.forEach(a=>a.enabled=false);s.preferences.hybrid.pauseOnStart=pauseOnStart;
  s.preferences.activities=[{...activity('runtime-qual','Synthetic personal routine'),mode:'fixed',time:'10:00',duration:30,notifications:false,enforcement:'persistent'}];
  s.events=planSchedule(s.preferences,data.salah.settings,calendarPreferences(),'2026-10-01',14,[],0).events;s.lastTick=T0-1000;
  const id='2026-10-01:runtime-qual';s.records[id]={...activityRecord(),notified:['start']};
  const context=await browser.newContext({viewport:{width:1382,height:726},timezoneId:'America/New_York'});
  await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await context.addInitScript(installUiFixture,data);
  await context.addInitScript(value=>{if(localStorage.getItem('jeqqi.adaptive.v1')===null)localStorage.setItem('jeqqi.adaptive.v1',JSON.stringify(value));},s);
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));await page.goto('http://127.0.0.1:1480/');await page.locator('.timer-value').waitFor();
  const prompt=page.getByRole('region',{name:'Scheduled personal activity'});await prompt.waitFor();
  const snapshot=()=>page.evaluate(()=>({timer:JSON.parse(localStorage.getItem('jeqqi.timerState')!),store:JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!),adaptive:JSON.parse(localStorage.getItem('jeqqi.adaptive.v1')!)}));
  const initial=await snapshot();assert.equal(initial.timer.mode,'working');const start=prompt.getByRole('button',{name:'Pause tracking and start',exact:true});
  if(!pauseOnStart){assert.equal(await start.isDisabled(),true);await page.reload();await prompt.waitFor();assert.deepEqual((await snapshot()).timer,initial.timer);results.push({pauseOnStart,automaticPause:false,accountingPreserved:true});await context.close();continue;}
  await start.click();await prompt.getByText('User-reported activity in progress. Tracking is not resumed automatically.',{exact:true}).waitFor();
  const paused=await snapshot();assert.equal(paused.timer.mode,'tracking_paused');assert.equal(paused.timer.sessionId,initial.timer.sessionId);assert.equal(paused.timer.totalWorkTime,17);assert(Math.abs(paused.timer.savedBreakMinutes-(25+2/3))<1e-8);assert.equal(paused.adaptive.records[id].state,'active');
  assert.equal(paused.store.tasks[0].actualFocusMinutes,9);assert.equal(paused.store.tasks[0].status,initial.store.tasks[0].status);
  await page.clock.setFixedTime(new Date(T0+10*MINUTE));await page.reload();await prompt.getByRole('button',{name:'Report finished',exact:true}).waitFor();
  const restarted=await snapshot();assert.deepEqual(restarted.timer,paused.timer,'Paused timer survives reload without further Work, Break or wallet changes');
  const accountingFields=['tasks','segments','economy','manualEntries','manualWalletCleared','checkInDates','sessionCorrections','sessionHistory','walletReset','timerEvents'];
  for(const field of accountingFields)assert.deepEqual(restarted.store[field],paused.store[field],`${field} is unchanged while the personal activity is running`);
  await prompt.getByRole('button',{name:'Report finished',exact:true}).click();await prompt.waitFor({state:'hidden'});const finished=await snapshot();assert.equal(finished.adaptive.records[id].state,'done');assert.equal(finished.timer.mode,'tracking_paused');assert.deepEqual(finished.timer,paused.timer);for(const field of accountingFields)assert.deepEqual(finished.store[field],paused.store[field],`${field} is unchanged after reporting the personal activity finished`);
  const calls=await page.evaluate(()=>(window as any).__qualCalls as Array<{command:string}>);assert(calls.every(c=>!['cold_turkey_request','salah_guard_begin','cloud_backups','plugin:notification|notify'].includes(c.command)));
  await page.screenshot({path:`${out}/after-explicit-personal-activity.png`});results.push({pauseOnStart,durableTrackingPause:true,settledExistingWorkMinutes:2,extraPersonalWorkMinutes:0,restartPreserved:true,automaticResume:false,realIpc:false});await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(`${out}/results.json`,JSON.stringify({headless:true,syntheticOnly:true,results,errors},null,2));console.log(`${results.length} explicit personal-activity workflows passed without duplicate Work or wallet credit.`);
}finally{await browser.close();await server.close();}
