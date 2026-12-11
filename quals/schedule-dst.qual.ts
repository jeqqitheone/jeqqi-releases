import {expect,test} from 'vitest';
import {dayTimeline,calendarBlocks,timelineInstant} from '../src/frontend/utils/schedule-canvas.ts';
import {wallTimes,localParts} from '../src/frontend/utils/adaptive-time.ts';
import {adaptiveDefaults,MINUTE} from '../src/frontend/utils/adaptive-types.ts';
import {moveCalendarDraft} from '../src/frontend/utils/schedule-edits.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {prayerDefaults} from '../src/frontend/utils/prayer-times.ts';
import {calendarPreferences} from '../src/frontend/utils/islamic-calendar.ts';
import {formatScheduleInstant} from '../src/frontend/utils/schedule-clock.ts';
const zone='America/New_York';
test.each([['2026-03-08',1380],['2026-11-01',1500],['2026-11-06',1440]] as const)('timeline %s covers its actual elapsed day', (date,minutes)=>{
 const axis=dayTimeline(date,zone);expect(axis.minutes).toBe(minutes);expect(axis.ticks).toHaveLength(minutes/60);expect(timelineInstant(date,minutes,zone)).toBe(axis.end);
});
test('spring transition omits nonexistent times and fall transition distinguishes both repeated hours',()=>{
 expect(dayTimeline('2026-03-08',zone).ticks.map(t=>t.time)).not.toContain('02:00');
 const repeated=dayTimeline('2026-11-01',zone).ticks.filter(t=>t.time==='01:00');expect(repeated.map(t=>t.minute)).toEqual([60,120]);expect(repeated.map(t=>t.label)).toEqual(['1:00 AM EDT','1:00 AM EST']);
});
test('ambiguous clock labels identify the UTC offset and half-hour DST has its actual day length',()=>{
 const repeated=wallTimes('2026-11-01','01:30',zone);expect(repeated.map(at=>formatScheduleInstant(at,zone))).toEqual(['1:30 AM EDT','1:30 AM EST']);expect(dayTimeline('2026-10-04','Australia/Lord_Howe').minutes).toBe(1410);expect(dayTimeline('2026-04-05','Australia/Lord_Howe').minutes).toBe(1470);
});
function event(date:string,start:string,minutes:number,fold=0){const s=adaptiveDefaults(),prayer=prayerDefaults();prayer.timezone=zone;const base=planSchedule(s.preferences,prayer,calendarPreferences(),date,1,[],0).events[0],at=wallTimes(date,start,zone)[fold];return {...base,id:date+':gym',activity:'gym',name:'Gym',category:'exercise' as const,date,timezone:zone,start:at,end:at+minutes*MINUTE,from:at,through:at+minutes*MINUTE};}
test.each([['2026-03-08','01:30',120,90],['2026-11-01','01:30',120,90]] as const)('cross-transition %s block geometry uses elapsed positions and duration',(date,start,duration,top)=>{
 const e=event(date,start,duration),b=calendarBlocks([e],date,zone)[0];expect(b.top).toBe(top);expect(b.height).toBe(duration);expect(b.top+b.height).toBe((e.end-dayTimeline(date,zone).start)/MINUTE);
});
test('repeated hours occupy distinct positions without false visual collisions',()=>{
 const a=event('2026-11-01','01:30',15),b={...event('2026-11-01','01:30',15,1),id:'later'};const blocks=calendarBlocks([a,b],a.date,zone);expect(blocks.map(b=>b.top)).toEqual([90,150]);expect(blocks.map(b=>b.lanes)).toEqual([1,1]);
});
test('a midnight-spanning event clips to the exact elapsed end of a short day',()=>{
 const e=event('2026-03-08','23:30',120),b=calendarBlocks([e],e.date,zone)[0];expect(b.top).toBe(1350);expect(b.height).toBe(30);expect(b.continued).toBe(true);
});
test('dragging to the later repeated hour retains its selected fold and relative elapsed offsets',()=>{
 const s=adaptiveDefaults(),e=event('2026-11-01','01:30',15);const gym=s.preferences.activities.find(a=>a.id==='gym')??s.preferences.routines[0];s.preferences.activities=[{...gym,id:'gym',mode:'fixed',time:'01:30'}];const draft=moveCalendarDraft(s.preferences,e,60);expect(draft.rule.time).toBe('01:30');expect(draft.rule.fold).toBe('later');
 s.preferences.activities[0]={...s.preferences.activities[0],mode:'relative',anchor:{id:'Fajr',edge:'start',offset:-120}};expect(moveCalendarDraft(s.preferences,e,60).rule.anchor.offset).toBe(-60);
});
test('a spring drag lands at the visible real clock time and resize retains elapsed duration',()=>{
 const s=adaptiveDefaults(),e=event('2026-03-08','01:30',15),base=s.preferences.routines[0];s.preferences.activities=[{...base,id:'gym',mode:'fixed',time:'01:30',duration:15}];expect(moveCalendarDraft(s.preferences,e,60).rule.time).toBe('03:30');expect(moveCalendarDraft(s.preferences,e,60,0,true).rule.duration).toBe(75);expect(localParts(timelineInstant(e.date,150,zone),zone).time).toBe('03:30');
});
