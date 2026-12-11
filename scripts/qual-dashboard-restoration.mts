import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createServer,preview} from 'vite';
import {chromium} from 'playwright-core';
import {installUiFixture,uiFixture} from '../quals/ui-browser-fixture.ts';
import {T0} from '../quals/fixtures.ts';

const built=process.argv.includes('--built'),output=`src-tauri/target/header-utilities-alignment/${built?'built':'source'}`;
await mkdir(output,{recursive:true});
const server=built?await preview({configFile:'vite.config.mts',preview:{host:'127.0.0.1',port:1476,strictPort:true}}):await createServer({configFile:'vite.config.mts',server:{host:'127.0.0.1',port:1476,strictPort:true}});
await ('listen' in server?server.listen():Promise.resolve());
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
const results:unknown[]=[],errors:string[]=[];
const baseline=JSON.parse(await readFile('quals/fixtures-header-alignment.json','utf8'));
const cases=[...([{width:1920,height:1000},{width:1382,height:726},{width:1000,height:700}].flatMap(size=>(['working','paused','tracking_paused'] as const).map(mode=>({size,mode,scale:1,timerSize:'Standard' as const})))),
 {size:{width:1536,height:800},mode:'working' as const,scale:1.25,timerSize:'Standard' as const},
 {size:{width:1000,height:700},mode:'working' as const,scale:1,timerSize:'Large' as const},
 {size:{width:1382,height:726},mode:'tracking_paused' as const,scale:1,timerSize:'Compact' as const}].map(c=>({...c,showTimes:true}));
cases.push({...cases[1],showTimes:false});
try {
 for(const {size,mode,scale,timerSize,showTimes} of cases.filter(c=>!process.argv.includes('--hidden-only')||!c.showTimes)) {
   const context=await browser.newContext({viewport:size,deviceScaleFactor:scale,timezoneId:'America/New_York'});
   await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   const data=uiFixture(mode,'Purple Night',showTimes);data.personal.timerSize=timerSize;data.store.tasks=Array.from({length:40},(_,i)=>({...structuredClone(data.store.tasks[0]),id:`task-${i+1}`,title:`Assignment ${i+1}: complete the level design and review notes`,estimateMinutes:i%2?null:360}));
   await context.addInitScript(installUiFixture,data);
   const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));
   await page.goto('http://127.0.0.1:1476/');await page.locator('.timer-value').waitFor();
   await page.waitForTimeout(150);
   const accounting=()=>page.evaluate(()=>({timer:localStorage.getItem('jeqqi.timerState'),store:localStorage.getItem('thirdtimer_productivity_v1')}));
   const before=await accounting();
   const measure=()=>page.evaluate(()=>{
    const box=(selector:string)=>{const e=document.querySelector<HTMLElement>(selector)!;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,scrollTop:e.scrollTop,overflowY:getComputedStyle(e).overflowY};};
    const controls=[...document.querySelectorAll<HTMLElement>('.working-column button,.working-column select,.active-task-panel button')].filter(e=>e.checkVisibility());
    const rowControls=[...document.querySelectorAll<HTMLElement>('.productivity-nav button,.header-controls button,.header-controls > a')].filter(e=>e.checkVisibility()).map(e=>{const r=e.getBoundingClientRect();return {label:e.textContent?.trim()||e.getAttribute('aria-label'),center:r.y+r.height/2,x:r.x,right:r.right,bottom:r.bottom};});
    return {document:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight},page:{x:scrollX,y:scrollY},layout:box('.main-layout'),left:box('.working-column'),active:box('.active-task-panel'),timer:box('.timer-card'),readout:box('.timer-readout'),actions:box('.timer-actions'),wallet:box('.break-wallet'),ratio:box('.ratio-card'),stats:box('.stats-pair'),header:box('.main-header'),nav:box('.productivity-nav'),utilities:box('.header-controls'),rowControls,frame:box('.workspace-frame'),list:box('.task-list-window'),salah:document.querySelector('.salah-bar')?box('.salah-bar'):null,streak:box('.check-in-control'),calendar:box('.calendar-widget'),navInBrowser:document.querySelector('.productivity-nav')!.parentElement!.classList.contains('task-browser'),controls:controls.map(e=>{const r=e.getBoundingClientRect();return {label:e.getAttribute('aria-label')??e.textContent,x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};})};
   });
   const geometry=await measure();await page.screenshot({path:`${output}/${size.width}-${mode}-${scale}-${timerSize}-${showTimes?'visible':'hidden'}.png`});
   const prior=baseline.results.find((c:any)=>c.size.width===size.width&&c.size.height===size.height&&c.mode===mode&&c.scale===scale&&c.timerSize===timerSize&&c.showTimes===showTimes);
   assert(prior,'The previous corrected build provides a matching geometry baseline');
   for(const region of ['salah','streak','calendar'] as const){
    const current=geometry[region],previous=prior.geometry[region];
    assert.equal(current===null,previous===null);
    for(const dimension of ['x','y','width','height'] as const)assert(Math.abs((current?.[dimension]??0)-(previous?.[dimension]??0))<.02,JSON.stringify({message:'Existing region geometry is preserved',size,mode,region,dimension,current,previous}));
   }
   assert(!showTimes||geometry.active.y<prior.geometry.active.y,'Removing the Focus row moves the visible-header workspace upward');
   assert.equal(geometry.active.x,prior.geometry.active.x);assert.equal(geometry.active.width,prior.geometry.active.width);assert.equal(geometry.frame.x,prior.geometry.frame.x);assert.equal(geometry.frame.width,prior.geometry.frame.width);
   assert(geometry.navInBrowser,'Workspace tabs must belong directly to the Tasks panel, not the header');
   assert(Math.abs(geometry.nav.x-geometry.frame.x)<1,'Tabs align with the Tasks panel left edge');
   assert(geometry.frame.y>=geometry.nav.bottom&&geometry.frame.y-geometry.nav.bottom<=12,'Tabs sit directly above the Tasks panel');
   const centers=geometry.rowControls.map(e=>e.center);
   assert.equal(geometry.rowControls.length,8,'Five workspace tabs and three utility controls remain visible');
   assert(Math.max(...centers)-Math.min(...centers)<1,JSON.stringify({message:'Utilities share the navigation button centerline',size,geometry}));
   assert(geometry.utilities.x>=geometry.nav.right&&geometry.utilities.right<=geometry.frame.right+1,'Utilities fit to the right of the tabs');
   assert(geometry.utilities.bottom<=geometry.frame.y,'Utilities do not overlap the Tasks panel');
   assert.deepEqual([...geometry.rowControls].sort((a,b)=>a.x-b.x).slice(5).map(e=>e.label),['Getting Started','Log in','Settings']);
   for(const selector of ['.getting-started > button','.account-control > button','.header-settings'])await page.locator(selector).click({trial:true});
   assert.equal(geometry.document.width,size.width);assert.equal(geometry.document.height,size.height);
   assert(geometry.layout.scrollHeight<=geometry.layout.clientHeight+1,JSON.stringify({message:'Main workspace must not scroll',size,mode,geometry}));
   assert(geometry.left.scrollHeight<=geometry.left.clientHeight+1,JSON.stringify({message:'Left workspace must fit',size,mode,geometry}));
   assert(geometry.stats.bottom<=size.height+1,'Statistics remain inside the viewport');
   assert(geometry.ratio.y>=geometry.timer.bottom-1&&geometry.stats.y>=geometry.ratio.bottom-1,'Left panels do not overlap');
   assert(geometry.timer.y>=geometry.active.bottom-1,'Active task does not overlap the timer');
   assert(geometry.readout.bottom<=geometry.actions.y+1,JSON.stringify({message:'Clock and actions do not overlap',size,mode,geometry}));
   assert(geometry.readout.scrollHeight<=geometry.readout.clientHeight+1,JSON.stringify({message:'Clock content fits its allocated area',size,mode,geometry}));
   assert(geometry.actions.bottom<=geometry.timer.bottom+1&&geometry.wallet.bottom<=geometry.timer.bottom+1,'Timer contents remain inside their panel');
   assert.deepEqual(geometry.controls.filter(r=>r.x<0||r.y<0||r.right>size.width+1||r.bottom>size.height+1||r.width<1||r.height<1),[],'All left controls are visible');
   const tops=[geometry.salah,geometry.streak,geometry.calendar].filter(e=>e!==null).map(e=>e.y);
   assert(Math.max(...tops)-Math.min(...tops)<1,'Approved header top alignment remains');
   assert(geometry.list.scrollHeight>geometry.list.clientHeight,'Synthetic list has enough rows to exercise scrolling');
   await page.locator('.task-list-window').hover();await page.mouse.wheel(0,500);await page.waitForTimeout(80);
   assert((await measure()).list.scrollTop>0,'Task list wheel scrolling works');
   await page.locator('.task-pagination button').last().click();assert((await measure()).list.scrollTop>0,'Task pagination works');
   await page.locator('.task-list-window').evaluate(e=>{e.scrollTop=e.scrollHeight;});await page.waitForTimeout(50);
   const scrolled=await measure();assert(scrolled.list.scrollTop>=scrolled.list.scrollHeight-scrolled.list.clientHeight-1,'Last task is reachable');
   await page.locator('.timer-card').hover();await page.mouse.wheel(0,600);await page.waitForTimeout(50);
   assert.equal((await measure()).layout.scrollTop,0,'Wheel input over the left workspace cannot scroll it');
   assert.deepEqual(scrolled.page,{x:0,y:0});assert.equal(scrolled.layout.scrollTop,0);assert.equal(scrolled.left.y,geometry.left.y);assert.equal(scrolled.header.y,geometry.header.y);assert.equal(scrolled.nav.y,geometry.nav.y);
   for(const label of ['Dashboard','History','Task history','Timeline','Tasks'])await page.getByRole('navigation',{name:'Workspace views'}).getByRole('button',{name:label,exact:true}).click();
   await page.getByRole('button',{name:'Today',exact:true}).click();await page.getByRole('button',{name:'All',exact:true}).click();
   await page.getByRole('button',{name:'Filter',exact:true}).click();
   await page.getByRole('combobox',{name:'Minimum Expected Effort',exact:true}).selectOption('6');
   assert.equal(await page.locator('.task-list-window .task-row').count(),0,'Effort filter updates the task list');
   await page.getByRole('combobox',{name:'Minimum Expected Effort',exact:true}).selectOption('1');
   assert.equal(await page.locator('.task-list-window .task-row').count(),40);
   await page.getByRole('button',{name:'Filter',exact:true}).click();
   await page.getByRole('button',{name:'Sort',exact:true}).click();
   const originalSort=await page.getByRole('combobox',{name:'Sort rule 1',exact:true}).inputValue();
   await page.getByRole('combobox',{name:'Sort rule 1',exact:true}).selectOption('za');
   assert((await page.locator('.task-list-window .task-title').first().textContent())!.startsWith('Assignment 9:'),'Sort changes the actual row order');
   await page.getByRole('combobox',{name:'Sort rule 1',exact:true}).selectOption(originalSort);
   await page.getByRole('button',{name:'Sort',exact:true}).click();
   const afterAccounting=await accounting();const differences=(a:any,b:any,path=''):any[]=>a===b?[]:a&&b&&typeof a==='object'&&typeof b==='object'?[...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(key=>differences(a[key],b[key],path+'.'+key)):[{path,before:a,after:b}];const changes=differences(JSON.parse(before.store!),JSON.parse(afterAccounting.store!));changes.length&&console.log('PRESERVATION_DIFF',JSON.stringify({size,mode,changes}));
   assert.deepEqual(afterAccounting,before,'Layout, navigation and list operations preserve timer and productivity accounting');
   results.push({size,mode,scale,timerSize,showTimes,geometry,scrolled});await context.close();
 }
 assert.deepEqual(errors,[]);
 await writeFile(`${output}/results.json`,JSON.stringify({headless:true,syntheticOnly:true,browserVersion:browser.version(),results,errors},null,2));
 console.log(`${results.length} desktop restoration scenarios passed: fixed header and left workspace, internal task scrolling, navigation, filters, sorting, pagination and unchanged accounting.`);
}finally{await browser.close();await server.close();}
