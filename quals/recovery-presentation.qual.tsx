import React from "react";
import {act,create} from "react-test-renderer";
import {expect,test} from "vitest";
import {RecoverySettings} from "../src/frontend/components/RecoverySettings.tsx";
import {DebtOverview} from "../src/frontend/components/DebtOverview.tsx";
import {recoveryPresentation} from "../src/frontend/utils/recovery-presentation.ts";
import {configureRecovery,recoveryDefaults,claimRecovery} from "../src/frontend/utils/debt-recovery.ts";
import {beginFocus} from "../src/frontend/utils/productivity.ts";
import {manualWalletBalance} from "../src/frontend/utils/manual-accounting.ts";
import {breakBalanceAt} from "../src/frontend/utils/behavior-session.ts";
import {productivity,timer,T0,MINUTE} from "./fixtures.ts";

test("ordinary settings expose three primary controls and collapsed explanations without changing defaults",()=>{
 const app=create(<RecoverySettings/>);
 try {
  const form=app.root.findByType('form'),text=JSON.stringify(app.toJSON());
  for(const title of ['Focus Momentum','Repayment Milestones','Maximum Repayment Multiplier','How Debt Recovery Works'])expect(text).toContain(title);
  const help=form.findAllByProps({'data-info-help':true});expect(help.length).toBeGreaterThanOrEqual(4);
  expect(form.findAllByType('input').filter(n=>n.props.type==='checkbox').map(n=>n.props.checked)).toEqual([false,false]);
  const details=form.findAllByType('details');expect(details.length).toBe(2);expect(details.every(n=>n.props.open!==true)).toBe(true);
 }finally{act(()=>app.unmount());}
});
test("presentation reads actual Momentum, next milestone and net extra repayments without ledger mutation",()=>{
 const state=timer({mode:'working',workStartTime:T0,sessionStartedAt:T0,sessionId:'presentation',savedBreakMinutes:-100});
 const store=beginFocus(configureRecovery(productivity(),{...recoveryDefaults(),momentumEnabled:true,milestonesEnabled:true},T0),T0,state),at=T0+60*MINUTE;
 const before=JSON.stringify(store),settled=claimRecovery(store,at),balance=manualWalletBalance(settled,breakBalanceAt(state,at)),p=recoveryPresentation(store,state,balance,at);
 expect(p.momentum).toBe('1.20×');expect(p.nextMilestone).toBe('25%');expect(p.extraToday).toBeGreaterThan(0);expect(p.extraToday).toBeCloseTo(settled.economy!.recovery!.claims[0].bonus);expect(JSON.stringify(store)).toBe(before);
});
test("no debt is Not applicable, absent history is Unavailable, and supported zero remains zero",()=>{
 const store=productivity(),state=timer();const p=recoveryPresentation(store,state,0,T0);
 expect(p.multiplier).toBe('Not applicable');expect(p.nextMilestone).toBe('Not applicable');expect(p.message).toContain('No Break Debt');
 const app=create(<DebtOverview store={store} state={state} balance={0} now={T0}/>);
 try{expect(app.root.findByProps({'data-debt-metric':'Debt repaid today'}).findByType('dd').children).toEqual(['Unavailable']);expect(app.root.findByProps({'data-debt-metric':'Current Break Debt'}).findByType('dd').children).toEqual(['0s']);}finally{act(()=>app.unmount());}
 expect(recoveryPresentation(store,state,-10,T0).message).toContain('Normal Work still repays');
});
