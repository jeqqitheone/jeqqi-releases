import type {TimerState} from "../../shared/types.ts";
import type {ProductivityStore} from "./productivity.ts";
import {assertLocal} from "./local-records.ts";
import {configureRecovery, type RecoverySettings} from "./debt-recovery.ts";
import {settleSession,reopenSession} from "./session-corrections.ts";

export function changeRecoveryPolicy(store:ProductivityStore,state:TimerState,settings:RecoverySettings,at:number,salahActive:boolean) {
 assertLocal(!salahActive);
 const settled=settleSession(store,state,at);
 const changed=configureRecovery(settled.store,settings,at);
 return {store:reopenSession(changed,settled.state,at),state:settled.state};
}
