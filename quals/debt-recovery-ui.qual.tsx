import React from "react";
import {create,act} from "react-test-renderer";
import {expect,test,vi} from "vitest";
import {DebtOverview} from "../src/frontend/components/DebtOverview.tsx";
import {RecoverySettings} from "../src/frontend/components/RecoverySettings.tsx";
import {productivity,timer,T0} from "./fixtures.ts";
import {saveProductivity,loadProductivity} from "../src/frontend/utils/productivity.ts";
import {saveState} from "../src/frontend/utils/state-persistence.ts";
import {validateRecoverySettings,recoveryDefaults} from "../src/frontend/utils/debt-recovery.ts";

test("current debt uses the canonical live wallet even with no observed historical episode",()=>{
 const store=productivity(),before=JSON.stringify(store),app=create(<DebtOverview store={store} state={timer()} balance={-99} now={T0}/>);
 try {
  const card=app.root.findByProps({'data-debt-metric':'Current Break Debt'});expect(card.findByType('dd').children.join('')).toBe('1h 39m');
  expect(app.root.findByProps({'data-debt-metric':'Next recovery milestone'}).findByType('dd').children).toEqual(['OFF']);
  expect(app.root.findByProps({'data-debt-metric':'Current recovery multiplier'}).findByType('dd').children).toEqual(['1.00× · normal repayment']);
  expect(app.root.findByProps({'data-debt-metric':'Debt repaid today'}).findByType('dd').children).toEqual(['Unavailable']);expect(JSON.stringify(store)).toBe(before);
 }finally{act(()=>app.unmount());}
});
test("settings start disabled, save only synthetic future policy, and reload it",async()=>{
 saveProductivity(productivity());await saveState(timer({mode:'tracking_paused',trackingPausedAt:T0}));
 const app=create(<RecoverySettings/>);
 try {
  const checks=app.root.findAllByType('input').filter(n=>n.props.type==='checkbox');expect(checks.map(n=>n.props.checked)).toEqual([false,false]);
  expect(app.root.findAllByType('fieldset').every(n=>n.props.disabled)).toBe(true);expect(loadProductivity().economy?.recovery).toBeUndefined();
  act(()=>checks[0].props.onChange({target:{checked:true}}));await act(async()=>{app.root.findByType('form').props.onSubmit({preventDefault(){}});await vi.advanceTimersByTimeAsync(0);});
  const saved=loadProductivity();expect(saved.economy!.recovery!.settings).toMatchObject({momentumEnabled:true,milestonesEnabled:false});expect(saved.economy!.recovery!.claims).toHaveLength(0);
  expect(saved.tasks).toEqual(productivity().tasks);expect(saved.checkInDates).toEqual(productivity().checkInDates);
 }finally{act(()=>app.unmount());}
 const reload=create(<RecoverySettings/>);try{expect(reload.root.findAllByType('input').filter(n=>n.props.type==='checkbox').map(n=>n.props.checked)).toEqual([true,false]);}finally{act(()=>reload.unmount());}
});
test.each([{combinedCap:1.501},{dailyCap:31},{momentum:[1.2,1.1,1.3]}])("invalid rate or cap settings cannot enter the ledger: %j",patch=>{
 expect(()=>validateRecoverySettings({...recoveryDefaults(),...patch} as ReturnType<typeof recoveryDefaults>)).toThrow('Invalid local data');
});
