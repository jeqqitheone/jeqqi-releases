import type {TimerState} from "../../shared/types.ts";
import type {ProductivityStore} from "./productivity.ts";
import {recoveryOutlook,recoveryRate,recoverySettings} from "./debt-recovery.ts";
import {behaviorDate} from "./behavior-days.ts";

// Presentation only: entitlement and wallet calculations remain in the existing recovery engine.
export function recoveryPresentation(store:ProductivityStore,state:TimerState,balance:number,at:number) {
 const view=recoveryOutlook(store,state,balance,at),policy=recoverySettings(view.projected),data=view.projected.economy?.recovery;
 const progress=view.principal>0?view.paid/view.principal*100:0;
 const eligible=view.debt>0&&view.paid+(data?.checkpoint?.retired??0)<view.principal;
 const next=eligible&&policy.milestonesEnabled?[25,50,75].find(percent=>percent>progress+1e-8):undefined;
 const date=behaviorDate(at),extraToday=(data?.claims??[]).flatMap(c=>c.parts).filter(p=>p.date===date).reduce((sum,p)=>sum+p.bonus,0)+(data?.reversals??[]).filter(r=>r.date===date).reduce((sum,r)=>sum+r.delta,0);
 const momentum=policy.momentumEnabled?eligible?`${recoveryRate({...policy,milestonesEnabled:false,combinedCap:1.5},view.momentum,view.paid,view.principal).toFixed(2)}×`:'Not applicable':'OFF';
 const nextMilestone=view.debt===0?'Not applicable':!policy.milestonesEnabled?'OFF':!eligible?'Not applicable':next===undefined?'All milestones earned':`${next}%`;
 const multiplier=view.debt===0?'Not applicable':!view.enabled?'1.00× · normal repayment':`${view.rate.toFixed(2)}×`;
 const message=view.debt===0?'No Break Debt. Normal Work continues to earn Break credit; debt-only rewards do not apply.':!view.enabled?'Debt Recovery is OFF. Normal Work still repays debt at your Work:Break ratio.':!eligible?'The original debt eligible for bonuses has been repaid or reduced. Normal Work still repays any remaining debt.':view.remaining===0?'Today’s bonus limit has been reached. Normal Work still repays debt.':'Only tracked Work earns extra repayments. Break, Away and Pause earn none; Salah freezes earned Momentum.';
 return {...view,progress,next,nextMilestone,momentum,multiplier,extraToday,message,ratio:`1/${Number((1/state.breakFraction).toPrecision(8))}`};
}
