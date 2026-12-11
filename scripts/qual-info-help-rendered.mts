import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {preview} from 'vite';
import {chromium,type Page} from 'playwright-core';
import {uiFixture,installUiFixture} from '../quals/ui-browser-fixture.ts';
import {T0} from '../quals/fixtures.ts';
const output='src-tauri/target/interface-polish/help';await mkdir(output,{recursive:true});
const server=await preview({configFile:'vite.config.mts',build:{outDir:process.cwd()+'/src-tauri/target/interface-polish/prod-dist'},preview:{host:'127.0.0.1',port:1521,strictPort:true}}),browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']}),results:unknown[]=[],errors:string[]=[];
const audit=async(p:Page,area:string)=>{
 const icons=p.locator('[data-info-help] > button'),boxes=await icons.evaluateAll(nodes=>nodes.filter(e=>e.getClientRects().length>0).map(e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height,label:e.getAttribute('aria-label'),description:document.getElementById(e.getAttribute('aria-describedby')!)?.textContent};}));
 for(const b of boxes){assert.equal(b.width,24,area);assert.equal(b.height,24,area);assert(b.label&&b.description);}
 const visible=[];for(const icon of await icons.all()){const b=await icon.boundingBox();b&&b.x>=0&&b.y>=0&&b.x+b.width<1382&&b.y+b.height<900&&visible.push(icon);}
 if(visible.length){const icon=visible[0];await icon.click();const span=icon.locator('..').locator('[role=tooltip]');await span.waitFor({state:'visible'});assert.equal(await span.evaluate(e=>e.matches(':popover-open')),true);const b=await span.boundingBox();assert(b&&b.x>=7&&b.y>=7&&b.x+b.width<=1375&&b.y+b.height<=893);await p.keyboard.press('Escape');assert.equal(await span.isVisible(),false);await icon.blur();}
 results.push({area,icons:boxes.length,clickPopover:visible.length>0});
};
try{
 for(const theme of ['Light','Dark','Purple Night','Custom']){const context=await browser.newContext({viewport:{width:1382,height:900},timezoneId:'America/New_York'});await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await context.addInitScript(installUiFixture,uiFixture('tracking_paused',theme));const p=await context.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));await p.clock.setFixedTime(T0);await p.goto('http://127.0.0.1:1521/');await p.locator('.timer-value').waitFor();
  for(const view of ['Tasks','Dashboard','History','Task history','Timeline']){await p.getByRole('navigation',{name:'Workspace views'}).getByRole('button',{name:view,exact:true}).click();await audit(p,`${theme}: ${view}`);}
  await p.getByRole('navigation',{name:'Workspace views'}).getByRole('button',{name:'Dashboard',exact:true}).click();await p.getByRole('navigation',{name:'Dashboard sections'}).getByRole('button',{name:'Achievements',exact:true}).click();await audit(p,`${theme}: Achievements`);
  await p.goto('http://127.0.0.1:1521/settings.html');for(const tab of await p.getByRole('tab').all()){const name=await tab.innerText();await tab.click();await audit(p,`${theme}: Settings ${name}`);}
  await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({results,errors,nativeWindowsAcceptance:false},null,2));console.log(JSON.stringify({contexts:results.length,icons:results.reduce((n,r:any)=>n+r.icons,0),errors}));
}finally{await browser.close();await server.close();}
