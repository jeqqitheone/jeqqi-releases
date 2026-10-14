import { useEffect, type Dispatch, type SetStateAction } from "react";
import type { TimerState } from "../../shared/types.ts";
import { sampleTaskDuty } from "../utils/task-elapsed.ts";
import { loadProductivity, saveProductivity, type ProductivityStore } from "../utils/productivity.ts";
import { loadLocalTimerState } from "../utils/local-startup.ts";

export function useTaskDuty(mode:TimerState["mode"],loading:boolean,setStore:Dispatch<SetStateAction<ProductivityStore>>) {
  useEffect(()=>{
    if(loading) return;
    const sample=()=>setStore(store=>store.taskDuty ? sampleTaskDuty(store,mode,Date.now()):store);
    sample();
    const interval=setInterval(sample,10000);
    return ()=>clearInterval(interval);
  },[mode,loading,setStore]);
}

export function useSettingsTaskDuty() {
  useEffect(()=>{
    let mounted=true;
    const sample=async()=>{
      const state=await loadLocalTimerState();
      if(!mounted) return;
      const store=loadProductivity();
      if(store.taskDuty) saveProductivity(sampleTaskDuty(store,state.mode,Date.now()));
    };
    void sample();
    const interval=setInterval(()=>void sample(),10000);
    return ()=>{mounted=false;clearInterval(interval);};
  },[]);
}
