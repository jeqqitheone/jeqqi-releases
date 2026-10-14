import { devWalletBuild } from "./accounting-storage.ts";
import { assertLocal } from "./local-records.ts";
import { DEFAULT_STORE } from "./productivity.ts";
import { initialTimerState } from "./local-startup.ts";
import { configureWalletReset, makeResetSchedule, applyWalletReset, carryoverPolicy, type ResetPreset } from "./wallet-reset.ts";
import { manualWalletBalance } from "./manual-accounting.ts";
export function simulateWalletReset(requireAccess:()=>void,preset:ResetPreset,balance:number,missed=false) {
  assertLocal(devWalletBuild());requireAccess();
  const start=+new Date(2026,9,11,12),schedule=makeResetSchedule(preset,start,{amount:3,unit:"days"});
  const before=configureWalletReset(structuredClone(DEFAULT_STORE),schedule,start);
  const at=+new Date(before.walletReset!.nextReset!)+(missed?4*86400000:0);
  const result=applyWalletReset(before,{...initialTimerState(),mode:"off_duty",savedBreakMinutes:balance},at);
  return {before:balance,at,boundary:before.walletReset!.nextReset,after:manualWalletBalance(result.store,result.state.savedBreakMinutes),eventGenerated:result.store.walletReset!.events.length>0,next:result.store.walletReset!.nextReset,carried:result.store.walletReset!.events[0]?.carried??0,expired:result.store.walletReset!.events[0]?.expired??0,store:result.store,state:result.state};
}

export const CARRYOVER_SCENARIOS=["Balanced","Cap test","Zero","Debt","Active Break","Carryover Off"] as const;
export function simulateCarryover(requireAccess:()=>void,scenario:typeof CARRYOVER_SCENARIOS[number]) {
  assertLocal(devWalletBuild());requireAccess();assertLocal(CARRYOVER_SCENARIOS.includes(scenario));
  const balance=({Balanced:60,"Cap test":240,Zero:0,Debt:-30,"Active Break":20,"Carryover Off":60})[scenario];
  const start=+new Date(2026,9,11,12),store=configureWalletReset(structuredClone(DEFAULT_STORE),makeResetSchedule("daily",start),start,carryoverPolicy(scenario==="Carryover Off"?"off":"balanced")),at=+new Date(store.walletReset!.nextReset!);
  const state={...initialTimerState(),mode:scenario==="Active Break"?"breaking" as const:"off_duty" as const,savedBreakMinutes:balance,breakStartTime:scenario==="Active Break"?at:null};
  const result=applyWalletReset(store,state,at),event=result.store.walletReset!.events[0];
  return {before:balance,raw:balance>0?balance*(store.walletReset!.carryover!.percent/100):0,carried:event?.carried??0,expired:event?.expired??0,after:manualWalletBalance(result.store,result.state.savedBreakMinutes),store:result.store,state:result.state};
}
