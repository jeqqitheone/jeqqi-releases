import { DEFAULT_STORE, createTask, beginFocus, commitFocus, switchTask, type ProductivityStore } from "./productivity.ts";
import { captureTaskCompletion, sampleTaskDuty } from "./task-elapsed.ts";
import type { TimerState } from "../../shared/types.ts";

export const ELAPSED_SCENARIOS=["Task Elapsed Test","Task Switching Test"] as const;
export function taskElapsedScenario(name:typeof ELAPSED_SCENARIOS[number]) {
  let at=Date.parse("2026-10-14T13:00:00Z");
  const tasks=[createTask("Task A","School",120),createTask("Task B","Work",60)];
  let store:ProductivityStore={...structuredClone(DEFAULT_STORE),tasks,activeTaskId:tasks[0].id};
  const state:TimerState={mode:"working",workStartTime:at,breakStartTime:null,savedBreakMinutes:0,breakFraction:1/3,totalWorkTime:0,totalBreakTime:0,sessionStartedAt:at};
  store=beginFocus(store,at,state);
  const advance=(mode:TimerState["mode"],minutes:number)=>{
    store=sampleTaskDuty(store,mode,at);
    for(let n=0;n<minutes*6;n++){at+=10000;store=sampleTaskDuty(store,mode,at);}
  };
  if(name==="Task Elapsed Test"){
    advance("working",30);store=commitFocus(store,at);
    advance("breaking",10);advance("paused",20);advance("tracking_paused",15);advance("off_duty",60);
    store=beginFocus(store,at,state);advance("working",20);store=commitFocus(store,at);
  }else{
    advance("working",10);store=switchTask(store,tasks[1].id,at,true,state);
    advance("working",10);store=switchTask(store,tasks[0].id,at,true,state);
    advance("working",10);store=commitFocus(store,at);
  }
  store=captureTaskCompletion(store,tasks[0].id,at);
  store={...store,tasks:store.tasks.map(t=>t.id===tasks[0].id ? {...t,status:"completed",completedAt:new Date(at).toISOString()}:t)};
  return {store,at,taskId:tasks[0].id};
}
