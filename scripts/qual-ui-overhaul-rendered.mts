import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer,preview} from 'vite';
import {chromium} from 'playwright-core';
import {installUiFixture,uiFixture} from '../quals/ui-browser-fixture.ts';
import {T0} from '../quals/fixtures.ts';

const before=process.argv.includes('--before'),built=process.argv.includes('--built'),output=`src-tauri/target/ui-overhaul/${before?'before':built?'built':'after'}`;
await mkdir(output,{recursive:true});
const server=built?await preview({configFile:'vite.config.mts',preview:{host:'127.0.0.1',port:1462,strictPort:true}}):await createServer({configFile:'vite.config.mts',server:{host:'127.0.0.1',port:1462,strictPort:true}});await ('listen' in server?server.listen():Promise.resolve());
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
const results:unknown[]=[],errors:string[]=[];
try {
 for(const size of [{width:1920,height:1030},{width:1382,height:726},{width:1000,height:760},{width:640,height:700},{width:390,height:844}]) {
  const context=await browser.newContext({viewport:size,timezoneId:'America/New_York'});
  await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await context.addInitScript(installUiFixture,uiFixture());
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));
  await page.goto('http://127.0.0.1:1462/');await page.locator('.timer-value').waitFor();
  const geometry=()=>page.evaluate(()=>{
   const box=(s:string)=>{const e=document.querySelector(s),r=e?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height}:null;};
   return {width:innerWidth,height:innerHeight,horizontal:document.documentElement.scrollWidth>innerWidth+1,outerScroll:document.documentElement.scrollHeight>innerHeight+1,salah:box('.salah-bar'),streak:box('.check-in-control'),calendar:box('.calendar-widget'),focus:box('.main-focus-control'),utilities:box('.header-controls'),navigation:box('.productivity-nav'),active:box('.active-task-panel'),timer:box('.timer-card'),timerValue:box('.timer-value')};
  });
  const dashboard=await geometry();await page.screenshot({path:`${output}/dashboard-${size.width}.png`});
  if(!before){
   assert(!dashboard.horizontal&&!dashboard.outerScroll,JSON.stringify({dashboard}));
   if(size.width>=960){
    const top=[dashboard.salah!,dashboard.streak!,dashboard.calendar!].map(b=>b.y);
    assert(Math.max(...top)-Math.min(...top)<1,JSON.stringify({top,size}));
    const row=[dashboard.navigation!,dashboard.utilities!].map(b=>b.y+b.height/2);
    assert(Math.max(...row)-Math.min(...row)<1,JSON.stringify({row,size}));
   }
  }
  const accountingBefore=await page.evaluate(()=>({timer:localStorage.getItem('jeqqi.timerState'),store:localStorage.getItem('thirdtimer_productivity_v1')}));
  await page.locator('.main-focus-control button').click();await page.waitForTimeout(50);
  const focus=await geometry();await page.screenshot({path:`${output}/focus-${size.width}.png`});
  if(!before){
   assert(focus.timer!.width>size.width*.9,JSON.stringify({focus,size}));
   assert(Math.abs(focus.timerValue!.x+focus.timerValue!.width/2-size.width/2)<1,JSON.stringify({focus,size}));
   assert(!focus.horizontal&&!focus.outerScroll);
   assert.equal(await page.locator('.stats-pair:visible,.ratio-card:visible,.task-browser:visible').count(),0);
   assert.deepEqual(await page.evaluate(()=>({timer:localStorage.getItem('jeqqi.timerState'),store:localStorage.getItem('thirdtimer_productivity_v1')})),accountingBefore,'Focus entry does not touch accounting');
   await page.getByRole('button',{name:'Exit Focus',exact:true}).click();
   assert.deepEqual(await page.evaluate(()=>({timer:localStorage.getItem('jeqqi.timerState'),store:localStorage.getItem('thirdtimer_productivity_v1')})),accountingBefore,'Focus exit does not touch accounting');
  }
  await page.goto('http://127.0.0.1:1462/settings.html');await page.locator('.settings-workspace').waitFor();
  const inventory=await page.locator('.settings-workspace').evaluate(e=>({headings:[...e.querySelectorAll('h2,h3,summary')].map(e=>e.textContent),controls:[...e.querySelectorAll('input,select,textarea,button')].map(e=>({tag:e.tagName,label:e.getAttribute('aria-label')??e.closest('label')?.textContent??e.getAttribute('placeholder')??e.textContent,type:e.getAttribute('type')})),horizontal:document.documentElement.scrollWidth>innerWidth+1}));
  if(!before){
   for(const name of ['General','Break Wallet','Salah & Calendar','Appearance','Notifications','Integrations','Data & Advanced']){
    await page.getByRole('tab',{name,exact:true}).click();
    assert.equal(await page.locator('.settings-category:visible').count(),1);
    await page.locator('.settings-category:visible details').evaluateAll(elements=>elements.forEach(e=>(e as HTMLDetailsElement).open=true));
    const overflow=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,controls:[...document.querySelectorAll<HTMLElement>('.settings-category:not([hidden]) button,.settings-category:not([hidden]) input,.settings-category:not([hidden]) select,.settings-category:not([hidden]) textarea')].filter(e=>e.checkVisibility({visibilityProperty:true})&&e.getBoundingClientRect().width>0).filter(e=>{const r=e.getBoundingClientRect();return r.x<-.5||r.right>innerWidth+.5;}).map(e=>e.getAttribute('aria-label')??e.textContent)}));
    assert(overflow.scroll<=overflow.width+1,JSON.stringify({size,name,overflow}));
    assert.deepEqual(overflow.controls,[],JSON.stringify({size,name,overflow}));
    await page.screenshot({path:`${output}/settings-${size.width}-${name.replaceAll(/[^a-z]/gi,'').toLowerCase()}.png`,fullPage:true});
   }
   await page.getByRole('tab',{name:'General',exact:true}).click();await page.getByRole('tab',{name:'General',exact:true}).focus();await page.keyboard.press('ArrowRight');
   assert.equal(await page.getByRole('tab',{name:'Break Wallet',exact:true}).getAttribute('aria-selected'),'true');
   await page.keyboard.press('End');assert.equal(await page.getByRole('tab',{name:'Data & Advanced',exact:true}).getAttribute('aria-selected'),'true');
   await page.keyboard.press('Home');assert.equal(await page.getByRole('tab',{name:'General',exact:true}).getAttribute('aria-selected'),'true');
  }
  await page.screenshot({path:`${output}/settings-${size.width}.png`,fullPage:true});
  results.push({size,dashboard,focus,settings:inventory});
  await context.close();
 }
 assert.deepEqual(errors,[]);
 await writeFile(`${output}/results.json`,JSON.stringify({headless:true,syntheticOnly:true,results,errors},null,2));
 console.log(`Captured ${results.length} ${before?'before':'after'} UI scenarios.`);
}finally{await browser.close();await ('close' in server?server.close():new Promise<void>((resolve,reject)=>server.httpServer.close(error=>error?reject(error):resolve())));}
