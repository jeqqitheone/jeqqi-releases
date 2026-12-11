import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import {installUiFixture,uiFixture} from '../quals/ui-browser-fixture.ts';
import {PRESETS} from '../src/frontend/utils/personalization.ts';
import {T0} from '../quals/fixtures.ts';
import type {TimerState} from '../src/shared/types.ts';

const output='src-tauri/target/ui-overhaul/states';await mkdir(output,{recursive:true});
const server=await createServer({configFile:'vite.config.mts',server:{host:'127.0.0.1',port:1463,strictPort:true}});await server.listen();
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
const results:unknown[]=[],errors:string[]=[];
const modes=['idle','working','breaking','paused','tracking_paused','off_duty'] as TimerState['mode'][];
const cases=[...modes.flatMap(mode=>[{width:1382,height:726},{width:1000,height:760},{width:390,height:844}].map(size=>({mode,size,theme:'Purple Night',showTimes:true}))),...[...Object.keys(PRESETS),"Custom","Light","Dark","System"].map(theme=>({mode:'working' as const,size:{width:1382,height:850},theme,showTimes:false}))];
for(const timerSize of ['Compact','Standard','Large'])for(const size of [{width:1382,height:850},{width:1000,height:760}])cases.push({mode:'working',size,theme:'Purple Night',showTimes:true,timerSize} as typeof cases[number]);
try {
 for(const scenario of cases){
  const {mode,size,theme,showTimes}=scenario,fixture=uiFixture(mode,theme,showTimes);
  fixture.personal.timerSize=(scenario as typeof scenario & {timerSize?:typeof fixture.personal.timerSize}).timerSize??fixture.personal.timerSize;
  const context=await browser.newContext({viewport:size,timezoneId:'America/New_York',reducedMotion:'reduce'});
  await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await context.addInitScript(installUiFixture,fixture);
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));
  await page.goto('http://127.0.0.1:1463/');await page.locator('.timer-value').waitFor();await page.waitForTimeout(100);
  const before=await page.evaluate(()=>({timer:localStorage.getItem('jeqqi.timerState'),store:localStorage.getItem('thirdtimer_productivity_v1')}));
  await page.getByRole('button',{name:'Focus',exact:true}).click();
  const face=page.locator('.timer-face');await face.waitFor();
  const geometry=await page.evaluate(()=>{
   const box=(selector:string)=>{const r=document.querySelector(selector)!.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
   return {timer:box('.timer-card'),value:box('.timer-value'),actions:box('.timer-actions'),wallet:box('.break-wallet'),animation:getComputedStyle(document.querySelector('.timer-face')!).animationName,horizontal:document.documentElement.scrollWidth>innerWidth+1};
  });
  assert(geometry.timer.width>size.width*.9,JSON.stringify({scenario,geometry}));
  assert(Math.abs(geometry.value.x+geometry.value.width/2-size.width/2)<1,JSON.stringify({scenario,geometry}));
  assert(!geometry.horizontal);assert.equal(geometry.animation,'none');
  assert.equal(await page.locator('.timer-actions button:visible').count()>0,true);
  assert.equal(await page.getByRole('button',{name:/End Session|Start Session|Start Work/}).count()>0,true);
  assert.equal(await page.locator('.task-browser:visible,.stats-pair:visible,.ratio-card:visible,.calendar-widget:visible,.check-in-control:visible').count(),0);
  assert.equal(await page.locator('.timer-card').count(),1);
  assert.deepEqual(await page.evaluate(()=>({timer:localStorage.getItem('jeqqi.timerState'),store:localStorage.getItem('thirdtimer_productivity_v1')})),before);
  await page.screenshot({path:`${output}/${theme.replaceAll(' ','-')}-${mode}-${size.width}-${fixture.personal.timerSize}.png`});
  await page.getByRole('button',{name:'Exit Focus',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>({timer:localStorage.getItem('jeqqi.timerState'),store:localStorage.getItem('thirdtimer_productivity_v1')})),before);
  const calls=await page.evaluate(()=>(window as any).__qualCalls as Array<{command:string;args:any}>);
  assert(calls.every(c=>!['cold_turkey_request','salah_guard_begin','cloud_backups'].includes(c.command)));
  assert(calls.filter(c=>c.command==='work_protection').every(c=>c.args.observation===null));
  results.push({scenario,geometry,accountingPreserved:true});await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({headless:true,syntheticOnly:true,results,errors},null,2));
 console.log(`${results.length} Focus state/theme/viewport scenarios passed with exact accounting and no live enforcement.`);
}finally{await browser.close();await server.close();}
