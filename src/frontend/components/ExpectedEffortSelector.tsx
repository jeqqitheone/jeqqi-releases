import { InfoHelp } from "./WalletResetHelp.tsx";
import type { ExpectedEffort } from "../../shared/types.ts";
import { effortLabel, validateEffort } from "../utils/task-effort.ts";

export function ExpectedEffortSelector({ value, onChange }: { value: ExpectedEffort; onChange: (value: ExpectedEffort) => void }) {
  return <div className="expected-effort-selector">Expected Effort <InfoHelp label="About Expected Effort" text="How demanding you expect this task to feel, from 1 to 10." />
    <input type="range" min={1} max={10} step={1} value={value} aria-label="Expected Effort"
      aria-valuetext={`${value}/10 · ${effortLabel(value)}`} onChange={event => {
        const next = Number(event.target.value); validateEffort(next); onChange(next);
      }} />
    <output>{value}/10 · {effortLabel(value)}</output>
  </div>;
}
