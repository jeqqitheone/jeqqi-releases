import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { InfoHelp } from "./WalletResetHelp.tsx";
import type { ExpectedEffort } from "../../shared/types.ts";
import { effortLabel, validateEffort } from "../utils/task-effort.ts";

export function ExpectedEffortSelector({ value, onChange }: { value: ExpectedEffort; onChange: (value: ExpectedEffort) => void }) {
  return <div className="expected-effort-selector" data-layout-id={layoutEditingBuild ? "expected-effort-expected-effort-e0f52a" : undefined}>Expected Effort <InfoHelp label="About Expected Effort" text="How demanding you expect this task to feel, from 1 to 10."  layoutId={layoutEditingBuild ? "expected-effort-info-help-6e62d1" : undefined}/>
    <input type="range" min={1} max={10} step={1} value={value} aria-label="Expected Effort"
      aria-valuetext={`${value}/10 · ${effortLabel(value)}`} onChange={event => {
        const next = Number(event.target.value); validateEffort(next); onChange(next);
      }}  data-layout-id={layoutEditingBuild ? "expected-effort-expected-effort-f45244" : undefined}/>
    <output data-layout-id={layoutEditingBuild ? "expected-effort-10-d90432" : undefined}>{value}/10 · {effortLabel(value)}</output>
  </div>;
}
