import { expect, test } from "vitest";
import { analysisPeriods, analyzeData } from "../src/frontend/utils/data-analysis.ts";
import { analysisScenario, ANALYSIS_SCENARIOS } from "../src/frontend/utils/dev-analysis.ts";
import { productivity } from "./fixtures.ts";
import { validateEconomy } from "../src/frontend/utils/rewards.ts";

const now = new Date(2026, 9, 15, 12).getTime();
test("local calendar ranges include selected days and avoid artificial All comparisons", () => {
  expect(new Date(analysisPeriods("7d", now).current.start!).getDate()).toBe(9);
  expect(new Date(analysisPeriods("30d", now).current.start!).getDate()).toBe(16);
  expect(new Date(analysisPeriods("month", now).previous!.start!).getMonth()).toBe(8);
  expect(new Date(analysisPeriods("year", now).previous!.start!).getFullYear()).toBe(2025);
  expect(analysisPeriods("all", now).previous).toBeNull();
});
test.each(ANALYSIS_SCENARIOS)("scenario %s is deterministic and read-only", name => {
  const input = analysisScenario(name); const saved = JSON.stringify(input.store);
  expect(()=>validateEconomy(input.store)).not.toThrow();
  const report = analyzeData(input.store, "7d", input.now);
  expect(analyzeData(input.store, "7d", input.now)).toEqual(report);
  expect(JSON.stringify(input.store)).toBe(saved);
  expect(report.primary.length).toBeLessThanOrEqual(8);
  expect(report.suggestions.length).toBeLessThanOrEqual(3);
  expect(report.suggestions.every(s => report.findings.some(f => f.id === s.findingId))).toBe(true);
  expect(JSON.stringify(report)).not.toMatch(/NaN|Infinity/);
});
test("tiny samples cannot imply stable patterns or unsupported suggestions", () => {
  const report = analyzeData(productivity({ segments: [], timelineEvents: [] }), "7d", now);
  expect(report.comparable).toBe(false);
  expect(report.suggestions).toEqual([]);
  expect(report.unavailable.length).toBeGreaterThan(0);
});
test.each([
  ["Strong improvement", "focus-trend"], ["High task switching", "switching"],
  ["Poor estimate accuracy", "estimates"], ["Heavy Break Debt", "debt"],
  ["Strong debt recovery", "recovery"], ["Morning productivity pattern", "hours"],
  ["High continuity", "continuity"], ["Reward-cap-heavy period", "cap"],
] as const)("%s produces supported %s evidence", (scenario, id) => {
  const input = analysisScenario(scenario); const report = analyzeData(input.store, "7d", input.now);
  expect(report.findings.some(f => f.id === id)).toBe(true);
  expect(report.findings.every(f => f.observed.length > 0 && f.sources.length > 0)).toBe(true);
});
test("range boundaries exclude earlier completion and event counts",()=>{
 const input=analysisScenario("High task switching");
 const week=analyzeData(input.store,"7d",input.now),all=analyzeData(input.store,"all",input.now);
 expect(week.metrics.switches).toBeLessThan(all.metrics.switches);
 expect(week.metrics.completed).toBeLessThan(all.metrics.completed);
 expect(week.previousMetrics!.switches).toBeGreaterThan(0);
});
test("estimate patterns use committed provenance, not subsequently edited display estimates",()=>{
 const input=analysisScenario("Poor estimate accuracy");
 input.store.tasks.forEach(t=>{t.estimateMinutes=1000;});
 const r=analyzeData(input.store,"7d",input.now);
 expect(r.metrics.estimateMedian).toBe(2);expect(r.metrics.accuracy).toBe(0);
 input.store.economy=undefined;
 expect(analyzeData(input.store,"7d",input.now).metrics.estimates).toEqual([]);
});
test("original effort and accuracy are distinct; missing original provenance cannot be inferred",()=>{
 const input=analysisScenario("High continuity");
 expect(analyzeData(input.store,"all",input.now).findings.some(f=>f.id==="effort")).toBe(true);
 input.store.tasks.forEach(t=>{(t as {originalExpectedEffort:number|null}).originalExpectedEffort=null;});
 expect(analyzeData(input.store,"all",input.now).findings.some(f=>f.id==="effort")).toBe(false);
});
test("Today uses previous final scorable day; calendar Month/Year clamp leap dates",()=>{
 const input=analysisScenario("Mixed/neutral period");
 input.store.behaviorDays=[{aggregation:"day",date:"2026-10-12",startedAt:new Date(2026,9,12).toISOString(),endedAt:new Date(2026,9,13).toISOString(),final:true,behaviorScore:{} as never}];
 expect(new Date(analysisPeriods("today",input.now,input.store).previous!.start!).getDate()).toBe(12);
 expect(new Date(analysisPeriods("year",+new Date(2024,1,29,20)).previous!.end).getDate()).toBe(28);
});
test("zero previous switch count has no percentage; tiny interval changes cannot outrank debt",()=>{
 const input=analysisScenario("Heavy Break Debt");
 const start=analysisPeriods("7d",input.now).current.start!;
 input.store.timelineEvents=input.store.timelineEvents.filter(e=>e.type!=="task_changed");
 for(let n=0;n<20;n++)input.store.timelineEvents.push({id:`switch-${n}`,type:"task_changed",timestamp:new Date(start+n*60000).toISOString()});
 const report=analyzeData(input.store,"7d",input.now);
 expect(report.findings.find(f=>f.id==="switch-trend")!.observed).toContain("previously zero");
 expect(report.primary[0].id).toBe("debt");
 expect(report.findings.some(f=>f.id==="focus-trend")).toBe(false);
});
test("mixed neutral history does not manufacture negative findings or suggestions",()=>{
 const input=analysisScenario("Mixed/neutral period");const report=analyzeData(input.store,"7d",input.now);
 expect(report.findings.filter(f=>f.tone==="attention")).toEqual([]);
 expect(report.suggestions).toEqual([]);
});
test("insufficient previous coverage suppresses trends even with enough current intervals",()=>{
 const input=analysisScenario("Strong improvement");const start=analysisPeriods("7d",input.now).current.start!;
 input.store.segments=input.store.segments.filter(s=>Date.parse(s.startedAt)>=start);
 input.store.timelineEvents=input.store.timelineEvents.filter(e=>Date.parse(e.timestamp)>=start);
 expect(analyzeData(input.store,"7d",input.now).comparable).toBe(false);
});
test("reversals are reported by their recorded posting time, not leaked from the future",()=>{
 const input=analysisScenario("High continuity");const grant=input.store.economy!.grants.at(-1)!;
 const before=analyzeData(input.store,"7d",input.now).metrics.rewardNet;
 input.store.economy!.reversals.push({id:"r",grantId:grant.id,at:input.now+60000,date:grant.date,delta:-1,work:0,credit:0,entitlement:0});
 expect(analyzeData(input.store,"7d",input.now).metrics.rewardNet).toBe(before);
 input.store.economy!.reversals[0].at=input.now;
 expect(analyzeData(input.store,"7d",input.now).metrics.rewardNet).toBe(before-1);
});
