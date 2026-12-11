import {beforeEach,expect,test,vi} from 'vitest';
import {ADAPTIVE_KEY,adaptiveDefaults,MINUTE,type AdaptiveStore} from '../src/frontend/utils/adaptive-types.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {prayerDefaults} from '../src/frontend/utils/prayer-times.ts';
import {calendarPreferences} from '../src/frontend/utils/islamic-calendar.ts';
import {activityRecord,tickAdaptive,extensionProposal,postponeActivity,reportActivity,reconcileAdaptive,recoverPersonalActivities,accessPreview} from '../src/frontend/utils/adaptive-actions.ts';
import {auditAdaptive,commitAdaptive,loadAdaptive,updateAdaptive,validateAdaptive} from '../src/frontend/utils/adaptive-store.ts';
import {pinnedActivities} from '../src/frontend/utils/adaptive-runtime.ts';
import {createFullBackup,restoreFullBackup,inspectFullBackup} from '../src/frontend/utils/data-backup.ts';
import {productivity,timer,T0} from './fixtures.ts';

const prayer=prayerDefaults(),calendar=calendarPreferences();
function fixture():AdaptiveStore {
 const s=adaptiveDefaults(),base=planSchedule(s.preferences,prayer,calendar,'2026-10-01',1,[],0).events.find(e=>e.activity==='lunch')!;
 s.preferences.enabled=true;s.events=[{...base,start:T0+20*MINUTE,from:T0+20*MINUTE,end:T0+55*MINUTE,through:T0+55*MINUTE,latest:T0+120*MINUTE}];s.lastTick=T0;return s;
}
beforeEach(()=>vi.stubGlobal('window',new EventTarget()));
test('an absent legacy schedule stays absent and disabled without changing any other storage',()=>{
 localStorage.setItem('preserved','original bytes');expect(loadAdaptive().preferences.enabled).toBe(false);expect(localStorage.getItem(ADAPTIVE_KEY)).toBeNull();expect(localStorage.length).toBe(1);
});
test('schema validation rejects malformed records, duplicate occurrences and unsafe settings without repair',()=>{
 const good=fixture();validateAdaptive(good);
 for(const mutate of [(s:AdaptiveStore)=>s.events.push(s.events[0]),(s:AdaptiveStore)=>{s.events[0].through=NaN;},(s:AdaptiveStore)=>{s.preferences.sleep.minimum=60;},(s:AdaptiveStore)=>{s.records[s.events[0].id]={...activityRecord(),state:'active'};}]){const s=structuredClone(good);mutate(s);expect(()=>validateAdaptive(s)).toThrow();}
 const raw='{"version":99}';localStorage.setItem(ADAPTIVE_KEY,raw);expect(()=>loadAdaptive()).toThrow();expect(localStorage.getItem(ADAPTIVE_KEY)).toBe(raw);
});
test('warning, start and firm stages are claimed once and survive serialized restart',()=>{
 let s=fixture(),first=tickAdaptive(s,T0+10*MINUTE,false);expect(first.notifications.map(n=>n.stage)).toEqual(['warning']);
 expect(tickAdaptive(first.store,T0+10*MINUTE,false).notifications).toEqual([]);
 s=JSON.parse(JSON.stringify(first.store));s.lastTick=T0+20*MINUTE-1000;const due=tickAdaptive(s,T0+20*MINUTE,false);expect(due.notifications.map(n=>n.stage)).toEqual(['start']);
 s=due.store;s.lastTick=T0+35*MINUTE-1000;const firm=tickAdaptive(s,T0+35*MINUTE,false);expect(firm.notifications.map(n=>n.stage)).toEqual(['boundary:0']);expect(tickAdaptive(firm.store,T0+35*MINUTE,false).notifications).toEqual([]);validateAdaptive(firm.store);
});
test.each(['restart','sleep/wake','expired'] as const)('a missed %s window never replays notification or enforcement',kind=>{
 const s=fixture();s.lastTick=kind==='restart'?null:T0;const tick=tickAdaptive(s,kind==='expired'?T0+90*MINUTE:T0+21*MINUTE,false);
 expect(tick.notifications).toEqual([]);expect(tick.store.records[s.events[0].id].state).toBe('missed');expect(tick.store.audit[0].detail).toContain('No completion');
});
test('postponement is bounded, previewed and cannot displace sleep or fixed commitments',()=>{
 const s=fixture(),id=s.events[0].id,proposal=extensionProposal(s,id,T0);
 expect(proposal.allowed).toBe(true);expect(proposal.changes[0].after-proposal.changes[0].before).toBe(15*MINUTE);
 const once=postponeActivity(s,id,T0);expect(extensionProposal(once,id,T0).allowed).toBe(false);expect(extensionProposal(once,id,T0,true,'Finish an imminent submission').allowed).toBe(true);
 const twice=postponeActivity(once,id,T0+1,true,'Finish an imminent submission');expect(extensionProposal(twice,id,T0+2,true,'Another extension').allowed).toBe(false);
 const sleep={...s.events[0],id:'2026-10-01:sleep-test',activity:'sleep-test',category:'sleep' as const,start:T0+60*MINUTE,from:T0+60*MINUTE,end:T0+80*MINUTE,through:T0+80*MINUTE,latest:T0+60*MINUTE};s.events.push(sleep);expect(extensionProposal(s,id,T0).allowed).toBe(false);expect(s.events[0].start).toBe(T0+20*MINUTE);
});
test('religiously anchored fasting boundaries cannot be extended by activity exceptions',()=>{
 const s=fixture();s.events[0]={...s.events[0],id:'2026-10-01:iftar',activity:'iftar'};expect(extensionProposal(s,s.events[0].id,T0,true,'A deadline-related request').allowed).toBe(false);
});
test.each(['working','breaking','paused'] as const)('starting an activity rejects %s without the real tracking-pause transition',mode=>{
 const s=fixture();expect(()=>reportActivity(s,s.events[0].id,'start',T0+20*MINUTE,mode,false)).toThrow();expect(s.records).toEqual({});
});
test.each(['idle','off_duty','tracking_paused'] as const)('personal activity in %s requires an explicit report and does not touch timer or productivity',mode=>{
 const state=timer({mode}),store=productivity(),before=JSON.stringify({state,store}),s=fixture(),id=s.events[0].id;
 const active=reportActivity(s,id,'start',T0+20*MINUTE,mode,false),done=reportActivity(active,id,'done',T0+25*MINUTE,mode,false);
 expect(done.records[id].state).toBe('done');expect(done.audit.map(a=>a.action)).toEqual(['user-reported-start','user-reported-done']);expect(JSON.stringify({state,store})).toBe(before);expect(()=>reportActivity(done,id,'start',T0+26*MINUTE,mode,false)).toThrow();
});
test('Salah suppresses personal notifications and pauses reported activity without extending permission windows',()=>{
 const s=fixture(),id=s.events[0].id;expect(tickAdaptive(s,T0+10*MINUTE,true).notifications).toEqual([]);
 expect(()=>reportActivity(s,id,'start',T0+20*MINUTE,'tracking_paused',true)).toThrow();
 const active=reportActivity(s,id,'start',T0+20*MINUTE,'tracking_paused',false),held=tickAdaptive(active,T0+22*MINUTE,true).store;
 expect(held.records[id].heldAt).toBe(T0+22*MINUTE);const resumed=tickAdaptive(held,T0+27*MINUTE,false).store;expect(resumed.records[id].heldMillis).toBe(5*MINUTE);expect(resumed.events).toEqual(s.events);
});
test('mock selective permissions cannot unlock, admit arbitrary activities or exceed their expiry',()=>{
 const s=fixture(),e=s.events[0];s.preferences.access.meals=true;const active=reportActivity(s,e.id,'start',T0+20*MINUTE,'tracking_paused',false);
 expect(accessPreview(active,e,'tracking_paused',false,T0+21*MINUTE)).toMatchObject({eligible:true,authorized:false,resource:'youtube',syntheticOnly:true});
 for(const [candidate,mode,salah,at] of [[{...e,source:'custom'},'tracking_paused',false,T0+21*MINUTE],[{...e,activity:'gym',category:'exercise'},'tracking_paused',false,T0+21*MINUTE],[e,'working',false,T0+21*MINUTE],[e,'tracking_paused',true,T0+21*MINUTE],[e,'tracking_paused',false,e.end]] as const)expect(accessPreview(active,candidate as typeof e,mode,salah,at).eligible).toBe(false);
});
test('postponed occurrences remain pinned through recalculation while unrelated historical records are retained',()=>{
 const s=postponeActivity(fixture(),fixture().events[0].id,T0),plan=planSchedule(s.preferences,prayer,calendar,'2026-10-01',14,s.events,T0,pinnedActivities(s));
 expect(plan.events.find(e=>e.id===s.events[0].id)).toEqual(s.events[0]);const restored=reconcileAdaptive(s,plan,T0);validateAdaptive(restored);
 const past={...s.events[0],date:'2025-10-01',id:'2025-10-01:lunch',start:T0-400*86400000,end:T0-400*86400000+MINUTE,from:T0-400*86400000,through:T0-400*86400000+MINUTE};
 expect(planSchedule(s.preferences,prayer,calendar,'2026-10-01',14,[past],T0).events.find(e=>e.id===past.id)).toEqual(past);
});
test('recovery disables only personal interruptions and retains original occurrences and audit',()=>{
 const s=fixture(),id=s.events[0].id,active=reportActivity(s,id,'start',T0+20*MINUTE,'tracking_paused',false),recovered=recoverPersonalActivities(active,T0+21*MINUTE,'Owner requested emergency recovery');
 expect(recovered.preferences.enabled).toBe(false);expect(recovered.events).toEqual(s.events);expect(recovered.records[id].state).toBe('skipped');expect(recovered.audit.at(-1)!.action).toBe('emergency-recovery');
});
test('distinct owner actions in one millisecond are audited separately while deadline exceptions cannot be replayed',()=>{
 let s=fixture();s.preferences.hybrid.maximumExtension=60;const id=s.events[0].id;
 s=auditAdaptive(auditAdaptive(s,'schedule','preferences-saved',T0,'First edit'),'schedule','preferences-saved',T0,'Second edit');expect(new Set(s.audit.map(a=>a.id)).size).toBe(2);
 const once=postponeActivity(s,id,T0,true,'Owner deadline exception');expect(extensionProposal(once,id,T0+1,true,'Owner deadline exception').allowed).toBe(false);expect(()=>postponeActivity(once,id,T0+1,true,'Owner deadline exception')).toThrow();
});
test('Web Locks serialize simultaneous schedule changes and compare-and-set rejects stale writers',async()=>{
 await Promise.all(Array.from({length:12},(_,i)=>updateAdaptive(s=>({...s,audit:[...s.audit,{id:String(i),event:'synthetic',action:'qualification',at:T0,detail:'Synthetic concurrent update'}]}))));
 expect(loadAdaptive().audit).toHaveLength(12);expect(()=>commitAdaptive(adaptiveDefaults(),null)).toThrow();expect(loadAdaptive().audit).toHaveLength(12);
});
test('full backup restores adaptive data exactly and legacy backups remain unchanged when the feature is absent',()=>{
 localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(productivity()));localStorage.setItem('jeqqi.timerState',JSON.stringify(timer()));
 const legacy=createFullBackup();expect(Object.hasOwn(legacy.localStorage,ADAPTIVE_KEY)).toBe(false);
 const s=fixture();commitAdaptive(s,null);const backup=createFullBackup();expect(inspectFullBackup(backup).localStorage[ADAPTIVE_KEY]).toBe(JSON.stringify(s));
 localStorage.removeItem(ADAPTIVE_KEY);restoreFullBackup(JSON.stringify(backup));expect(loadAdaptive()).toEqual(s);expect(createFullBackup().productivity).toEqual(backup.productivity);
 restoreFullBackup(JSON.stringify(legacy));expect(localStorage.getItem(ADAPTIVE_KEY)).toBeNull();expect(createFullBackup().productivity).toEqual(legacy.productivity);
});
