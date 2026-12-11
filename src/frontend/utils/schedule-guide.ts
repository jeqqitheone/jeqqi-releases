import {assertLocal} from './local-records.ts';
export const SCHEDULE_GUIDE_KEY='jeqqi.schedule-guide.v1';
export interface ScheduleGuideState {version:1;step:number;dismissed:boolean;completed:boolean;updatedAt:number}
export const scheduleGuideDefaults=():ScheduleGuideState=>({version:1,step:0,dismissed:false,completed:false,updatedAt:0});
export const SCHEDULE_GUIDE_STEPS=[
 {title:'Your Schedule',target:'[data-schedule-views]',text:'Use Day for details, Week to balance your routine, and Month to choose a date. Today returns to the current day.'},
 {title:'Create an Activity',target:'[data-schedule-create]',text:'Choose + Activity, then a meal, Gym, Free Period or Custom Activity. Existing routines open for editing. Try 2pm, 1h or 1h 30m; valid entries normalize automatically.'},
 {title:'Move and Resize',target:'.schedule-calendar-scroll,.schedule-month',text:'Drag a block to change its time. Drag its bottom edge to change duration. Original and Proposed positions show what will move before you save.'},
 {title:'Choose a Timing Mode',target:'[aria-label="Activity timing"],[data-schedule-create]',text:'Fixed Time stays put. Flexible Time can move within your range. Relative Time follows another activity. Recommend for Me asks for a fit using your preferences.'},
 {title:'Automatic Scheduling',target:'.schedule-calendar-scroll,.schedule-month',text:'Moving an activity can move linked or nearby flexible activities. Fixed commitments stay protected. Review all changes before saving.'},
 {title:'Salah-Aware Scheduling',target:'[data-schedule-prayers]',text:'Prayer lines show actual entry times. Optional shading shows reserved preparation, travel and prayer time. Adhan, notifications and mandatory Salah pauses remain controlled by the existing Salah settings.'},
 {title:'Resolve a Conflict',target:'.schedule-preview-review .schedule-editor,.schedule-calendar-scroll,.schedule-month',text:'Use Recommended Time previews a checked alternative. Other verified times remain available. Review the changes, then Apply or Cancel. The recommendation never saves by itself.'},
 {title:'Seasons, Fasting and Sleep',target:'[data-schedule-preferences]',text:'Salah, Tahajjud and sleep follow the selected dates. Preferences includes Ramadan, voluntary fasting, Suhur and Iftar. Sleep opportunity is a plan, not measured sleep.'},
 {title:'Reminders and Enforcement',target:'[data-schedule-preferences]',text:'Notify me sends a reminder. Hybrid offers bounded postponement. Personal screen locking and the protected Cold Turkey controller remain inactive until separately tested and authorized.'},
 {title:'Customize Your Routine',target:'[data-schedule-preferences]',text:'Adjust meals, Gym, Free Period, wind-down and sleep in Preferences. Choose This day only, This and future occurrences, or Every occurrence when editing. You can restart this guide from Getting Started.'},
] as const;
export function validateScheduleGuide(value:ScheduleGuideState):void{
 assertLocal(value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()==='completed,dismissed,step,updatedAt,version');
 assertLocal(value.version===1&&Number.isInteger(value.step)&&value.step>=0&&value.step<SCHEDULE_GUIDE_STEPS.length&&typeof value.dismissed==='boolean'&&typeof value.completed==='boolean'&&Number.isFinite(value.updatedAt)&&value.updatedAt>=0&&value.updatedAt<=9e15&&(!value.completed||value.step===SCHEDULE_GUIDE_STEPS.length-1));
}
export function loadScheduleGuide():ScheduleGuideState{const raw=localStorage.getItem(SCHEDULE_GUIDE_KEY),value=raw===null?scheduleGuideDefaults():JSON.parse(raw);validateScheduleGuide(value);return value;}
export function saveScheduleGuide(value:ScheduleGuideState):void{validateScheduleGuide(value);localStorage.setItem(SCHEDULE_GUIDE_KEY,JSON.stringify(value));}
