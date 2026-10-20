import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useState } from "react";
import { CHECK_IN_SCENARIOS, checkInScenario } from "../utils/dev-checkin.ts";

export function DevCheckInTests({requireAccess}:{requireAccess:()=>void}) {
  const [result,setResult] = useState<ReturnType<typeof checkInScenario>|null>(null);
  // TODO: human review of specification-provided scenario labels and reused streak copy.
  return <section data-layout-id={layoutEditingBuild ? "dev-check-in-te-section-a80aa0" : undefined}><h3 data-layout-id={layoutEditingBuild ? "dev-check-in-te-check-in-streak-e53bdf" : undefined}>Check-in streak</h3><div data-layout-id={layoutEditingBuild ? "dev-check-in-te-dev-feature-acti-165650" : undefined} className="dev-feature-actions">{CHECK_IN_SCENARIOS.map(scenario=><button data-layout-context={layoutEditingBuild ? scenario : undefined} data-layout-id={layoutEditingBuild ? "dev-check-in-te-button-3b8a7c" : undefined} type="button" key={scenario} onClick={()=>setResult(checkInScenario(requireAccess,scenario))}>{scenario}</button>)}</div>
    {result && <output data-layout-id={layoutEditingBuild ? "dev-check-in-te-check-in-streak-991da3" : undefined}>Check-in streak: {result.current} days · longest {result.longest}<pre data-layout-id={layoutEditingBuild ? "dev-check-in-te-pre-535121" : undefined}>{JSON.stringify({dates:result.store.checkInDates,events:result.store.timelineEvents,repair:result.store.checkInRepair},null,2)}</pre></output>}
  </section>;
}
