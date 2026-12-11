import {test,expect} from 'vitest';
import {activity,adaptiveDefaults,MINUTE} from '../src/frontend/utils/adaptive-types.ts';
import {prayerDefaults,prayerDay} from '../src/frontend/utils/prayer-times.ts';
import {calendarPreferences} from '../src/frontend/utils/islamic-calendar.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {salahPlanningDefaults,prayerPlanningDay,prayerCalendarGeometry} from '../src/frontend/utils/schedule-prayers.ts';
import {validateAdaptive,validateAdaptivePreferences} from '../src/frontend/utils/adaptive-store.ts';
import {localParts} from '../src/frontend/utils/adaptive-time.ts';
import {dayTimeline} from '../src/frontend/utils/schedule-canvas.ts';
import {previewPrayerPlanning,acceptPrayerPlanning} from '../src/frontend/utils/prayer-schedule-review.ts';
import {canApplySchedulePreview} from '../src/frontend/utils/schedule-edits.ts';
import {tickAdaptive} from '../src/frontend/utils/adaptive-actions.ts';
import {createFullBackup,restoreFullBackup} from '../src/frontend/utils/data-backup.ts';
import {productivity,timer} from './fixtures.ts';
const date='2026-11-07',prayer=prayerDefaults(),calendar=calendarPreferences();
const preferences=()=>{const p=adaptiveDefaults().preferences;p.sleep.enabled=false;p.sleep.tahajjud=false;p.routines.forEach(a=>a.enabled=false);return p;};
test.each([['Asr','gym','Gym'],['Dhuhr','lunch-test','Lunch'],['Maghrib','dinner-test','Dinner'],['Isha','free-test','Free Period'],['Fajr','dawn','Before dawn']])('flexible %s conflict moves beyond the reserved interval without shortening the activity', (name,id,title)=>{
 const p=preferences();p.salah=salahPlanningDefaults();const at=prayerDay(prayer,date).find(e=>e.name===name)!.at;
 const time=localParts(at-20*MINUTE,prayer.timezone).time;p.activities=[{...activity(id,title),time,earliest:time,latest:localParts(at+120*MINUTE,prayer.timezone).time,duration:60,minimum:60,maximum:60}];
 const plan=planSchedule(p,prayer,calendar,date,1,[],0),e=plan.events.find(e=>e.activity===id)!,reserved=plan.events.find(e=>e.activity==='prayer-'+name)!;
 expect(e.start).toBeGreaterThanOrEqual(reserved.through);expect(e.end-e.start).toBe(60*MINUTE);expect(plan.conflicts.some(c=>c.message.includes('reserved '+name))).toBe(true);
});
test('prayer preparation and travel are separate from the lock minimum and private history',()=>{
 const p=preferences();p.salah=salahPlanningDefaults();p.salah.prayers.Asr={preparation:5,duration:25,travelBefore:10,travelAfter:15,congregationBefore:5,congregationAfter:5};
 const day=prayerPlanningDay(p,prayer,date),at=day.prayers.find(e=>e.name==='Asr')!.at,w=day.windows.find(w=>w.id==='prayer-Asr')!;
 expect(w.start).toBe(at);expect(w.from).toBe(at-20*MINUTE);expect(w.through).toBe(at+45*MINUTE);expect(prayer.minimumMinutes).toBe(15);
});
test('legacy preferences load without normalization and malformed planning settings fail loudly',()=>{
 const store=adaptiveDefaults();delete store.preferences.salah;const before=JSON.stringify(store);validateAdaptive(store);expect(JSON.stringify(store)).toBe(before);
 const p=preferences();p.salah=salahPlanningDefaults();p.salah.prayers.Fajr.duration=-1;expect(()=>validateAdaptivePreferences(p)).toThrow();
 p.salah=null as never;expect(()=>prayerPlanningDay(p,prayer,date)).toThrow();
});
test('actual Isha marker stays at entry while delayed lock and chosen performance window remain separate',()=>{
 const p=preferences();p.salah=salahPlanningDefaults();p.salah.ishaTiming='lock';const settings={...prayer,enabled:true,ishaLockTiming:'first_third' as const};
 const d=prayerPlanningDay(p,settings,date),isha=d.prayers.find(e=>e.name==='Isha')!,performance=d.windows.find(w=>w.id==='prayer-Isha')!;
 expect(performance.start).toBeGreaterThan(isha.at);expect(d.delayed!.at).toBe(performance.start);
 const g=prayerCalendarGeometry(p,settings,date);expect(g.markers.find(m=>m.name==='Isha')!.at).toBe(isha.at);expect(g.delayed.some(m=>m.at===performance.start)).toBe(true);
});
test('hiding markers never changes scheduling constraints or activity positions',()=>{
 const p=preferences();p.salah=salahPlanningDefaults();p.activities=[{...activity('gym','Gym'),time:'14:00',duration:60,minimum:60,maximum:60}];
 const before=planSchedule(p,prayer,calendar,date,1,[],0);p.salah.showTimes=false;p.salah.showWindows=false;
 expect(planSchedule(p,prayer,calendar,date,1,[],0)).toEqual(before);expect(prayerCalendarGeometry(p,prayer,date).markers).toHaveLength(0);
});
test('fixed prayer conflicts preserve the appointment and block unsafe confirmation',()=>{
 const s=adaptiveDefaults();s.preferences=preferences();const at=prayerDay(prayer,date).find(e=>e.name==='Asr')!.at;
 s.preferences.salah=salahPlanningDefaults();s.preferences.salah.enabled=false;s.preferences.activities=[{...activity('gym','Gym'),mode:'fixed',time:localParts(at,prayer.timezone).time}];
 const proposal=previewPrayerPlanning(s,{...s.preferences.salah,enabled:true},prayer,calendar,date,Date.parse(date+'T05:00Z'));
 expect(proposal.warnings.some(c=>c.review&&c.message.includes('reserved Asr')&&c.recommendation.includes('Reserved interval'))).toBe(true);expect(canApplySchedulePreview(proposal)).toBe(false);
 expect(proposal.plan.events.find(e=>e.activity==='gym')!.start).toBe(proposal.before.events.find(e=>e.activity==='gym')!.start);expect(()=>acceptPrayerPlanning(s,proposal,prayer,calendar,Date.parse(date+'T05:00Z'))).toThrow();
});
test('prayer reflow preserves relative chains and unrelated appointments and is staged until confirmation',()=>{
 const s=adaptiveDefaults();s.preferences=preferences();s.preferences.salah=salahPlanningDefaults();s.preferences.salah.enabled=false;
 const at=prayerDay(prayer,date).find(e=>e.name==='Asr')!.at,time=localParts(at-20*MINUTE,prayer.timezone).time;
 s.preferences.activities=[{...activity('gym','Gym'),time,earliest:time,latest:'18:00',duration:60,minimum:60,maximum:60},{...activity('shower','Shower'),mode:'relative',earliest:'00:00',latest:'23:59',anchor:{id:'gym',edge:'end',offset:0}},{...activity('reading','Reading'),mode:'fixed',time:'09:00'}];
 const now=Date.parse(date+'T05:00Z');s.events=planSchedule(s.preferences,prayer,calendar,date,14,[],now).events;const original=JSON.stringify(s),proposal=previewPrayerPlanning(s,{...s.preferences.salah,enabled:true},prayer,calendar,date,now);
 expect(JSON.stringify(s)).toBe(original);expect(canApplySchedulePreview(proposal)).toBe(true);
 const gym=proposal.plan.events.find(e=>e.date===date&&e.activity==='gym')!,shower=proposal.plan.events.find(e=>e.date===date&&e.activity==='shower')!;
 expect(shower.start).toBe(gym.through);expect(proposal.changes.some(c=>c.name==='Shower')).toBe(true);expect(proposal.changes.some(c=>c.name==='Reading')).toBe(false);
 const saved=acceptPrayerPlanning(s,proposal,prayer,calendar,now);validateAdaptive(saved);const restored=JSON.parse(JSON.stringify(saved));validateAdaptive(restored);expect(restored).toEqual(saved);expect(saved.records).toEqual(s.records);expect(saved.preferences.fasting).toEqual(s.preferences.fasting);
});
test.each(['2026-01-15','2026-06-15','2026-03-08','2026-11-01'])('markers and reservations use the selected date and elapsed DST geometry on %s',day=>{
 const p=preferences(),g=prayerCalendarGeometry(p,prayer,day),axis=dayTimeline(day,prayer.timezone);
 expect(g.markers).toHaveLength(5);for(const m of g.markers){expect(m.at).toBe(prayerDay(prayer,day).find(e=>e.name===m.name)!.at);expect(m.top*MINUTE).toBe(m.at-axis.start);expect(m.top).toBeGreaterThanOrEqual(0);expect(m.top).toBeLessThan(axis.minutes);}
 const special=({'2026-03-08':1380,'2026-11-01':1500} as Record<string,number>)[day];special&&expect(axis.minutes).toBe(special);
});
test('season, location, time zone, calculation, madhhab and adjustments are never stale',()=>{
 const p=preferences(),base=prayerCalendarGeometry(p,prayer,date).markers.map(m=>m.at),summer=prayerCalendarGeometry(p,prayer,'2026-06-15').markers.map(m=>localParts(m.at,prayer.timezone).time);
 expect(summer).not.toEqual(base.map(at=>localParts(at,prayer.timezone).time));
 for(const settings of [{...prayer,latitude:51.5072,longitude:-.1276,timezone:'Europe/London'},{...prayer,method:'Egyptian' as const},{...prayer,madhab:'Hanafi' as const},{...prayer,adjustments:{...prayer.adjustments,Asr:10}}]){
  const g=prayerCalendarGeometry(p,settings,date);expect(g.markers.map(m=>m.at)).toEqual(prayerDay(settings,date).map(m=>m.at));expect(g.markers.map(m=>m.at)).not.toEqual(base);
 }
});
test('Friday congregation travel is optional, per-date and distinct from actual Dhuhr',()=>{
 const p=preferences();p.salah=salahPlanningDefaults();p.salah.jumuah={enabled:true,time:'13:30',offset:0,duration:45,preparation:10,travelBefore:15,travelAfter:20};
 const friday=prayerPlanningDay(p,prayer,'2026-11-13'),w=friday.windows.find(w=>w.kind==='jumuah')!;
 expect(localParts(w.start,prayer.timezone).time).toBe('13:30');expect(w.start-w.from).toBe(25*MINUTE);expect(w.through-w.start).toBe(65*MINUTE);expect(prayerPlanningDay(p,prayer,date).windows.some(w=>w.kind==='jumuah')).toBe(false);
 expect(friday.prayers.find(e=>e.name==='Dhuhr')!.at).toBe(prayerDay(prayer,'2026-11-13').find(e=>e.name==='Dhuhr')!.at);
});
test('lock enforcement remains independent and its minimum cannot be shortened by planning settings',()=>{
 const p=preferences();p.salah=salahPlanningDefaults();p.salah.prayers.Asr.duration=5;
 const off=prayerPlanningDay(p,{...prayer,minimumMinutes:45},date).windows.find(w=>w.id==='prayer-Asr')!;expect(off.through-off.start).toBe(5*MINUTE);
 const on=prayerPlanningDay(p,{...prayer,enabled:true,minimumMinutes:45},date).windows.find(w=>w.id==='prayer-Asr')!;expect(on.through-on.start).toBe(45*MINUTE);
 p.salah.enabled=false;expect(prayerPlanningDay(p,{...prayer,enabled:true},date).windows).toHaveLength(5);expect(prayerPlanningDay(p,prayer,date).windows).toHaveLength(0);
});
test('Tahajjud remains 30 minutes before Fajr and insufficient sleep is reported explicitly',()=>{
 const p=adaptiveDefaults().preferences;p.salah=salahPlanningDefaults();p.sleep.earliestBedtime='23:30';p.sleep.split=false;const plan=planSchedule(p,prayer,calendar,date,1,[],0),fajr=prayerDay(prayer,date)[0].at;
 expect(plan.days[0].wake).toBe(fajr-30*MINUTE);expect(plan.events.find(e=>e.date===date&&e.activity==='tahajjud')!.start).toBe(fajr-30*MINUTE);expect(plan.days[0].sleepMinutes).toBeLessThan(p.sleep.minimum);expect(plan.conflicts.some(c=>c.id.includes('sleep-shortfall')&&c.review)).toBe(true);expect(p.sleep.target).toBe(510);
});
test('Salah planning never creates notifications, acknowledgments or productivity transactions',()=>{
 const s=adaptiveDefaults();s.preferences=preferences();s.preferences.enabled=true;s.preferences.salah=salahPlanningDefaults();s.events=planSchedule(s.preferences,prayer,calendar,date,1,[],0).events.filter(e=>e.source==='salah');
 const raw=JSON.stringify(s.preferences),at=s.events[0].start,processed=tickAdaptive({...s,lastTick:at},at,false);
 expect(processed.notifications).toEqual([]);expect(processed.store.records).toEqual({});expect(processed.store.audit).toEqual([]);expect(JSON.stringify(processed.store.preferences)).toBe(raw);
 const future=planSchedule(s.preferences,prayer,calendar,date,1,s.events,at+MINUTE);expect(future.events.find(e=>e.id===s.events[0].id)).toEqual(s.events[0]);
});
test('established full backup and restore retain prayer planning and original accounting using synthetic records',()=>{
 const s=adaptiveDefaults();s.preferences.salah=salahPlanningDefaults();s.preferences.salah.prayers.Asr.travelBefore=15;s.preferences.salah.jumuah.time='13:30';s.events=planSchedule(s.preferences,prayer,calendar,date,1,[],0).events;
 const raw=JSON.stringify(s);localStorage.setItem('jeqqi.adaptive.v1',raw);localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(productivity()));localStorage.setItem('jeqqi.timerState',JSON.stringify(timer()));
 const backup=createFullBackup(timer());localStorage.removeItem('jeqqi.adaptive.v1');restoreFullBackup(JSON.stringify(backup));expect(localStorage.getItem('jeqqi.adaptive.v1')).toBe(raw);expect(JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!)).toEqual(backup.productivity);expect(JSON.parse(localStorage.getItem('jeqqi.timerState')!)).toEqual(backup.timerState);validateAdaptive(JSON.parse(localStorage.getItem('jeqqi.adaptive.v1')!));
});
test('a prayer planning review beyond the existing horizon fails clearly without saving or truncating',()=>{
 const s=adaptiveDefaults(),raw=JSON.stringify(s);expect(()=>previewPrayerPlanning(s,salahPlanningDefaults(),prayer,calendar,'2028-01-01',Date.parse(date+'T05:00Z'))).toThrow(/366-day/);expect(JSON.stringify(s)).toBe(raw);
});
test('cross-midnight northern-latitude prayers stay on their actual civil day without fabricated entries',()=>{
 const p=preferences(),settings={...prayer,latitude:64.1466,longitude:-21.9426,timezone:'Atlantic/Reykjavik'},day='2026-06-15',axis=dayTimeline(day,settings.timezone),g=prayerCalendarGeometry(p,settings,day);
 expect(g.markers.every(m=>m.at>=axis.start&&m.at<axis.end&&m.top>=0&&m.top<axis.minutes)).toBe(true);expect(g.markers.some(m=>m.name==='Isha'&&m.date==='2026-06-14')).toBe(true);
 expect(g.markers.some(m=>m.at===prayerDay(settings,day).find(e=>e.name==='Maghrib')!.at)).toBe(false);
});
