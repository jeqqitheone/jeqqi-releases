import {expect,test} from "vitest";
import {productivity,timer,T0} from "./fixtures.ts";
import {recordBehaviorBoundary} from "../src/frontend/utils/behavior-session.ts";
import {prepareBreakHistory,summarizeBreakHistory} from "../src/frontend/utils/break-analytics.ts";
import {grantReward} from "../src/frontend/utils/rewards.ts";
import {applyManualCommand} from "../src/frontend/utils/manual-accounting.ts";

const m=60000;
test("earned completion bonuses that reduce debt are included in total recorded repayments",()=>{
 const state=timer({mode:"working",workStartTime:T0,sessionId:"debt-stats",sessionStartedAt:T0,savedBreakMinutes:-10,breakFraction:1/3});
 const opened=recordBehaviorBoundary(productivity(),state,"start",T0),closed=recordBehaviorBoundary(opened,state,"stop",T0+20*m);
 const completed={...closed,tasks:closed.tasks.map(t=>({...t,status:"completed" as const,completedAt:new Date(T0+20*m).toISOString()}))};
 const awarded=grantReward(completed,completed.tasks[0].id,T0+20*m,-10+20/3),grant=awarded.economy!.grants[0];expect(grant.debtRepaid).toBeGreaterThan(0);
 const result=summarizeBreakHistory(prepareBreakHistory(awarded),T0,T0+20*m);
 expect(result.debtRepaidMinutes).toBeCloseTo(20/3+grant.debtRepaid,8);
});
test("known instantaneous repayment snapshots do not become Unavailable merely because elapsed duration is zero",()=>{
 const base={...productivity(),timelineEvents:[{id:"anchor",type:"tracking_paused" as const,timestamp:new Date(T0).toISOString(),metadata:{balanceMinutes:0}}]};
 const debt=applyManualCommand(base,{action:"add",id:"borrow",entryId:"borrow",data:{kind:"wallet_adjustment",delta:-10,date:"2026-10-01",note:"Synthetic debt"}},T0);
 const paid=applyManualCommand(debt,{action:"add",id:"repay",entryId:"repay",data:{kind:"work",minutes:15,ratio:3,taskId:null,taskTitle:null,date:"2026-10-01",note:"Synthetic manual Work"}},T0);
 const result=summarizeBreakHistory(prepareBreakHistory(paid),T0,T0);expect(result.debtRepaidMinutes).toBeCloseTo(5);expect(result.debtCoverage).toBe("partial");expect(result.averageRepaymentMinutes).toBeNull();
});
test("edited manual movements mark adjustment totals incomplete instead of implying a complete zero",()=>{
 const base=recordBehaviorBoundary(productivity(),timer({mode:"working",workStartTime:T0,savedBreakMinutes:0}),"start",T0);
 const first=applyManualCommand(base,{action:"add",id:"add",entryId:"adjust",data:{kind:"wallet_adjustment",delta:5,date:"2026-10-01",note:"Synthetic adjustment"}},T0+m);
 const edited=applyManualCommand(first,{action:"edit",id:"edit",entryId:"adjust",revision:0,data:{kind:"wallet_adjustment",delta:8,date:"2026-10-01",note:"Synthetic edited adjustment"}},T0+2*m);
 const result=summarizeBreakHistory(prepareBreakHistory(edited),T0,T0+3*m);expect(result.correctionComplete).toBe(false);
});
test("one unknown day does not hide utilization for a separate completely recorded day",()=>{
 const next=T0+86400000;
 const events=[{id:"start",type:"focus_started" as const,timestamp:new Date(T0).toISOString(),metadata:{balanceMinutes:0,breakFraction:1/3}},{id:"stop",type:"focus_stopped" as const,timestamp:new Date(T0+30*m).toISOString(),metadata:{balanceMinutes:10,breakFraction:1/3}},{id:"later",type:"focus_started" as const,timestamp:new Date(next).toISOString(),metadata:{balanceMinutes:10,breakFraction:1/3}}];
 const result=summarizeBreakHistory(prepareBreakHistory({...productivity(),timelineEvents:events}),T0,next+30*m);expect(result.earnedComplete).toBe(false);expect(result.days[0].earnedComplete).toBe(true);expect(result.days.at(-1)!.earnedComplete).toBe(false);
});
