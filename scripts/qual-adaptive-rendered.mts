import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer,preview} from 'vite';
import {chromium} from 'playwright-core';
import {installUiFixture,uiFixture} from '../quals/ui-browser-fixture.ts';
import {T0} from '../quals/fixtures.ts';

const built=process.argv.includes('--built'),output=`src-tauri/target/adaptive-rendered/${built?'built':'source'}`;
await mkdir(output,{recursive:true});
const server=built?await preview({configFile:'vite.config.mts',preview:{host:'127.0.0.1',port:1478,strictPort:true}}):await createServer({configFile:'vite.config.mts',server:{host:'127.0.0.1',port:1478,strictPort:true}});await ('listen' in server?server.listen():Promise.resolve());
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
const results:unknown[]=[],errors:string[]=[];
const sizes=[{width:1920,height:1000},{width:1382,height:726},{width:1000,height:700},{width:640,height:800},{width:390,height:844}];
try {
 for(const [index,size] of sizes.entries()){
  const context=await browser.newContext({viewport:size,timezoneId:'America/New_York'});
  await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  await context.addInitScript(installUiFixture,uiFixture('tracking_paused',['Purple Night','Custom','Light','Dark','System'][index]));
  const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));
  await page.goto('http://127.0.0.1:1478/adaptive.html?advanced=1');await page.getByRole('heading',{name:'Adaptive Schedule',exact:true}).waitFor();
  const accounting=()=>page.evaluate(()=>({timer:localStorage.getItem('jeqqi.timerState'),store:localStorage.getItem('thirdtimer_productivity_v1')}));
  const before=await accounting();assert.equal(await page.evaluate(()=>localStorage.getItem('jeqqi.adaptive.v1')),null);
  assert.equal(await page.getByRole('checkbox',{name:'Enable Adaptive Schedule on this device',exact:true}).isChecked(),false);
  for(const label of ['Today','Week','Activities','Preferences','Fasting','History']){
   await page.getByRole('navigation',{name:'Adaptive Schedule views'}).getByRole('button',{name:label,exact:true}).click();
   assert.equal(await page.locator('.adaptive-screen > section:visible').count(),1,'Exactly one schedule view is visible');
   await page.locator('.adaptive-screen details:visible').evaluateAll(elements=>elements.forEach(e=>(e as HTMLDetailsElement).open=true));
   const outside=await page.evaluate(()=>({horizontal:document.documentElement.scrollWidth>innerWidth+1,controls:[...document.querySelectorAll<HTMLElement>('.adaptive-screen button,.adaptive-screen input,.adaptive-screen select,.adaptive-screen a')].filter(e=>e.checkVisibility()).filter(e=>{const r=e.getBoundingClientRect();return r.x<-.5||r.right>innerWidth+.5;}).map(e=>e.getAttribute('aria-label')??e.textContent)}));
   assert(!outside.horizontal,JSON.stringify({size,label,outside}));assert.deepEqual(outside.controls,[],JSON.stringify({size,label,outside}));
   assert.deepEqual(await page.locator('.adaptive-screen input:visible,.adaptive-screen select:visible,.adaptive-screen textarea:visible').evaluateAll(elements=>elements.filter(e=>(e as HTMLInputElement).labels?.length===0&&!e.getAttribute('aria-label')).map(e=>e.outerHTML)),[],'Every visible schedule field has an accessible label');
   await page.screenshot({path:`${output}/${size.width}-${label}.png`,fullPage:true});
  }
  assert.deepEqual(await accounting(),before);
  await page.getByRole('navigation',{name:'Adaptive Schedule views'}).getByRole('button',{name:'Today',exact:true}).focus();await page.keyboard.press('Tab');assert.equal(await page.getByRole('navigation',{name:'Adaptive Schedule views'}).getByRole('button',{name:'Week',exact:true}).evaluate(e=>e===document.activeElement),true,'View buttons are keyboard reachable in visual order');
  await page.getByRole('navigation',{name:'Adaptive Schedule views'}).getByRole('button',{name:'Preferences',exact:true}).click();
  await page.getByRole('textbox',{name:'Wake minutes before Fajr',exact:true}).fill('45');await page.getByRole('link',{name:'Back to Settings',exact:true}).click();const leave=page.getByRole('dialog',{name:'Unsaved changes'});await leave.waitFor();await leave.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await page.getByRole('textbox',{name:'Wake minutes before Fajr',exact:true}).inputValue(),'45 minutes');await page.getByRole('button',{name:'Save preferences',exact:true}).click();
  await page.getByRole('status').filter({hasText:'Saved locally'}).waitFor();
  await page.reload();await page.getByRole('navigation',{name:'Adaptive Schedule views'}).getByRole('button',{name:'Preferences',exact:true}).click();assert.equal(await page.getByRole('textbox',{name:'Wake minutes before Fajr',exact:true}).inputValue(),'45 minutes');
  await page.getByRole('navigation',{name:'Adaptive Schedule views'}).getByRole('button',{name:'Fasting',exact:true}).click();await page.getByRole('checkbox',{name:'Enable automatic fasting-day planning',exact:true}).check();const patterns=page.locator('section').filter({has:page.getByRole('heading',{name:'Voluntary patterns',exact:true})}).last();await patterns.getByRole('checkbox',{name:'Monday',exact:true}).check();await patterns.getByRole('checkbox',{name:'Thursday',exact:true}).check();await page.getByRole('checkbox',{name:'White Days (13–15 Hijri)',exact:true}).check();
  await page.getByRole('button',{name:'Save preferences',exact:true}).click();await page.getByRole('status').filter({hasText:'Saved locally'}).waitFor();
  await page.locator('.adaptive-screen details:visible').evaluateAll(elements=>elements.forEach(e=>(e as HTMLDetailsElement).open=true));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Expanded fasting settings fit the viewport');await page.screenshot({path:`${output}/${size.width}-Fasting-expanded.png`,fullPage:true});
  const customSection=page.locator('section').filter({has:page.getByRole('heading',{name:'Custom fasting dates',exact:true})}).last();
  await customSection.getByRole('textbox',{name:'Additional Gregorian dates',exact:true}).fill('2026-10-02, 2026-10-05');await customSection.getByRole('textbox',{name:'Personal note',exact:true}).click();await customSection.getByRole('button',{name:'Add custom fasting rule to draft',exact:true}).click();
  const customRule=page.locator('.adaptive-fasting-rule').last();await customRule.locator('summary').click();await customRule.getByRole('textbox',{name:'Personal note',exact:true}).fill('Editable custom fasting plan');await page.getByRole('button',{name:'Save preferences',exact:true}).click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('jeqqi.adaptive.v1')!).preferences.fasting.custom[0]?.note==='Editable custom fasting plan');
  const customSaved=await page.evaluate(()=>JSON.parse(localStorage.getItem('jeqqi.adaptive.v1')!).preferences.fasting.custom[0]);assert.deepEqual(customSaved.recurrence.dates,['2026-10-02','2026-10-05']);assert.equal(customSaved.note,'Editable custom fasting plan');
  await page.getByRole('navigation',{name:'Adaptive Schedule views'}).getByRole('button',{name:'Today',exact:true}).click();assert((await page.getByText('Fasting: Planned',{exact:false}).textContent())!.includes('Not reported'));
  await page.getByRole('button',{name:'Summer',exact:true}).click();await page.getByRole('button',{name:'Winter',exact:true}).click();await page.getByRole('button',{name:'Ramadan preview',exact:true}).click();assert.equal(await page.getByRole('status').filter({hasText:'Comparison preview only'}).count(),1);
  const raw=await page.evaluate(()=>JSON.parse(localStorage.getItem('jeqqi.adaptive.v1')!));assert.equal(raw.preferences.enabled,false);assert.deepEqual(raw.preferences.fasting.reported,{});assert.equal(raw.preferences.fasting.weekdays.length,2);
  await page.getByRole('combobox',{name:'Horizon',exact:true}).selectOption('14');await page.getByRole('navigation',{name:'Adaptive Schedule views'}).getByRole('button',{name:'Week',exact:true}).click();assert.equal(await page.locator('.adaptive-week > section:visible').count(),14);
  assert.deepEqual(await accounting(),before,'Preference edits, generated previews and reload preserve productivity and timer bytes');
  const calls=await page.evaluate(()=>(window as any).__qualCalls as Array<{command:string}>);assert(calls.every(c=>!['cold_turkey_request','salah_guard_begin','cloud_backups','plugin:notification|notify'].includes(c.command)));
  results.push({size,theme:['Purple Night','Custom','Light','Dark','System'][index],categories:6,persistence:true,accountingPreserved:true,notificationsDisabled:true});
  await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({headless:true,syntheticOnly:true,results,errors},null,2));console.log(`${results.length} responsive Adaptive Schedule workflows passed with exact accounting preservation.`);
}finally{await browser.close();await server.close();}
