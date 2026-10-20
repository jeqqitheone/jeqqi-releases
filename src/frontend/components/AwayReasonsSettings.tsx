import { ConfigurableReasonEditor } from "./ConfigurableReasonEditor.tsx";
import { loadProductivity, saveProductivity } from "../utils/productivity.ts";
export function AwayReasonsSettings({ read = loadProductivity, persist = saveProductivity }: { read?: typeof loadProductivity; persist?: typeof saveProductivity }) {
  // TODO: human review of specification labels and Latin input, visibility and ordering copy.
  return <ConfigurableReasonEditor type="away" read={read} persist={persist}/>;
}
