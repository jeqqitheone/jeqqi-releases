import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {recoveryPresentation} from "../utils/recovery-presentation.ts";
import type {RecoverySnapshot} from "../hooks/useRecoverySnapshot.ts";

// TODO: human review of the plain-English live repayment explanation.
export function RecoveryExplanation({snapshot,error=''}:{snapshot:RecoverySnapshot|null;error?:string}) {
 const view=snapshot===null?null:recoveryPresentation(snapshot.store,snapshot.state,snapshot.balance,snapshot.now);
 const rows=view!==null&&view.debt>0?[['Current Work:Break ratio',view.ratio],['Focus Momentum',view.momentum],['Next repayment milestone',view.nextMilestone],['Extra debt repaid today',`${Math.round(view.extraToday*10)/10} minutes`]]:[];
 return <section data-layout-id={layoutEditingBuild ? "recoveryexplanation-section-f4a43348" : undefined} className="recovery-live" aria-label="Your repayment now"><h4 data-layout-id={layoutEditingBuild ? "recoveryexplanation-h4-db4c48f7" : undefined}>Your repayment now</h4><p data-layout-id={layoutEditingBuild ? "recoveryexplanation-p-802eae5e" : undefined} role="status">{error?`Unavailable: ${error}`:view?.message??'Loading current wallet…'}</p><dl data-layout-id={layoutEditingBuild ? "recoveryexplanation-dl-b9cb02a7" : undefined}>{rows.map(([label,value])=><div data-layout-id={layoutEditingBuild ? "recoveryexplanation-div-2978e818" : undefined} key={label}><dt data-layout-id={layoutEditingBuild ? "recoveryexplanation-dt-0464cf95" : undefined}>{label}</dt><dd data-layout-id={layoutEditingBuild ? "recoveryexplanation-dd-7fde76f5" : undefined}>{value}</dd></div>)}</dl></section>;
}
