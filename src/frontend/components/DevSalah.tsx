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
  const audio=useRef<HTMLAudioElement|null>(null),playback=useRef(0);
  const stopAudio=()=>{playback.current++;audio.current?.pause();audio.current=null;};
  useEffect(()=>stopAudio,[]);
  const startAudio=async()=>{stopAudio();const token=playback.current;try{const next=adhanAudio(loadSalah().settings.adhanVolume??100);audio.current=next;await next.play();if(token!==playback.current){next.pause();return;}}catch{token===playback.current&&setAudioError(true);}};
  const change=(next:typeof value)=>{requireAccess();setValue(next);};
  const reset=()=>{requireAccess();stopAudio();setAudioError(false);setValue(beforeLock.current??fixture());beforeLock.current=null;};
  useEffect(()=>{window.addEventListener?.(DEV_SALAH_RESET,reset);return()=>window.removeEventListener?.(DEV_SALAH_RESET,reset);},[requireAccess]);
  const settings=value.salah.settings,times=prayerDay(settings,prayerDate(settings,value.now));
  const lock=value.salah.active;
  useEffect(()=>{const timer=lock?setInterval(()=>{requireAccess();setValue(previous=>({...previous,now:previous.now+1000}));},1000):undefined;return()=>clearInterval(timer);},[lock?.occurrence.key,requireAccess]);
  // TODO: human review of specification simulation labels and Latin fixture controls.
  return <section data-layout-id={layoutEditingBuild ? "dev-salah-dev-salah-f4899a" : undefined} className="dev-salah"><h3 data-layout-id={layoutEditingBuild ? "dev-salah-salah-dev-887c7b" : undefined}>Salah · Dev</h3>
    <label data-layout-id={layoutEditingBuild ? "dev-salah-include-adhan-857bbe" : undefined}>Include Adhan<input data-layout-id={layoutEditingBuild ? "dev-salah-include-adhan-6a1d48" : undefined} aria-label="Include Adhan" type="checkbox" checked={includeAdhan} onChange={event=>setIncludeAdhan(event.currentTarget.checked)}/></label>
    <select data-layout-id={layoutEditingBuild ? "dev-salah-simulation-mode-6c8f13" : undefined} aria-label="Simulation mode" value={value.timer.mode} onChange={event=>change(fixture(event.currentTarget.value as TimerState["mode"]))}>{["working","breaking","paused","tracking_paused","off_duty"].map(mode=><option key={mode} value={mode}>{({working:"Working",breaking:"On break",paused:"Away",tracking_paused:"Tracking paused",off_duty:"Off duty"})[mode]}</option>)}</select>
    <select data-layout-id={layoutEditingBuild ? "dev-salah-simulation-metho-abf0aa" : undefined} aria-label="Simulation method" value={settings.method} onChange={event=>change({...value,salah:{...value.salah,settings:{...settings,method:event.currentTarget.value as typeof settings.method}}})}>{Object.entries(PRAYER_METHODS).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select>
    <select data-layout-id={layoutEditingBuild ? "dev-salah-simulation-asr-c-7a7bfa" : undefined} aria-label="Simulation Asr calculation" value={settings.madhab} onChange={event=>change({...value,salah:{...value.salah,settings:{...settings,madhab:event.currentTarget.value as typeof settings.madhab}}})}><option value="Shafi">Hanbali / Maliki / Shafi</option><option value="Hanafi">Hanafi</option></select>
    <select data-layout-id={layoutEditingBuild ? "dev-salah-simulation-minim-e44ae5" : undefined} aria-label="Simulation minimum pause" value={settings.minimumMinutes} onChange={event=>change({...value,salah:{...value.salah,settings:{...settings,minimumMinutes:Number(event.currentTarget.value)}}})}>{[15,20,30,60,120].map(minutes=><option key={minutes} value={minutes}>{minutes}m</option>)}</select>
    <p data-layout-id={layoutEditingBuild ? "dev-salah-p-1dd198" : undefined}>{times.map(prayer=>`${prayer.name} ${prayerTime(settings,prayer.at)}`).join(" · ")}</p>
    {SALAHS.map(name=><button data-layout-context={layoutEditingBuild ? name : undefined} data-layout-id={layoutEditingBuild ? "dev-salah-simulate-c0c99d" : undefined} type="button" key={name} disabled={value.salah.handled.includes(`${prayerDate(settings,value.now)}:${name}`)} onClick={()=>{const date=prayerDate(settings,value.now);setAudioError(false);beforeLock.current=value;const salah=beginSalah({...value.salah,recentReminders:recent.current},value.store,value.timer,{key:`${date}:${name}`,name,date,at:value.now},value.now);change({...value,salah});recent.current=salah.recentReminders!;includeAdhan&&void startAudio();}}>Simulate {name}</button>)}
    {lock&&<SalahOverlay lock={lock} now={value.now} audioError={audioError} onAcknowledge={()=>{const next=completeSalah(value.salah,value.now);stopAudio();change({now:value.now,timer:next.timer,store:next.store,salah:next.salah});}}/>}
    {/* TODO: human review of the specification-provided Dev emergency reset label. */}
    <div data-layout-id={layoutEditingBuild ? "dev-salah-dev-salah-contro-31f427" : undefined} className="dev-salah-controls"><button data-layout-id={layoutEditingBuild ? "dev-salah-simulate-minimum-41feeb" : undefined} type="button" disabled={lock===null} onClick={()=>change({...value,now:Math.max(value.now,lock!.minimumUntil)})}>Simulate minimum elapsed</button><button data-layout-id={layoutEditingBuild ? "dev-salah-reset-dev-salah-3b468c" : undefined} type="button" onClick={reset}>Reset Dev Salah State</button></div>
  </section>;
}
