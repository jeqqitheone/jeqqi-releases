import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useLayoutPreview } from "../utils/layout-preview.ts";
import { memo,useEffect,useMemo,useState } from "react";
import { nextPrayer,prayerDate,prayerDay,prayerTime,type PrayerSettings } from "../utils/prayer-times.ts";
import { usePrayerSettings } from "../hooks/usePrayerSettings.ts";
import { salahCountdown } from "./SalahGate.tsx";
import { PrayerMute } from "./PrayerMute.tsx";
import {InfoHelp} from "./WalletResetHelp.tsx";
import {displayNightContext,lockSchedule} from "../utils/islamic-night.ts";
import "./islamic-night.css";
function PrayerCountdown({settings,onBoundary}:{settings:PrayerSettings;onBoundary:()=>void}) {
  const [now,setNow]=useState(Date.now);
  const date=prayerDate(settings,now),schedule=useMemo(()=>[...prayerDay(settings,date),...prayerDay(settings,prayerDate(settings,now,1))],[settings,date]);
  const next=schedule.find(prayer=>prayer.at>now)!;
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  useEffect(onBoundary,[next.key,next.at,date]);
  // TODO: human review of the specification-provided prayer names, NEXT and tomorrow labels.
  return <div className="salah-next" data-layout-id={layoutEditingBuild ? "prayer-countdow-salah-next-e2d454" : undefined}><strong data-layout-id={layoutEditingBuild ? "prayer-countdow-next-7ed1b4" : undefined}>NEXT</strong><span data-layout-id={layoutEditingBuild ? "prayer-countdow-span-794937" : undefined}>{next.name}{next.date!==date?" \u00b7 tomorrow":""}</span><span role="timer" data-layout-id={layoutEditingBuild ? "prayer-countdow-span-c76d30" : undefined}>{salahCountdown(next.at-now)}</span></div>;
}
export const SalahBar=memo(function SalahBar() {
  const settings=usePrayerSettings(),[at,setAt]=useState(Date.now);
  const preview=useLayoutPreview();
  const date=prayerDate(settings,at),shown=preview===null?(settings.showTimes??settings.enabled):preview==="visible";
  const times=useMemo(()=>shown?prayerDay(settings,date):[],[settings,date,shown]);
  const next=useMemo(()=>shown?nextPrayer(settings,at):null,[settings,at,shown]);
  const night=useMemo(()=>displayNightContext(settings,at),[settings,at]);
  const planned=useMemo(()=>settings.ishaLockTiming==="first_third"&&settings.enabled?lockSchedule(settings,night.date).find(t=>t.occurrence.name==="Isha"):undefined,[settings,night.date]);
  return shown&&next?<div className="salah-bar" data-layout-id={layoutEditingBuild ? "salah-bar-salah-bar-0c762e" : undefined}><div className="salah-times" aria-label="Prayer Times" data-layout-id={layoutEditingBuild ? "salah-bar-prayer-times-bd5db9" : undefined}>
    {times.map(prayer=><div key={prayer.key} className="salah-time" data-layout-context={layoutEditingBuild ? prayer.name : undefined} data-next={prayer.key===next.key} data-passed={prayer.at<=at} data-layout-id={layoutEditingBuild ? "salah-bar-salah-time-a880b6" : undefined}><span className="salah-name" data-layout-id={layoutEditingBuild ? "salah-bar-salah-name-384618" : undefined}><strong data-layout-id={layoutEditingBuild ? "salah-bar-strong-a412a2" : undefined}>{prayer.name}</strong><PrayerMute name={prayer.name} settings={settings}/></span><time dateTime={new Date(prayer.at).toISOString()} data-layout-id={layoutEditingBuild ? "salah-bar-time-27d82a" : undefined}>{prayerTime(settings,prayer.at)}</time></div>)}
    <PrayerCountdown settings={settings} onBoundary={()=>setAt(Date.now())}/>
    <div className="salah-night" data-layout-id={layoutEditingBuild ? "salah-bar-night-row" : undefined}>
      <span className="salah-midnight" data-layout-id={layoutEditingBuild ? "salah-bar-islamic-midnight" : undefined}><span className="salah-midnight-label" data-layout-id={layoutEditingBuild ? "salah-bar-midnight-label" : undefined}><span data-layout-id={layoutEditingBuild ? "salah-bar-islamic-label" : undefined}>Islamic </span>Midnight:</span> <time dateTime={night.night===null?undefined:new Date(night.night.midnight).toISOString()} data-layout-id={layoutEditingBuild ? "salah-bar-midnight-time" : undefined}>{night.night===null?"Unavailable":prayerTime(settings,night.night.midnight)}</time><InfoHelp avoid=".salah-time,.salah-next" label="About Islamic midnight" text="Islamic midnight is the halfway point between Maghrib and the following morning's Fajr." layoutId={layoutEditingBuild ? "salah-bar-midnight-info" : undefined}/></span>
      {settings.ishaLockTiming==="first_third"&&settings.enabled&&<span className="salah-lock-time" title="The prayer time, Adhan and notification stay at the actual Isha entry time." data-layout-id={layoutEditingBuild ? "salah-bar-isha-lock-time" : undefined}>ʿIshāʾ lock: <time dateTime={planned===undefined?undefined:new Date(planned.at).toISOString()} data-layout-id={layoutEditingBuild ? "salah-bar-isha-lock-value" : undefined}>{planned===undefined?"Unavailable":prayerTime(settings,planned.at)}</time></span>}
    </div>
  </div></div>:null;
});
