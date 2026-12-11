import {adaptiveDefaults,activity,daily} from './adaptive-types.ts';
import {prayerDate,prayerDay,type PrayerSettings} from './prayer-times.ts';
import {localParts} from './adaptive-time.ts';
import {planSchedule} from './adaptive-plan.ts';
import type {IslamicCalendarPreferences} from './islamic-calendar.ts';
export function scheduleDemo(prayer:PrayerSettings,calendar:IslamicCalendarPreferences,now:number){
 const s=adaptiveDefaults(),date=prayerDate(prayer,now,1),asr=prayerDay(prayer,date).find(e=>e.name==='Asr')!,once={...daily(),weekdays:[],dates:[date]};
 s.preferences.sleep.enabled=false;s.preferences.sleep.tahajjud=false;s.preferences.routines.forEach(a=>a.enabled=false);
 s.preferences.activities=[{...activity('guide-gym','Demo Gym','exercise'),mode:'fixed',time:localParts(asr.at,prayer.timezone).time,duration:60,minimum:60,maximum:60,recurrence:once,notifications:false,enforcement:'none'},{...activity('guide-shower','Demo Shower','hygiene'),mode:'relative',earliest:'00:00',latest:'23:59',duration:15,minimum:15,maximum:15,anchor:{id:'guide-gym',edge:'end',offset:0},recurrence:once,notifications:false,enforcement:'none'}];
 s.events=planSchedule(s.preferences,prayer,calendar,date,14,[],now).events;return s;
}
