import {test,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ScheduleReview} from '../src/frontend/components/ScheduleReview.tsx';
import {adaptiveDefaults,activity,daily} from '../src/frontend/utils/adaptive-types.ts';
import {prayerDefaults} from '../src/frontend/utils/prayer-times.ts';
import {calendarPreferences} from '../src/frontend/utils/islamic-calendar.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {draftForEvent,previewScheduleEdit} from '../src/frontend/utils/schedule-edits.ts';
import {T0} from './fixtures.ts';
test('relative review uses the related activity name instead of its internal identifier',()=>{
 const s=adaptiveDefaults(),prayer=prayerDefaults(),calendar=calendarPreferences(),date='2026-10-02',id='activity-00000000-0000-4000-8000-000000000001',once={...daily(),weekdays:[],dates:[date]};s.preferences.sleep.enabled=false;s.preferences.sleep.tahajjud=false;s.preferences.routines.forEach(a=>a.enabled=false);s.preferences.activities=[{...activity(id,'Gym'),mode:'fixed',time:'09:00',recurrence:once},{...activity('shower','Shower'),mode:'relative',earliest:'00:00',latest:'23:59',anchor:{id,edge:'end',offset:15},recurrence:once}];s.events=planSchedule(s.preferences,prayer,calendar,date,14,[],T0).events;
 const p=previewScheduleEdit(s,draftForEvent(s.preferences,s.events.find(e=>e.activity==='shower')!),prayer,calendar,T0),markup=renderToStaticMarkup(<ScheduleReview preview={p} zone={prayer.timezone} onBack={()=>{}} onCancel={()=>{}} onApply={()=>{}} onDay={()=>{}} error=""/>),requested=markup.match(/<p class="schedule-requested">(.*?)<\/p>/)![1];expect(requested).toContain('Gym');expect(requested).not.toContain(id);
});
