import type { TaskRecord, TimerState, ProductivityEvent } from "../../shared/types.ts";
import type { ProductivityStore } from "./productivity.ts";
import { assertLocal } from "./local-records.ts";

export interface TaskRun { startedAt:number; focusedAtStart:number; completedAt:number|null; minutes:number|null; focusedMinutes:number|null; estimateMinutes:number|null; committedEstimateMinutes:number|null }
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
const starts=(s:ProductivityStore,id:string)=>[
  ...events(s).filter(e=>e.type==="focus_started"&&e.metadata?.behaviorVersion===1&&e.metadata.taskId===id).map(e=>Date.parse(e.timestamp)),
  ...s.segments.filter(segment=>segment.taskId===id&&segment.earning?.taskId===id&&segment.endedAt>segment.startedAt).map(segment=>Date.parse(segment.startedAt)),
];
const dutyPoint=(e:ProductivityEvent):boolean|null=>["off_duty_started","session_ended"].includes(e.type)||e.type==="focus_stopped"&&["off_duty","session_complete"].includes(String(e.metadata?.terminal)) ? false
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
export function taskElapsed(store:ProductivityStore,task:TaskRecord,at:number):{minutes:number|null;startedAt:number|null} {
  const clock=task.taskClock;
  if (!clock) return {minutes:null,startedAt:null};
  const values=clock.runs.map(run=>runMinutes(store,run,at));
  return {minutes:values.some(v=>v===null) ? null:values.reduce<number>((sum,v)=>sum+v!,0),startedAt:clock.runs[0].startedAt};
}
export function captureTaskCompletion(store:ProductivityStore,id:string,at:number,state?:TimerState, focused?:number):ProductivityStore {
  const sampled=state ? sampleTaskDuty(store,state.mode,at):store;
  return {...sampled,tasks:sampled.tasks.map(task=>{
    const run=task.taskClock?.runs.at(-1);
    if (task.id!==id||!run||run.completedAt!==null) return task;
    const plan=store.economy?.plans.find(p=>p.taskId===id);
    return {...task,taskClock:{...task.taskClock!,runs:[...task.taskClock!.runs.slice(0,-1),{...run,completedAt:at,minutes:runMinutes(sampled,run,at),focusedMinutes:(focused??task.actualFocusMinutes)>=run.focusedAtStart ? (focused??task.actualFocusMinutes)-run.focusedAtStart:null,estimateMinutes:task.estimateMinutes,committedEstimateMinutes:plan?.estimateMinutes??null}]}};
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
    });
  }
  if (store.taskDuty===undefined) return;
  const d=store.taskDuty;assertLocal(d!==null&&d.version===1&&finite(d.startedAt)&&finite(d.through)&&d.through>=d.startedAt&&typeof d.runtime==="string"&&d.runtime.length>0&&["idle","working","breaking","paused","tracking_paused","off_duty"].includes(d.mode));
  for(const windows of [d.windows,d.gaps]){assertLocal(Array.isArray(windows));windows.forEach((w,i)=>assertLocal(w!==null&&finite(w.start)&&finite(w.end)&&w.start>=d.startedAt&&w.end>=w.start&&w.end<=d.through&&(i===0||w.start>=windows[i-1].end)));}
}

export function taskTurnaround(store:ProductivityStore,start:number|null,end:number) {
  const completed=store.tasks.flatMap(task=>(task.taskClock?.runs??[]).filter(run=>run.completedAt!==null&&run.completedAt<=end&&(start===null||run.completedAt>=start)).map(run=>({taskId:task.id,category:task.category,...run})));
  const known=completed.filter(run=>run.minutes!==null);
  const paired=known.filter(run=>run.focusedMinutes!==null&&run.minutes!>0);
  const estimates=known.filter(run=>run.estimateMinutes!==null&&run.estimateMinutes>0);
  const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);
  return {completed:completed.length+store.tasks.filter(t=>!t.taskClock&&t.status==="completed"&&t.completedAt!==null&&Date.parse(t.completedAt)<=end&&(start===null||Date.parse(t.completedAt)>=start)).length,known:known.length,paired:paired.length,tasks:new Set(known.map(r=>r.taskId)).size,pairedTasks:new Set(paired.map(r=>r.taskId)).size,rows:known,
    average:known.length ? sum(known.map(r=>r.minutes!))/known.length:null,
    focusedShare:paired.length ? sum(paired.map(r=>r.focusedMinutes!))/sum(paired.map(r=>r.minutes!)):null,
    elapsedEstimate:estimates.length ? sum(estimates.map(r=>r.minutes!))/sum(estimates.map(r=>r.estimateMinutes!)):null};
}
