import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect,useRef,useState } from "react";
import type { TimerState } from "../../shared/types.ts";
import { beginFocus, createTask, DEFAULT_STORE, type ProductivityStore } from "../utils/productivity.ts";
import { initialTimerState } from "../utils/local-startup.ts";
import { beginSalah,completeSalah,salahDefaults } from "../utils/salah.ts";
import { prayerDate,prayerDay,prayerTime,PRAYER_METHODS,SALAHS } from "../utils/prayer-times.ts";
import { TASK_DUTY_RUNTIME } from "../utils/task-elapsed.ts";
import { SalahOverlay } from "./SalahGate.tsx";
import "./dev-salah.css";
import { adhanAudio } from "../utils/adhan-audio.ts";
import { loadSalah } from "../utils/salah.ts";
import { DEV_SALAH_RESET } from "../utils/dev-salah.ts";
import {isTauri} from "@tauri-apps/api/core";
import {nativeSalahAcknowledge,nativeSalahBegin,nativeSalahComplete,nativeSalahDev,nativeSalahGet,nativeSalahListen,type NativeSalahView} from "../utils/salah-native.ts";

function fixture(mode:TimerState["mode"]="working") {
  const now=Date.UTC(2026,9,15,16),start=now-10*60000;
  const timer:TimerState={...initialTimerState(),mode,workStartTime:mode==="working"?start:null,breakStartTime:mode==="breaking"?start:null,savedBreakMinutes:30,sessionId:"synthetic-salah-session",sessionStartedAt:start};
  const task={...createTask("Synthetic Salah task","School",30),createdAt:new Date(start).toISOString()};
  const base:ProductivityStore={...structuredClone(DEFAULT_STORE),tasks:[task],activeTaskId:task.id,taskDuty:{version:1,startedAt:start,through:now,mode,runtime:TASK_DUTY_RUNTIME,windows:[{start,end:now}],gaps:[]}};
  return {now,timer,store:mode==="working"?beginFocus(base,start,timer):base,salah:salahDefaults()};
}
export function DevSalah({requireAccess,recentReminders}:{requireAccess:()=>void;recentReminders?:{current:string[]}}) {
  const [value,setValue]=useState(fixture);
  const localRecent=useRef<string[]>([]),recent=recentReminders??localRecent;
  const beforeLock=useRef<typeof value|null>(null);
  const [includeAdhan,setIncludeAdhan]=useState(false),[audioError,setAudioError]=useState(false);
  const [closeBlocked,setCloseBlocked]=useState(false),[nativeError,setNativeError]=useState(false),[busy,setBusy]=useState(false);
  const latest=useRef(value);latest.current=value;
  const generation=useRef(0);
  const acknowledgeRef=useRef<()=>void>(()=>{}),resetRef=useRef<()=>void>(()=>{});
  const audio=useRef<HTMLAudioElement|null>(null),playback=useRef(0);
  const stopAudio=()=>{playback.current++;audio.current?.pause();audio.current=null;};
  useEffect(()=>stopAudio,[]);
  const startAudio=async()=>{stopAudio();const token=playback.current;try{const next=adhanAudio(loadSalah().settings.adhanVolume??100);audio.current=next;await next.play();if(token!==playback.current){next.pause();return;}}catch{token===playback.current&&setAudioError(true);}};
  const change=(next:typeof value)=>{requireAccess();setValue(next);};
  const resetLocal=()=>{requireAccess();generation.current++;stopAudio();setAudioError(false);setNativeError(false);setCloseBlocked(false);setBusy(false);setValue(beforeLock.current??fixture());beforeLock.current=null;};
  resetRef.current=resetLocal;
  const reset=()=>{isTauri()?void nativeSalahDev("reset").catch(()=>setNativeError(true)):resetLocal();};
  useEffect(()=>{window.addEventListener?.(DEV_SALAH_RESET,reset);return()=>window.removeEventListener?.(DEV_SALAH_RESET,reset);},[requireAccess]);
  const settings=value.salah.settings,times=prayerDay(settings,prayerDate(settings,value.now));
  const lock=value.salah.active;
  const complete=(at:number)=>{const current=latest.current,next=completeSalah(current.salah,at);const finish=()=>{stopAudio();change({now:at,timer:next.timer,store:next.store,salah:next.salah});setCloseBlocked(false);};isTauri()?void nativeSalahComplete(next.salah).then(finish).catch(()=>setNativeError(true)):finish();};
  acknowledgeRef.current=()=>{isTauri()?void nativeSalahGet().then(view=>complete(view.now)).catch(error=>{console.error("SalahDevAcknowledgment",error);setNativeError(true);}):complete(latest.current.now);};
  useEffect(()=>{
    const view=nativeSalahListen<NativeSalahView>("jeqqi-salah-view",next=>{setCloseBlocked(next.closeBlocked);next.record?.simulated&&setValue(current=>({...current,now:next.now}));},()=>setNativeError(true));
    const ack=nativeSalahListen("jeqqi-salah-ack-request",()=>acknowledgeRef.current(),()=>setNativeError(true));
    const clear=nativeSalahListen("jeqqi-salah-dev-reset",()=>resetRef.current(),()=>setNativeError(true));
    return()=>{view();ack();clear();};
  },[]);
  const simulate=(name:typeof SALAHS[number])=>{
    const token=generation.current;
    const date=prayerDate(settings,value.now);setAudioError(false);beforeLock.current=value;
    const salah=beginSalah({...value.salah,recentReminders:recent.current},value.store,value.timer,{key:`${date}:${name}`,name,date,at:value.now},value.now);
    const activate=(recorded:typeof salah,fresh=true)=>{change({...value,salah:recorded});recent.current=recorded.recentReminders!;fresh&&includeAdhan&&void startAudio();};
    if(isTauri()){setBusy(true);void nativeSalahBegin(salah,value.now).then(view=>token===generation.current&&activate(view.record!.salah,view.fresh)).catch(()=>setNativeError(true)).finally(()=>setBusy(false));}
    else activate(salah);
  };
  useEffect(()=>{const timer=lock?setInterval(()=>{requireAccess();setValue(previous=>({...previous,now:previous.now+1000}));},1000):undefined;return()=>clearInterval(timer);},[lock?.occurrence.key,requireAccess]);
  // TODO: human review of specification simulation labels and Latin fixture controls.
  return <section data-layout-id={layoutEditingBuild ? "dev-salah-dev-salah-f4899a" : undefined} className="dev-salah"><h3 data-layout-id={layoutEditingBuild ? "dev-salah-salah-dev-887c7b" : undefined}>Salah · Dev</h3>
    <label data-layout-id={layoutEditingBuild ? "dev-salah-include-adhan-857bbe" : undefined}>Include Adhan<input data-layout-id={layoutEditingBuild ? "dev-salah-include-adhan-6a1d48" : undefined} aria-label="Include Adhan" type="checkbox" checked={includeAdhan} onChange={event=>setIncludeAdhan(event.currentTarget.checked)}/></label>
    <select data-layout-id={layoutEditingBuild ? "dev-salah-simulation-mode-6c8f13" : undefined} aria-label="Simulation mode" value={value.timer.mode} onChange={event=>change(fixture(event.currentTarget.value as TimerState["mode"]))}>{["working","breaking","paused","tracking_paused","off_duty"].map(mode=><option key={mode} value={mode}>{({working:"Working",breaking:"On break",paused:"Away",tracking_paused:"Tracking paused",off_duty:"Off duty"})[mode]}</option>)}</select>
    <select data-layout-id={layoutEditingBuild ? "dev-salah-simulation-metho-abf0aa" : undefined} aria-label="Simulation method" value={settings.method} onChange={event=>change({...value,salah:{...value.salah,settings:{...settings,method:event.currentTarget.value as typeof settings.method}}})}>{Object.entries(PRAYER_METHODS).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select>
    <select data-layout-id={layoutEditingBuild ? "dev-salah-simulation-asr-c-7a7bfa" : undefined} aria-label="Simulation Asr calculation" value={settings.madhab} onChange={event=>change({...value,salah:{...value.salah,settings:{...settings,madhab:event.currentTarget.value as typeof settings.madhab}}})}><option value="Shafi">Hanbali / Maliki / Shafi</option><option value="Hanafi">Hanafi</option></select>
    <select data-layout-id={layoutEditingBuild ? "dev-salah-simulation-minim-e44ae5" : undefined} aria-label="Simulation minimum pause" value={settings.minimumMinutes} onChange={event=>change({...value,salah:{...value.salah,settings:{...settings,minimumMinutes:Number(event.currentTarget.value)}}})}>{[15,20,30,60,120].map(minutes=><option key={minutes} value={minutes}>{minutes}m</option>)}</select>
    <p data-layout-id={layoutEditingBuild ? "dev-salah-p-1dd198" : undefined}>{times.map(prayer=>`${prayer.name} ${prayerTime(settings,prayer.at)}`).join(" · ")}</p>
    {SALAHS.map(name=><button data-layout-context={layoutEditingBuild ? name : undefined} data-layout-id={layoutEditingBuild ? "dev-salah-simulate-c0c99d" : undefined} type="button" key={name} disabled={busy||value.salah.handled.includes(`${prayerDate(settings,value.now)}:${name}`)} onClick={()=>simulate(name)}>Simulate {name}</button>)}
    {lock&&<SalahOverlay lock={lock} now={value.now} audioError={audioError} closeBlocked={closeBlocked} nativeError={nativeError} onAcknowledge={()=>{isTauri()?void nativeSalahAcknowledge().catch(()=>setNativeError(true)):acknowledgeRef.current();}}/>}
    {/* TODO: human review of the specification-provided Dev emergency reset label. */}
    <div data-layout-id={layoutEditingBuild ? "dev-salah-dev-salah-contro-31f427" : undefined} className="dev-salah-controls"><button data-layout-id={layoutEditingBuild ? "dev-salah-simulate-minimum-41feeb" : undefined} type="button" disabled={lock===null} onClick={()=>{isTauri()?void nativeSalahDev("minimum").catch(()=>setNativeError(true)):change({...value,now:Math.max(value.now,lock!.minimumUntil)});}}>Simulate minimum elapsed</button><button data-layout-id={layoutEditingBuild ? "dev-salah-reset-dev-salah-3b468c" : undefined} type="button" onClick={reset}>Reset Dev Salah State</button></div>
  </section>;
}
