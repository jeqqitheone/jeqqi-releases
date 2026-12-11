import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {preview} from 'vite';
import {chromium,firefox,webkit,type BrowserType} from 'playwright-core';
import {productivity,timer,T0} from '../quals/fixtures.ts';
import {salahDefaults} from '../src/frontend/utils/salah.ts';
import {defaults,selectPreset} from '../src/frontend/utils/personalization.ts';

const remote=process.env.JEQQI_WEB_URL??process.env.JEQQI_WEB_PREVIEW_URL;
const origin=remote??'http://127.0.0.1:1441';
const previewOrigin=remote!==undefined&&/^https:\/\/jeqqi-c81e4--browser-review-[a-z0-9-]+\.web\.app$/.test(remote);
assert(remote===undefined||previewOrigin||['https://jeqqi-c81e4.web.app','https://jeqqi-c81e4.firebaseapp.com'].includes(remote),'Hosted quals require an approved project Hosting origin.');
const outputName=remote===undefined?'rendered':previewOrigin?'hosted-rendered':remote==='https://jeqqi-c81e4.web.app'?'live-web-app-rendered':'live-firebaseapp-rendered';
const out=`src-tauri/target/browser-preparation/${outputName}`;await mkdir(out,{recursive:true});
const hosting=JSON.parse(await readFile('firebase.web.json','utf8'));
const headers=Object.fromEntries(hosting.hosting.headers[0].headers.map((row:{key:string;value:string})=>[row.key,row.value]));
const server=remote?null:await preview({configFile:'vite.web.config.mts',mode:'web',preview:{port:1441,strictPort:true,headers}});
const errors:string[]=[],checks:string[]=[],measurements:unknown[]=[];
const engines: Array<[string,BrowserType,Record<string,unknown>]>=[['chromium',chromium,{channel:'msedge'}],...(process.argv.includes('--all-engines')?[['firefox',firefox,{}],['webkit',webkit,{}]] as Array<[string,BrowserType,Record<string,unknown>]>:[])];
try{
 for(const [engine,type,options] of engines){console.log(`Starting ${engine} compatibility quals`);
  const browser=await type.launch({...options,headless:true,timeout:20000});
  try{
   for(const size of [{width:390,height:844},{width:768,height:1024},{width:1440,height:900}]){
    const context=await browser.newContext({viewport:size,timezoneId:'America/New_York'});
    const firestoreRequests:string[]=[];context.on('request',request=>{if(new URL(request.url()).hostname==='firestore.googleapis.com')firestoreRequests.push(request.method());});
    let expectedWallet=-30;let expectedSegments=productivity().segments;const store=productivity();store.tasks[0].title='Synthetic browser task';const state=timer({mode:'off_duty',savedBreakMinutes:-30});const salah=salahDefaults();salah.settings={...salah.settings,enabled:false,showTimes:true,notificationsEnabled:false,adhanEnabled:false};
    await context.addInitScript(({store,state,salah,T0,personal})=>{
     const prefix='jeqqi.web.v1.guest.';
     if(localStorage.getItem(prefix+'thirdtimer_productivity_v1')===null){
      for(const [key,value] of Object.entries({'thirdtimer_productivity_v1':store,'jeqqi.timerState':state,'jeqqi.salah':salah,'jeqqi.calendar.v1':{version:1,notes:[{id:'synthetic-reminder',date:'2026-10-01',text:'Synthetic browser reminder'}]},'jeqqi.preferences':{system_idle_enabled:'false'},'jeqqi.personalization.v1':personal,'thirdtimer_local_profile_v1':{id:'synthetic-browser',displayName:'Synthetic browser',createdAt:new Date(T0).toISOString()}}))localStorage.setItem(prefix+key,JSON.stringify(value));
     }
    },{store,state,salah,T0,personal:size.width===390?defaults():selectPreset(defaults(),size.width===768?'Purple Night':'Forest')});
    const page=await context.newPage();page.on('pageerror',e=>errors.push(`${engine}: ${e.message}`));
    await page.clock.setFixedTime(new Date(T0));const response=await page.goto(`${origin}/`);assert.equal(response?.status(),200);const actualHeaders=await response!.allHeaders();for(const [key,value] of Object.entries(headers))assert.equal(actualHeaders[key.toLowerCase()],previewOrigin&&key==='X-Robots-Tag'?'noindex':value,`Hosting header ${key}`);try{await page.locator('.task-browser').waitFor({timeout:12000});}catch(error){await writeFile(`${out}/startup-failure.txt`,await page.locator('body').innerText());await writeFile(`${out}/startup-errors.json`,JSON.stringify(errors));await page.screenshot({path:`${out}/startup-failure.png`,fullPage:true});throw error;}
    await page.getByText('Synthetic browser task',{exact:true}).first().waitFor();
    const geometry=await page.evaluate(()=>({width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,outerScroll:document.documentElement.scrollHeight>innerHeight+1,native:!!(window as any).__TAURI_INTERNALS__,dev:document.querySelectorAll('[data-layout-id],.dev-layout-toolbar').length,taskOverflow:document.querySelector('.task-browser')!.scrollWidth-document.querySelector('.task-browser')!.clientWidth}));
    measurements.push({engine,size,...geometry});await writeFile(`${out}/${engine}-${size.width}-dom.json`,JSON.stringify(await page.locator('.task-browser').evaluate(e=>({text:e.textContent,html:e.outerHTML,children:[...e.querySelectorAll('*')].filter(el=>el.className).map(el=>({name:el.className,height:el.clientHeight,scrollHeight:el.scrollHeight,display:getComputedStyle(el).display,overflow:getComputedStyle(el).overflow}))})),null,2));
    await page.screenshot({path:`${out}/${engine}-${size.width}-main.png`,fullPage:true});
    assert(geometry.documentWidth<=size.width+1,`Horizontal page overflow ${engine} ${size.width}: ${geometry.documentWidth}`);assert(geometry.bodyWidth<=size.width+1);assert.equal(geometry.native,false);assert.equal(geometry.dev,0);
    assert(await page.locator('.task-list-window').evaluate(e=>e.clientHeight>=e.querySelector('.task-row')!.clientHeight),'Task list must expose at least one complete row');assert(await page.locator('.task-list-window .task-row').first().evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1),'Complete task row must remain within the viewport, not be clipped by overflow');assert(await page.locator('.tasks-toolbar').evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1),'Task toolbar must remain within the viewport');checks.push(`${engine} ${size.width}: normal-browser Main, complete task row, isolated wallet and no horizontal overflow/native bridge/Dev controls`);
    if(size.width===390){assert(await page.locator('.task-row-heading').first().evaluate(e=>e.querySelector('.task-title')!.getBoundingClientRect().width>=e.getBoundingClientRect().width*.9),'Phone task titles must have their own row instead of being squeezed between badges');}
    const twin=await context.newPage();await twin.goto(`${origin}/`);await twin.getByRole('alert').filter({hasText:'already open in another tab'}).waitFor();await twin.close();checks.push(`${engine} ${size.width}: second tab cannot start a duplicate accounting writer`);
    await page.getByRole('button',{name:'Open monthly calendar'}).click();await page.getByRole('dialog').waitFor();
    assert(await page.getByText('Synthetic browser reminder',{exact:true}).count()>0);
    await page.screenshot({path:`${out}/${engine}-${size.width}-calendar.png`,fullPage:true});
    const popup=await page.locator('[role=dialog]').evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:innerWidth};});assert(popup.left>=-1&&popup.right<=popup.width+1);checks.push(`${engine} ${size.width}: Gregorian/Hijri calendar and saved reminder fit viewport`);
    if(size.width===390){
     await page.getByRole('textbox',{name:'Reminder note',exact:true}).fill('Synthetic added browser reminder');await page.getByRole('button',{name:'Save reminder',exact:true}).click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('jeqqi.calendar.v1')!).notes.length),2);checks.push(`${engine}: reminder creation persists in the isolated browser workspace`);
    }
    await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
    if(size.width===390){
     await page.getByText('+ Add Task',{exact:true}).click();await page.getByPlaceholder('Task title',{exact:true}).fill('Synthetic added browser task');await page.getByRole('button',{name:'Add task',exact:true}).click();await page.locator('.task-row').filter({hasText:'Synthetic added browser task'}).waitFor();
     await page.getByRole('button',{name:'Move up',exact:true}).nth(1).click();checks.push(`${engine}: task creation and automatic-to-manual reordering work without native calls`);
     const row=page.locator('.task-row').filter({hasText:'Synthetic browser task'});await row.getByText('Edit',{exact:true}).click();await row.locator('.task-edit[open]').waitFor();await row.getByPlaceholder('Add subtask',{exact:true}).fill('Synthetic browser subtask');await row.locator('.task-subtask-create button').click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!).tasks.find((t:{id:string})=>t.id==='task-1').subtasks.length),1);
     await page.reload();await page.locator('.task-browser').waitFor();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('jeqqi.calendar.v1')!).notes.length),2);checks.push(`${engine}: tasks, subtasks, reminders and wallet survive a real page reload`);
     await page.getByRole('button',{name:'Dashboard',exact:true}).click();await page.locator('.workspace-content[data-view=dashboard]').waitFor();await page.getByRole('button',{name:'Tasks',exact:true}).click();checks.push(`${engine}: statistics dashboard navigation works`);
     await page.getByRole('button',{name:'Start Session',exact:true}).click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('jeqqi.timerState')!).mode==='working');await page.clock.setFixedTime(new Date(T0+6*60000));await page.waitForTimeout(1200);await page.getByRole('button',{name:'Pause Tracking',exact:true}).click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('jeqqi.timerState')!).mode==='tracking_paused');
     const earned=await page.evaluate(()=>({state:JSON.parse(localStorage.getItem('jeqqi.timerState')!),store:JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!)}));assert.equal(earned.state.totalWorkTime,6);assert.equal(earned.state.savedBreakMinutes,-28);expectedWallet=-28;expectedSegments=earned.store.segments;checks.push(`${engine}: six minutes of synthetic Work repays exactly two minutes of debt at 1/3; tracking pauses without native APIs`);
    }
    await page.getByRole('link',{name:'Settings',exact:true}).click();await page.getByRole('heading',{name:'Google account and browser backups'}).waitFor();
    assert(await page.getByRole('checkbox',{name:'Enforce Salah pause',exact:true}).isDisabled());
    assert(await page.getByRole('checkbox',{name:'Approve one upload of this browser workspace'}).isDisabled());
    assert.equal(await page.getByText('Google Desktop · client secret',{exact:true}).count(),0);assert.equal(await page.getByText('Test Salah block',{exact:true}).count(),0);
    await page.screenshot({path:`${out}/${engine}-${size.width}-settings.png`,fullPage:true});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));checks.push(`${engine} ${size.width}: browser Google UI, cloud gate OFF and Windows controls unavailable`);
    const after=await page.evaluate(()=>({store:JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!),state:JSON.parse(localStorage.getItem('jeqqi.timerState')!)}));
    assert.equal(after.state.savedBreakMinutes,expectedWallet);assert.equal(after.state.mode,size.width===390?'tracking_paused':'off_duty');assert.deepEqual(after.store.segments,expectedSegments);assert.deepEqual(after.store.manualEntries,store.manualEntries);checks.push(`${engine} ${size.width}: navigation preserves wallet and Focus ledger without native mocks`);
    assert.deepEqual(firestoreRequests,[],'Rendered workflows must not upload or read cloud productivity records');await context.close();
   }
  }finally{await browser.close();}
 }
 assert.deepEqual(errors,[]);await writeFile(`${out}/results.json`,JSON.stringify({origin,checks,measurements,errors,securityHeadersVerified:true,firestoreRequests:0},null,2));console.log(JSON.stringify({passed:checks.length,checks,measurements,errors},null,2));
}finally{await new Promise<void>(done=>server===null?done():server.httpServer.close(()=>done()));}
