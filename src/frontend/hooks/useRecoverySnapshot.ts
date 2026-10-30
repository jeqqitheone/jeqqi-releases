import {useEffect,useState} from "react";
import {loadProductivity,type ProductivityStore} from "../utils/productivity.ts";
import {loadLocalTimerState} from "../utils/local-startup.ts";
import {manualWalletBalance} from "../utils/manual-accounting.ts";
import {breakBalanceAt} from "../utils/behavior-session.ts";
import {projectRecovery} from "../utils/debt-recovery.ts";
import type {TimerState} from "../../shared/types.ts";
export interface RecoverySnapshot {store:ProductivityStore;state:TimerState;balance:number;now:number}
export function useRecoverySnapshot() {
 const [snapshot,setSnapshot]=useState<RecoverySnapshot|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  let mounted=true;
  const refresh=async()=>{try{const state=await loadLocalTimerState(),store=loadProductivity(),now=Date.now();mounted&&(setSnapshot({store,state,now,balance:manualWalletBalance(projectRecovery(store,state,now),breakBalanceAt(state,now))}),setError(''));}catch(failure){mounted&&(setSnapshot(null),setError(String(failure)));}};
  void refresh();const id=setInterval(()=>void refresh(),1000);
  return()=>{mounted=false;clearInterval(id);};
 },[]);
 return {snapshot,error};
}
