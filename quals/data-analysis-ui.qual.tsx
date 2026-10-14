import React from "react";
import { create,act } from "react-test-renderer";
import { expect,test } from "vitest";
import { DataAnalysisPanel,DataAnalysisReport } from "../src/frontend/components/DataAnalysisReport.tsx";
import { analyzeData } from "../src/frontend/utils/data-analysis.ts";
import { analysisScenario } from "../src/frontend/utils/dev-analysis.ts";
import { readFileSync } from "node:fs";
test("Analyze snapshots selected range; ticks do not rewrite the report; refresh uses latest range",()=>{
 const input=analysisScenario("Strong improvement");const before=JSON.stringify(input.store);
 let r:ReturnType<typeof create>;act(()=>{r=create(<DataAnalysisPanel {...input} range="7d"/>);});
 act(()=>r.root.findAllByType("button")[0].props.onClick());
 const initial=r!.root.findByType(DataAnalysisReport).props.report;
 act(()=>r.update(<DataAnalysisPanel {...input} now={input.now+1000} range="30d"/>));
 expect(r!.root.findByType(DataAnalysisReport).props.report).toBe(initial);
 act(()=>r.root.findAllByType("button")[0].props.onClick());
 expect(r!.root.findByType(DataAnalysisReport).props.report.range).toBe("30d");
 expect(JSON.stringify(input.store)).toBe(before);act(()=>r.unmount());
});
test("report offers optional evidence/source metrics, primary/secondary insights and supported adjustments",()=>{
 const input=analysisScenario("High task switching");const report=analyzeData(input.store,"7d",input.now);
 const r=create(<DataAnalysisReport report={report}/>);const text=JSON.stringify(r.toJSON());
 for(const label of ["Summary","What went well","What needs attention","Work patterns","Task performance","Break & Wallet","Rewards","Best times / conditions","Changes from the previous period","Suggested adjustments","Why?","View source metrics","Data coverage"])expect(text).toContain(label);
 expect(r.root.findAll(n=>n.type==="article")).toHaveLength(report.primary.length);
 act(()=>r.unmount());
});
test("only the guarded Dev harness imports synthetic scenarios; analysis itself has no external or write path",()=>{
 const engine=readFileSync("src/frontend/utils/data-analysis.ts","utf8");
 expect(engine).not.toMatch(/localStorage|fetch\(|invoke\(|saveProductivity|grantReward\(/);
 const index=readFileSync("src/frontend/index.tsx","utf8");expect(index).toContain("__JEQQI_DEV_WALLET__");expect(index).toContain('import("./components/DevFeatureTests.tsx")');
 const panel=readFileSync("src/frontend/components/DevFeatureTests.tsx","utf8");expect(panel).toContain("Analyze My Data Scenarios");expect(panel).toContain("requireAccess();const input=analysisScenario");
});
