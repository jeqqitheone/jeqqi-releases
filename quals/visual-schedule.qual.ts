import {expect,test,vi} from 'vitest';
import {adaptiveDefaults,activity,daily,MINUTE,type Activity} from '../src/frontend/utils/adaptive-types.ts';
import {amendSchedule,preferencesOnDate,visualActivities} from '../src/frontend/utils/schedule-rules.ts';
import {draftForEvent,moveDraft,newScheduleActivity,duplicateScheduleActivity,previewScheduleEdit,acceptSchedulePreview} from '../src/frontend/utils/schedule-edits.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {validateAdaptive,commitAdaptive,loadAdaptive} from '../src/frontend/utils/adaptive-store.ts';
import {createFullBackup,restoreFullBackup} from '../src/frontend/utils/data-backup.ts';
import {tickAdaptive} from '../src/frontend/utils/adaptive-actions.ts';
import {reconcileAdaptive,activityRecord} from '../src/frontend/utils/adaptive-actions.ts';
import {prayerDefaults,prayerDay} from '../src/frontend/utils/prayer-times.ts';
import {calendarPreferences} from '../src/frontend/utils/islamic-calendar.ts';
import {localParts} from '../src/frontend/utils/adaptive-time.ts';
import {calendarBlocks,activityInk} from '../src/frontend/utils/schedule-canvas.ts';
import {contrast} from '../src/frontend/utils/personalization.ts';
import {productivity,timer,T0} from './fixtures.ts';
const prayer=prayerDefaults(),calendar=calendarPreferences(),date='2026-10-02',now=T0;
test('a night-sleep drag across midnight keeps the same morning routine and uses the intended civil date',()=>{
 const s=adaptiveDefaults();s.preferences.sleep.preferredBedtime='23:00';s.events=planSchedule(s.preferences,prayer,calendar,date,14,[],now).events;const e=s.events.find(e=>e.category==='sleep'&&e.date===date&&localParts(e.start,prayer.timezone).time==='23:00')!,draft=moveDraft(s.preferences,e,120);expect(draft.date).toBe(date);expect(draft.rule.time).toBe('01:00');const p=previewScheduleEdit(s,draft,prayer,calendar,now);expect(p.errors).toEqual([]);const night=p.plan.events.find(e=>e.date===date&&e.category==='sleep')!;expect(localParts(night.start,prayer.timezone)).toEqual({date,time:'01:00'});
});
test('editing a distant calendar period never cancels recorded planned activities outside the preview horizon',()=>{
 const s=fixture(),e=s.events.find(e=>e.activity==='gym'&&e.date===date)!;s.records[e.id]=activityRecord();const distant=planSchedule(s.preferences,prayer,calendar,'2026-11-01',14,s.events,now),next=reconcileAdaptive(s,distant,now);expect(next.records[e.id]).toEqual(s.records[e.id]);expect(next.events.find(n=>n.id===e.id)).toEqual(e);expect(next.audit).toEqual(s.audit);
});
test('duplicating a moved one-off creates an independent occurrence on its displayed date',()=>{
 const original={...newScheduleActivity(date,'15:00','Reading'),occurrenceUid:`${date}:old`},copy=duplicateScheduleActivity(original,'2026-10-03');expect(copy.id).not.toBe(original.id);expect(copy.occurrenceUid).toBeUndefined();expect(copy.recurrence.dates).toEqual(['2026-10-03']);const s=fixture(),p=previewScheduleEdit(s,{date:'2026-10-03',scope:'series',rule:copy,operation:'save',isNew:true},prayer,calendar,now);expect(p.errors).toEqual([]);
});
test('semantic colors always choose accessible ink, and simultaneous blocks receive separate lanes',()=>{
 for(const color of ['#60a5fa','#fbbf24','#ddd6fe','#a5b4fc','#000000','#ffffff','#5eead4','#777777'])expect(contrast(color,activityInk(color))).toBeGreaterThanOrEqual(4.5);
 const s=fixture(),e=s.events.find(e=>e.activity==='gym')!,other={...e,id:`${date}:overlap`,activity:'overlap',start:e.start+15*MINUTE,end:e.end+15*MINUTE};const blocks=calendarBlocks([e,other],date,prayer.timezone);expect(blocks.map(b=>b.lane)).toEqual([0,1]);expect(blocks.every(b=>b.lanes===2)).toBe(true);expect(blocks[0].height).toBe(60);
});
test('a post-Fajr sleep drag changes only its scoped preferred start and retains the total sleep target',()=>{
 const s=adaptiveDefaults();s.preferences.sleep.earliestBedtime='23:30';s.events=planSchedule(s.preferences,prayer,calendar,date,14,[],now).events;const post=s.events.find(e=>e.category==='sleep'&&e.date===date&&e.start>prayerDay(prayer,date)[0].at)!;expect(post).toBeDefined();const draft=moveDraft(s.preferences,post,15),p=previewScheduleEdit(s,draft,prayer,calendar,now);expect(p.errors).toEqual([]);expect(preferencesOnDate(p.preferences,date).sleep.preferredPostFajr).toBe(localParts(post.start+15*MINUTE,prayer.timezone).time);expect(preferencesOnDate(p.preferences,date).sleep.target).toBe(510);expect(preferencesOnDate(p.preferences,'2026-10-03').sleep.preferredPostFajr).toBeUndefined();
});
function fixture(){const s=adaptiveDefaults();s.preferences.enabled=true;s.preferences.sleep.enabled=false;s.preferences.sleep.tahajjud=false;s.preferences.routines.forEach(a=>a.enabled=false);s.preferences.activities=[{...activity('gym','Gym','exercise'),mode:'fixed',time:'09:00',duration:60,minimum:30,maximum:90},{...activity('shower','Shower','hygiene'),mode:'relative',anchor:{id:'gym',edge:'end',offset:0},earliest:'00:00',latest:'23:59'}];s.events=planSchedule(s.preferences,prayer,calendar,date,14,[],now).events;return s;}
test.each(['occurrence','following','series'] as const)('%s edits retain series identity and their date scope',scope=>{
 const s=fixture(),e=s.events.find(e=>e.activity==='gym'&&e.date==='2026-10-04')!,edit=draftForEvent(s.preferences,e);edit.scope=scope;edit.rule.time='10:00';const p=previewScheduleEdit(s,edit,prayer,calendar,now);expect(p.errors).toEqual([]);const saved=acceptSchedulePreview(s,p,prayer,calendar,now);validateAdaptive(saved);
 const plan=planSchedule(saved.preferences,prayer,calendar,date,31,[],now),gym=(d:string)=>localParts(plan.events.find(e=>e.activity==='gym'&&e.date===d)!.start,prayer.timezone).time;
 expect(gym('2026-10-04')).toBe('10:00');expect(gym('2026-10-05')).toBe(scope==='occurrence'?'09:00':'10:00');expect(gym('2026-10-03')).toBe(scope==='series'?'10:00':'09:00');expect(saved.preferences.activities[0].id).toBe('gym');
});
test('moving Gym recalculates its relative shower while unrelated fixed appointments remain unchanged',()=>{
 const s=fixture();s.preferences.activities.push({...activity('class','Class','school'),mode:'fixed',time:'16:00'});s.events=planSchedule(s.preferences,prayer,calendar,date,14,[],now).events;const e=s.events.find(e=>e.activity==='gym')!,draft=moveDraft(s.preferences,e,60),p=previewScheduleEdit(s,draft,prayer,calendar,now);expect(p.errors).toEqual([]);expect(p.changes.some(c=>c.name==='Shower')).toBe(true);expect(p.plan.events.find(n=>n.activity==='shower'&&n.date===date)!.start).toBe(e.through+60*MINUTE);expect(p.plan.events.find(n=>n.activity==='class')!.start).toBe(s.events.find(n=>n.activity==='class')!.start);
});
test('a relative drag changes its offset and explicit mode conversion is required to become fixed',()=>{
 const s=fixture(),e=s.events.find(e=>e.activity==='shower')!,draft=moveDraft(s.preferences,e,15),p=previewScheduleEdit(s,draft,prayer,calendar,now);expect(p.errors).toEqual([]);expect(p.preferences.overrides[date].shower!.mode).toBe('relative');expect(p.preferences.overrides[date].shower!.anchor.offset).toBe(15);draft.rule.mode='fixed';expect(previewScheduleEdit(s,draft,prayer,calendar,now).preferences.overrides[date].shower!.mode).toBe('fixed');
});
test('duration resizing changes the scheduling rule and dependent start, not just presentation',()=>{
 const s=fixture(),e=s.events.find(e=>e.activity==='gym')!,p=previewScheduleEdit(s,moveDraft(s.preferences,e,15,0,true),prayer,calendar,now);expect(p.errors).toEqual([]);expect(p.preferences.overrides[date].gym!.duration).toBe(75);expect(p.plan.events.find(n=>n.activity==='shower')!.start).toBe(e.through+15*MINUTE);
});
test('one-day overrides take precedence over later series changes',()=>{
 const s=fixture();s.preferences.overrides['2026-10-05']={gym:{...s.preferences.activities[0],time:'11:00'}};const e=s.events.find(e=>e.activity==='gym')!,edit=draftForEvent(s.preferences,e);edit.scope='series';edit.rule.time='10:00';const p=previewScheduleEdit(s,edit,prayer,calendar,now);expect(localParts(p.plan.events.find(e=>e.activity==='gym'&&e.date==='2026-10-05')!.start,prayer.timezone).time).toBe('11:00');
});
test('cross-day moves preserve a stable occurrence UID and reject destination collisions',()=>{
 const s=fixture(),e=s.events.find(e=>e.activity==='gym')!,draft=moveDraft(s.preferences,e,0,1);expect(previewScheduleEdit(s,draft,prayer,calendar,now).errors.length).toBeGreaterThan(0);
 s.preferences.activities[0].recurrence={...daily(),weekdays:[],dates:[date]};s.events=planSchedule(s.preferences,prayer,calendar,date,14,[],now).events;const p=previewScheduleEdit(s,moveDraft(s.preferences,s.events.find(e=>e.activity==='gym')!,0,1),prayer,calendar,now);expect(p.errors).toEqual([]);expect(p.plan.events.find(n=>n.activity==='gym'&&n.date==='2026-10-03')!.uid).toBe(e.id);expect(p.preferences.overrides[date].gym).toBeNull();
});
test('creation and removal preserve accounting and never delete activity history',()=>{
 const s=fixture(),store=productivity(),state=timer(),original=JSON.stringify({store,state}),rule=newScheduleActivity(date,'14:00','Reading'),p=previewScheduleEdit(s,{date,scope:'series',rule,operation:'save',isNew:true},prayer,calendar,now);expect(p.errors).toEqual([]);const saved=acceptSchedulePreview(s,p,prayer,calendar,now),event=saved.events.find(e=>e.activity===rule.id)!;const edit={...draftForEvent(saved.preferences,event),scope:'series' as const,operation:'remove' as const},removed=acceptSchedulePreview(saved,previewScheduleEdit(saved,edit,prayer,calendar,now),prayer,calendar,now);expect(removed.preferences.activities.some(a=>a.id===rule.id)).toBe(true);expect(removed.events.some(e=>e.activity===rule.id)).toBe(false);expect(JSON.stringify({store,state})).toBe(original);
});
test('elapsed events and stale preference revisions cannot be overwritten',()=>{
 const s=fixture(),e=s.events.find(e=>e.activity==='gym')!,p=previewScheduleEdit(s,moveDraft(s.preferences,e,15),prayer,calendar,now);expect(previewScheduleEdit(s,moveDraft(s.preferences,e,15),prayer,calendar,e.start+MINUTE).errors.length).toBeGreaterThan(0);expect(()=>acceptSchedulePreview({...s,preferences:{...s.preferences,grid:30}},p,prayer,calendar,now)).toThrow();
});
test('Salah and Suhur remain in the engine but never become ordinary personal blocks',()=>{
 const s=adaptiveDefaults();s.preferences.fasting.enabled=true;s.preferences.fasting.weekdays=[0,1,2,3,4,5,6];const plan=planSchedule(s.preferences,prayer,calendar,date,14,[],now),visible=visualActivities(plan.events);expect(plan.events.some(e=>e.category==='salah')).toBe(true);expect(plan.events.some(e=>e.activity==='suhur')).toBe(true);expect(visible.some(e=>e.category==='salah'||e.activity==='suhur')).toBe(false);expect(visible.some(e=>e.activity==='lunch')).toBe(false);
});
test('sleep and Tahajjud revisions retain prayer anchors and minimum opportunity constraints',()=>{
 const s=adaptiveDefaults();s.events=planSchedule(s.preferences,prayer,calendar,date,14,[],now).events;const e=s.events.find(e=>e.activity==='tahajjud')!,p=previewScheduleEdit(s,moveDraft(s.preferences,e,-15),prayer,calendar,now);expect(p.errors).toEqual([]);expect(preferencesOnDate(p.preferences,date).sleep.wakeBeforeFajr).toBe(45);expect(p.plan.days[0].wake).toBe(prayerDay(prayer,date)[0].at-45*MINUTE);
 const night=s.events.find(e=>e.category==='sleep'&&e.date===date)!;const draft=draftForEvent(s.preferences,night);draft.rule.duration=400;expect(previewScheduleEdit(s,draft,prayer,calendar,now).errors.length).toBeGreaterThan(0);
});
test('new optional metadata and rules round-trip through the existing full backup without touching legacy values',()=>{
 vi.stubGlobal('window',new EventTarget());localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(productivity()));localStorage.setItem('jeqqi.timerState',JSON.stringify(timer()));const s=fixture(),e=s.events.find(e=>e.activity==='gym')!,draft=moveDraft(s.preferences,e,15);draft.scope='following';draft.rule.color='#3366aa';const saved=acceptSchedulePreview(s,previewScheduleEdit(s,draft,prayer,calendar,now),prayer,calendar,now);commitAdaptive(saved,null);const backup=createFullBackup();restoreFullBackup(JSON.stringify(backup));expect(loadAdaptive()).toEqual(saved);expect(createFullBackup().productivity).toEqual(backup.productivity);
});
test.each(['none','notify','hybrid','lock'] as const)('attention %s cannot activate an OS lock or alter Work',mode=>{
 const s=fixture();s.preferences.activities[0].attention={mode,minimum:10,postpone:true,maximum:30,style:'full-window',lockEnabled:false};const e=planSchedule(s.preferences,prayer,calendar,date,14,[],now).events.find(e=>e.activity==='gym')!;s.events=[e];s.lastTick=e.start-1000;const atStart=tickAdaptive(s,e.start,false);atStart.store.lastTick=e.start+15*MINUTE-1000;const later=tickAdaptive(atStart.store,e.start+15*MINUTE,false);expect(atStart.notifications).toHaveLength(mode==='none'?0:1);expect(later.notifications).toHaveLength(mode==='hybrid'?1:0);expect(e.attention!.lockEnabled).toBe(false);expect(e.enforcement).toBe(mode==='lock'?'notify':mode==='hybrid'?'persistent':mode);
});
test('invalid revision schemas and any attempted lock activation are rejected',()=>{
 const s=fixture();s.preferences=amendSchedule(s.preferences,{activity:'gym',value:s.preferences.activities[0]},date,'following');validateAdaptive(s);const bad=structuredClone(s);bad.preferences.rules![0].from='not-a-date';expect(()=>validateAdaptive(bad)).toThrow();const unsafe=structuredClone(s);unsafe.preferences.activities[0].attention={mode:'lock',minimum:10,postpone:true,maximum:30,style:'panel',lockEnabled:true as false};expect(()=>validateAdaptive(unsafe)).toThrow();
});
