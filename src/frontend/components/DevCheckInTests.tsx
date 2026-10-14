import { useState } from "react";
import { CHECK_IN_SCENARIOS, checkInScenario } from "../utils/dev-checkin.ts";

export function DevCheckInTests({requireAccess}:{requireAccess:()=>void}) {
  const [result,setResult] = useState<ReturnType<typeof checkInScenario>|null>(null);
  // TODO: human review of specification-provided scenario labels and reused streak copy.
  return <section><h3>Check-in streak</h3><div className="dev-feature-actions">{CHECK_IN_SCENARIOS.map(scenario=><button type="button" key={scenario} onClick={()=>setResult(checkInScenario(requireAccess,scenario))}>{scenario}</button>)}</div>
    {result && <output>Check-in streak: {result.current} days · longest {result.longest}<pre>{JSON.stringify({dates:result.store.checkInDates,events:result.store.timelineEvents,repair:result.store.checkInRepair},null,2)}</pre></output>}
  </section>;
}
