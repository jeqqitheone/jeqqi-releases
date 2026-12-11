import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import {installUiFixture,uiFixture} from '../quals/ui-browser-fixture.ts';
import {loadFocusYaml} from '../src/frontend/utils/focus-yaml.ts';
import {activateRewards} from '../src/frontend/utils/rewards.ts';
import {T0} from '../quals/fixtures.ts';

const output='src-tauri/target/ui-overhaul/settings-workflow';await mkdir(output,{recursive:true});
const server=await createServer({configFile:'vite.config.mts',server:{host:'127.0.0.1',port:1464,strictPort:true}});await server.listen();
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
const results:unknown[]=[],errors:string[]=[];
try {
 for(const width of [1382,390]){
  const context=await browser.newContext({viewport:{width,height:844},timezoneId:'America/New_York'});
  await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  const fixture=uiFixture();fixture.store=activateRewards(fixture.store,T0);await context.addInitScript(installUiFixture,fixture);
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(T0));
  await page.goto('http://127.0.0.1:1464/settings.html');await page.getByRole('tab',{name:'General',exact:true}).waitFor();
  const accounting=()=>page.evaluate(()=>({timer:localStorage.getItem('jeqqi.timerState'),store:localStorage.getItem('thirdtimer_productivity_v1')}));
  const before=await accounting();
  await page.getByRole('tab',{name:'Data & Advanced',exact:true}).click();
  await page.getByText('Advanced Focus Mode configuration',{exact:true}).click();
  const raw='sections: { header: false, stats: false, task: true, resetSession: false }\nmetadata: { order: [b, a], custom: 123 }\n';
  const editor=page.locator('.settings-advanced-content');await editor.locator('textarea').fill(raw);await editor.getByRole('button',{name:'Save',exact:true}).click();
  await page.getByRole('tab',{name:'Appearance',exact:true}).click();
  const task=page.getByLabel('Focus Mode: Active task',{exact:true});assert.equal(await task.isChecked(),true);await task.uncheck();await page.getByLabel('Focus Mode: Wallet reset controls',{exact:true}).check();
  await page.getByRole('button',{name:'Save Focus Mode preferences',exact:true}).click();
  await page.waitForFunction(()=>localStorage.getItem('focus_mode_config')?.includes('task: false'));
  const rawAfter=await page.evaluate(()=>localStorage.getItem('focus_mode_config')!);
  assert.deepEqual(loadFocusYaml(rawAfter),{sections:{header:false,stats:false,task:false,resetSession:true},metadata:{order:['b','a'],custom:123}});
  assert.equal(await editor.locator('textarea').inputValue(),rawAfter,'Hidden advanced editor receives a successful visual save');
  await task.check();await task.uncheck();assert.equal(await page.getByRole('button',{name:'Save Focus Mode preferences',exact:true}).isDisabled(),true,'Returning to saved values is clean');
  const preferences=await page.evaluate(()=>localStorage.getItem('jeqqi.preferences'));
  await page.getByRole('tab',{name:'Break Wallet',exact:true}).click();await page.getByRole('tab',{name:'General',exact:true}).click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('jeqqi.preferences')),preferences);
  await page.getByRole('link',{name:/Back to app/}).click();await page.locator('.timer-value').waitFor();
  assert.equal(await page.getByRole('dialog',{name:'Unsaved changes',exact:true}).count(),0);
  await page.getByRole('button',{name:'Focus',exact:true}).click();assert.equal(await page.locator('.focus-session-heading > div').isVisible(),false);assert.equal(await page.getByRole('button',{name:'Clear Break Wallet',exact:true}).isVisible(),true);assert.equal(await page.getByRole('button',{name:'Clear Break Wallet',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Exit Focus',exact:true}).click();
  assert.deepEqual(await accounting(),before,'Settings visibility changes preserve accounting');
  const restored=await page.evaluate(async()=>{
   const {createFullBackup,restoreFullBackup}=await import('/utils/data-backup.ts');
   const backup=JSON.stringify(createFullBackup());restoreFullBackup(backup);
   return {preferences:localStorage.getItem('jeqqi.preferences'),yaml:localStorage.getItem('focus_mode_config')};
  });
  assert.equal(restored.preferences,preferences);assert.equal(restored.yaml,rawAfter);
  await page.reload();await page.locator('.timer-value').waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('focus_mode_config')),rawAfter);
  results.push({width,visualAndRawSynchronized:true,unknownValuesPreserved:true,noFalseUnsavedDialog:true,backupRestoreAndReload:true});await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(`${output}/results.json`,JSON.stringify({headless:true,syntheticOnly:true,results,errors},null,2));console.log('Two Settings save, navigation, semantic dirty, Focus, backup/restore and reload workflows passed.');
}finally{await browser.close();await server.close();}
