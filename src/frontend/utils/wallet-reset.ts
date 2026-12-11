import { DEFAULT_WEEK_START } from "./calendar.ts";
import type { TimerState } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";
import { appendProductivityEvent, type ProductivityStore } from "./productivity.ts";
import { manualWalletBalance } from "./manual-accounting.ts";
import { breakBalanceAt } from "./behavior-session.ts";
import { settleSession, reopenSession } from "./session-corrections.ts";
import { breakBudget } from "./timer-policy.ts";
import {projectRecovery} from "./debt-recovery.ts";

export const RESET_PRESETS = { never: "Never", daily: "Daily", weekly: "Weekly", biweekly: "Every 2 Weeks", monthly: "Monthly", custom: "Custom" } as const;
export type ResetPreset = keyof typeof RESET_PRESETS;
export type ResetUnit = "days" | "weeks" | "months";
export interface ResetSchedule { type: ResetPreset; amount: number; unit: ResetUnit; time: string; weekday: number; anchor: string }
export const CARRYOVER_PRESETS = {off:"Off",conservative:"Conservative",balanced:"Balanced",generous:"Generous",custom:"Custom"} as const;
export type CarryoverPreset = keyof typeof CARRYOVER_PRESETS;
export interface CarryoverPolicy { preset: CarryoverPreset; percent: number; maximum: number }
const carryoverValues = {off:[0,0],conservative:[5,10],balanced:[10,15],generous:[20,30]} as const;
export function carryoverPolicy(preset:CarryoverPreset,percent?:number,maximum?:number):CarryoverPolicy {
  assertLocal(Object.hasOwn(CARRYOVER_PRESETS,preset));
  const values=preset==="custom"?[percent,maximum]:carryoverValues[preset];
  assertLocal(values.every(v=>typeof v==="number"&&Number.isFinite(v))&&values[0]!>=0&&values[0]!<=25&&values[1]!>=0&&values[1]!<=60);
  return {preset,percent:values[0]!,maximum:values[1]!};
}
function validateCarryover(policy:CarryoverPolicy):void {
  assertLocal(policy!==null&&typeof policy==="object"&&Object.keys(policy).sort().join()==="maximum,percent,preset");
  const expected=carryoverPolicy(policy.preset,policy.percent,policy.maximum);
  assertLocal(expected.percent===policy.percent&&expected.maximum===policy.maximum);
}
export const carryoverPreview=(balance:number,policy:CarryoverPolicy)=>{validateCarryover(policy);assertLocal(Number.isFinite(balance));const carried=Math.min(Math.max(0,balance)*policy.percent/100,policy.maximum);return {carried,expired:Math.max(0,balance)-carried,after:Math.min(0,balance)+carried};};
export interface WalletExpiration { id: string; at: number; boundary: string; schedule: ResetPreset; before: number; after: number; expired: number; carried?: number; policy?: CarryoverPolicy; recovery?: "observed_boundary" | "unverified_boundary" }
export interface WalletReset { carryover?: CarryoverPolicy; version: 1; schedule: ResetSchedule; nextReset: string | null; lastResetAt: number | null; lastBoundary: string | null; events: WalletExpiration[] }
const pad=(n:number)=>String(n).padStart(2,"0");
const localDate=(d:Date)=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
export const resetStamp=(at:number)=>{const d=new Date(at);return `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;};
const definitions={never:[1,"days"],daily:[1,"days"],weekly:[1,"weeks"],biweekly:[2,"weeks"],monthly:[1,"months"]} as const;
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
function validateSchedule(s:ResetSchedule):void {
  assertLocal(s!==null&&typeof s==="object"&&Object.keys(s).sort().join() === "amount,anchor,time,type,unit,weekday");
  assertLocal(Object.hasOwn(RESET_PRESETS,s.type)&&["days","weeks","months"].includes(s.unit));
  assertLocal(Number.isSafeInteger(s.amount)&&s.amount>=1&&s.amount<=365&&Number.isInteger(s.weekday)&&s.weekday>=0&&s.weekday<=6);
  assertLocal(typeof s.time==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time));
  assertLocal(typeof s.anchor==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s.anchor)&&localDate(new Date(`${s.anchor}T12:00`))===s.anchor);
  assertLocal(s.type==="custom"||s.amount===definitions[s.type][0]&&s.unit===definitions[s.type][1]);
}
// Anchors are civil local dates; month occurrences clamp the original day, never the previous occurrence.
export function makeResetSchedule(type:ResetPreset,at:number,options:Partial<Pick<ResetSchedule,"amount"|"unit"|"time"|"weekday">>={}):ResetSchedule {
  assertLocal(Object.hasOwn(RESET_PRESETS,type)&&finite(at));
  const [amount,unit]=type==="custom"?[options.amount??1,options.unit??"days"]:definitions[type];
  const d=new Date(at),weekday=options.weekday??DEFAULT_WEEK_START;
  d.setDate(type==="monthly"?1:["weekly","biweekly"].includes(type)?d.getDate()-(d.getDay()-weekday+7)%7:d.getDate());
  const s={type,amount,unit,time:options.time??"00:00",weekday,anchor:localDate(d)};
  validateSchedule(s);return s;
}
export function resetBoundary(s:ResetSchedule,after:number):number|null {
  validateSchedule(s);assertLocal(finite(after));
  if(s.type==="never")return null;
  const [year,month,day]=s.anchor.split("-").map(Number),[hour,minute]=s.time.split(":").map(Number),d=new Date(after);
  const span=s.unit==="months"?(d.getFullYear()-year)*12+d.getMonth()-(month-1):(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(year,month-1,day))/86400000;
  const step=s.amount*(s.unit==="weeks"?7:1);
  const occurrence=(i:number)=>s.unit==="months"?+new Date(year,month-1+i*step,Math.min(day,new Date(year,month+i*step,0).getDate()),hour,minute):+new Date(year,month-1,day+i*step,hour,minute);
  let index=Math.max(0,Math.floor(span/step)),next=occurrence(index);
  while(next<=after){index++;next=occurrence(index);}
  assertLocal(finite(next)&&next>after);return next;
}
export function configureWalletReset(store:ProductivityStore,schedule:ResetSchedule,at:number,carryover:CarryoverPolicy=store.walletReset?.carryover??carryoverPolicy("balanced")):ProductivityStore {
  validateCarryover(carryover);
  const boundary=resetBoundary(schedule,at);
  return {...store,walletReset:{version:1,schedule,carryover,nextReset:boundary===null?null:resetStamp(boundary),lastResetAt:store.walletReset?.lastResetAt??null,lastBoundary:store.walletReset?.lastBoundary??null,events:store.walletReset?.events??[]}};
}
export function validateWalletReset(store:Pick<ProductivityStore,"walletReset">):void {
  const r=store.walletReset;
  if(r===undefined)return;
  assertLocal(r!==null&&typeof r==="object"&&r.version===1);validateSchedule(r.schedule);
  const boundary=(v:unknown)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(v)&&finite(+new Date(v))&&resetStamp(+new Date(v))===v;
  assertLocal(r.nextReset===null?r.schedule.type==="never":r.schedule.type!=="never"&&boundary(r.nextReset));
  assertLocal(r.lastResetAt===null||finite(r.lastResetAt));assertLocal(r.lastBoundary===null||boundary(r.lastBoundary));
  r.carryover!==undefined&&validateCarryover(r.carryover);
  assertLocal(Array.isArray(r.events));
  for(const e of r.events){
    assertLocal(e&&typeof e.id==="string"&&finite(e.at)&&boundary(e.boundary)&&Object.hasOwn(RESET_PRESETS,e.schedule)&&e.schedule!=="never"&&finite(e.before)&&e.before>0&&finite(e.after)&&e.after>=0&&finite(e.expired)&&e.expired>=0&&e.after===(e.carried??0)&&Math.abs(e.before-e.after-e.expired)<1e-8);
    assertLocal(e.recovery===undefined||["observed_boundary","unverified_boundary"].includes(e.recovery));
    e.policy!==undefined&&validateCarryover(e.policy);
    assertLocal(e.policy===undefined?e.after===0:e.carried!==undefined&&finite(e.carried)&&e.carried===(e.recovery==="unverified_boundary"?0:carryoverPreview(e.before,e.policy).carried));
  }
  assertLocal(new Set(r.events.map(e=>e.id)).size===r.events.length);
}
// Missed boundaries apply once at discovery, never backdated into unobserved Work/Break or grace.
export function applyWalletReset(store:ProductivityStore,state:TimerState,at:number,observedSince?:number):{store:ProductivityStore;state:TimerState} {
  validateWalletReset(store);assertLocal(finite(at)&&(observedSince===undefined||finite(observedSince)&&observedSince<=at));
  const policy=store.walletReset;
  if(!policy||policy.nextReset===null||+new Date(policy.nextReset)>at)return {store,state};
  const boundary=+new Date(policy.nextReset),runStart=state.mode==="working"?state.workStartTime:state.mode==="breaking"?state.breakStartTime:observedSince;
  const mutations=[...(store.manualEntries??[]).map(e=>Date.parse(e.updatedAt)),...(store.achievements?.milestones??[]).map(e=>e.at),...(store.economy?.grants??[]).map(e=>e.at),...(store.economy?.reversals??[]).map(e=>e.at),...(store.sessionCorrections??[]).map(e=>e.at),...store.timelineEvents.filter(e=>["balanceMinutes","balanceAtStart","balanceAtEnd"].some(key=>typeof e.metadata?.[key]==="number")).map(e=>Date.parse(e.timestamp))];
  const observed=at===boundary||observedSince!==undefined&&observedSince<=boundary&&at-observedSince<=2000&&runStart!=null&&runStart<=boundary&&mutations.every(t=>t<=boundary);
  const resetAt=observed?boundary:at,next=resetBoundary(policy.schedule,at),before=Math.max(0,manualWalletBalance(projectRecovery(store,state,resetAt),breakBalanceAt(state,resetAt)));
  const carryover=policy.carryover??carryoverPolicy("balanced"),preview=carryoverPreview(before,observed?carryover:carryoverPolicy("off"));
  const progress={...policy,carryover,lastResetAt:resetAt,lastBoundary:policy.nextReset,nextReset:next===null?null:resetStamp(next)};
  if(before===0)return {store:{...store,walletReset:progress},state};
  const settled=settleSession(store,state,resetAt),native=settled.state.savedBreakMinutes;
  const event:WalletExpiration={id:`wallet-auto-reset:${policy.nextReset}:${resetAt}`,at:resetAt,boundary:policy.nextReset,schedule:policy.schedule.type,before,after:preview.after,expired:preview.expired,carried:preview.carried,policy:carryover,recovery:observed?"observed_boundary":"unverified_boundary"};
  const recorded=appendProductivityEvent({...settled.store,walletReset:{...progress,events:[...progress.events,event]}},"wallet_auto_reset",resetAt,{schedule:event.schedule,scheduleBoundary:event.boundary,expiredCreditMinutes:event.expired,carriedCreditMinutes:event.carried!,balanceBefore:before,balanceAfter:event.after,balanceMinutes:native,carryoverPreset:carryover.preset,carryoverPercent:carryover.percent,carryoverMaximumMinutes:carryover.maximum,recovery:event.recovery!});
  const resultState={...settled.state,...(state.mode==="breaking"?breakBudget(native,event.after,manualWalletBalance(recorded,0),resetAt,state.breakDebtGraceSeconds,state):{})};
  return {store:reopenSession(recorded,resultState,resetAt),state:resultState};
}
