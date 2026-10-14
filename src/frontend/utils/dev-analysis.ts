import { DEFAULT_STORE, type ProductivityStore } from "./productivity.ts";
import type { ProductivityEvent, TaskRecord } from "../../shared/types.ts";
import type { RewardGrant } from "./rewards.ts";

export const ANALYSIS_SCENARIOS = ["Strong improvement", "High task switching", "Poor estimate accuracy", "Heavy Break Debt", "Strong debt recovery", "Morning productivity pattern", "High continuity", "Reward-cap-heavy period", "Insufficient data", "Mixed/neutral period"] as const;
export type AnalysisScenario = typeof ANALYSIS_SCENARIOS[number];
// Synthetic records never pass through persistence, task commands, or the accounting ledger.
export function analysisScenario(name: AnalysisScenario): { store: ProductivityStore; now:number } {
  const now = +new Date(2026,9,15,12);
  const store:ProductivityStore = structuredClone(DEFAULT_STORE);
  store.economy = {version:1,migratedAt:+new Date(2026,9,1),retiredTaskIds:[],plans:[],open:null,grants:[],reversals:[]};
  const count = name === "Insufficient data" ? 1 : 14;
  let rewardOffset = 0;
  for(let day=0;day<count;day++) {
    const start = +new Date(2026,9,1+day,8), current=day>=7;
    const length = name === "Strong improvement" ? current ? 45 : 20 : name === "Poor estimate accuracy" ? 90 : name === "Reward-cap-heavy period" ? 300 : 30;
    const id=`synthetic-${day}`;
    const task:TaskRecord = {id,title:`Synthetic task ${day+1}`,category:"School",estimateMinutes:30,actualFocusMinutes:length,status:"completed",createdAt:new Date(start).toISOString(),completedAt:new Date(start+length*60000).toISOString(),dueDate:null,dueTime:null,expectedEffort:5,originalExpectedEffort:day%2 ? 9 : 5,subtasks:[]};
    store.tasks.push(task);
    store.economy.plans.push({taskId:id,startedAt:start,estimateMinutes:30,continuity:true,forfeitedAt:null,continuityReason:"eligible"});
    store.segments.push({taskId:id,startedAt:new Date(start).toISOString(),endedAt:new Date(start+length*60000).toISOString(),earning:{version:1,source:"tracked",sessionId:id,taskId:id,start,fraction:1/3}});
    const event = (type:ProductivityEvent["type"],minute:number,balance:number):ProductivityEvent => ({id:`${id}-${type}-${minute}`,type,timestamp:new Date(start+minute*60000).toISOString(),metadata:{balanceMinutes:balance,breakFraction:1/3,behaviorVersion:1}});
    const debt = name === "Heavy Break Debt" ? 25 : name === "Strong debt recovery" ? 5 : 0;
    const credit=length/3,accuracy=Math.abs(length-30)<=4.5,effortRate=task.originalExpectedEffort===9 ? .075:.025;
    const calculated=credit*(.2+Number(accuracy)*.1+.1+effortRate),granted=Math.min(30,calculated);
    const grant:RewardGrant = {id:`grant-${id}`,taskId:id,title:task.title,at:Date.parse(task.completedAt!),date:`2026-10-${String(day+1).padStart(2,"0")}`,work:length,credit,estimateMinutes:30,accuracy,continuity:true,forfeitedAt:null,continuityReason:"eligible",originalExpectedEffort:task.originalExpectedEffort,effortRate,effortBonus:credit*effortRate,completion:credit*.2,accuracyBonus:accuracy ? credit*.1:0,continuityBonus:credit*.1,streak:0,streakRate:0,amplification:0,calculated,capReduction:calculated-granted,granted,walletBefore:credit,walletAfter:credit+granted,debtRepaid:0,positiveAdded:granted};
    store.economy.grants.push(grant);
    const breakEnd=length+credit+granted+debt, recoveryEnd=breakEnd+debt*3;
    store.segments.push(...(debt > 0 ? [{taskId:null,startedAt:new Date(start+breakEnd*60000).toISOString(),endedAt:new Date(start+recoveryEnd*60000).toISOString()}] : []));
    store.timelineEvents.push(event("focus_started",0,-rewardOffset),event("focus_stopped",length,credit-rewardOffset),event("break_started",length,credit-rewardOffset),event("break_ended",breakEnd,-debt-rewardOffset-granted),event("focus_started",breakEnd,-debt-rewardOffset-granted),event("focus_stopped",recoveryEnd,-rewardOffset-granted),event("off_duty_started",recoveryEnd,-rewardOffset-granted));
    const switches=name === "High task switching" ? 12 : name === "Strong improvement" ? current ? 0 : 4 : 0;
    for(let i=0;i<switches;i++)store.timelineEvents.push(event("task_changed",i+1,-rewardOffset));
    rewardOffset+=granted;
  }
  return {store,now};
}
