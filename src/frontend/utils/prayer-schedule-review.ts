import {planSchedule} from './adaptive-plan.ts';
import {planRecognition} from './plan-recognition.ts';
import {validateAdaptivePreferences,auditAdaptive} from './adaptive-store.ts';
import {reconcileAdaptive} from './adaptive-actions.ts';
import {pinnedActivities} from './adaptive-runtime.ts';
import {scheduleChanges,canApplySchedulePreview,type SchedulePreview} from './schedule-edits.ts';
import {salahPlanning,type SalahPlanning} from './schedule-prayers.ts';
import {prayerDate,type PrayerSettings} from './prayer-times.ts';
import {civilSpan,shiftCivil} from './adaptive-time.ts';
import type {IslamicCalendarPreferences} from './islamic-calendar.ts';
import type {AdaptiveStore} from './adaptive-types.ts';
import {assertLocal} from './local-records.ts';
export type PrayerPlanningPreview=Omit<SchedulePreview,'edit'>&{reviewDate:string};
const policy=(s:SalahPlanning)=>JSON.stringify({enabled:s.enabled,prayers:s.prayers,jumuah:s.jumuah,ishaTiming:s.ishaTiming});
export function previewPrayerPlanning(s:AdaptiveStore,value:SalahPlanning,prayer:PrayerSettings,calendar:IslamicCalendarPreferences,date:string,now:number):PrayerPlanningPreview{
 const preferences={...s.preferences,salah:structuredClone(value)};validateAdaptivePreferences(preferences);
 const start=prayerDate(prayer,now),end=[shiftCivil(start,13),shiftCivil(date,13),...s.events.filter(e=>e.start>=now).map(e=>e.date)].sort().at(-1)!,days=civilSpan(start,end)+1;
 if(days>366)throw Error('This change exceeds the 366-day review limit. Select a nearer calendar date and review again. No settings have been saved.');
 assertLocal(days>=1);
 const before=planSchedule(s.preferences,prayer,calendar,start,days,s.events,now,pinnedActivities(s)),plan=planSchedule(preferences,prayer,calendar,start,days,s.events,now,pinnedActivities(s)),changes=scheduleChanges(before,plan).filter(c=>(c.after??c.before)!.source!=='salah'),affected=new Set(changes.flatMap(c=>[c.before?.activity,c.after?.activity]));
 const oldWarnings=new Set(before.conflicts.map(c=>c.id+c.message)),changed=policy(salahPlanning(s.preferences))!==policy(value),warnings=plan.conflicts.filter(c=>changed&&(!oldWarnings.has(c.id+c.message)||c.activities.some(id=>affected.has(id)||id.startsWith('prayer-')||id.startsWith('lock-')||id==='jumuah')));
 return {reviewDate:date,expected:JSON.stringify(s.preferences),preferences,before,plan,changes,warnings,errors:[]};
}
export function acceptPrayerPlanning(s:AdaptiveStore,proposal:PrayerPlanningPreview,prayer:PrayerSettings,calendar:IslamicCalendarPreferences,now:number):AdaptiveStore{
 assertLocal(JSON.stringify(s.preferences)===proposal.expected);const current=previewPrayerPlanning(s,proposal.preferences.salah!,prayer,calendar,proposal.reviewDate,now);
 assertLocal(canApplySchedulePreview(current)&&JSON.stringify(current.plan.events)===JSON.stringify(proposal.plan.events)&&JSON.stringify(current.warnings)===JSON.stringify(proposal.warnings));
 return auditAdaptive(auditAdaptive(reconcileAdaptive({...s,preferences:current.preferences},current.plan,now),'schedule','planning-achievement',now,JSON.stringify(planRecognition(current.before,current.plan,current.changes))),'schedule','salah-planning-saved',now,'Owner confirmed the protected prayer planning preview. Prayer calculations, enforcement and productivity accounting are unchanged.');
}
