import { DevCheckInTests } from "./DevCheckInTests.tsx";
import {DevDailyPaletteTest} from "./DevDailyPaletteTest.tsx";
import { taskElapsedScenario, ELAPSED_SCENARIOS } from "../utils/dev-task-elapsed.ts";
import { DevWalletResetTest } from "./DevWalletResetTest.tsx";
import { TaskElapsed } from "./TaskElapsed.tsx";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button.tsx";
import { getDevFeatureAccess } from "../utils/dev-features.ts";
import { previewReward, type RewardPreview } from "../utils/rewards.ts";
import { createTask } from "../utils/productivity.ts";
import { usePersonalization } from "../hooks/usePersonalization.ts";
import { savePersonalization, PRESETS, themeVariables } from "../utils/personalization.ts";
import { analysisScenario, ANALYSIS_SCENARIOS, type AnalysisScenario } from "../utils/dev-analysis.ts";
import { analyzeData, type AnalysisReport } from "../utils/data-analysis.ts";
import { DataAnalysisReport } from "./DataAnalysisReport.tsx";
import { TUTORIAL_PREFERENCE, type TutorialRequest } from "../utils/tutorial.ts";
import type { TaskRecord } from "../../shared/types.ts";
import { assertLocal } from "../utils/local-records.ts";
import { WorkspaceOverlay } from "./WorkspaceOverlay.tsx";
import { compactRewardDuration } from "./RewardSummary.tsx";
const initial: RewardPreview = { work: 60, credit: 20, originalExpectedEffort: 8, currentExpectedEffort: 2, completionEligible: true, accuracy: true, continuity: true, streak: 0, used: 0 };
export function DevFeatureTests({ onTutorial }: { onTutorial: (request: TutorialRequest) => void }) {
  const [guard, setGuard] = useState<(() => void) | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [open, setOpen] = useState(false);
  const [scenario, setScenario] = useState<AnalysisScenario>("Strong improvement");
  const [elapsed,setElapsed] = useState<ReturnType<typeof taskElapsedScenario>|null>(null);
  const [analysis, setAnalysis] = useState<AnalysisReport|null>(null);
  const [previewPreset, setPreviewPreset] = useState("JEQQI Default");
  const [input, setInput] = useState(initial);
  const [result, setResult] = useState<ReturnType<typeof previewReward> | null>(null);
  const [sandbox, setSandbox] = useState<TaskRecord | null>(null);
  const [sandboxResult, setSandboxResult] = useState<ReturnType<typeof previewReward> | null>(null);
  const personalization = usePersonalization();
  useEffect(() => {
    let mounted = true;
    void getDevFeatureAccess().then(access => { mounted && setGuard(() => access); }, failure => { mounted && setError(failure); });
    return () => { mounted = false; };
  }, []);
  if (error) throw error;
  const requireAccess = () => { assertLocal(guard !== null); guard(); };
  const tutorial = (index: number, target?: string) => { requireAccess(); setOpen(false); onTutorial({ id: Date.now(), index, target }); };
  const visible = (value: boolean) => { requireAccess(); savePersonalization({ ...personalization, schoolPanelVisible: value }); };
  const reset = () => { requireAccess(); setSandbox(null); setSandboxResult(null); };
  // TODO: human review of specification-provided Dev-only labels; additional labels remain Latin.
  return guard && <div className="dev-feature-tests">
    <button type="button" className="quick-adjust" onClick={() => { requireAccess(); setOpen(true); }}>Dev Feature Tests</button>
    {createPortal(<div className="dev-tutorial-task" hidden><strong>Current Display Effort = 2</strong><span>Reward Effort = 8</span></div>, document.body)}
    {open && createPortal(<WorkspaceOverlay title="Dev Feature Tests" onClose={() => setOpen(false)}>
      <DevCheckInTests requireAccess={requireAccess}/>
      <DevWalletResetTest requireAccess={requireAccess}/>
      <DevDailyPaletteTest requireAccess={requireAccess}/>
      <section><h3>Getting Started</h3><div className="dev-feature-actions">
        <button onClick={() => tutorial(0)}>Start Tutorial</button><button onClick={() => tutorial(5)}>Jump to Step 6</button>
        <button onClick={() => tutorial(5, ".task-browser")}>Simulate Step 6 with NO Active Task</button>
        <button onClick={() => tutorial(5, ".dev-tutorial-task")}>Simulate Step 6 WITH Active Task</button>
        <button onClick={() => { requireAccess(); localStorage.removeItem(TUTORIAL_PREFERENCE); }}>Reset Tutorial Completion</button>
      </div></section>
      <section><h3>Show School YouTube panel on main screen</h3><output>{String(personalization.schoolPanelVisible !== false)}</output><div className="dev-feature-actions"><button onClick={() => visible(true)}>Show panel</button><button onClick={() => visible(false)}>Hide panel</button></div></section>
      <section><h3>Theme Control Preview</h3><div className="dev-feature-actions">
        <Button onClick={() => {}} variant="info">Accent</Button><Button onClick={() => {}} variant="primary">Success</Button><Button onClick={() => {}} variant="warning">Warning</Button><Button onClick={() => {}} variant="danger">Danger</Button><Button onClick={() => {}} variant="neutral">Neutral</Button>
        <button aria-pressed="true">Selected</button><Button onClick={() => {}} disabled>Disabled</Button><button className="header-action">Link/action</button>
        <button className="task-create-preview" data-tone="accent">+ Add Task</button><Button onClick={() => {}} variant="primary">Start Session</Button><button className="check-in-fire" aria-label="Log Today">🔥</button>
      </div><div className="dev-theme-task-preview" style={themeVariables(PRESETS[previewPreset])}>
        <label>Theme preset<select value={previewPreset} onChange={event=>{requireAccess();setPreviewPreset(event.target.value);}}>{Object.keys(PRESETS).map(name=><option key={name}>{name}</option>)}</select></label>
        <h4>Task card preview</h4>{[false,true].map(active=><div className={`task-row ${active ? "task-active":""}`} key={String(active)}><div className="task-edit"><div className="task-row-heading"><strong className="task-title">Task card preview</strong><span className="task-schedule-badge" data-status="past-due">Past due</span><button className="task-complete" type="button">Complete</button><button type="button">Edit</button></div><div className="task-summary">School · Expected Effort: 8/10</div><div className="task-focus-summary">Focused: 18m / 30m estimated</div><span>{active ? "Selected / active":"Normal"}</span></div></div>)}
      </div></section>
      <section><h3>Elapsed</h3><div className="dev-feature-actions">{ELAPSED_SCENARIOS.map(name=><button key={name} onClick={()=>{requireAccess();setElapsed(taskElapsedScenario(name));}}>{name}</button>)}<button onClick={()=>{requireAccess();setElapsed(null);}}>Reset</button></div>{elapsed && <><span>Focused {elapsed.store.tasks[0].actualFocusMinutes}m / {elapsed.store.tasks[0].estimateMinutes}m estimated</span><TaskElapsed store={elapsed.store} task={elapsed.store.tasks[0]} now={elapsed.at} details/></>}</section>
      <section><h3>Analyze My Data Scenarios</h3><label>Scenario<select aria-label="Analysis scenario" value={scenario} onChange={event=>{requireAccess();setScenario(event.target.value as AnalysisScenario);}}>{ANALYSIS_SCENARIOS.map(name=><option key={name}>{name}</option>)}</select></label><div className="dev-feature-actions"><button type="button" onClick={()=>{requireAccess();const input=analysisScenario(scenario);setAnalysis(analyzeData(input.store,"7d",input.now));}}>Preview Analysis</button><button type="button" onClick={()=>{requireAccess();setAnalysis(null);}}>Reset Analysis Preview</button></div>{analysis && <DataAnalysisReport key={scenario} report={analysis}/>}</section>
      <section><h3>Preview Reward</h3><div className="dev-feature-fields">
        {([["originalExpectedEffort", "Original Expected Effort", 1, 10], ["currentExpectedEffort", "Current Expected Effort", 1, 10], ["work", "Eligible focused Work (min)", 0], ["credit", "Normal Break credit (min)", 0], ["streak", "Streak days", 0], ["used", "Daily bonus already used (min)", 0]] as const).map(([key, label, min, max]) => <label key={key}>{label}<input type="number" min={min} max={max} step={key === "work" || key === "credit" || key === "used" ? "any" : "1"} value={input[key]} onChange={event => setInput({ ...input, [key]: Number(event.target.value) })} /></label>)}
        {([["completionEligible", "Completion eligible"], ["accuracy", "Accuracy eligible"], ["continuity", "Continuity eligible"]] as const).map(([key, label]) => <label key={key}><input type="checkbox" checked={input[key]} onChange={event => setInput({ ...input, [key]: event.target.checked })} />{label}</label>)}
      </div><button onClick={() => { requireAccess(); setResult(previewReward(input)); }}>Preview Reward</button>
      {result && <dl className="dev-feature-breakdown">{([["credit", "Normal Break credit"], ["completion", "Completion Dividend"], ["accuracyBonus", "Accuracy Bonus"], ["continuityBonus", "Continuity Bonus"], ["effortBonus", "Expected Effort Bonus"], ["amplification", "Streak amplification"], ["calculated", "Uncapped total"], ["capReduction", "Daily-cap reduction"], ["granted", "Final special reward"]] as const).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{compactRewardDuration(result[key])}</dd></div>)}</dl>}
      </section>
      <section><h3>Expected Effort</h3><button onClick={() => { requireAccess(); setSandbox(createTask("Sandbox", "Work", 60, { expectedEffort: 8 })); setSandboxResult(null); }}>Create Effort Reward Sandbox Task</button>
      {sandbox && <div><p>Reward Effort = {sandbox.originalExpectedEffort} · Current Display Effort = {sandbox.expectedEffort}</p><label>Current Expected Effort<input type="number" min="1" max="10" step="1" value={sandbox.expectedEffort} onChange={event => { requireAccess(); const value = Number(event.target.value); assertLocal(Number.isInteger(value) && value >= 1 && value <= 10); setSandbox({ ...sandbox, expectedEffort: value as TaskRecord["expectedEffort"] }); }} /></label><button disabled={sandbox.status === "completed"} onClick={() => { requireAccess(); setSandboxResult(previewReward({ ...initial, originalExpectedEffort: sandbox.originalExpectedEffort!, currentExpectedEffort: sandbox.expectedEffort })); setSandbox({ ...sandbox, status: "completed" }); }}>Preview/complete in sandbox test mode</button>{sandboxResult && <output>Expected Effort Bonus: {compactRewardDuration(sandboxResult.effortBonus)}</output>}</div>}
      <button onClick={reset}>Delete/Reset Reward Sandbox</button></section>
    </WorkspaceOverlay>, document.body)}
  </div>;
}
