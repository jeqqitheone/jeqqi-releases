import { useState } from "react";
import { analyzeData, type AnalysisRange, type AnalysisReport, type AnalysisSection, type Finding } from "../utils/data-analysis.ts";
import type { ProductivityStore } from "../utils/productivity.ts";

// TODO: human review of specification-provided analysis labels.
const sections:AnalysisSection[]=["Work patterns","Task performance","Break & Wallet","Rewards","Best times / conditions","Changes from the previous period"];
function Insight({finding:f}:{finding:Finding}) {
  return <article className="analysis-finding" data-tone={f.tone} data-finding={f.id}><h5>{f.title}</h5><p>{f.interpretation}</p><details><summary>Why?</summary><p><strong>Observed:</strong> {f.observed}</p><p>Source metrics: {f.sources.join(" · ")}</p><p>Recorded sample: {f.sample}</p></details></article>;
}
export function DataAnalysisReport({report:r}:{report:AnalysisReport}) {
  const [all,setAll]=useState(false);
  const findings=all ? r.findings : r.primary;
  return <div className="analysis-report" data-range={r.range}>
    <p className="analysis-period">{r.periodLabel}</p><p className="analysis-coverage">{r.comparable ? `Compared with ${r.previousLabel} (matched calendar position / elapsed coverage).` : "No reliable equivalent-period comparison."}</p>
    <section><h3>Summary</h3><p>{r.summary}</p></section>
    <div className="analysis-overview"><section><h3>What went well</h3>{r.findings.filter(f=>f.tone==="positive").slice(0,4).map(f=><p key={f.id}>{f.title}: {f.interpretation}</p>)}</section><section><h3>What needs attention</h3>{r.findings.filter(f=>f.tone==="attention").slice(0,4).map(f=><p key={f.id}>{f.title}: {f.interpretation}</p>)}</section></div>
    {sections.map(section=><section key={section}><h4>{section}</h4>{findings.filter(f=>f.section===section).map(f=><Insight key={f.id} finding={f}/>)}{!findings.some(f=>f.section===section) && <p className="analysis-coverage">{r.findings.some(f=>f.section===section) ? "View all findings for secondary observations." : "Not enough data yet for a supported finding."}</p>}</section>)}
    {r.secondary.length>0 && <button type="button" className="quick-adjust" aria-expanded={all} onClick={()=>setAll(v=>!v)}>{all ? "Show primary findings":"View all findings"}</button>}
    <section><h3>Suggested adjustments</h3>{r.suggestions.map(s=><p key={s.findingId} data-source-finding={s.findingId}>{s.text}</p>)}{r.suggestions.length===0 && <p>Not enough data yet for a supported adjustment.</p>}</section>
    <details><summary>Data coverage</summary>{r.unavailable.map(line=><p key={line}>{line}</p>)}<p>Current category and task labels reflect saved values. Missing historical provenance is not reconstructed. Comparisons describe recorded activity and do not establish causation.</p></details>
    <details><summary>View source metrics</summary><pre>{JSON.stringify({current:r.metrics,previous:r.comparable ? r.previousMetrics:null},null,2)}</pre></details>
  </div>;
}
export function DataAnalysisPanel({store,range,now}:{store:ProductivityStore;range:AnalysisRange;now:number}) {
  const [report,setReport]=useState<AnalysisReport|null>(null);
  return <section className="data-analysis-panel"><h3>Analyze My Data</h3><button type="button" className="quick-adjust" onClick={()=>setReport(analyzeData(store,range,now))}>{report ? "Refresh analysis":"Analyze My Data"}</button>{report && <><button type="button" className="quick-adjust" onClick={()=>setReport(null)}>Hide analysis</button><DataAnalysisReport key={report.generatedAt+report.range} report={report}/></>}</section>;
}
