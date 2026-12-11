import type { TimerState } from "../../shared/types.ts";
import { appendProductivityEvent, beginFocus, commitFocus, type ProductivityStore } from "./productivity.ts";
import { sampleTaskDuty, TASK_DUTY_RUNTIME } from "./task-elapsed.ts";
import { startOffDuty } from "./timer-actions.ts";
import { breakZeroAt, breakGraceEndAt } from "./timer-policy.ts";
import { assertLocal } from "./local-records.ts";
import { manualWalletBalance } from "./manual-accounting.ts";
import { validateProductivity, validateTimer } from "./accounting-validation.ts";
import { prayerDay, prayerDate, prayerDefaults, prayerMutes, validatePrayerSettings, type PrayerOccurrence, type PrayerSettings, type SalahName } from "./prayer-times.ts";
import { SALAH_RECENT_LIMIT,approvedSalahReminder,salahReminder,selectSalahReminder } from "./salah-reminders.ts";
import {lockSchedule} from "./islamic-night.ts";

export const SALAH_KEY = "jeqqi.salah";
export interface SalahLock { occurrence: PrayerOccurrence; reminder?:string; startedAt: number; minimumUntil: number; settings: PrayerSettings; previous: TimerState; frozen: TimerState; store: ProductivityStore }
export interface SalahHistory { key: string; name: PrayerOccurrence["name"]; reminder?:string; startedAt: number; completedAt: number; excludedMinutes: number }
export interface SalahState { version:1; settings:PrayerSettings; configuredAt:number; alertsConfiguredAt?:number; handled:string[]; notified:string[]; active:SalahLock|null; history:SalahHistory[]; recentReminders?:string[] }
export const salahDefaults = (): SalahState => ({version:1,settings:prayerDefaults(),configuredAt:0,handled:[],notified:[],active:null,history:[]});
// Newest-first exclusions include legacy active/history quotes without inventing missing ones.
const recentSalahReminders=(state:SalahState):string[]=>[...new Set([state.active?.reminder,...state.recentReminders??[],...state.history.slice().reverse().map(event=>event.reminder)].filter((reminder):reminder is string=>reminder!==undefined).map(salahReminder))].slice(0,SALAH_RECENT_LIMIT);
export function validateSalah(value: SalahState): void {
  assertLocal(value !== null && typeof value === "object" && value.version===1 && Number.isFinite(value.configuredAt)); validatePrayerSettings(value.settings);
  assertLocal(value.alertsConfiguredAt===undefined||Number.isFinite(value.alertsConfiguredAt));
  assertLocal(Array.isArray(value.handled) && value.handled.every(key=>typeof key==="string") && new Set(value.handled).size===value.handled.length && Array.isArray(value.history));
  value.history.forEach(event=>assertLocal(event!==null&&typeof event==="object"&&typeof event.key==="string"&&Number.isFinite(event.startedAt)&&Number.isFinite(event.completedAt)&&event.completedAt>=event.startedAt&&event.excludedMinutes===(event.completedAt-event.startedAt)/60000));
  assertLocal(value.history.every(event=>event.reminder===undefined||approvedSalahReminder(event.reminder)));
  assertLocal(value.recentReminders===undefined||Array.isArray(value.recentReminders)&&value.recentReminders.length<=SALAH_RECENT_LIMIT&&value.recentReminders.every(approvedSalahReminder)&&new Set(value.recentReminders).size===value.recentReminders.length);
  assertLocal(new Set(value.history.map(event=>event.key)).size===value.history.length&&value.history.every(event=>value.handled.includes(event.key)));
  assertLocal(value.active===null || value.active!==undefined&&typeof value.active==="object"&&Number.isFinite(value.active.startedAt)&&value.active.minimumUntil===value.active.startedAt+value.active.settings.minimumMinutes*60000&&value.handled.includes(value.active.occurrence.key));
  value.active!==null && validatePrayerSettings(value.active.settings);
  assertLocal(value.active===null||value.active.reminder===undefined||approvedSalahReminder(value.active.reminder));
  assertLocal(Array.isArray(value.notified)&&value.notified.every(key=>typeof key==="string")&&new Set(value.notified).size===value.notified.length);
  value.active!==null && (validateTimer(value.active.previous),validateTimer(value.active.frozen),validateProductivity(value.active.store));
  assertLocal(value.active===null||value.active.frozen.mode==="tracking_paused"&&value.active.frozen.workStartTime===null&&value.active.frozen.breakStartTime===null&&value.active.occurrence!==null&&typeof value.active.occurrence==="object"&&value.active.occurrence.key===`${value.active.occurrence.date}:${value.active.occurrence.name}`&&Number.isFinite(value.active.occurrence.at));
}
export const loadSalah = (): SalahState => {const state:SalahState=JSON.parse(localStorage.getItem(SALAH_KEY)??JSON.stringify(salahDefaults()));validateSalah(state);return {...state,settings:{...state.settings,ishaLockTiming:state.settings.ishaLockTiming??"entry",showTimes:state.settings.showTimes??state.settings.enabled,notificationsEnabled:state.settings.notificationsEnabled??state.settings.enabled,adhanEnabled:state.settings.adhanEnabled??true,adhanVolume:state.settings.adhanVolume??100}};};
export const saveSalah = (state:SalahState) => {validateSalah(state);localStorage.setItem(SALAH_KEY,JSON.stringify(state));globalThis.window?.dispatchEvent?.(new Event("jeqqi-salah"));};
export function toggleSalahMute(name:SalahName):void {
  const state=loadSalah(),mutedPrayers=prayerMutes(state.settings);
  saveSalah({...state,settings:{...state.settings,mutedPrayers:{...mutedPrayers,[name]:!mutedPrayers[name]}}});
}
export function configureSalah(state:SalahState, settings:PrayerSettings, at:number):SalahState {
  assertLocal(state.active===null&&Number.isFinite(at));validatePrayerSettings(settings);
  prayerDay(settings,prayerDate(settings,at));prayerDay(settings,prayerDate(settings,at,1));
  const schedule=(s:PrayerSettings)=>JSON.stringify([s.latitude,s.longitude,s.timezone,s.method,s.madhab,s.highLatitude,s.adjustments]);
  const alertsConfiguredAt=schedule(state.settings)===schedule(settings)?state.alertsConfiguredAt??state.configuredAt:at;
  return {...state,settings,configuredAt:at,alertsConfiguredAt};
}
export function dueSalah(state:SalahState, at:number, observedSince:number):PrayerOccurrence|null {
  validateSalah(state);assertLocal(Number.isFinite(at)&&Number.isFinite(observedSince));
  const offsets=state.settings.ishaLockTiming==="first_third"?[-1,0]:[0];
  const times=offsets.flatMap(offset=>lockSchedule(state.settings,prayerDate(state.settings,at,offset)).filter(trigger=>offset===0||trigger.catchUp));
  return state.settings.enabled&&state.active===null ? times.filter(trigger=>trigger.at<=at&&trigger.at>Math.max(state.configuredAt,trigger.catchUp?-Infinity:observedSince)&&(trigger.catchUp?at<trigger.expiresAt:at<=trigger.expiresAt)&&!state.handled.includes(trigger.occurrence.key)).sort((a,b)=>a.at-b.at).at(-1)?.occurrence??null : null;
}
export function beginSalah(state:SalahState, store:ProductivityStore, previous:TimerState, occurrence:PrayerOccurrence, at:number):SalahState {
  validateSalah(state);assertLocal(state.active===null&&!state.handled.includes(occurrence.key)&&Number.isFinite(at));
  previous=previous.mode==="breaking"?{...previous,breakLimitAt:breakZeroAt(previous),breakGraceEndsAt:breakGraceEndAt(previous),breakGraceUsed:previous.breakGraceUsed===true||at>=breakZeroAt(previous)}:previous;
  const settled=startOffDuty(previous,at).newState;
  const frozen:TimerState={...settled,mode:"tracking_paused",trackingPausedAt:at,sessionEndedAt:null};
  const sampled=sampleTaskDuty(store,previous.mode,at);
  const committed=commitFocus(sampled,at);
  const quiet={...committed,taskDuty:{...committed.taskDuty!,mode:"off_duty" as const}};
  const recorded=appendProductivityEvent(quiet,"salah_started",at,{occurrenceKey:occurrence.key,prayer:occurrence.name,sourceMode:previous.mode,balanceMinutes:manualWalletBalance(quiet,frozen.savedBreakMinutes),nativeBalanceMinutes:frozen.savedBreakMinutes,breakFraction:previous.breakFraction});
  const past=prayerDay(state.settings,occurrence.date).filter(prayer=>prayer.at<=occurrence.at).map(prayer=>prayer.key);
  const recent=recentSalahReminders(state),reminder=selectSalahReminder(Math.random,recent);
  return {...state,recentReminders:[reminder,...recent].slice(0,SALAH_RECENT_LIMIT),handled:[...new Set([...state.handled,...past,occurrence.key])],active:{occurrence:structuredClone(occurrence),reminder,startedAt:at,minimumUntil:at+state.settings.minimumMinutes*60000,settings:structuredClone(state.settings),previous:structuredClone(previous),frozen,store:structuredClone(recorded)}};
}
export function resumeSalah(lock:SalahLock, at:number):{store:ProductivityStore;timer:TimerState} {
  assertLocal(Number.isFinite(at)&&at>=lock.startedAt);
  const duration=at-lock.startedAt,original=lock.previous;
  const shift=(value:number|null|undefined)=>value==null?value:value+duration;
  const timer:TimerState={...original,savedBreakMinutes:lock.frozen.savedBreakMinutes,totalWorkTime:lock.frozen.totalWorkTime,totalBreakTime:lock.frozen.totalBreakTime,
    workStartTime:original.mode==="working"?at:null,breakStartTime:original.mode==="breaking"?at:null,runStartedAt:shift(original.runStartedAt),trackingPausedAt:shift(original.trackingPausedAt),breakLimitAt:shift(original.breakLimitAt),breakGraceEndsAt:shift(original.breakGraceEndsAt)};
  const duty=lock.store.taskDuty!;
  const sampled={...lock.store,taskDuty:{...duty,through:at,mode:original.mode,runtime:TASK_DUTY_RUNTIME}};
  const resumed=original.mode==="working"?beginFocus(sampled,at,timer):sampled;
  return {store:resumed,timer};
}
export function completeSalah(state:SalahState, at:number):{salah:SalahState;store:ProductivityStore;timer:TimerState} {
  const lock=state.active;assertLocal(lock!==null&&Number.isFinite(at)&&at>=lock.minimumUntil);
  const {store:resumed,timer}=resumeSalah(lock,at),duration=at-lock.startedAt,reminder=salahReminder(lock.reminder);
  const metadata={occurrenceKey:lock.occurrence.key,prayer:lock.occurrence.name,sourceMode:lock.previous.mode,excludedMinutes:duration/60000,balanceMinutes:manualWalletBalance(resumed,timer.savedBreakMinutes),nativeBalanceMinutes:timer.savedBreakMinutes,breakFraction:timer.breakFraction,
    ...(timer.breakLimitAt!=null&&timer.breakGraceEndsAt!=null?{breakZeroAt:timer.breakLimitAt,breakGraceEndsAt:timer.breakGraceEndsAt}:{})};
  return {salah:{...state,recentReminders:recentSalahReminders({...state,active:{...lock,reminder}}),active:null,history:[...state.history,{key:lock.occurrence.key,name:lock.occurrence.name,reminder,startedAt:lock.startedAt,completedAt:at,excludedMinutes:duration/60000}]},store:appendProductivityEvent(resumed,"salah_completed",at,metadata),timer};
}
