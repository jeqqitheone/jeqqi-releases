import {SETTINGS_ANCESTRY} from "../utils/settings-ancestry.ts";
import {sameSettings} from "../utils/semantic-equality.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {useId,useState} from "react";
import {loadProductivity} from "../utils/productivity.ts";
import {recoverySettings,type RecoverySettings as Policy} from "../utils/debt-recovery.ts";
import {changeRecoveryPolicy} from "../utils/recovery-policy.ts";
import {loadLocalTimerState} from "../utils/local-startup.ts";
import {loadSalah} from "../utils/salah.ts";
import {persistAccounting} from "../utils/accounting-persistence.ts";
import {UnsavedNavigation} from "./UnsavedNavigation.tsx";
import "./debt-recovery.css";
import {InfoHelp} from "./WalletResetHelp.tsx";
import {RecoveryExplanation} from "./RecoveryExplanation.tsx";
import {useRecoverySnapshot} from "../hooks/useRecoverySnapshot.ts";

// TODO: human review of the recovery policy explanations.
export function RecoverySettings() {
 const [saved,setSaved]=useState(()=>recoverySettings(loadProductivity()));
 const [draft,setDraft]=useState<Policy>(()=>structuredClone(saved)),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const id=useId(),live=useRecoverySnapshot();
 const dirty=!sameSettings(draft,saved);
 const valid=[draft.momentum,draft.milestones].every(rates=>rates.every((rate,i)=>Number.isFinite(rate)&&rate>=1&&rate<=1.5&&(i===0||rate>=rates[i-1])))&&draft.combinedCap>=1&&draft.combinedCap<=1.5&&draft.dailyCap>=0&&draft.dailyCap<=30;
 const save=async()=>{
  setBusy(true);setError("");
  try {
   const state=await loadLocalTimerState(),at=Date.now();
   const result=changeRecoveryPolicy(loadProductivity(),state,draft,at,loadSalah().active!==null);
   persistAccounting(result.store,result.state);setSaved(structuredClone(draft));
  }finally{setBusy(false);}
 };
 return <form data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.timer:undefined} data-layout-id={layoutEditingBuild ? "recoverysettings-form-9d7d64c6" : undefined} className="recovery-settings" aria-label="Debt recovery settings" onSubmit={event=>{event.preventDefault();void save().catch(failure=>setError(String(failure)));}}>
  <h3 data-layout-id={layoutEditingBuild ? "recoverysettings-h3-6598599e" : undefined}>Debt Recovery</h3>
  <p data-layout-id={layoutEditingBuild ? "recoverysettings-p-2575fb1c" : undefined}>Optional help with Break Debt. Both features start OFF. Extra rewards repay debt only; they never add spendable Break credit.</p>
  <div data-layout-id={layoutEditingBuild ? "recoverysettings-div-53599621" : undefined} className="recovery-primary-controls">{([
   ['momentumEnabled','Focus Momentum','The longer you stay focused, the faster you repay debt.','During tracked Work with debt, the bonus rate rises after 25, 50 and 75 continuous Work minutes. It applies to new Work only. Break, Away and Pause earn no bonus and reset the continuous streak; Salah freezes it instead. Extra credit reduces existing debt only, stops at zero, and shares your daily bonus limit.'],
   ['milestonesEnabled','Repayment Milestones','Earn stronger repayment bonuses as you pay off your debt.','With debt and tracked Work, stronger rates begin after genuine Work repays 25%, 50% and 75% of the original eligible debt. Borrowing more does not raise that amount or reset progress. Manual adjustments and other rewards cannot earn Work milestones. Break, Away, Pause and Salah earn no bonus. Daily limits and the combined maximum still apply.']
  ] as const).map(([key,label,description,help])=><div data-layout-id={layoutEditingBuild ? "recoverysettings-div-2d02a260" : undefined} className="recovery-control" key={key}><div data-layout-id={layoutEditingBuild ? "recoverysettings-div-7dcd2bca" : undefined}><div data-layout-id={layoutEditingBuild ? "recoverysettings-div-2a752039" : undefined} className="recovery-control-label"><label data-layout-id={layoutEditingBuild ? "recoverysettings-label-5db2b279" : undefined} htmlFor={`${id}-${key}`}><span data-layout-id={layoutEditingBuild ? "recoverysettings-span-f62e859b" : undefined}>{label}</span></label><InfoHelp label={`About ${label}`} text={help}/></div><p data-layout-id={layoutEditingBuild ? "recoverysettings-p-4c584ae2" : undefined}>{description}</p></div><input data-layout-id={layoutEditingBuild ? "recoverysettings-input-d9451465" : undefined} id={`${id}-${key}`} type="checkbox" aria-label={label} checked={draft[key]} onChange={event=>setDraft({...draft,[key]:event.target.checked})}/></div>)}
  <div data-layout-id={layoutEditingBuild ? "recoverysettings-div-5b85251e" : undefined} className="recovery-control"><div data-layout-id={layoutEditingBuild ? "recoverysettings-div-ebb38209" : undefined}><div data-layout-id={layoutEditingBuild ? "recoverysettings-div-9d156398" : undefined} className="recovery-control-label"><strong data-layout-id={layoutEditingBuild ? "recoverysettings-strong-0b96a4e9" : undefined}>Maximum Repayment Multiplier</strong><InfoHelp label="About Maximum Repayment Multiplier" text="Focus Momentum and Repayment Milestones multiply together, but their combined rate cannot exceed this limit, up to 1.50×. At 1.50×, 2 minutes of normal credit can repay up to 3 minutes of debt when enough debt and daily bonus allowance remain. Extra credit never becomes spendable Break. Break, Away, Pause and Salah earn none."/></div><p data-layout-id={layoutEditingBuild ? "recoverysettings-p-a6abe565" : undefined}>Limits how quickly additional bonuses can help repay debt.</p></div><output data-layout-id={layoutEditingBuild ? "recoverysettings-output-4757a289" : undefined} aria-label="Current maximum repayment multiplier">{`${saved.combinedCap.toFixed(2)}×`}</output></div></div>
  <RecoveryExplanation snapshot={live.snapshot} error={live.error}/>
  <details data-layout-id={layoutEditingBuild ? "recoverysettings-details-a7d147f5" : undefined} className="recovery-customize"><summary data-layout-id={layoutEditingBuild ? "recoverysettings-summary-9b45fc50" : undefined}>Customize recovery rewards</summary>
  <div data-layout-id={layoutEditingBuild ? "recoverysettings-div-82d18932" : undefined} className="recovery-policy-grid">{(['momentum','milestones'] as const).map(key=><fieldset data-layout-id={layoutEditingBuild ? "recoverysettings-fieldset-56625ec7" : undefined} key={key} disabled={!draft[key==='momentum'?'momentumEnabled':'milestonesEnabled']}><legend data-layout-id={layoutEditingBuild ? "recoverysettings-legend-1382a5df" : undefined}>{key==='momentum'?'Focused Work milestones':'Debt repaid milestones'}</legend>{draft[key].map((rate,i)=><label data-layout-id={layoutEditingBuild ? "recoverysettings-label-99e248fc" : undefined} key={i}>{key==='momentum'?`${[25,50,75][i]} minutes`:`${[25,50,75][i]}% repaid`}<input data-layout-id={layoutEditingBuild ? "recoverysettings-input-19265892" : undefined} aria-label={`${key} tier ${i+1}`} type="number" required min="1" max="1.5" step="0.01" value={rate} onChange={event=>{const rates=[...draft[key]] as [number,number,number];rates[i]=event.target.valueAsNumber;setDraft({...draft,[key]:rates});}}/>×</label>)}</fieldset>)}</div>
  <label data-layout-id={layoutEditingBuild ? "recoverysettings-label-7aa75b08" : undefined} className="settings-form-row">Maximum Repayment Multiplier<input data-layout-id={layoutEditingBuild ? "recoverysettings-input-f75eb887" : undefined} type="number" aria-label="Maximum Repayment Multiplier" required min="1" max="1.5" step="0.01" value={draft.combinedCap} onChange={event=>setDraft({...draft,combinedCap:event.target.valueAsNumber})}/></label>
  <div data-layout-id={layoutEditingBuild ? "recoverysettings-div-cdb6d0d6" : undefined} className="recovery-control-label"><label data-layout-id={layoutEditingBuild ? "recoverysettings-label-4e9815d3" : undefined} htmlFor={`${id}-daily`}>Daily extra repayment limit (minutes)</label><InfoHelp label="About the daily extra repayment limit" text="This limits extra debt repaid from tracked Work each local day. It also shares the existing 30-minute daily special-reward limit with completion and streak bonuses. Reaching a limit stops extra recovery credit, while normal Work repayment continues. Corrections do not refill used recovery allowance. Break, Away, Pause and Salah earn no extra credit."/><input data-layout-id={layoutEditingBuild ? "recoverysettings-input-e81c80c4" : undefined} id={`${id}-daily`} type="number" aria-label="Daily recovery bonus limit" required min="0" max="30" step="0.1" value={draft.dailyCap} onChange={event=>setDraft({...draft,dailyCap:event.target.valueAsNumber})}/></div>
  <p data-layout-id={layoutEditingBuild ? "recoverysettings-p-e7d71b88" : undefined} className="text-xs">Higher milestones must keep or increase the rate. Both bonus rates share the combined maximum and daily limits. Debt-size scaling stays disabled.</p>
  </details>
  <details data-layout-id={layoutEditingBuild ? "recoverysettings-details-c7a0f5f2" : undefined} className="recovery-how"><summary data-layout-id={layoutEditingBuild ? "recoverysettings-summary-ae5e9e53" : undefined}>How Debt Recovery Works</summary><ol data-layout-id={layoutEditingBuild ? "recoverysettings-ol-ee3a29e2" : undefined}>
   <li data-layout-id={layoutEditingBuild ? "recoverysettings-li-c70762c7" : undefined}>Focused Work earns Break credit at your selected Work:Break ratio.</li>
   <li data-layout-id={layoutEditingBuild ? "recoverysettings-li-504390e5" : undefined}>When Break Debt exists, that credit repays debt first.</li>
   <li data-layout-id={layoutEditingBuild ? "recoverysettings-li-f7d50244" : undefined}>Focus Momentum increases the rate as continuous eligible Work reaches its milestones. Only future Work earns the stronger rate.</li>
   <li data-layout-id={layoutEditingBuild ? "recoverysettings-li-8526b7e4" : undefined}>Repayment Milestones increase the rate as genuine Work repays the original eligible debt.</li>
   <li data-layout-id={layoutEditingBuild ? "recoverysettings-li-50539a84" : undefined}>The two rates multiply together, with a maximum of 1.50× and daily limits.</li>
   <li data-layout-id={layoutEditingBuild ? "recoverysettings-li-1c8a07af" : undefined}>Extra debt-only credit stops when the debt is repaid. It cannot become spendable Break credit.</li>
   <li data-layout-id={layoutEditingBuild ? "recoverysettings-li-9265e48b" : undefined}>Borrowing more does not increase the original eligible amount or reset progress. Adjustments and other rewards may reduce how much debt is still eligible without earning Work milestones.</li>
   <li data-layout-id={layoutEditingBuild ? "recoverysettings-li-a5ea1323" : undefined}>Break, Away and Pause earn no extra credit and reset continuous Momentum. Salah earns none, freezes earned Momentum, and resumes it after the interruption.</li>
  </ol><p data-layout-id={layoutEditingBuild ? "recoverysettings-p-dd3c40bb" : undefined}>Example: at 1/3, 6 minutes of Work normally repays 2 minutes of debt. If a 1.20× rate applies throughout, it repays 2.4 minutes: 2 normal plus 0.4 extra. This assumes enough outstanding debt and daily bonus allowance.</p></details>
  <button data-layout-id={layoutEditingBuild ? "recoverysettings-button-a3eeac3b" : undefined} type="submit" disabled={!valid||busy||!dirty}>Save</button><p data-layout-id={layoutEditingBuild ? "recoverysettings-p-a044c04a" : undefined} role="status">{error|| (busy?'Saving':dirty?'Unsaved changes':'Saved')}</p>
  <UnsavedNavigation dirty={dirty} onSave={save} onDiscard={()=>setDraft(structuredClone(saved))}/>
 </form>;
}
