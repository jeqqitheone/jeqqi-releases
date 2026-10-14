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
  // TODO: human review of specification-provided schedule labels and help; Save reuses existing UI copy.
  return <form className="wallet-reset-settings" onSubmit={event=>{
    event.preventDefault();assertLocal(policy!==null);
    const store=loadProductivity();
    const sameSchedule=saved!==undefined&&JSON.stringify(draft)===JSON.stringify(saved.schedule);
    const next=sameSchedule&&store.walletReset?{...store,walletReset:{...store.walletReset,carryover:policy}}:configureWalletReset(store,makeResetSchedule(draft.type,Date.now(),draft),Date.now(),policy);
    saveProductivity(next);setSaved(next.walletReset);setDraft(next.walletReset!.schedule);setWeekdayExplicit(["weekly","biweekly"].includes(next.walletReset!.schedule.type));
  }}>
    <div className="wallet-reset-title"><strong>Break Wallet Auto-Reset</strong><InfoHelp label="Break Wallet Auto-Reset" text="Automatically expires unused positive Break Wallet credit on the schedule you choose. Break Debt is not cleared."/></div>
    <select aria-label="Break Wallet Auto-Reset" value={draft.type} onChange={event=>setDraft({...draft,type:event.target.value as ResetPreset,weekday:weekdayExplicit?draft.weekday:weekStartsOn(loadProductivity())})}>{Object.entries(RESET_PRESETS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
    <div className="wallet-reset-fields">
      {custom&&<><label>Every<input type="number" aria-label="Every" min="1" max="365" step="1" required value={draft.amount} onChange={event=>setDraft({...draft,amount:Number(event.target.value)})}/></label><label>Unit<select aria-label="Unit" value={draft.unit} onChange={event=>setDraft({...draft,unit:event.target.value as ResetUnit})}>{(["days","weeks","months"] as const).map(unit=><option value={unit} key={unit}>{unit[0].toUpperCase()+unit.slice(1)}</option>)}</select></label></>}
      {weekly&&<label>Reset day<select aria-label="Reset day" value={draft.weekday} onChange={event=>{setWeekdayExplicit(true);setDraft({...draft,weekday:Number(event.target.value)});}}>{Array.from({length:7},(_,day)=><option value={day} key={day}>{new Date(2026,9,11+day).toLocaleDateString("en-US",{weekday:"long"})}</option>)}</select></label>}
      {enabled&&<label>Reset time<input type="time" aria-label="Reset time" required value={draft.time} onChange={event=>setDraft({...draft,time:event.target.value})}/></label>}
    </div>
    {/* TODO: human review of specification-provided carryover labels and help. */}
    <label className="settings-form-row">Carryover Bonus<select aria-label="Carryover Bonus" disabled={!enabled} value={preset} onChange={event=>setPreset(event.target.value as CarryoverPreset)}>{Object.entries(CARRYOVER_PRESETS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <InfoHelp label="Carryover Bonus" text="Keep a small portion of unused positive Break Wallet credit when an automatic reset occurs. Debt never receives a carryover bonus."/>
    <fieldset className="wallet-reset-fields" disabled={!enabled}>
      {preset==="custom"?<><label>Carry over<input type="number" aria-label="Carry over percentage" required min="0" max="25" step="any" value={percent} onChange={event=>setPercent(event.target.value)}/>%</label><label>Maximum<input type="number" aria-label="Maximum carryover minutes" required min="0" max="60" step="any" value={maximum} onChange={event=>setMaximum(event.target.value)}/>minutes</label></>:<div>{policy!.percent}% of remaining credit · Maximum {policy!.maximum}m</div>}
    </fieldset>
    {enabled&&preview&&<dl className="wallet-reset-dates"><div><dt>Current wallet</dt><dd>{formatDuration(balance!)}</dd></div><div><dt>At next reset</dt><dd>{formatDuration(preview.carried)} carries over · {formatDuration(preview.expired)} expires</dd></div></dl>}
    <button type="submit" disabled={policy===null}>Save</button>
    <dl className="wallet-reset-dates"><div><dt>Last reset</dt><dd>{display(saved?.lastResetAt)}</dd></div><div><dt>Next reset</dt><dd>{saved?.nextReset?display(saved.nextReset):"Never"}</dd></div></dl>
  </form>;
}
