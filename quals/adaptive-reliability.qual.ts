import {expect,test} from 'vitest';
import {adaptiveDefaults,activity,daily,MINUTE} from '../src/frontend/utils/adaptive-types.ts';
import {wallTimes,localParts,shiftCivil,occurs} from '../src/frontend/utils/adaptive-time.ts';
import {fastingDay} from '../src/frontend/utils/adaptive-fasting.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {validateAdaptive,validateAdaptivePreferences} from '../src/frontend/utils/adaptive-store.ts';
import {prayerDefaults,prayerDay} from '../src/frontend/utils/prayer-times.ts';
import {calendarPreferences,hijriDate} from '../src/frontend/utils/islamic-calendar.ts';

const prayer=prayerDefaults(),calendar=calendarPreferences(),date='2026-11-05';
const year=Array.from({length:400},(_,i)=>shiftCivil('2026-01-01',i));
test.each(['2026-03-01','2026-10-25','2026-06-15','2026-12-15'])('a complete month beginning %s has finite, unique, valid occurrences',start=>{
 const s=adaptiveDefaults(),plan=planSchedule(s.preferences,prayer,calendar,start,31,[],0);s.events=plan.events;validateAdaptive(s);expect(plan.days).toHaveLength(31);expect(new Set(plan.events.map(e=>e.id)).size).toBe(plan.events.length);
 for(const day of plan.days)expect(day.wake).toBe(prayerDay(prayer,day.date)[0].at-30*MINUTE);
});
test('one-day overrides change a non-recurring day without mutating weekday rules or adjacent dates',()=>{
 const p=adaptiveDefaults().preferences,gym={...activity('gym','Gym','exercise'),mode:'fixed' as const,time:'15:00',recurrence:{...daily(),weekdays:[1,3,5]}};p.activities=[gym];p.overrides['2026-11-07']={gym:{...gym,time:'16:00'}};
 const plan=planSchedule(p,prayer,calendar,'2026-11-06',4,[],0);expect(plan.events.find(e=>e.date==='2026-11-07'&&e.activity==='gym')!.start).toBe(wallTimes('2026-11-07','16:00',prayer.timezone)[0]);expect(plan.events.some(e=>e.date==='2026-11-08'&&e.activity==='gym')).toBe(false);expect(p.activities[0].recurrence.weekdays).toEqual([1,3,5]);
});
test('location, timezone and calculation changes update future anchors and preserve old occurrence timestamps',()=>{
 const p=adaptiveDefaults().preferences;p.activities=[{...activity('class','Class','school'),mode:'fixed',time:'15:00'}];
 const old=planSchedule(p,prayer,calendar,date,14,[],0),historic=old.events.find(e=>e.date===date&&e.activity==='breakfast')!;
 const changed={...prayer,timezone:'Europe/London',latitude:51.5074,longitude:-0.1278,method:'MuslimWorldLeague' as const};
 const next=planSchedule(p,changed,calendar,date,14,old.events,historic.through+MINUTE);expect(next.events.find(e=>e.id===historic.id)).toEqual(historic);
 for(const e of next.events.filter(e=>e.date>date&&e.activity==='class'))expect(localParts(e.start,'Europe/London').time).toBe('15:00');expect(next.days[1].wake).toBe(prayerDay(changed,next.days[1].date)[0].at-30*MINUTE);
});
test('impossible sleep remains an explicit shortfall instead of moving fixed appointments',()=>{
 const p=adaptiveDefaults().preferences;p.sleep.earliestBedtime='23:30';p.sleep.split=false;p.activities=[{...activity('late','Late class','school'),mode:'fixed',time:'23:30',duration:90,minimum:90,maximum:90}];
 const plan=planSchedule(p,prayer,calendar,date,2,[],0);expect(plan.days[0].sleepMinutes).toBeLessThan(p.sleep.minimum);expect(plan.conflicts.some(c=>c.id===`${date}:sleep-shortfall`)).toBe(true);expect(localParts(plan.events.find(e=>e.date===date&&e.activity==='late')!.start,prayer.timezone).time).toBe('23:30');
});
test('replanning frozen sleep does not duplicate or lose its planned opportunity',()=>{
 const p=adaptiveDefaults().preferences,first=planSchedule(p,prayer,calendar,date,2,[],0),sleep=first.events.filter(e=>e.date===date&&e.category==='sleep');
 const at=Math.max(...sleep.map(e=>e.through))+MINUTE,next=planSchedule(p,prayer,calendar,date,2,first.events,at);expect(next.days[0].sleepMinutes).toBe(first.days[0].sleepMinutes);for(const e of sleep)expect(next.events.find(n=>n.id===e.id)).toEqual(e);
});
test('a small sleep-target remainder is reported rather than inventing a few-minute sleep segment',()=>{
 const p=adaptiveDefaults().preferences,plan=planSchedule(p,prayer,calendar,'2026-10-01',14,[],0);expect(plan.events.filter(e=>e.category==='sleep').every(e=>e.sleepOpportunity>=45)).toBe(true);expect(plan.days[0].sleepMinutes).toBeGreaterThanOrEqual(p.sleep.minimum);
});
test('meal placement considers a preceding meal rather than crowding two flexible meals together',()=>{
 const p=adaptiveDefaults().preferences;p.sleep.enabled=false;p.sleep.tahajjud=false;p.routines.forEach(a=>a.enabled=false);
 const breakfast=p.routines.find(a=>a.id==='breakfast')!;Object.assign(breakfast,{enabled:true,mode:'fixed',time:'10:00'});const lunch=p.routines.find(a=>a.id==='lunch')!;Object.assign(lunch,{enabled:true,time:'10:30',earliest:'10:30',latest:'14:30'});
 const plan=planSchedule(p,prayer,calendar,date,1,[],0),a=plan.events.find(e=>e.activity==='breakfast')!,b=plan.events.find(e=>e.activity==='lunch')!;expect(b.start-a.end).toBeGreaterThanOrEqual(180*MINUTE);
});
test('White Day thirteen of Dhul Hijjah stays excluded while fourteen and fifteen remain available',()=>{
 const f=adaptiveDefaults().preferences.fasting;f.enabled=true;f.ramadan=false;f.whiteDays=true;const selected=year.filter(d=>{const h=hijriDate(d,calendar);return h.month===12&&[13,14,15].includes(h.day);});expect(selected).toHaveLength(3);expect(selected.map(d=>fastingDay(d,f,calendar).planned)).toEqual([false,true,true]);
});
test('Ashura selections and Shawwal strategies retain exact date counts without claiming completion',()=>{
 const f=adaptiveDefaults().preferences.fasting;f.enabled=true;f.ramadan=false;f.ashura=[9,10,11];expect(year.filter(d=>hijriDate(d,calendar).month===1&&fastingDay(d,f,calendar).planned)).toHaveLength(3);
 f.ashura=[];f.shawwal='first-six';const first=year.filter(d=>hijriDate(d,calendar).month===10&&fastingDay(d,f,calendar).planned);expect(first).toHaveLength(6);expect(first.map(d=>hijriDate(d,calendar).day)).toEqual([2,3,4,5,6,7]);f.shawwal='selected';f.shawwalDays=[3,5,7,12,14,21];expect(year.filter(d=>hijriDate(d,calendar).month===10&&fastingDay(d,f,calendar).planned).map(d=>hijriDate(d,calendar).day)).toEqual(f.shawwalDays);expect(first.every(d=>fastingDay(d,f,calendar).reported===null)).toBe(true);
});
test('Gregorian, Hijri, range and weekday recurrence remain separate from explicit fasting observation',()=>{
 const r={...daily(),weekdays:[],dates:[date],annual:['11-06'],hijri:[{month:5,day:27}],from:'2026-11-01',until:'2026-11-30'};expect(occurs(r,date,calendar)).toBe(true);expect(occurs(r,'2026-11-06',calendar)).toBe(true);expect(occurs(r,'2027-11-06',calendar)).toBe(false);
 const f=adaptiveDefaults().preferences.fasting;f.enabled=true;f.custom=[{id:'custom',note:'Owner-selected dates',recurrence:r,confirmed:true}];expect(fastingDay(date,f,calendar)).toMatchObject({planned:true,confirmed:true,reported:null});
});
test('an unrelated Ramadan confirmation cannot relabel an Eid or remove the exclusion',()=>{
 const f=adaptiveDefaults().preferences.fasting;f.enabled=true;const eid=year.find(d=>{const h=hijriDate(d,calendar);return h.month===12&&h.day===10;})!;f.confirmations=[{year:1447,start:shiftCivil(eid,-5),end:shiftCivil(eid,23),authority:'Synthetic incompatible authority',confirmedAt:1}];f.overrides[eid]='fasting';const day=fastingDay(eid,f,calendar);expect(day.excluded).toBe(true);expect(day.planned).toBe(false);expect(day.review).not.toBeNull();expect(f.confirmations).toHaveLength(1);
});
test('fully configurable planning durations do not relax separate mock authorization caps',()=>{
 const s=adaptiveDefaults();s.preferences.routines.find(a=>a.id==='free')!.maximum=240;s.preferences.routines.find(a=>a.id==='free')!.duration=180;validateAdaptivePreferences(s.preferences);expect(s.preferences.access).toEqual({meals:false,free:false});
});
