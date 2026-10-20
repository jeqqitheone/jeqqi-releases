import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {useState} from "react";
import {dailyPaletteScenario,restoreDailyPaletteScenario} from "../utils/dev-daily-palette.ts";
import type {Personalization} from "../utils/personalization.ts";
import {PalettePreview} from "./DailyPaletteSettings.tsx";
export function DevDailyPaletteTest({requireAccess}:{requireAccess:()=>void}) {
  const [state,setState]=useState<Personalization|null>(null);
  // TODO: human review of specification-provided synthetic palette qualification labels.
  return <section data-layout-id={layoutEditingBuild ? "dev-daily-palet-section-4cfc63" : undefined}><h3 data-layout-id={layoutEditingBuild ? "dev-daily-palet-daily-random-pal-a8f9ff" : undefined}>Daily Random Palette</h3><div data-layout-id={layoutEditingBuild ? "dev-daily-palet-dev-feature-acti-f7d6c0" : undefined} className="dev-feature-actions">
    <button data-layout-id={layoutEditingBuild ? "dev-daily-palet-generate-today-s-8bcdb5" : undefined} type="button" onClick={()=>setState(dailyPaletteScenario(requireAccess))}>Generate today's palette</button>
    <button data-layout-id={layoutEditingBuild ? "dev-daily-palet-simulate-new-loc-5a37da" : undefined} type="button" disabled={!state} onClick={()=>setState(dailyPaletteScenario(requireAccess,state!,true))}>Simulate new local day</button>
    <button data-layout-id={layoutEditingBuild ? "dev-daily-palet-verify-same-day-1d5412" : undefined} type="button" disabled={!state} onClick={()=>setState(dailyPaletteScenario(requireAccess,state!))}>Verify same-day restart stability</button>
    <button data-layout-id={layoutEditingBuild ? "dev-daily-palet-verify-disabling-f1f006" : undefined} type="button" disabled={!state} onClick={()=>setState(restoreDailyPaletteScenario(requireAccess,state!))}>Verify disabling restores underlying theme</button>
  </div>{state&&<><output data-layout-id={layoutEditingBuild ? "dev-daily-palet-b84b20" : undefined}>{state.dailyPalette!.date} · {state.dailyPalette!.preset}</output><PalettePreview state={state}/></>}</section>;
}
