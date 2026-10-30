import type { ProductivityEvent,TimerState } from "../../shared/types.ts";
import { appendProductivityEvent,type ProductivityStore } from "./productivity.ts";
import { applyManualCommand,manualSessionTotals,manualWalletBalance,reclassifiedSlices,workCorrectionEntries,validateManualData,type ManualCommand,type ManualData,type ManualEntry } from "./manual-accounting.ts";
import { assertLocal } from "./local-records.ts";
import { remainingWindows,reopenSession,settleSession } from "./session-corrections.ts";
import { breakBalanceAt } from "./behavior-session.ts";
import { behaviorDate } from "./behavior-days.ts";
import { breakBudget,runStartAt } from "./timer-policy.ts";
import { sliceMinutes,validateWorkCorrection,type WorkCorrection,type WorkSlice } from "./work-correction-data.ts";
import {claimRecovery,renewRecovery} from "./debt-recovery.ts";

type Work=Extract<ManualData,{kind:"work"}>;
const time=(event:ProductivityEvent)=>Date.parse(event.timestamp);
const allEvents=(store:ProductivityStore)=>[...new Map([...(store.sessionHistory??[]).flatMap(session=>session.events??[]),...store.timelineEvents].map(event=>[event.id,event])).values()].sort((a,b)=>time(a)-time(b));
export function recordedModes(store:ProductivityStore,at:number) {
 const modes:Partial<Record<ProductivityEvent["type"],string>>={focus_started:"working",break_started:"breaking",away_started:"paused",pause_started:"paused",tracking_paused:"tracking_paused",tracking_resumed:"working",resume_started:"working",off_duty_started:"off_duty",session_ended:"off_duty",salah_started:"salah"};
 let mode="unknown",taskId:string|null=null,graceStart:number|undefined,graceEnd:number|undefined;
 const points=allEvents(store).filter(event=>time(event)<=at);
 return points.flatMap((event,i)=>{
  mode=event.type==="salah_completed"?String(event.metadata?.sourceMode??"unknown"):modes[event.type]??mode;
  taskId=event.type==="focus_started"?event.metadata?.taskId as string|null??null:event.type==="task_changed"?event.metadata?.newTaskId as string|null??null:taskId;
  graceStart=event.type==="break_started"?event.metadata?.breakZeroAt as number|undefined:graceStart;graceEnd=event.type==="break_started"?event.metadata?.breakGraceEndsAt as number|undefined:graceEnd;
  return [{start:time(event),end:points[i+1]?time(points[i+1]):at,closed:i+1<points.length,mode,taskId,graceStart,graceEnd}];
 }).filter(window=>window.end>window.start);
}
export function recentWorkCandidates(store:ProductivityStore,state:TimerState,taskId:string|null,date:string,at:number):WorkSlice[] {
 const start=Math.max(state.sessionStartedAt??at,+new Date(`${date}T00:00:00`));
 const end=Math.min(at,state.sessionEndedAt??at,+new Date(`${date}T23:59:59.999`)+1);
 const reset=Math.max(start,...allEvents(store).filter(event=>event.type==="wallet_auto_reset"||event.metadata?.terminal==="session_complete").map(time),...(store.manualEntries??[]).filter(entry=>!entry.deleted&&entry.kind==="wallet_reset").map(entry=>Date.parse(entry.createdAt)));
 return recordedModes(store,end).filter(window=>["tracking_paused","paused","breaking"].includes(window.mode)&&(taskId===null||window.taskId===taskId))
  .flatMap(window=>remainingWindows(Math.max(reset,window.start),Math.min(end,window.end),reclassifiedSlices(store)).filter(part=>part.end>part.start).map(part=>({...part,from:window.mode as WorkSlice["from"],...(window.mode==="breaking"?{graceStart:window.graceStart,graceEnd:window.graceEnd}:{})}))).sort((a,b)=>b.end-a.end);
}
export interface WorkPlan {treatment?:"auto"|"reclassify"|"additional";scope?:"session"|"historical";range?:{start:number;end:number}}
export function planWorkAdjustment(store:ProductivityStore,state:TimerState,data:Work,at:number,plan:WorkPlan={}):Work {
 validateManualData(data);assertLocal(Number.isFinite(at));
 const session=plan.scope!=="historical"&&state.sessionStartedAt!==null&&data.date===behaviorDate(at);
 const candidates=session?recentWorkCandidates(store,state,data.taskId,data.date,at):[];
 const available=candidates.reduce((sum,slice)=>sum+sliceMinutes(slice),0);
 const reclassify=plan.treatment==="reclassify"||plan.treatment!=="additional"&&available+1e-8>=data.minutes;
 assertLocal(!reclassify||available+1e-8>=data.minutes);
 let left=data.minutes;
 const slices:WorkSlice[]=reclassify?candidates.flatMap(slice=>{const take=Math.max(0,Math.min(left,sliceMinutes(slice)));left-=take;return take>0?[{...slice,start:slice.end-take*60000}]:[];}):plan.range?[{...plan.range,from:"untracked"}]:[];
 assertLocal(plan.range===undefined||!reclassify&&Number.isFinite(plan.range.start)&&Number.isFinite(plan.range.end)&&plan.range.end<=at&&Math.abs(sliceMinutes(plan.range)-data.minutes)<1e-8);
 assertLocal(plan.range===undefined||recordedModes(store,at).every(window=>window.end<=plan.range!.start||window.start>=plan.range!.end));
 assertLocal(plan.range===undefined||store.segments.every(segment=>Date.parse(segment.endedAt)<=plan.range!.start||Date.parse(segment.startedAt)>=plan.range!.end));
 const task=store.tasks.find(task=>task.id===data.taskId);assertLocal(plan.range===undefined||task?.completedAt==null||plan.range.end<=Date.parse(task.completedAt));
 const correction:WorkCorrection={source:"manual-correction",reason:"user-adjustment",treatment:reclassify?"reclassify":"additional",sessionStartedAt:session?state.sessionStartedAt:null,sessionId:session?state.sessionId??`session:${state.sessionStartedAt}`:null,slices,...(state.mode==="breaking"&&slices.some(slice=>slice.from==="breaking"&&slice.end>=at)?{breakBefore:structuredClone(state)}:{})};
 validateWorkCorrection(correction,data.minutes);return {...data,correction};
}
export function syncManualSession(store:Pick<ProductivityStore,"manualEntries">,state:TimerState):TimerState {
 const totals=manualSessionTotals(store,state.sessionStartedAt),work=totals.work-(state.manualWorkTime??0),rest=totals.rest-(state.manualBreakTime??0);
 assertLocal(state.totalWorkTime+work>=-1e-8&&state.totalBreakTime+rest>=-1e-8);
 return work===0&&rest===0?state:{...state,totalWorkTime:Math.max(0,state.totalWorkTime+work),totalBreakTime:Math.max(0,state.totalBreakTime+rest),manualWorkTime:totals.work,manualBreakTime:totals.rest};
}
export const rawSessionTotals=(state:TimerState)=>({workTime:state.totalWorkTime-(state.manualWorkTime??0),breakTime:state.totalBreakTime-(state.manualBreakTime??0)});
export function applyTimeAdjustment(store:ProductivityStore,state:TimerState,command:ManualCommand,at:number):{store:ProductivityStore;state:TimerState} {
 const replay=store.manualEntries?.some(entry=>entry.operationIds.includes(command.id)||command.action==="delete"&&entry.id===command.entryId&&entry.deleted);
 return replay?{store,state}:applyAdjustment(store,state,command,at);
}
function applyAdjustment(store:ProductivityStore,state:TimerState,command:ManualCommand,at:number) {
 store=state.mode==="working"?claimRecovery(store,at):store;
 const previous=store.manualEntries?.find(entry=>entry.id===command.entryId);
 assertLocal(command.action!=="edit"||previous?.kind!=="work"||!(previous.correction?.slices.length));
 assertLocal(command.action==="add"||previous?.kind!=="wallet_adjustment"||previous.correctionFor===undefined);
 assertLocal(command.action!=="delete"||canReverseWork(store,command.entryId));
 const base=state.mode==="breaking"?settleSession(store,state,at):{store,state},native=breakBalanceAt(base.state,at);
 const prepared:ManualCommand=command.action==="add"&&command.data.kind==="work"&&command.data.correction===undefined?{...command,data:planWorkAdjustment(base.store,base.state,command.data,at)}:command.action==="add"&&command.data.kind==="wallet_reset"?{...command,data:{...command.data,balanceBefore:manualWalletBalance(base.store,native)}}:command;
 const next=applyManualCommand(base.store,prepared,at,native),updated=next.manualEntries?.find(entry=>entry.id===command.entryId),prior=store.manualEntries?.find(entry=>entry.id===command.entryId);
 const boundary=store.manualWalletCleared?.through!==undefined&&store.manualWalletCleared.through>store.manualEntries!.indexOf(prior as ManualEntry)||(store.manualEntries??[]).some(entry=>!entry.deleted&&entry.kind==="wallet_reset"&&store.manualEntries!.indexOf(entry)>store.manualEntries!.indexOf(prior as ManualEntry));
 const undo=command.action==="delete"&&prior?.kind==="work"&&!boundary?prior.correction?.breakBefore:undefined;
 const phaseEnd=undo?allEvents(store).find(event=>time(event)>Date.parse(prior!.createdAt)&&["focus_started","away_started","tracking_paused","off_duty_started","salah_started"].includes(event.type)):undefined;
 const closed=phaseEnd?allEvents(store).filter(event=>event.type==="break_ended"&&time(event)<=time(phaseEnd)&&time(event)>Date.parse(prior!.createdAt)).at(-1):undefined;
 const freshBefore=updated?.kind==="work"&&!updated.deleted?updated.correction?.breakBefore:undefined;
 const freshEnd=freshBefore&&updated?.kind==="work"?Math.max(...updated.correction!.slices.filter(slice=>slice.from==="breaking").map(slice=>slice.end)):at;
 const freshNative=freshBefore?breakBalanceAt(freshBefore,freshEnd):native;
 const freshState=freshBefore?{...freshBefore,breakStartTime:freshEnd,savedBreakMinutes:freshNative,...breakBudget(freshNative,manualWalletBalance(next,freshNative),manualWalletBalance(next,0),freshEnd,state.breakDebtGraceSeconds)}:undefined;
 const nowNative=freshState?breakBalanceAt(freshState,at):undo&&state.mode==="breaking"&&runStartAt(state)===runStartAt(undo)?breakBalanceAt(undo,at):native+(undo&&closed&&typeof closed.metadata?.balanceAtEnd==="number"?breakBalanceAt(undo,time(closed))-closed.metadata.balanceAtEnd:0);
 const compensatedBefore=undo?(store.manualEntries??[]).slice(store.manualEntries!.indexOf(prior as ManualEntry)+1).filter(entry=>!entry.deleted&&entry.kind==="wallet_adjustment"&&entry.breakRun===runStartAt(undo)).reduce((sum,entry)=>sum+(entry.kind==="wallet_adjustment"?entry.delta:0),0):0;
 const nativeDelta=nowNative-native-compensatedBefore;
 const compensated=nativeDelta===0?next:applyManualCommand(next,{action:"add",id:`${command.id}:wallet`,entryId:`${command.entryId}:wallet:${command.id}`,data:{kind:"wallet_adjustment",delta:nativeDelta,date:behaviorDate(at),note:"Break grace correction.",correctionFor:command.entryId,breakRun:runStartAt(undo??freshBefore!)!}},at,native);
 const corrected=syncManualSession(compensated,base.state),balance=manualWalletBalance(compensated,native),delta=(updated?.kind==="work"&&!updated.deleted?updated.minutes:0)-(prior?.kind==="work"&&!prior.deleted?prior.minutes:0);
 const audit=updated?.kind==="work"&&updated.correction!==undefined&&(updated.correction.sessionStartedAt!==null||updated.correction.slices.length>0)?appendProductivityEvent(compensated,"session_time_corrected",at,{source:"manual-correction",reason:"user-adjustment",correctionId:updated.id,operationId:command.id,kind:"work",minutes:delta,taskId:updated.taskId,scope:updated.correction.sessionStartedAt===null?"historical":"session",treatment:updated.correction.treatment,walletDelta:balance-manualWalletBalance(store,breakBalanceAt(state,at)),revision:updated.revision}):compensated;
 const graceBefore=freshState??(undo&&runStartAt(state)===runStartAt(undo)?undo:base.state);
 const nextState=state.mode==="breaking"?{...corrected,...breakBudget(corrected.savedBreakMinutes,balance,manualWalletBalance(compensated,0),at,state.breakDebtGraceSeconds,graceBefore)}:corrected;
 return {store:state.mode==="breaking"?reopenSession(audit,nextState,at):state.mode==="working"?renewRecovery(audit,at,nextState):audit,state:nextState};
}

export function canReverseWork(store:Pick<ProductivityStore,"manualEntries">,id:string):boolean {
 const entry=store.manualEntries?.find(item=>item.id===id),before=entry?.kind==="work"?entry.correction?.breakBefore:undefined;
 return before===undefined||!workCorrectionEntries(store).some(other=>other.id!==id&&other.correction?.breakBefore!==undefined&&runStartAt(other.correction.breakBefore)===runStartAt(before)&&store.manualEntries!.indexOf(other)>store.manualEntries!.indexOf(entry as ManualEntry));
}
