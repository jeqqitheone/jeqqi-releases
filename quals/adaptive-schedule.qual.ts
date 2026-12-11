import {expect,test} from 'vitest';
import {adaptiveDefaults,activity,daily,MINUTE} from '../src/frontend/utils/adaptive-types.ts';
import {wallTimes,localParts,shiftCivil} from '../src/frontend/utils/adaptive-time.ts';
import {fastingDay} from '../src/frontend/utils/adaptive-fasting.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {prayerDefaults,prayerDay} from '../src/frontend/utils/prayer-times.ts';
import {calendarPreferences,hijriDate} from '../src/frontend/utils/islamic-calendar.ts';

const prayer=prayerDefaults(),calendar=calendarPreferences(),date='2026-11-05',now=Date.parse('2026-11-05T05:00Z');
test('IANA wall times reject the spring gap, retain both fall folds and support non-hour offsets',()=>{
 expect(wallTimes('2026-03-08','02:30','America/New_York')).toEqual([]);
 const fold=wallTimes('2026-11-01','01:30','America/New_York');expect(fold).toHaveLength(2);expect(fold[1]-fold[0]).toBe(60*MINUTE);
 expect(localParts(wallTimes(date,'15:00','Asia/Kathmandu')[0],'Asia/Kathmandu')).toEqual({date,time:'15:00'});
});
test('one stable plan is generated per date despite overlapping voluntary patterns',()=>{
 const f=adaptiveDefaults().preferences.fasting;f.enabled=true;f.weekdays=[0,1,2,3,4,5,6];f.whiteDays=true;
 const days=Array.from({length:370},(_,i)=>shiftCivil('2026-01-01',i));
 for(const day of days){const h=hijriDate(day,calendar),fast=fastingDay(day,f,calendar);expect(fast.planned).toBe(!(h.month===10&&h.day===1||h.month===12&&h.day>=10&&h.day<=13));expect(fast.reported).toBeNull();}
});
test('confirmed Ramadan boundaries override projections and preserve the confirmed Eid exclusion',()=>{
 const f=adaptiveDefaults().preferences.fasting;f.enabled=true;f.confirmations=[{year:1448,start:'2027-02-09',end:'2027-03-09',authority:'Synthetic authority',confirmedAt:now}];
 expect(fastingDay('2027-02-09',f,calendar)).toMatchObject({planned:true,confirmed:true});
 f.overrides['2027-03-10']='fasting';expect(fastingDay('2027-03-10',f,calendar)).toMatchObject({planned:false,excluded:true});expect(f.overrides['2027-03-10']).toBe('fasting');
 f.overrides['2027-02-10']='not-fasting';expect(fastingDay('2027-02-10',f,calendar).planned).toBe(false);expect(fastingDay('2027-02-11',f,calendar).planned).toBe(true);
});
test('fourteen-day planning is deterministic and fixed appointments retain their local clock across DST',()=>{
 const p=adaptiveDefaults().preferences;p.enabled=true;p.activities=[{...activity('gym','Gym','exercise'),mode:'fixed',time:'15:00',duration:60,minimum:60,maximum:60}];
 const a=planSchedule(p,prayer,calendar,'2026-10-25',14,[],now),b=planSchedule(p,prayer,calendar,'2026-10-25',14,[],now);
 expect(a).toEqual(b);expect(a.days).toHaveLength(14);
 for(const e of a.events.filter(e=>e.activity==='gym'))expect(localParts(e.start,prayer.timezone).time).toBe('15:00');
 expect(new Set(a.events.map(e=>e.id)).size).toBe(a.events.length);
});
test('Fajr-relative wake follows the configured offset and seasonal prayer changes',()=>{
 const p=adaptiveDefaults().preferences;
 for(const day of ['2026-06-21','2026-12-21']){const plan=planSchedule(p,prayer,calendar,day,14,[],0);expect(plan.days[0].wake).toBe(prayerDay(prayer,day)[0].at-30*MINUTE);}
});
test('fixed conflicts remain visible, relative dependents move with their anchor and unrelated events stay stable',()=>{
 const p=adaptiveDefaults().preferences;p.activities=[{...activity('gym','Gym','exercise'),mode:'fixed',time:'09:00',duration:60,minimum:60,maximum:60},{...activity('shower','Shower','hygiene'),mode:'relative',anchor:{id:'gym',edge:'end',offset:0}}];
 const before=planSchedule(p,prayer,calendar,date,14,[],now),gym=before.events.find(e=>e.activity==='gym')!,shower=before.events.find(e=>e.activity==='shower')!;
 expect(shower.start).toBe(gym.through);
 p.activities[0].time='10:00';const after=planSchedule(p,prayer,calendar,date,14,before.events,now);
 expect(after.events.find(e=>e.id===shower.id)!.start).toBe(shower.start+60*MINUTE);
 expect(after.events.find(e=>e.activity==='breakfast'&&e.date===date)!.start).toBe(before.events.find(e=>e.activity==='breakfast'&&e.date===date)!.start);
 p.activities.push({...activity('class','Class','school'),mode:'fixed',time:'10:00',duration:60,minimum:60,maximum:60});
 expect(planSchedule(p,prayer,calendar,date,14,[],now).conflicts.some(c=>c.activities.includes('gym')&&c.activities.includes('class'))).toBe(true);
});
test('fasting replaces daytime meals, anchors Iftar exactly and coordinates wake without inventing observation',()=>{
 const p=adaptiveDefaults().preferences;p.fasting.enabled=true;p.fasting.weekdays=[0,1,2,3,4,5,6];const plan=planSchedule(p,prayer,calendar,date,14,[],now);
 expect(plan.events.filter(e=>e.date===date&&['breakfast','lunch'].includes(e.activity))).toEqual([]);
 expect(plan.events.find(e=>e.date===date&&e.activity==='iftar')!.start).toBe(prayerDay(prayer,date).find(p=>p.name==='Maghrib')!.at);
 expect(plan.events.find(e=>e.date===date&&e.activity==='suhur')!.through).toBe(prayerDay(prayer,date)[0].at);
 expect(plan.days[0].wake).toBeLessThanOrEqual(prayerDay(prayer,date)[0].at-55*MINUTE);expect(plan.days[0].fasting.reported).toBeNull();
});
test('dependency cycles and nonexistent fixed wall times are reported without fabricating a placement',()=>{
 const p=adaptiveDefaults().preferences;p.activities=[{...activity('a','First'),mode:'relative',anchor:{id:'b',edge:'end',offset:0}},{...activity('b','Second'),mode:'relative',anchor:{id:'a',edge:'end',offset:0}},{...activity('gap','DST gap'),mode:'fixed',time:'02:30'}];
 const plan=planSchedule(p,prayer,calendar,'2026-03-08',14,[],0);expect(plan.conflicts.some(c=>c.message.includes('dependency'))).toBe(true);expect(plan.events.some(e=>e.date==='2026-03-08'&&e.activity==='gap')).toBe(false);
});
test('completed or elapsed historical occurrences retain their original bytes when future rules change',()=>{
 const p=adaptiveDefaults().preferences,a=planSchedule(p,prayer,calendar,date,14,[],0),past=a.events.find(e=>e.activity==='breakfast')!;
 p.routines[0].time='08:00';const b=planSchedule(p,prayer,calendar,date,14,a.events,past.end+MINUTE);
 expect(b.events.find(e=>e.id===past.id)).toEqual(past);
});
test('flexible duration uses available capacity and relative dependents influence parent placement',()=>{
 const p=adaptiveDefaults().preferences;p.sleep.enabled=false;p.routines.forEach(a=>a.enabled=false);
 p.activities=[{...activity('reading','Reading'),time:'09:00',earliest:'09:00',latest:'09:00',duration:45,minimum:30,maximum:60},{...activity('meeting','Meeting'),mode:'fixed',time:'09:40',duration:20,minimum:20,maximum:20}];
 const capacity=planSchedule(p,prayer,calendar,date,1,[],0).events.find(e=>e.activity==='reading')!;expect((capacity.end-capacity.start)/MINUTE).toBe(40);
 p.activities=[{...activity('gym','Gym','exercise'),time:'10:00',earliest:'09:00',latest:'10:30',duration:60,minimum:60,maximum:60},{...activity('shower','Shower','hygiene'),mode:'relative',anchor:{id:'gym',edge:'end',offset:0}},{...activity('class','Class','school'),mode:'fixed',time:'11:00',duration:60,minimum:60,maximum:60}];
 const plan=planSchedule(p,prayer,calendar,date,1,[],0),gym=plan.events.find(e=>e.activity==='gym')!,shower=plan.events.find(e=>e.activity==='shower')!;
 expect(localParts(gym.start,prayer.timezone).time).toBe('09:30');expect(shower.start).toBe(gym.through);expect(localParts(shower.through,prayer.timezone).time).toBe('11:00');
});
