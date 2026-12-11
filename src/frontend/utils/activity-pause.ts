import type {TimerState} from '../../shared/types.ts';
import type {ProductivityStore} from './productivity.ts';
import type {Occurrence,AdaptiveStore} from './adaptive-types.ts';
import {breakBudget,breakGraceEndAt,breakZeroAt} from './timer-policy.ts';
import {manualWalletBalance} from './manual-accounting.ts';
import {assertLocal} from './local-records.ts';
import {recordBehaviorBoundary} from './behavior-session.ts';
import {appendProductivityEvent} from './productivity.ts';
import {transitionTracking} from './timer-actions.ts';
export const ACTIVITY_LOCK_AUTHORIZED=false;
export const ACTIVITY_FULLSCREEN_DEFAULT=5;
export interface PauseActivity {id:string;name:string;start:number;priority:number}
export interface ScheduledPause {version:1;id:string;startedAt:number;deadline:number;observedAt:number;remainingMs:number;elapsedMs:number;stage:'fullscreen'|'paused';previousMode:TimerState['mode'];taskId:string|null;sessionId:string|null;activities:PauseActivity[];clockChanged:boolean;breakResume?:{zeroRemaining:number;graceRemaining:number;used:boolean}}
export function validateScheduledPause(s:TimerState):void {const p=s.scheduledPause;if(p===undefined)return;assertLocal(p!==null&&p.version===1&&typeof p.id==='string'&&p.id.length>0&&[p.startedAt,p.deadline,p.observedAt,p.remainingMs,p.elapsedMs].every(n=>Number.isFinite(n)&&n>=0)&&p.deadline>=p.startedAt&&p.deadline-p.startedAt<=30*60000&&p.remainingMs<=30*60000&&['fullscreen','paused'].includes(p.stage)&&['idle','working','breaking','paused','tracking_paused','off_duty'].includes(p.previousMode)&&typeof p.clockChanged==='boolean'&&(p.taskId===null||typeof p.taskId==='string')&&(p.sessionId===null||typeof p.sessionId==='string')&&Array.isArray(p.activities)&&p.activities.length>0&&p.activities.length<=1000&&new Set(p.activities.map(e=>e.id)).size===p.activities.length);assertLocal(p.breakResume===undefined||p.previousMode==='breaking'&&[p.breakResume.zeroRemaining,p.breakResume.graceRemaining].every(n=>Number.isFinite(n)&&n>=0)&&typeof p.breakResume.used==='boolean');p.activities.forEach(e=>assertLocal(typeof e.id==='string'&&typeof e.name==='string'&&e.name.length>0&&Number.isFinite(e.start)&&Number.isFinite(e.priority)));assertLocal(['idle','off_duty','tracking_paused'].includes(s.mode)&&s.workStartTime===null&&s.breakStartTime===null&&(s.sessionId??null)===p.sessionId);}
export function beginActivityPause(store:ProductivityStore,state:TimerState,e:Occurrence,at:number,minutes=5,authority=false){
 assertLocal(authority&&Number.isFinite(at)&&Number.isInteger(minutes)&&minutes>=1&&minutes<=30&&e.category!=='salah');
 const identity=e.uid??e.id,existing=state.scheduledPause,id=`scheduled-pause:${identity}`;
 if(store.timelineEvents.some(row=>row.id===id))return {store,state};
 if(existing!==undefined){const activities=[...new Map([...existing.activities,{id:identity,name:e.name,start:e.start,priority:e.priority}].map(a=>[a.id,a])).values()].sort((a,b)=>b.priority-a.priority||a.start-b.start||a.id.localeCompare(b.id));return {store:appendProductivityEvent(store,'scheduled_activity_paused',at,{occurrence:identity,pauseId:existing.id},id),state:{...state,scheduledPause:{...existing,activities}}};}

 const settled=['idle','off_duty','tracking_paused'].includes(state.mode)?state:transitionTracking(state,'tracking_paused',at).newState,stopped=state.mode==='working'?recordBehaviorBoundary(store,state,'stop',at,'scheduled_activity'):store;
 const pause:ScheduledPause={version:1,id,startedAt:at,deadline:at+minutes*60000,observedAt:at,remainingMs:minutes*60000,elapsedMs:0,stage:'fullscreen',previousMode:state.mode,taskId:store.activeTaskId,sessionId:state.sessionId??null,activities:[{id:identity,name:e.name,start:e.start,priority:e.priority}],clockChanged:false,...(state.mode==='breaking'?{breakResume:{zeroRemaining:Math.max(0,breakZeroAt(state)-at),graceRemaining:Math.max(0,breakGraceEndAt(state)-at),used:state.breakGraceUsed===true||at>=breakZeroAt(state)}}:{})};
 const next={...settled,scheduledPause:pause};validateScheduledPause(next);return {store:appendProductivityEvent(stopped,'scheduled_activity_paused',at,{occurrence:identity,taskId:store.activeTaskId,previousMode:state.mode},id),state:next};
}
export function tickActivityPause(state:TimerState,at:number,elapsed=Math.max(0,at-(state.scheduledPause?.observedAt??at))):TimerState {
 const p=state.scheduledPause;if(p===undefined)return state;validateScheduledPause(state);assertLocal(Number.isFinite(at)&&Number.isFinite(elapsed)&&elapsed>=0);
 const backwards=at<p.observedAt,remaining=backwards?0:Math.max(0,Math.min(p.remainingMs-elapsed,p.deadline-at));return {...state,scheduledPause:{...p,observedAt:Math.max(p.observedAt,at),remainingMs:remaining,elapsedMs:p.elapsedMs+elapsed,stage:remaining===0?'paused':'fullscreen',clockChanged:p.clockChanged||backwards}};
}
export function resumeActivityPause(store:ProductivityStore,state:TimerState,at:number,salah:boolean){
 validateScheduledPause(state);const p=state.scheduledPause;assertLocal(p!==undefined&&p.stage==='paused'&&!salah&&at>=p.observedAt&&at>=p.startedAt&&(state.sessionId??null)===p.sessionId&&store.activeTaskId===p.taskId&&(p.taskId===null||store.tasks.some(t=>t.id===p.taskId&&t.status==='open')));
 const {scheduledPause:_,...plain}=state,mode=p.previousMode,next=['idle','off_duty','tracking_paused'].includes(mode)?plain:transitionTracking(plain,mode as 'working'|'breaking'|'paused',at).newState;
 const resumed=mode==='breaking'&&p.breakResume?{...next,...breakBudget(next.savedBreakMinutes,manualWalletBalance(store,next.savedBreakMinutes),manualWalletBalance(store,0),at,next.breakDebtGraceSeconds,{...next,breakLimitAt:at+p.breakResume.zeroRemaining,breakGraceEndsAt:at+p.breakResume.graceRemaining,breakGraceUsed:p.breakResume.used}),breakGraceEndsAt:at+p.breakResume.graceRemaining}:next;
 const recorded=appendProductivityEvent(store,'scheduled_activity_resumed',at,{pauseId:p.id,taskId:p.taskId,resumedMode:mode,durationMs:p.elapsedMs,occurrences:p.activities.map(a=>a.id).join('|')},`${p.id}:resume`),opened=mode==='working'?recordBehaviorBoundary(recorded,resumed,'start',at):recorded;
 return {store:opened,state:resumed};
}
export function recoverActivityPause(store:ProductivityStore,state:TimerState,at:number,reason:string,salah:boolean){assertLocal(!salah&&reason.trim().length>=10&&state.scheduledPause!==undefined);const p=state.scheduledPause,{scheduledPause:_,...plain}=state;return {store:appendProductivityEvent(store,'scheduled_activity_recovered',at,{pauseId:p.id,reason:reason.trim()},`${p.id}:recovery`),state:plain};}

export function dueActivityPauses(schedule:AdaptiveStore,store:ProductivityStore,observed:number,at:number):Occurrence[]{return schedule.events.filter(e=>{const record=schedule.records[e.id],firm=e.start+(e.attention?.mode==='hybrid'&&(record?.extension??0)===0?(e.attention.delay??schedule.preferences.hybrid.postpone)*60000:0);return schedule.preferences.enabled&&schedule.preferences.activityLock?.enabled&&e.category!=='salah'&&e.attention?.lockEnabled&&['lock','hybrid'].includes(e.attention.mode)&&!['done','skipped','missed'].includes(record?.state??'planned')&&observed<firm&&firm<=at&&at-observed<=120000&&at<e.through&&!store.timelineEvents.some(t=>t.id===`scheduled-pause:${e.uid??e.id}`);}).sort((a,b)=>b.priority-a.priority||a.start-b.start||a.id.localeCompare(b.id));}
