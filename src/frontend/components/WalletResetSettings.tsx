import {SETTINGS_ANCESTRY} from "../utils/settings-ancestry.ts";
import {sameSettings} from "../utils/semantic-equality.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { weekStartsOn, type WeekStart } from "../utils/calendar.ts";
import {loadState} from "../utils/state-persistence.ts";
import {manualWalletBalance} from "../utils/manual-accounting.ts";
import {breakBalanceAt} from "../utils/behavior-session.ts";
import {formatDuration} from "../utils/productivity.ts";
import {assertLocal} from "../utils/local-records.ts";
import type {TimerState} from "../../shared/types.ts";
import { useEffect, useState } from "react";
import { loadProductivity, saveProductivity } from "../utils/productivity.ts";
import { configureWalletReset, makeResetSchedule, RESET_PRESETS, CARRYOVER_PRESETS, carryoverPolicy, carryoverPreview, type CarryoverPreset, type ResetPreset, type ResetUnit } from "../utils/wallet-reset.ts";
import { InfoHelp } from "./WalletResetHelp.tsx";
import "./wallet-reset.css";
import { UnsavedNavigation } from "./UnsavedNavigation.tsx";
const display=(value:number|string|null|undefined)=>value==null?"\u2014":new Date(value).toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",hour12:true});
export function WalletResetSettings({weekStart=weekStartsOn(loadProductivity())}:{weekStart?:WeekStart}) {
  const [saved,setSaved]=useState(()=>loadProductivity().walletReset);
  const [draft,setDraft]=useState(()=>saved?.schedule??makeResetSchedule("never",Date.now(),{weekday:weekStartsOn(loadProductivity())}));
  const [weekdayExplicit,setWeekdayExplicit]=useState(saved!==undefined&&["weekly","biweekly"].includes(saved.schedule.type));
  useEffect(()=>setDraft(current=>weekdayExplicit?current:{...current,weekday:weekStart}),[weekStart,weekdayExplicit]);
  const initial=saved?.carryover??carryoverPolicy("balanced");
  const [preset,setPreset]=useState<CarryoverPreset>(initial.preset),[percent,setPercent]=useState(String(initial.percent)),[maximum,setMaximum]=useState(String(initial.maximum));
  const [timer,setTimer]=useState<TimerState|null>(null),[now,setNow]=useState(Date.now());
  useEffect(()=>{let mounted=true;void loadState().then(value=>mounted&&setTimer(value));const id=setInterval(()=>setNow(Date.now()),1000);return()=>{mounted=false;clearInterval(id);};},[]);
  const valid=percent.trim()!==""&&maximum.trim()!==""&&Number.isFinite(Number(percent))&&Number(percent)>=0&&Number(percent)<=25&&Number.isFinite(Number(maximum))&&Number(maximum)>=0&&Number(maximum)<=60;
  const policy=preset!=="custom"||valid?carryoverPolicy(preset,Number(percent),Number(maximum)):null;
  const balance=timer===null?null:manualWalletBalance(loadProductivity(),breakBalanceAt(timer,now));
  const preview=balance!==null&&policy!==null?carryoverPreview(balance,policy):null;
  const custom=draft.type==="custom",weekly=["weekly","biweekly"].includes(draft.type),enabled=draft.type!=="never";
  const dirty=(saved?!sameSettings(draft,saved.schedule):draft.type!=="never")||!sameSettings(policy,saved?.carryover??carryoverPolicy("balanced"));
  const commit=()=>{
    assertLocal(policy!==null);const store=loadProductivity();
    const sameSchedule=saved!==undefined&&sameSettings(draft,saved.schedule);
    const next=sameSchedule&&store.walletReset?{...store,walletReset:{...store.walletReset,carryover:policy}}:configureWalletReset(store,makeResetSchedule(draft.type,Date.now(),draft),Date.now(),policy);
    saveProductivity(next);setSaved(next.walletReset);setDraft(next.walletReset!.schedule);setWeekdayExplicit(["weekly","biweekly"].includes(next.walletReset!.schedule.type));
  };
  // TODO: human review of specification-provided schedule labels and help; Save reuses existing UI copy.
  return <form data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.timer:undefined} data-layout-id={layoutEditingBuild ? "wallet-reset-se-wallet-reset-set-c7117f" : undefined} className="wallet-reset-settings" onSubmit={event=>{
    event.preventDefault();commit();
  }}>
    <div className="wallet-reset-title" data-layout-id={layoutEditingBuild ? "wallet-reset-se-wallet-reset-tit-70ee90" : undefined}><strong data-layout-id={layoutEditingBuild ? "wallet-reset-se-break-wallet-aut-977e1f" : undefined}>Break Wallet Auto-Reset</strong><InfoHelp label="Break Wallet Auto-Reset" text="Automatically expires unused positive Break Wallet credit on the schedule you choose. Break Debt is not cleared." layoutId={layoutEditingBuild ? "wallet-reset-se-info-help-8e3a59" : undefined}/></div>
    <select aria-label="Break Wallet Auto-Reset" value={draft.type} onChange={event=>setDraft({...draft,type:event.target.value as ResetPreset,weekday:weekdayExplicit?draft.weekday:weekStartsOn(loadProductivity())})} data-layout-id={layoutEditingBuild ? "wallet-reset-se-break-wallet-aut-74557e" : undefined}>{Object.entries(RESET_PRESETS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
    <div className="wallet-reset-fields" data-layout-id={layoutEditingBuild ? "wallet-reset-se-wallet-reset-fie-878417" : undefined}>
      {custom&&<><label data-layout-id={layoutEditingBuild ? "wallet-reset-se-every-609e25" : undefined}>Every<input type="number" aria-label="Every" min="1" max="365" step="1" required value={draft.amount} onChange={event=>setDraft({...draft,amount:Number(event.target.value)})} data-layout-id={layoutEditingBuild ? "wallet-reset-se-every-679cdd" : undefined}/></label><label data-layout-id={layoutEditingBuild ? "wallet-reset-se-unit-723a6b" : undefined}>Unit<select aria-label="Unit" value={draft.unit} onChange={event=>setDraft({...draft,unit:event.target.value as ResetUnit})} data-layout-id={layoutEditingBuild ? "wallet-reset-se-unit-d92d52" : undefined}>{(["days","weeks","months"] as const).map(unit=><option value={unit} key={unit}>{unit[0].toUpperCase()+unit.slice(1)}</option>)}</select></label></>}
      {weekly&&<label data-layout-id={layoutEditingBuild ? "wallet-reset-se-reset-day-24a8ea" : undefined}>Reset day<select aria-label="Reset day" value={draft.weekday} onChange={event=>{setWeekdayExplicit(true);setDraft({...draft,weekday:Number(event.target.value)});}} data-layout-id={layoutEditingBuild ? "wallet-reset-se-reset-day-9bcb22" : undefined}>{Array.from({length:7},(_,day)=><option value={day} key={day}>{new Date(2026,9,11+day).toLocaleDateString("en-US",{weekday:"long"})}</option>)}</select></label>}
      {enabled&&<label data-layout-id={layoutEditingBuild ? "wallet-reset-se-reset-time-1be964" : undefined}>Reset time<input type="time" aria-label="Reset time" required value={draft.time} onChange={event=>setDraft({...draft,time:event.target.value})} data-layout-id={layoutEditingBuild ? "wallet-reset-se-reset-time-826ee6" : undefined}/></label>}
    </div>
    {/* TODO: human review of specification-provided carryover labels and help. */}
    <label className="settings-form-row" data-layout-id={layoutEditingBuild ? "wallet-reset-se-settings-form-ro-a4ae62" : undefined}>Carryover Bonus<select aria-label="Carryover Bonus" disabled={!enabled} value={preset} onChange={event=>setPreset(event.target.value as CarryoverPreset)} data-layout-id={layoutEditingBuild ? "wallet-reset-se-carryover-bonus-7ff5f9" : undefined}>{Object.entries(CARRYOVER_PRESETS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <InfoHelp label="Carryover Bonus" text="Keep a small portion of unused positive Break Wallet credit when an automatic reset occurs. Debt never receives a carryover bonus." layoutId={layoutEditingBuild ? "wallet-reset-se-info-help-3f16f1" : undefined}/>
    <fieldset className="wallet-reset-fields" disabled={!enabled} data-layout-id={layoutEditingBuild ? "wallet-reset-se-wallet-reset-fie-647f2b" : undefined}>
      {preset==="custom"?<><label data-layout-id={layoutEditingBuild ? "wallet-reset-se-carry-over-de2ac3" : undefined}>Carry over<input type="number" aria-label="Carry over percentage" required min="0" max="25" step="any" value={percent} onChange={event=>setPercent(event.target.value)} data-layout-id={layoutEditingBuild ? "wallet-reset-se-carry-over-perce-3e87a1" : undefined}/>%</label><label data-layout-id={layoutEditingBuild ? "wallet-reset-se-maximum-minutes-3faf67" : undefined}>Maximum<input type="number" aria-label="Maximum carryover minutes" required min="0" max="60" step="any" value={maximum} onChange={event=>setMaximum(event.target.value)} data-layout-id={layoutEditingBuild ? "wallet-reset-se-maximum-carryove-723fb1" : undefined}/>minutes</label></>:<div data-layout-id={layoutEditingBuild ? "wallet-reset-se-of-remaining-cre-a9ef25" : undefined}>{policy!.percent}% of remaining credit · Maximum {policy!.maximum}m</div>}
    </fieldset>
    {enabled&&preview&&<dl className="wallet-reset-dates" data-layout-id={layoutEditingBuild ? "wallet-reset-se-wallet-reset-dat-6fd1ed" : undefined}><div data-layout-id={layoutEditingBuild ? "wallet-reset-se-div-7edae8" : undefined}><dt data-layout-id={layoutEditingBuild ? "wallet-reset-se-current-wallet-cb9d4f" : undefined}>Current wallet</dt><dd data-layout-id={layoutEditingBuild ? "wallet-reset-se-dd-d67980" : undefined}>{formatDuration(balance!)}</dd></div><div data-layout-id={layoutEditingBuild ? "wallet-reset-se-div-12ce9f" : undefined}><dt data-layout-id={layoutEditingBuild ? "wallet-reset-se-at-next-reset-680965" : undefined}>At next reset</dt><dd data-layout-id={layoutEditingBuild ? "wallet-reset-se-carries-over-exp-522c43" : undefined}>{formatDuration(preview.carried)} carries over · {formatDuration(preview.expired)} expires</dd></div></dl>}
    <button type="submit" disabled={policy===null} data-layout-id={layoutEditingBuild ? "wallet-reset-se-save-4e6d81" : undefined}>Save</button>
    {/* TODO: human review of specification-provided deferred schedule feedback. */}
    <p role="status" data-layout-id={layoutEditingBuild ? "wallet-reset-se-p-08962f" : undefined}>{dirty?"Unsaved changes":saved?"Saved":""}</p>
    <UnsavedNavigation dirty={dirty} onSave={commit} onDiscard={()=>{setDraft(saved?.schedule??makeResetSchedule("never",Date.now(),{weekday:weekStart}));const value=saved?.carryover??carryoverPolicy("balanced");setPreset(value.preset);setPercent(String(value.percent));setMaximum(String(value.maximum));}}/>
    <dl className="wallet-reset-dates" data-layout-id={layoutEditingBuild ? "wallet-reset-se-wallet-reset-dat-4ab043" : undefined}><div data-layout-id={layoutEditingBuild ? "wallet-reset-se-div-23dc6d" : undefined}><dt data-layout-id={layoutEditingBuild ? "wallet-reset-se-last-reset-b2d716" : undefined}>Last reset</dt><dd data-layout-id={layoutEditingBuild ? "wallet-reset-se-dd-17acb5" : undefined}>{display(saved?.lastResetAt)}</dd></div><div data-layout-id={layoutEditingBuild ? "wallet-reset-se-div-2f7927" : undefined}><dt data-layout-id={layoutEditingBuild ? "wallet-reset-se-next-reset-a45adf" : undefined}>Next reset</dt><dd data-layout-id={layoutEditingBuild ? "wallet-reset-se-dd-fbcf6d" : undefined}>{saved?.nextReset?display(saved.nextReset):"Never"}</dd></div></dl>
  </form>;
}
