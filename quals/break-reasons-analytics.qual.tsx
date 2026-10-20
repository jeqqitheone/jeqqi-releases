import React from "react";
import { act,create } from "react-test-renderer";
import { expect,test } from "vitest";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { analyzeData } from "../src/frontend/utils/data-analysis.ts";
import { appendProductivityEvent } from "../src/frontend/utils/productivity.ts";
import { BreakReasonMetrics } from "../src/frontend/components/BreakReasonMetrics.tsx";
import { productivity,T0,MINUTE } from "./fixtures.ts";
test.each([4,5])("%s closed Break intervals preserve accounting and require adequate evidence",count=>{
 let store=productivity();for(let i=0;i<count;i++){store=appendProductivityEvent(store,"break_started",T0+i*20*MINUTE,{reason:"Food",balanceAtStart:30,breakFraction:1/3});store=appendProductivityEvent(store,"break_ended",T0+(i*20+10)*MINUTE,{balanceAtEnd:20});}
 const without={...store,timelineEvents:store.timelineEvents.map(event=>({...event,metadata:Object.fromEntries(Object.entries(event.metadata??{}).filter(([key])=>key!=="reason"))}))},now=T0+count*20*MINUTE;
 const result=buildAnalyticsSummary(store,null,now),baseline=buildAnalyticsSummary(without,null,now);expect(result.tracked).toEqual(baseline.tracked);expect(result.debt).toEqual(baseline.debt);expect(result.focus).toEqual(baseline.focus);expect(result.breakReasons.Food).toEqual({count,minutes:count*10,averageMinutes:10});
 expect(analyzeData(store,"all",now).findings.some(f=>f.id==="break-reason-Food")).toBe(count>=5);
 let r!:ReturnType<typeof create>;act(()=>{r=create(<BreakReasonMetrics reasons={result.breakReasons}/>);});expect(JSON.stringify(r.toJSON()).includes("Most common break reason:")).toBe(count>=5);act(()=>r.unmount());
});
