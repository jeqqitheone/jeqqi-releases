import {useEffect,useRef,useState} from "react";
import type {TimerState} from "../../shared/types.ts";
import {coldTurkeyDevControl,MOCK_DEV_CONTROL} from "../utils/cold-turkey-adapter.ts";
import {loadSalah} from "../utils/salah.ts";
import {disconnected,loadProtectionSettings,protectionObservation,readProtection} from "../utils/work-protection.ts";

import {loadAdaptive} from "../utils/adaptive-store.ts";
import {accessProposal} from "../utils/protection-access.ts";

// Only the main page sends observations. Settings never starts or stops a controller.
export function useWorkProtection(state:TimerState,loading:boolean) {
  const current=useRef({state,loading});current.current={state,loading};
  const [devControl,setControl]=useState(MOCK_DEV_CONTROL),[reply,setReply]=useState(disconnected);
  const pollRef=useRef<()=>Promise<void>>(async()=>{});
  useEffect(()=>{
    let disposed=false,busy=false;
    const poll=async()=>{
      if(busy)return;
      busy=true;
      try {
        const control=await coldTurkeyDevControl();!disposed&&setControl(control);
        const settings=await loadProtectionSettings();
        if(disposed||current.current.loading||!settings.enabled||!control.dev)return;
        const access=await accessProposal(loadAdaptive(),Date.now());
        if(disposed)return;
        const salah=loadSalah(),observation=protectionObservation(salah.active?.previous??current.current.state,salah.active!==null);
        const result=await readProtection(observation,settings.blockName,access);
        if(result.state!==null&&result.state.blockName!==settings.blockName)throw new Error("Controller protected block does not match Settings.");
        !disposed&&setReply(result);
      }catch(error){!disposed&&setReply({...disconnected,error:error instanceof Error?error.message:"Work Protection observation failed."});}
      finally{busy=false;}
    };
    pollRef.current=poll;void poll();const timer=setInterval(()=>void poll(),2_000);
    return()=>{disposed=true;clearInterval(timer);};
  },[]);
  useEffect(()=>{void pollRef.current();},[state,loading]);
  return {devControl,reply};
}
