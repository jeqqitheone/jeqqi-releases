export const ADAPTIVE_KEY='jeqqi.adaptive.v1';
export const MINUTE=60000;
export const CATEGORIES=['meal','exercise','school','travel','hygiene','household','personal','free','worship'] as const;
export type Category=typeof CATEGORIES[number];
export type Enforcement='reminder'|'persistent'|'interruption'|'notify'|'none';
export interface ActivityAttention {mode:'none'|'notify'|'hybrid'|'lock';minimum:number;postpone:boolean;maximum:number;style:'panel'|'full-window';lockEnabled:boolean;warning?:number;delay?:number;stageMinutes?:number}
export interface Recurrence {weekdays:number[];dates:string[];annual:string[];hijri:Array<{month:number;day:number}>;from:string|null;until:string|null}
export interface Activity {
 id:string;name:string;category:Category;enabled:boolean;mode:'fixed'|'flexible'|'relative';time:string;earliest:string;latest:string;
 duration:number;minimum:number;maximum:number;priority:number;preparation:number;travelBefore:number;cleanup:number;travelAfter:number;
 anchor:{id:string;edge:'start'|'end';offset:number};recurrence:Recurrence;notifications:boolean;enforcement:Enforcement;youtube:boolean;color?:string;fold?:'earlier'|'later';attention?:ActivityAttention;automatic?:boolean;occurrenceUid?:string;
}
export interface SleepPreferences {enabled:boolean;tahajjud:boolean;wakeBeforeFajr:number;tahajjudMinutes:number;target:number;minimum:number;latency:number;earliestBedtime:string;split:boolean;postFajrUntil:string;windDown:number;preferredBedtime?:string|null;preferredPostFajr?:string|null}
export interface ScheduleRule {id:string;revision:number;from:string;until:string|null;activity:string;value?:Activity;sleep?:Partial<SleepPreferences>}
export interface RamadanConfirmation {year:number;start:string;end:string;authority:string;confirmedAt:number}
export interface FastingPreferences {
 enabled:boolean;ramadan:boolean;weekdays:number[];whiteDays:boolean;arafah:boolean;ashura:number[];shawwal:'selected'|'first-six';shawwalDays:number[];
 custom:Array<{id:string;note:string;recurrence:Recurrence;confirmed:boolean}>;confirmations:RamadanConfirmation[];
 overrides:Record<string,'fasting'|'not-fasting'>;reported:Record<string,'completed'|'not-observed'>;
 suhurPreparation:number;suhurEating:number;suhurCleanup:number;iftar:number;dinnerAfter:boolean;dinnerDelay:number;coordinateWake:boolean;
}
export interface AdaptivePreferences {
 salah?:import('./schedule-prayers.ts').SalahPlanning;
 activityLock?:{enabled:boolean;defaultMinutes:number};
 enabled:boolean;sleep:SleepPreferences;rules?:ScheduleRule[];revision?:number;grid?:number;
 routines:Activity[];activities:Activity[];overrides:Record<string,Record<string,Activity|null>>;fasting:FastingPreferences;
 hybrid:{warning:number;postpone:number;maximumExtension:number;pauseOnStart:boolean};access:{meals:boolean;free:boolean};
}
export interface Occurrence {
 id:string;date:string;timezone:string;activity:string;name:string;category:Category|'salah'|'sleep';source:'builtin'|'custom'|'salah';
 start:number;end:number;from:number;through:number;latest:number;fixed:boolean;priority:number;dependsOn:string|null;
 explanation:string;notifications:boolean;enforcement:Enforcement;youtube:boolean;shared:string|null;sleepOpportunity:number;attention?:ActivityAttention;color?:string;uid?:string;
}
export interface Conflict {id:string;date:string;activities:string[];message:string;recommendation:string;alternatives:string[];review:boolean}
export interface FastingDay {date:string;planned:boolean;confirmed:boolean;reported:'completed'|'not-observed'|null;excluded:boolean;reasons:string[];review:string|null}
export interface DayPlan {date:string;fasting:FastingDay;wake:number;sleepMinutes:number;targetSleep:number}
export interface SchedulePlan {events:Occurrence[];conflicts:Conflict[];days:DayPlan[];changes:Array<{id:string;before:number;after:number}>}
export interface ActivityRecord {state:'planned'|'active'|'done'|'skipped'|'missed';notified:string[];extension:number;started:number|null;finished:number|null;heldAt:number|null;heldMillis:number}
export interface AdaptiveStore {version:1;preferences:AdaptivePreferences;events:Occurrence[];records:Record<string,ActivityRecord>;audit:Array<{id:string;at:number;event:string;action:string;detail:string}>;lastTick:number|null}
export const daily=():Recurrence=>({weekdays:[0,1,2,3,4,5,6],dates:[],annual:[],hijri:[],from:null,until:null});
export function activity(id='custom-activity',name='Personal activity',category:Category='personal'):Activity {
 return {id,name,category,enabled:true,mode:'flexible',time:'15:00',earliest:'09:00',latest:'20:00',duration:30,minimum:30,maximum:30,priority:50,preparation:0,travelBefore:0,cleanup:0,travelAfter:0,anchor:{id:'Fajr',edge:'start',offset:30},recurrence:daily(),notifications:true,enforcement:'reminder',youtube:false};
}
export function adaptiveDefaults():AdaptiveStore {
 const breakfast={...activity('breakfast','Breakfast','meal'),time:'07:00',earliest:'05:00',latest:'10:30',duration:25,minimum:20,maximum:30,priority:80,youtube:true};
 const lunch={...activity('lunch','Lunch','meal'),time:'13:00',earliest:'11:00',latest:'14:30',duration:35,minimum:30,maximum:45,priority:80,youtube:true};
 const dinner={...activity('dinner','Dinner','meal'),time:'19:00',earliest:'17:00',latest:'21:30',duration:35,minimum:30,maximum:45,priority:80,youtube:true};
 const free={...activity('free','Free Period','free'),time:'19:30',earliest:'09:00',latest:'21:00',duration:90,minimum:60,maximum:90,priority:10,youtube:true};
 return {version:1,preferences:{enabled:false,sleep:{enabled:true,tahajjud:true,wakeBeforeFajr:30,tahajjudMinutes:20,target:510,minimum:420,latency:20,earliestBedtime:'20:00',split:true,postFajrUntil:'09:00',windDown:20},routines:[breakfast,lunch,dinner,free],activities:[],overrides:{},fasting:{enabled:false,ramadan:true,weekdays:[],whiteDays:false,arafah:false,ashura:[],shawwal:'selected',shawwalDays:[],custom:[],confirmations:[],overrides:{},reported:{},suhurPreparation:10,suhurEating:25,suhurCleanup:0,iftar:10,dinnerAfter:true,dinnerDelay:45,coordinateWake:true},hybrid:{warning:10,postpone:15,maximumExtension:30,pauseOnStart:false},access:{meals:false,free:false}},events:[],records:{},audit:[],lastTick:null};
}
