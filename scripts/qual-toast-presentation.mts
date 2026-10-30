import assert from "node:assert/strict";
import {readFile,writeFile} from "node:fs/promises";
import {chromium} from "playwright-core";
import {prayerNotification,PRAYER_PASSAGE_SOURCES} from "../src/frontend/utils/prayer-alerts.ts";
import {SALAHS} from "../src/frontend/utils/prayer-times.ts";

const session=JSON.parse(await readFile('src-tauri/target/current-toast-native.json','utf8'));
assert(/^toast-native-\d+$/.test(session.label)&&session.profile.includes('qualification-profiles'));
const out=(await readFile('src-tauri/target/current-ui-refinement.txt','utf8')).trim();
const browser=await chromium.connectOverCDP(`http://127.0.0.1:${session.port}`),page=browser.contexts()[0].pages().find(p=>p.url().startsWith('http://tauri.localhost'))!;
const snapshot=()=>page.evaluate(async()=>{const app=window as any;return {store:localStorage.getItem('thirdtimer_productivity_v1'),timer:localStorage.getItem('jeqqi.timerState'),salah:localStorage.getItem('jeqqi.salah'),dev:await app.__TAURI__.core.invoke('cold_turkey_dev_control',{enabled:null}),guard:await app.__TAURI__.core.invoke('salah_guard_get')};});
const before=await snapshot();assert(before.dev.dev&&!before.dev.realEnabled&&before.guard.record===null);assert.equal(JSON.parse(before.store!).tasks.length,0);assert(!['working','breaking'].includes(JSON.parse(before.timer??'null')?.mode));
const checks=[];
for(const [i,name] of SALAHS.entries()){
 const message=prayerNotification(name,undefined,undefined,()=>(i+.1)/SALAHS.length);assert(!/excerpt|Sahih International/i.test(message.body));assert(message.body.length<=280);
 await page.evaluate(async options=>{await (window as any).__TAURI__.core.invoke('plugin:notification|notify',{options});},message);
 await page.waitForTimeout(1400);
 const status=await page.evaluate(async probe=>(window as any).__TAURI__.core.invoke('prayer_notification_status',{probe}),message);
 assert(status.enabled&&status.historyMatches>0);checks.push({prayer:name,...message,status});
}
const after=await snapshot();assert.equal(after.store,before.store);assert.equal(after.timer,before.timer);assert.equal(after.salah,before.salah);assert.equal(after.guard.record,null);
await writeFile(`${out}/native-toast-presentation.json`,JSON.stringify({passed:5,checks,profile:session.profile,metadata:PRAYER_PASSAGE_SOURCES,accountingUnchanged:true,notificationCenterConfirmed:true,visibleBannerConfirmed:false,backendExecutable:session.executable,formatter:'current uncommitted prayerNotification',note:'The existing registered Toast Dev backend was exercised in a disposable empty profile; the new executable is built separately.'},null,2));
console.log(JSON.stringify({passed:5,notificationCenterConfirmed:true,accountingUnchanged:true,profile:session.profile}));
// Disconnect the observer without closing the separate native application.
process.exit(0);
