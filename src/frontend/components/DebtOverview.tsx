import { layoutEditingBuild } from "../utils/layout-tags.ts";
import type {TimerState} from "../../shared/types.ts";
import type {ProductivityStore} from "../utils/productivity.ts";
import {recoveryPresentation} from "../utils/recovery-presentation.ts";
import {InfoHelp} from "./WalletResetHelp.tsx";
import {prepareBreakHistory,summarizeBreakHistory} from "../utils/break-analytics.ts";
import {formatMinutes} from "../../shared/utils.ts";
import "./debt-recovery.css";
import {useMemo} from "react";

// TODO: human review of the current-debt explanations and estimate wording.
export function DebtOverview({store,state,balance,now}:{store:ProductivityStore;state:TimerState;balance:number;now:number}) {
 const minute=Math.floor(now/60000);
 const view=useMemo(()=>recoveryPresentation(store,state,balance,now),[store.economy,store.timelineEvents,store.sessionCorrections,balance,state.mode,state.breakFraction,minute]),day=new Date(now);day.setHours(0,0,0,0);
 const current=view.projected;
 const history=useMemo(()=>prepareBreakHistory(current),[current.timelineEvents,current.sessionHistory,current.timerEvents,current.manualEntries,current.manualWalletCleared,current.sessionCorrections,current.economy,current.walletReset]);
 const today=useMemo(()=>summarizeBreakHistory(history,day.getTime(),now),[history,minute]);
 const progress=view.progress;
 const milestone=view.debt===0?'Not applicable':!view.milestonesEnabled?'OFF':view.next===undefined?view.nextMilestone:`${Math.round(progress)}% repaid · next ${view.next}%`;
 const rows=[['Current Break Debt',formatMinutes(view.debt),'Your current negative Break Wallet balance. This uses the actual wallet, even when older debt history is missing.'],['Estimated eligible Work',view.debt>0?`${formatMinutes(view.focusedMinutes)} focused Work`:'Not applicable','An estimate of future focused Work at your current ratio and recovery settings, including daily limits. It assumes no new borrowing or adjustments and does not predict completion bonuses or future pauses.'],['Debt repaid today',today.debtCoverage==='none'?'Unavailable':`${Math.round(today.debtRepaidMinutes*10)/10}m${today.debtCoverage==='partial'?' · partial history':''}`,'Recorded credit applied to debt today, including normal Work and earned bonuses. Missing older balance records are not guessed. Direct adjustments and resets are not earned repayments.'],['Current recovery multiplier',view.multiplier,'The combined extra-repayment rate for eligible Work, limited by your settings, remaining eligible debt and daily allowance. OFF features still allow normal Work repayment. With no debt this is Not applicable.'],['Next recovery milestone',milestone,'Genuine Work repayments toward the original eligible debt determine progress. Borrowing more cannot raise that amount. Other rewards and adjustments do not earn Work milestones.']];
 return <section data-layout-id={layoutEditingBuild ? "debtoverview-section-4d9be880" : undefined} className="debt-overview" aria-label="Debt Overview"><h4 data-layout-id={layoutEditingBuild ? "debtoverview-h4-d5ddc558" : undefined}>Debt Overview</h4><dl data-layout-id={layoutEditingBuild ? "debtoverview-dl-f15ee4bd" : undefined}>{rows.map(([label,value,help])=><div data-layout-id={layoutEditingBuild ? "debtoverview-div-54a1d357" : undefined} key={label} data-debt-metric={label}><dt data-layout-id={layoutEditingBuild ? "debtoverview-dt-f1c7016c" : undefined}>{label}<InfoHelp label={`About ${label}`} text={help}/></dt><dd data-layout-id={layoutEditingBuild ? "debtoverview-dd-a7db39b0" : undefined}>{value}</dd></div>)}</dl><progress data-layout-id={layoutEditingBuild ? "debtoverview-progress-35d4cb76" : undefined} max={view.next??100} value={view.milestonesEnabled&&view.debt>0?progress:0} aria-label={view.next===undefined?'Eligible debt repaid':`Progress to ${view.next}% repayment milestone`}/><p data-layout-id={layoutEditingBuild ? "debtoverview-p-50d0c744" : undefined}>{view.message}</p></section>;
}
