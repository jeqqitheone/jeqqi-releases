import {scheduleRecommendations,type ScheduleOption} from '../utils/schedule-options.ts';
import type {AdaptiveStore} from '../utils/adaptive-types.ts';
import type {SchedulePreview} from '../utils/schedule-edits.ts';
import type {PrayerSettings} from '../utils/prayer-times.ts';
import type {IslamicCalendarPreferences} from '../utils/islamic-calendar.ts';
export interface OptionRequest {store:AdaptiveStore;preview:SchedulePreview;prayer:PrayerSettings;calendar:IslamicCalendarPreferences;now:number}
export interface OptionReply {options:ScheduleOption[];error:string}
self.onmessage=(event:MessageEvent<OptionRequest>)=>{
 const v=event.data;
 try{self.postMessage({options:scheduleRecommendations(v.store,v.preview,v.prayer,v.calendar,v.now),error:''} satisfies OptionReply);}
 catch(error){self.postMessage({options:[],error:error instanceof Error?error.message:'The scheduling suggestions could not be checked.'} satisfies OptionReply);}
};
