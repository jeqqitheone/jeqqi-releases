import {browserBuild} from "../utils/browser-build.ts";
import {BrowserSalahGate} from "../browser/BrowserSalahGate.tsx";
import { createContext, lazy, Suspense, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isTauri } from "@tauri-apps/api/core";
import type { TimerState } from "../../shared/types.ts";
import { loadProductivity, type ProductivityStore } from "../utils/productivity.ts";
import { initialTimerState } from "../utils/local-startup.ts";
import { accountingStorage } from "../utils/accounting-storage.ts";
import { persistSalahAccounting as persistAccounting } from "../utils/salah-appearance.ts";
import { cancelPendingStateSave } from "../utils/state-persistence.ts";
import { beginSalah, completeSalah, dueSalah, loadSalah, saveSalah, type SalahLock } from "../utils/salah.ts";
import { assertLocal } from "../utils/local-records.ts";
import {PrayerAlertProvider,PrayerAlertStatus,usePrayerAlertStatus} from "./PrayerAlerts.tsx";
export {notifySalah} from "../utils/prayer-alerts.ts";
import { usePersonalizationAppearance } from "../hooks/usePersonalization.ts";
import {useSalahAppearance} from "../hooks/useSalahAppearance.ts";
import "./salah.css";
import "./salah-native.css";
import { salahReminder,salahMessage } from "../utils/salah-reminders.ts";
import "./dialog-theme.css";
import {NativeSalahBootstrap} from "./NativeSalahBootstrap.tsx";
import {nativeSalahAcknowledge,nativeSalahBegin,nativeSalahComplete,nativeSalahListen,type NativeSalahView} from "../utils/salah-native.ts";

interface Runtime { state:TimerState; store:ProductivityStore; loading:boolean }
const RuntimeContext=createContext<{current:Runtime|null}|null>(null);
export function useSalahRuntime(runtime:Runtime):void {const ref=useContext(RuntimeContext);ref!==null&&(ref.current=runtime);}
export const salahCountdown=(milliseconds:number)=>{const seconds=Math.max(0,Math.ceil(milliseconds/1000)),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60);return [hours>0?`${hours}h`:null,seconds>=60?`${minutes}m`:null,`${seconds>=60?String(seconds%60).padStart(2,"0"):seconds}s`].filter(Boolean).join(" ");};
export function SalahOverlay({lock,now,onAcknowledge,error=false,audioError=false,closeBlocked=false,nativeError=false}:{lock:SalahLock;now:number;onAcknowledge:()=>void;error?:boolean;audioError?:boolean;closeBlocked?:boolean;nativeError?:boolean}) {
  usePersonalizationAppearance();
  useSalahAppearance();
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{ref.current?.focus();},[]);
  // Older saved locks have no quote; keep one approved reminder stable without replaying audio.
  const reminder=salahReminder(lock.reminder);
  // TODO: human review of specification-provided Salah text and Latin notification diagnostic.
  return <div ref={ref} className="salah-overlay" role="dialog" aria-modal="true" aria-labelledby="salah-title" tabIndex={-1} onKeyDownCapture={event=>{event.key==="Escape"&&(event.preventDefault(),event.stopPropagation());}}>
    <SalahPanel lock={lock} now={now} onAcknowledge={onAcknowledge} error={error} audioError={audioError} reminder={reminder}/>
    {/* TODO: human review of specification-provided close explanation and Latin native diagnostic. */}
    {closeBlocked&&<p className="salah-close-explanation" role="status">Salah Mode is active. Complete your Salah pause and select I've prayed to resume using J.E.Q.Q.I.</p>}
    {nativeError&&<p className="salah-close-explanation" role="alert">Unable to save Salah protection. The previous state is retained.</p>}
  </div>;
}
export function SalahPanel({lock,now,onAcknowledge,error=false,audioError=false,reminder}:{lock:SalahLock;now:number;onAcknowledge:()=>void;error?:boolean;audioError?:boolean;reminder:string}) {
  const ready=now>=lock.minimumUntil;
  const message=salahMessage(reminder);
  // TODO: human review of the specification-provided heading and existing reminder/reference presentation.
  return <div className="salah-panel"><p className="salah-prayer-name">{lock.occurrence.name}</p><h1 id="salah-title">It is time for Salah</h1><blockquote data-reminder-id={message.id} data-reminder-kind={message.kind}>{message.text}{message.kind==="quran"&&<cite>{" — "+message.reference}</cite>}</blockquote>
      <p>Minimum prayer pause</p><div className="salah-minimum" role="timer">{salahCountdown(lock.minimumUntil-now)} remaining</div>
      {ready&&<><p>May Allah accept your prayer.</p><button type="button" data-tone="accent" onClick={onAcknowledge}>I've prayed</button></>}
      {error&&<p role="status">Could not send the Windows notification. Salah Mode remains active.</p>}
      {/* TODO: human review of Latin audio failure copy. */}
      {audioError&&<p role="status">Could not play the athan. Salah Mode remains active.</p>}
    </div>;
}
declare const __JEQQI_DEV_WALLET__:boolean;
const Gate=typeof __JEQQI_DEV_WALLET__!=="undefined"&&__JEQQI_DEV_WALLET__?lazy(()=>import("./DevSalahGate.tsx").then(module=>({default:module.DevSalahGate}))):ScheduledSalahGate;
export function SalahGate({children}:{children:ReactNode}) {
  const gate=<PrayerAlertProvider><Suspense fallback={null}><Gate>{children}<PrayerAlertStatus/></Gate></Suspense></PrayerAlertProvider>;
  return browserBuild?<BrowserSalahGate>{children}</BrowserSalahGate>:isTauri()?<NativeSalahBootstrap>{gate}</NativeSalahBootstrap>:gate;
}
function ScheduledSalahGate({children}:{children:ReactNode}) {
  const [salah,setSalah]=useState(loadSalah),[now,setNow]=useState(Date.now);
  const {notificationError:error,audioError}=usePrayerAlertStatus();
  const [closeBlocked,setCloseBlocked]=useState(false),[nativeError,setNativeError]=useState(false);
  const busy=useRef(false),acknowledging=useRef(false),acknowledgeRef=useRef<()=>void>(()=>{});
  const current=useRef(salah),runtime=useRef<Runtime|null>(null);
  const context=useMemo(()=>runtime,[]);
  useLayoutEffect(()=>{salah.active!==null&&(cancelPendingStateSave(),persistAccounting(salah.active.store,salah.active.frozen));},[salah.active]);
  useEffect(()=>{
    let observedAt=Date.now();
    const poll=()=>{
      const at=Date.now();
      if(current.current.active!==null||busy.current){setNow(at);return;}
      const config=loadSalah();
      if(!config.settings.enabled||runtime.current?.loading)return;
      const prayer=dueSalah(config,at,observedAt);
      observedAt=at;
      if(prayer===null)return;
      const source=runtime.current??{state:JSON.parse(accountingStorage().getItem("jeqqi.timerState")??JSON.stringify(initialTimerState())),store:loadProductivity(),loading:false};
      const next=beginSalah(config,source.store,source.state,prayer,at);
      const activate=(recorded:typeof next)=>{
      saveSalah(recorded);cancelPendingStateSave();persistAccounting(recorded.active!.store,recorded.active!.frozen);current.current=recorded;setNow(at);setSalah(recorded);setCloseBlocked(false);
      };
      if(isTauri()){
        busy.current=true;
        void nativeSalahBegin(next).then(view=>activate(view.record!.salah)).catch(()=>setNativeError(true)).finally(()=>{busy.current=false;});
      }else activate(next);
    };
    poll();const timer=setInterval(poll,1000),clock=nativeSalahListen("jeqqi-prayer-clock",poll,()=>setNativeError(true));return()=>{clearInterval(timer);clock();};
  },[]);
  const acknowledge=()=>{
    if(acknowledging.current)return;
    const prior=current.current;
    const result=completeSalah(current.current,Date.now());
    persistAccounting(result.store,result.timer);saveSalah(result.salah);
    const finished=()=>{current.current=result.salah;runtime.current=null;setSalah(result.salah);setCloseBlocked(false);setNativeError(false);};
    if(isTauri()){
      acknowledging.current=true;
      void nativeSalahComplete(result.salah).then(finished).catch(()=>{persistAccounting(prior.active!.store,prior.active!.frozen);saveSalah(prior);setNativeError(true);}).finally(()=>{acknowledging.current=false;});
    }else finished();
  };
  acknowledgeRef.current=acknowledge;
  useEffect(()=>{
    const view=nativeSalahListen<NativeSalahView>("jeqqi-salah-view",value=>setCloseBlocked(value.closeBlocked),()=>setNativeError(true));
    const ack=nativeSalahListen("jeqqi-salah-ack-request",()=>acknowledgeRef.current(),()=>setNativeError(true));
    return()=>{view();ack();};
  },[]);
  assertLocal(salah.active===null||current.current.active!==null);
  return <RuntimeContext.Provider value={context}>{salah.active===null?children:<SalahOverlay lock={salah.active} now={now} onAcknowledge={()=>{isTauri()?void nativeSalahAcknowledge().catch(()=>setNativeError(true)):acknowledge();}} error={error} audioError={audioError} closeBlocked={closeBlocked} nativeError={nativeError}/>}</RuntimeContext.Provider>;
}
