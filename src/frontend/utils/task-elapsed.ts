import type { TaskRecord, TimerState, ProductivityEvent } from "../../shared/types.ts";
import type { ProductivityStore } from "./productivity.ts";
import { assertLocal } from "./local-records.ts";
import { recordedModes } from "./work-adjustments.ts";
import { unionWindows } from "./work-correction-data.ts";
import { remainingWindows } from "./session-corrections.ts";
import { manualWork } from "./manual-accounting.ts";

export interface TaskRun { startedAt:number; focusedAtStart:number; completedAt:number|null; minutes:number|null; focusedMinutes:number|null; estimateMinutes:number|null; committedEstimateMinutes:number|null;incomplete?:boolean;manualFocusedMinutes?:number }
export interface TaskClock { version:1; runs:TaskRun[] }
interface Window { start:number; end:number }
export interface TaskDuty { version:1; startedAt:number; through:number; mode:TimerState["mode"]; runtime:string; windows:Window[]; gaps:Window[] }
const runtimeKey="jeqqi.taskDuty.runtime";
export const TASK_DUTY_RUNTIME=globalThis.sessionStorage?.getItem(runtimeKey)??crypto.randomUUID();
assertLocal(TASK_DUTY_RUNTIME.length>0);
globalThis.sessionStorage?.setItem(runtimeKey,TASK_DUTY_RUNTIME);
export const TASK_DUTY_GAP=30000;
const active=(mode:TimerState["mode"])=>!["idle","off_duty"].includes(mode);
const overlap=(w:Window,start:number,end:number)=>Math.max(0,Math.min(w.end,end)-Math.max(w.start,start));
const emptyRun=(startedAt:number):TaskRun=>({startedAt,focusedAtStart:0,completedAt:null,minutes:null,focusedMinutes:null,estimateMinutes:null,committedEstimateMinutes:null});
const events=(s:ProductivityStore):ProductivityEvent[]=>[...new Map([...(s.sessionHistory??[]).flatMap(session=>session.events??[]),...s.timelineEvents].map(e=>[e.id,e])).values()].sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
const correctionWindows=(store:ProductivityStore,id:string,at:number,keepReversed=false)=>(store.manualEntries??[]).filter(entry=>entry.kind==="work"&&entry.taskId===id&&entry.correction!==undefined&&(!entry.deleted||keepReversed&&entry.correction.treatment==="reclassify")).flatMap(entry=>entry.kind==="work"?entry.correction!.slices:[]).filter(slice=>slice.start<at).map(slice=>({...slice,end:Math.min(slice.end,at)}));
const outsideCorrectionMinutes=(store:ProductivityStore,task:TaskRecord,at:number)=>unionWindows(correctionWindows(store,task.id,at).flatMap(slice=>remainingWindows(slice.start,slice.end,(task.taskClock?.runs??[]).map(run=>({start:run.startedAt,end:run.completedAt??at}))))).reduce((sum,window)=>sum+(window.end-window.start)/60000,0);
const starts=(s:ProductivityStore,id:string)=>[
  ...events(s).filter(e=>e.type==="focus_started"&&e.metadata?.behaviorVersion===1&&e.metadata.taskId===id).map(e=>Date.parse(e.timestamp)),
  ...s.segments.filter(segment=>segment.taskId===id&&segment.earning?.taskId===id&&segment.endedAt>segment.startedAt).map(segment=>Date.parse(segment.startedAt)),
];
const dutyPoint=(e:ProductivityEvent):boolean|null=>["off_duty_started","session_ended","salah_started"].includes(e.type)||e.type==="focus_stopped"&&["off_duty","session_complete"].includes(String(e.metadata?.terminal)) ? false
  : e.type==="salah_completed" ? !["idle","off_duty"].includes(String(e.metadata?.sourceMode))
  : ["session_started","active_period_started","break_started","away_started","pause_started","tracking_paused","tracking_resumed","resume_started"].includes(e.type)||e.type==="focus_started"&&e.metadata?.behaviorVersion===1 ? true : null;

// Closed native mode history can reconstruct old turnaround; an unobserved tail cannot.
function historicalMinutes(store:ProductivityStore,start:number,end:number):number|null {
  if (end<=start) return 0;
  const history=events(store),points=history.filter(e=>dutyPoint(e)!==null);
  const before=points.filter(e=>Date.parse(e.timestamp)<=start).at(-1);
  const covered=history.some(e=>Date.parse(e.timestamp)===end&&(["task_completed","off_duty_started","session_ended"].includes(e.type)||dutyPoint(e)!==null));
  if (!before||!covered) return null;
  let cursor=start,on=dutyPoint(before),minutes=0;
  for(const event of points.filter(e=>Date.parse(e.timestamp)>start&&Date.parse(e.timestamp)<end)){
    const at=Date.parse(event.timestamp);minutes+=on ? (at-cursor)/60000:0;cursor=at;on=dutyPoint(event);
  }
  return minutes+(on ? (end-cursor)/60000:0);
}
export function sampleTaskDuty(store:ProductivityStore, mode:TimerState["mode"], at:number, runtime=TASK_DUTY_RUNTIME):ProductivityStore {
  assertLocal(Number.isFinite(at)&&at>=0);
  const old=store.taskDuty;
  if (!old) return {...store,taskDuty:{version:1,startedAt:at,through:at,mode,runtime,windows:[],gaps:[]}};
  assertLocal(Number.isFinite(at)&&at>=old.through);
  const span={start:old.through,end:at},interrupted=old.runtime!==runtime||at-old.through>TASK_DUTY_GAP;
  const add=active(old.mode)&&!interrupted&&at>old.through;
  const last=old.windows.at(-1),join=add&&last?.end===span.start;
  const windows=add ? [...old.windows.slice(0,join ? -1:undefined),{start:join ? last!.start:span.start,end:at}]:old.windows;
  return {...store,taskDuty:{...old,through:at,mode,runtime,windows,gaps:active(old.mode)&&interrupted&&at>old.through ? [...old.gaps,span]:old.gaps}};
}
export function cutTaskDuty(store:ProductivityStore,cutoff:number,observed:number):ProductivityStore {
  const duty=store.taskDuty;
  if (!duty) return store;
  assertLocal(observed>=duty.through&&observed>=cutoff);
  const clip=(windows:Window[])=>windows.filter(w=>w.start<cutoff).map(w=>({...w,end:Math.min(w.end,cutoff)}));
  return {...store,taskDuty:{...duty,through:observed,mode:"off_duty",windows:clip(duty.windows),gaps:clip(duty.gaps)}};
}
export function startTaskClock(store:ProductivityStore,at:number,focused=0):ProductivityStore {
  return {...store,tasks:store.tasks.map(task=>{
    if (task.id!==store.activeTaskId||task.status!=="open"||task.taskClock?.runs.at(-1)?.completedAt===null) return task;
    return {...task,taskClock:{version:1 as const,runs:[...(task.taskClock?.runs??[]),{...emptyRun(at),focusedAtStart:task.taskClock ? focused:0}]}};
  })};
}
function runMinutes(store:ProductivityStore,run:TaskRun,at:number):number|null {
  if (run.completedAt!==null) return run.minutes;
  const duty=store.taskDuty;
  if (!duty) return historicalMinutes(store,run.startedAt,at);
  const historical=run.startedAt<duty.startedAt ? historicalMinutes(store,run.startedAt,Math.min(at,duty.startedAt)):0;
  const end=Math.min(at,duty.through),start=Math.max(run.startedAt,duty.startedAt);
  const live=at>duty.through&&active(duty.mode),fresh=duty.runtime===TASK_DUTY_RUNTIME&&at-duty.through<=TASK_DUTY_GAP;
  if (historical===null||duty.gaps.some(gap=>overlap(gap,run.startedAt,at)>0)||live&&!fresh) return null;
  return historical+duty.windows.reduce((sum,w)=>sum+overlap(w,start,end)/60000,0)+(live ? Math.max(0,at-Math.max(start,duty.through))/60000:0);
}
function runProjection(store:ProductivityStore,run:TaskRun,at:number,corrections:Array<{start:number;end:number}>) {
    const end=Math.min(run.completedAt??at,at),raw=run.incomplete?null:runMinutes(store,run,end),duty=store.taskDuty;
    const native=recordedModes(store,end).filter(window=>window.closed&&active(window.mode as TimerState["mode"])&&!["unknown","salah"].includes(window.mode));
    const fresh=duty!==undefined&&duty.runtime===TASK_DUTY_RUNTIME&&end-duty.through<=TASK_DUTY_GAP;
    const known=unionWindows([...(duty?.windows??[]),...native,...store.segments.filter(segment=>segment.earning?.source==="tracked").map(segment=>({start:Date.parse(segment.startedAt),end:Date.parse(segment.endedAt)})),...corrections,...(duty&&fresh&&active(duty.mode)?[{start:duty.through,end}]:[])]).map(window=>({start:Math.max(run.startedAt,window.start),end:Math.min(end,window.end)})).filter(window=>window.end>window.start);
    const partial=known.reduce((sum,window)=>sum+(window.end-window.start)/60000,0);
    const missing=(duty?.gaps??[{start:run.startedAt,end}]).flatMap(gap=>remainingWindows(Math.max(gap.start,run.startedAt),Math.min(gap.end,end),known)).some(window=>window.end>window.start);
    return {minutes:raw??(partial>0?partial:null),incomplete:raw===null&&(missing||partial===0||duty!==undefined&&end>duty.through&&!fresh)};

}
export function taskElapsed(store:ProductivityStore,task:TaskRecord,at:number):{minutes:number|null;startedAt:number|null;incomplete?:boolean} {
  const clock=task.taskClock;
  const corrections=correctionWindows(store,task.id,at,true);
  const runs=clock?.runs??[];
  const values=runs.map(run=>runProjection(store,run,at,corrections));
  const outside=outsideCorrectionMinutes(store,task,at);
  const total=values.reduce((sum,value)=>sum+(value.minutes??0),outside),known=values.some(value=>value.minutes!==null)||outside>0;
  const starts=[...runs.map(run=>run.startedAt),...correctionWindows(store,task.id,at).map(slice=>slice.start)];
  return {minutes:known?total:null,startedAt:starts.length?Math.min(...starts):null,...(values.some(value=>value.incomplete)?{incomplete:true}:{})};
}
export function captureTaskCompletion(store:ProductivityStore,id:string,at:number,state?:TimerState, focused?:number):ProductivityStore {
  const sampled=state ? sampleTaskDuty(store,state.mode,at):store;
  return {...sampled,tasks:sampled.tasks.map(task=>{
    const run=task.taskClock?.runs.at(-1);
    if (task.id!==id||!run||run.completedAt!==null) return task;
    const plan=store.economy?.plans.find(p=>p.taskId===id);
    const corrections=correctionWindows(store,id,at,true);
    const projection=runProjection(sampled,run,at,corrections),manualFocusedMinutes=manualRunFocus(sampled,id,{...run,completedAt:at});
    return {...task,taskClock:{...task.taskClock!,runs:[...task.taskClock!.runs.slice(0,-1),{...run,completedAt:at,minutes:projection.minutes,...(projection.incomplete?{incomplete:true}:{}),manualFocusedMinutes,focusedMinutes:(focused??task.actualFocusMinutes)>=run.focusedAtStart ? (focused??task.actualFocusMinutes)-run.focusedAtStart:null,estimateMinutes:task.estimateMinutes,committedEstimateMinutes:plan?.estimateMinutes??null}]}};
  })};
}
export function migrateTaskClocks(store:ProductivityStore):ProductivityStore {
  return {...store,tasks:store.tasks.map(task=>{
    if (task.taskClock) return task;
    const work=starts(store,task.id).sort((a,b)=>a-b);
    if (!work.length) return task;
    const completed=[...new Set([...events(store).filter(e=>e.type==="task_completed"&&e.metadata?.taskId===task.id).map(e=>Date.parse(e.timestamp)),...(task.status==="completed"&&task.completedAt ? [Date.parse(task.completedAt)]:[])])].sort((a,b)=>a-b);
    const runs:TaskRun[]=[];let after=-Infinity;
    for(const end of completed){
      const start=work.find(at=>at>after&&at<=end);
      if (start!==undefined) runs.push({...emptyRun(start),completedAt:end,minutes:historicalMinutes(store,start,end)});
      after=end;
    }
    const start=work.find(at=>at>after);
    if (task.status==="open"&&start!==undefined) runs.push(emptyRun(start));
    return runs.length ? {...task,taskClock:{version:1 as const,runs}}:task;
  })};
}
export function validateTaskClocks(store:Pick<ProductivityStore,"tasks"|"taskDuty">):void {
  const finite=(n:unknown)=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
  const optional=(n:unknown)=>n===null||finite(n);
  for(const task of store.tasks){
    if (task.taskClock===undefined) continue;
    const c=task.taskClock;assertLocal(c!==null&&c.version===1&&Array.isArray(c.runs)&&c.runs.length>0);
    c.runs.forEach((run,i)=>{
      assertLocal(run!==null&&finite(run.startedAt)&&finite(run.focusedAtStart)&&optional(run.completedAt)&&optional(run.minutes)&&optional(run.focusedMinutes)&&optional(run.estimateMinutes)&&optional(run.committedEstimateMinutes));
      assertLocal(run.completedAt===null||run.completedAt>=run.startedAt);
      assertLocal(i===0||c.runs[i-1].completedAt!==null&&run.startedAt>=c.runs[i-1].completedAt!);
      assertLocal(run.completedAt!==null||i===c.runs.length-1&&run.minutes===null&&run.focusedMinutes===null);
      assertLocal(run.incomplete===undefined||typeof run.incomplete==="boolean");assertLocal(run.manualFocusedMinutes===undefined||finite(run.manualFocusedMinutes));
    });
  }
  if (store.taskDuty===undefined) return;
  const d=store.taskDuty;assertLocal(d!==null&&d.version===1&&finite(d.startedAt)&&finite(d.through)&&d.through>=d.startedAt&&typeof d.runtime==="string"&&d.runtime.length>0&&["idle","working","breaking","paused","tracking_paused","off_duty"].includes(d.mode));
  for(const windows of [d.windows,d.gaps]){assertLocal(Array.isArray(windows));windows.forEach((w,i)=>assertLocal(w!==null&&finite(w.start)&&finite(w.end)&&w.start>=d.startedAt&&w.end>=w.start&&w.end<=d.through&&(i===0||w.start>=windows[i-1].end)));}
}

export function taskTurnaround(store:ProductivityStore,start:number|null,end:number) {
  const completed=store.tasks.flatMap(task=>projectedTaskRuns(store,task).filter(run=>run.completedAt!==null&&run.completedAt<=end&&(start===null||run.completedAt>=start)).map(run=>({taskId:task.id,category:task.category,...run})));
  const known=completed.filter(run=>run.minutes!==null&&!run.incomplete);
  const paired=known.filter(run=>run.focusedMinutes!==null&&run.minutes!>0);
  const estimates=known.filter(run=>run.estimateMinutes!==null&&run.estimateMinutes>0);
  const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);
  return {completed:completed.length+store.tasks.filter(t=>!t.taskClock&&t.status==="completed"&&t.completedAt!==null&&Date.parse(t.completedAt)<=end&&(start===null||Date.parse(t.completedAt)>=start)).length,known:known.length,paired:paired.length,tasks:new Set(known.map(r=>r.taskId)).size,pairedTasks:new Set(paired.map(r=>r.taskId)).size,rows:known,
    average:known.length ? sum(known.map(r=>r.minutes!))/known.length:null,
    focusedShare:paired.length ? sum(paired.map(r=>r.focusedMinutes!))/sum(paired.map(r=>r.minutes!)):null,
    elapsedEstimate:estimates.length ? sum(estimates.map(r=>r.minutes!))/sum(estimates.map(r=>r.estimateMinutes!)):null};
}

const manualRunFocus=(store:ProductivityStore,id:string,run:TaskRun)=>manualWork(store).filter(entry=>entry.taskId===id).filter(entry=>entry.correction?.slices.length?entry.correction.slices.some(slice=>slice.start<run.completedAt!&&slice.end>run.startedAt||store.tasks.find(task=>task.id===id)?.taskClock?.runs[0].startedAt===run.startedAt&&slice.end<=run.startedAt):entry.correction?.sessionStartedAt!==null&&entry.correction?.sessionStartedAt!==undefined&&entry.correction.sessionStartedAt>=run.startedAt&&entry.correction.sessionStartedAt<=run.completedAt!||Date.parse(entry.createdAt)>=run.startedAt&&Date.parse(entry.createdAt)<=run.completedAt!).reduce((sum,entry)=>sum+entry.minutes,0);
export const projectedTaskRuns=(store:ProductivityStore,task:TaskRecord):TaskRun[]=>(task.taskClock?.runs??[]).map((run,i)=>({...run,minutes:run.minutes===null?null:run.minutes+(i===0?outsideCorrectionMinutes(store,task,task.taskClock?.runs.at(-1)?.completedAt??Date.now()):0),focusedMinutes:run.focusedMinutes===null?null:run.focusedMinutes+(run.manualFocusedMinutes===undefined?0:manualRunFocus(store,task.id,run)-run.manualFocusedMinutes)}));
