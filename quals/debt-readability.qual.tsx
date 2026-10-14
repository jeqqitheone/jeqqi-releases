import React from "react";
import { act, create } from "react-test-renderer";
import { expect, test } from "vitest";
import { BreakAnalyticsPanel } from "../src/frontend/components/BreakAnalyticsPanel.tsx";
import { summarizeBreakHistory,prepareBreakHistory } from "../src/frontend/utils/break-analytics.ts";
import { productivity,T0 } from "./fixtures.ts";

test("debt audit counters live in a collapsed details area without changing calculations",()=>{
 const data={...summarizeBreakHistory(prepareBreakHistory(productivity()),null,T0),incompleteEpisodeCount:1,carriedEpisodeCount:2};
 const before=JSON.stringify(data),app=create(<BreakAnalyticsPanel data={data}/>);
 try{
  const details=app.root.findByProps({className:"debt-details"});expect(details.props.open).not.toBe(true);
  expect(details.findAllByType("summary")[0].children).toEqual(["Debt details"]);
  const nonzero=details.findByProps({className:"debt-detail-values"});expect(nonzero.findAllByType("dd").map(n=>n.children.join(""))).toEqual(["1","2"]);
  expect(details.findAllByType("dt").some(n=>n.children.join("")==="Started before this period")).toBe(true);
  const more=details.findByProps({className:"debt-zero-details"});expect(more.props.open).not.toBe(true);expect(more.findAllByType("dd").every(n=>n.children.join("")==="0")).toBe(true);
  for(const label of ["Average repayment duration","Longest repayment duration","Debt episodes fully repaid","Unresolved episodes"])expect(app.root.findAllByProps({"data-metric":label})).toHaveLength(1);
  expect(JSON.stringify(data)).toBe(before);
 }finally{act(()=>app.unmount());}
});
