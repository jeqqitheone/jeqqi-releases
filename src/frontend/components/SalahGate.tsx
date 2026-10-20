import { createContext, lazy, Suspense, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow, UserAttentionType } from "@tauri-apps/api/window";
import { isPermissionGranted, sendNotification } from "@tauri-apps/plugin-notification";
import type { TimerState } from "../../shared/types.ts";
import { loadProductivity, type ProductivityStore } from "../utils/productivity.ts";
import { initialTimerState } from "../utils/local-startup.ts";
import { accountingStorage } from "../utils/accounting-storage.ts";
import { persistAccounting } from "../utils/accounting-persistence.ts";
import { cancelPendingStateSave } from "../utils/state-persistence.ts";
import { beginSalah, completeSalah, dueSalah, loadSalah, saveSalah, type SalahLock } from "../utils/salah.ts";
import { assertLocal } from "../utils/local-records.ts";
import { adhanAllowed,nextPrayer } from "../utils/prayer-times.ts";
import { usePersonalizationAppearance } from "../hooks/usePersonalization.ts";
import { applyAppearance } from "../utils/appearance.ts";
import "./salah.css";
import { salahReminder } from "../utils/salah-reminders.ts";
import { playAdhan } from "../utils/adhan-audio.ts";

interface Runtime { state:TimerState; store:ProductivityStore; loading:boolean }
const RuntimeContext=createContext<{current:Runtime|null}|null>(null);
export function useSalahRuntime(runtime:Runtime):void {const ref=useContext(RuntimeContext);ref!==null&&(ref.current=runtime);}
export const salahCountdown=(milliseconds:number)=>{const seconds=Math.max(0,Math.ceil(milliseconds/1000)),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60);return [hours>0?`${hours}h`:null,seconds>=60?`${minutes}m`:null,`${seconds>=60?String(seconds%60).padStart(2,"0"):seconds}s`].filter(Boolean).join(" ");};
export async function notifySalah(name:string, advance?:number):Promise<void> {
  if(!isTauri())return;
  const granted=await isPermissionGranted();
  // TODO: human review of specification-provided prayer notification copy.
  granted&&sendNotification({title:advance===undefined?`${name} has begun.`:`${name} in ${advance} minutes.`,body:"Open J.E.Q.Q.I. for Salah Mode."});
  advance===undefined&&await getCurrentWindow().requestUserAttention(UserAttentionType.Informational);
}
export function SalahOverlay({lock,now,onAcknowledge,error=false,audioError=false}:{lock:SalahLock;now:number;onAcknowledge:()=>void;error?:boolean;audioError?:boolean}) {
  usePersonalizationAppearance();
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{applyAppearance(lock.store.appearance);ref.current?.focus();},[lock.store.appearance]);
  // Older saved locks have no quote; keep one approved reminder stable without replaying audio.
  const reminder=salahReminder(lock.reminder);
  // TODO: human review of specification-provided Salah text and Latin notification diagnostic.
  return <div ref={ref} className="salah-overlay" role="dialog" aria-modal="true" aria-labelledby="salah-title" tabIndex={-1} onKeyDownCapture={event=>{event.key==="Escape"&&(event.preventDefault(),event.stopPropagation());}}>
    <SalahPanel lock={lock} now={now} onAcknowledge={onAcknowledge} error={error} audioError={audioError} reminder={reminder}/>
  </div>;
}
export function SalahPanel({lock,now,onAcknowledge,error=false,audioError=false,reminder}:{lock:SalahLock;now:number;onAcknowledge:()=>void;error?:boolean;audioError?:boolean;reminder:string}) {
  const ready=now>=lock.minimumUntil;
  return <div className="salah-panel"><h1 id="salah-title">{lock.occurrence.name}</h1><p>It is time for Salah</p><blockquote>{reminder}</blockquote>
      <p>Minimum prayer pause</p><div className="salah-minimum" role="timer">{salahCountdown(lock.minimumUntil-now)} remaining</div>
      {ready&&<><p>May Allah accept your prayer.</p><button type="button" onClick={onAcknowledge}>I've prayed</button></>}
      {error&&<p role="status">Could not send the Windows notification. Salah Mode remains active.</p>}
      {/* TODO: human review of Latin audio failure copy. */}
      {audioError&&<p role="status">Could not play the athan. Salah Mode remains active.</p>}
    </div>;
}
declare const __JEQQI_DEV_WALLET__:boolean;
const Gate=typeof __JEQQI_DEV_WALLET__!=="undefined"&&__JEQQI_DEV_WALLET__?lazy(()=>import("./DevSalahGate.tsx").then(module=>({default:module.DevSalahGate}))):ScheduledSalahGate;
export function SalahGate({children}:{children:ReactNode}) {
  return <Suspense fallback={null}><Gate>{children}</Gate></Suspense>;
}
function ScheduledSalahGate({children}:{children:ReactNode}) {
  const [salah,setSalah]=useState(loadSalah),[now,setNow]=useState(Date.now),[error,setError]=useState(false);
  const [audioError,setAudioError]=useState(false);
  const current=useRef(salah),runtime=useRef<Runtime|null>(null);
  const context=useMemo(()=>runtime,[]);
  useLayoutEffect(()=>{salah.active!==null&&(cancelPendingStateSave(),persistAccounting(salah.active.store,salah.active.frozen));},[salah.active]);
  useEffect(()=>{
    let observedAt=Date.now();
    const poll=()=>{
      const at=Date.now();
      if(current.current.active!==null){setNow(at);return;}
      const config=loadSalah();
      if(!config.settings.enabled||runtime.current?.loading)return;
      const nextPrayerTime=nextPrayer(config.settings,at);
      const lead=[...config.settings.advanceMinutes].sort((a,b)=>b-a).filter(minutes=>nextPrayerTime.at-minutes*60000>Math.max(observedAt,config.configuredAt)&&nextPrayerTime.at-minutes*60000<=at).at(-1);
      const notice=`${nextPrayerTime.key}:advance:${lead}`;
      lead!==undefined&&!config.notified.includes(notice)&&(config.notified.push(notice),saveSalah(config),void notifySalah(nextPrayerTime.name,lead).catch(()=>setError(true)));
      const prayer=dueSalah(config,at,observedAt);
      observedAt=at;
      if(prayer===null)return;
      const source=runtime.current??{state:JSON.parse(accountingStorage().getItem("jeqqi.timerState")??JSON.stringify(initialTimerState())),store:loadProductivity(),loading:false};
      const next=beginSalah(config,source.store,source.state,prayer,at);
      saveSalah(next);cancelPendingStateSave();current.current=next;setNow(at);setSalah(next);
      // Only a fresh, durably recorded occurrence starts audio. Restoring the overlay has no audio effect.
      adhanAllowed(next.active!.settings,prayer.name)&&void playAdhan(next.active!.settings.adhanVolume??100).catch(()=>setAudioError(true));
      void notifySalah(prayer.name).catch(()=>setError(true));
    };
    poll();const timer=setInterval(poll,1000);return()=>clearInterval(timer);
  },[]);
  const acknowledge=()=>{
    const result=completeSalah(current.current,Date.now());
    persistAccounting(result.store,result.timer);saveSalah(result.salah);
    current.current=result.salah;runtime.current=null;setSalah(result.salah);setError(false);setAudioError(false);
  };
  assertLocal(salah.active===null||current.current.active!==null);
  return <RuntimeContext.Provider value={context}>{salah.active===null?children:<SalahOverlay lock={salah.active} now={now} onAcknowledge={acknowledge} error={error} audioError={audioError}/>}</RuntimeContext.Provider>;
}
