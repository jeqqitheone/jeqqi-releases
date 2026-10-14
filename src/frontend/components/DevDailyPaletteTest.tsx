import {useState} from "react";
import {dailyPaletteScenario,restoreDailyPaletteScenario} from "../utils/dev-daily-palette.ts";
import type {Personalization} from "../utils/personalization.ts";
import {PalettePreview} from "./DailyPaletteSettings.tsx";
export function DevDailyPaletteTest({requireAccess}:{requireAccess:()=>void}) {
  const [state,setState]=useState<Personalization|null>(null);
  // TODO: human review of specification-provided synthetic palette qualification labels.
  return <section><h3>Daily Random Palette</h3><div className="dev-feature-actions">
    <button type="button" onClick={()=>setState(dailyPaletteScenario(requireAccess))}>Generate today's palette</button>
    <button type="button" disabled={!state} onClick={()=>setState(dailyPaletteScenario(requireAccess,state!,true))}>Simulate new local day</button>
    <button type="button" disabled={!state} onClick={()=>setState(dailyPaletteScenario(requireAccess,state!))}>Verify same-day restart stability</button>
    <button type="button" disabled={!state} onClick={()=>setState(restoreDailyPaletteScenario(requireAccess,state!))}>Verify disabling restores underlying theme</button>
  </div>{state&&<><output>{state.dailyPalette!.date} · {state.dailyPalette!.preset}</output><PalettePreview state={state}/></>}</section>;
}
