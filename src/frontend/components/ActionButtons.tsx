/** @jsxImportSource react */
import { useState, useEffect } from "react";
import type { TaskRecord, TimerState } from "../../shared/types.ts";
import { Button } from "./Button.tsx";
import { getSessionIntent, getBreaksSinceIntent } from "../utils/passphrase.ts";
import { fetchNudges } from "../utils/history-api.ts";
import { shouldShowNudge } from "../utils/nudge-cooldown.ts";
import { computeStaleness } from "../utils/staleness.ts";
import type { StalenessParams } from "../utils/staleness.ts";
import { OnboardingTip } from "./OnboardingTip.tsx";
import type { UseOnboardingReturn } from "../hooks/useOnboarding.ts";

interface StalenessConfig {
  params: StalenessParams;
  showThresholdWorking: number;
  showThresholdBreaking: number;
  prominentThreshold: number;
}

const DEFAULT_CONFIG: StalenessConfig = {
  params: {},
  showThresholdWorking: 0.8,
  showThresholdBreaking: 0.3,
  prominentThreshold: 0.6,
};

function useStalenessConfig(): StalenessConfig {
  const [config, setConfig] = useState<StalenessConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((data: Record<string, string>) => {
        setConfig({
          params: {
            wBreaks: data.wBreaks ? Number(data.wBreaks) : undefined,
            wTime: data.wTime ? Number(data.wTime) : undefined,
            tauBreaks: data.tauBreaks ? Number(data.tauBreaks) : undefined,
            tauTime: data.tauTime ? Number(data.tauTime) : undefined,
          },
          showThresholdWorking: data.showThresholdWorking ? Number(data.showThresholdWorking) : DEFAULT_CONFIG.showThresholdWorking,
          showThresholdBreaking: data.showThresholdBreaking ? Number(data.showThresholdBreaking) : DEFAULT_CONFIG.showThresholdBreaking,
          prominentThreshold: data.prominentThreshold ? Number(data.prominentThreshold) : DEFAULT_CONFIG.prominentThreshold,
        });
      })
      .catch(() => {});
  }, []);

  return config;
}

interface ActionButtonsProps {
  state: TimerState;
  onStartWork: () => void;
  onTakeBreak: () => void;
  onResumeWork: () => void;
  onPause: () => void;
  onResumePausedWork: () => void;
  onOffDuty: () => void;
  onResumeOffDuty: () => void;
  onAwayReasonSelect?: (reason: string, reasonDetail?: string) => void;
  onBreakActivitySelect?: (activity: string, labelDetail?: string) => void;
  awayReasonOpen?: boolean;
  breakActivityOpen?: boolean;
  tasks: TaskRecord[];
  activeTaskId: string | null;
  onTaskChange: (taskId: string | null) => void;
  intentValue: string;
  onIntentChange: (value: string) => void;
  intentAutoFocus: boolean;
  onClearIntent: () => void;
  onSubmitWorkingIntent: () => void;
  onboarding: UseOnboardingReturn;
}

function ReasonPrompt({ title, options, onSelect }: { title: string; options: string[]; onSelect: (choice: string, detail?: string) => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState("");

  const handleChoice = (choice: string) => {
    if (choice === "Other") {
      setSelected("Other");
      setDetail("");
      return;
    }
    onSelect(choice);
    setSelected(null);
    setDetail("");
  };

  const submitCustom = () => {
    onSelect("Other", detail.trim());
    setSelected(null);
    setDetail("");
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-left text-xs text-gray-700">
      <div className="mb-2 font-medium text-gray-700">{title}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option} type="button" onClick={() => handleChoice(option)} className="rounded border border-gray-300 bg-white px-2 py-1 hover:border-gray-400 hover:bg-gray-100">
            {option}
          </button>
        ))}
      </div>
      {selected === "Other" && (
        <div className="mt-3 flex gap-2">
          <input value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Add detail" className="w-full rounded border border-gray-300 px-2 py-1 text-xs" />
          <button type="button" onClick={submitCustom} className="rounded bg-blue-500 px-2 py-1 text-white">Save</button>
        </div>
      )}
    </div>
  );
}

export function ActionButtons({
  state,
  onStartWork,
  onTakeBreak,
  onResumeWork,
  onPause,
  onResumePausedWork,
  onOffDuty,
  onResumeOffDuty,
  onAwayReasonSelect,
  onBreakActivitySelect,
  awayReasonOpen = false,
  breakActivityOpen = false,
  tasks,
  activeTaskId,
  onTaskChange,
  onClearIntent,
  onboarding,
}: ActionButtonsProps) {
  const [hintDismissed, setHintDismissed] = useState(false);
  const [dismissedAtStaleness, setDismissedAtStaleness] = useState<number | null>(null);
  const stalenessConfig = useStalenessConfig();

  // Fetch intent suggestions when idle
  useEffect(() => {
    if (state.mode === "idle" && shouldShowNudge("tod_suggestion", 24 * 60 * 60 * 1000)) {
      fetchNudges("", new Date().getHours());
    }
  }, [state.mode]);

  return (
    <div className="space-y-3">
      {state.mode === "idle" && (
        <>
          <label className="block text-sm text-gray-600">Working on:
            <select value={activeTaskId ?? ""} onChange={(event) => onTaskChange(event.target.value || null)} className="w-full rounded-lg text-sm border border-gray-300 px-3 py-2 mt-1">
              <option value="">No task</option>
              {tasks.filter((task) => task.status === "open").map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
            </select>
          </label>
          {!onboarding.has("started_timer") && (
            <p className="text-sm text-gray-500 italic text-center">
              Start your first work session. You'll earn break time as you go.
            </p>
          )}
          <Button
            type="button"
            onClick={onStartWork}
            className="w-full"
            variant="primary"
            size="lg"
          >
            Start Working
          </Button>
        </>
      )}

      {state.mode === "working" && (
        <div className="space-y-2">
          <label className="block text-sm text-gray-600">Working on:
            <select value={activeTaskId ?? ""} onChange={(event) => onTaskChange(event.target.value || null)} className="w-full rounded-lg text-sm border border-gray-300 px-3 py-2 mt-1">
              <option value="">No task</option>
              {tasks.filter((task) => task.status === "open").map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
            </select>
          </label>
          <StalenessHint
            dismissed={hintDismissed}
            dismissedAtStaleness={dismissedAtStaleness}
            onDismiss={(staleness) => { setHintDismissed(true); setDismissedAtStaleness(staleness); }}
            onClear={() => { onClearIntent(); setHintDismissed(true); setDismissedAtStaleness(null); }}
            sessionStartedAt={state.sessionStartedAt}
            mode="working"
            config={stalenessConfig}
          />
          <Button
            type="button"
            onClick={onTakeBreak}
            className="w-full"
            variant="primary"
            size="lg"
          >
            Take Break
          </Button>
          {onboarding.isTipVisible("started_timer") && (
  <OnboardingTip onDismiss={() => onboarding.dismissTip("started_timer")}>
    <p>
      <strong>Away</strong> pauses your session for non-work interruptions —
      your saved break balance is preserved.
    </p>
  </OnboardingTip>
)}

<div className="flex space-x-2">
  <Button
    type="button"
    onClick={onPause}
    className="flex-1"
    variant="warning"
    size="sm"
    title="Away — your saved break balance is preserved"
  >
    Away
  </Button>
  <Button type="button" onClick={onOffDuty} className="flex-1" variant="secondary" size="sm" title="Stop the active work period">Off Duty</Button>
</div>
        </div>
      )}

      {state.mode === "breaking" && (
        <>
          <StalenessHint
            dismissed={hintDismissed}
            dismissedAtStaleness={dismissedAtStaleness}
            onDismiss={(staleness) => { setHintDismissed(true); setDismissedAtStaleness(staleness); }}
            onClear={() => { onClearIntent(); setHintDismissed(true); setDismissedAtStaleness(null); }}
            sessionStartedAt={state.sessionStartedAt}
            mode="breaking"
            config={stalenessConfig}
          />
          <Button
            type="button"
            onClick={onResumeWork}
            className="w-full"
            variant="primary"
            size="lg"
          >
            Resume Work
          </Button>
          {onBreakActivitySelect && breakActivityOpen && (
            <ReasonPrompt title="Break activity" options={["Leisure", "Food", "Gym", "Other", "Skip"]} onSelect={onBreakActivitySelect} />
          )}
        </>
      )}

      {state.mode === "paused" && (
        <div className="space-y-2">
          <div className="text-center text-sm text-gray-500">Away</div>
          <Button type="button" onClick={onResumePausedWork} className="w-full" variant="primary" size="lg">Resume Work</Button>
          {onAwayReasonSelect && awayReasonOpen && (
            <ReasonPrompt title="Away reason" options={["Food", "Bathroom", "Ibadah", "Gym", "School", "Interruption", "Needed to step away", "Other", "Skip"]} onSelect={onAwayReasonSelect} />
          )}
        </div>
      )}

      {state.mode === "off_duty" && (
        <div className="space-y-2">
          <Button type="button" onClick={onResumeOffDuty} className="w-full" variant="primary" size="lg">Start Working</Button>
        </div>
      )}
    </div>
  );
}

function StalenessHint({
  dismissed,
  dismissedAtStaleness,
  onDismiss,
  onClear,
  sessionStartedAt,
  mode,
  config,
}: {
  dismissed: boolean;
  dismissedAtStaleness: number | null;
  onDismiss: (staleness: number) => void;
  onClear: () => void;
  sessionStartedAt: number | null;
  mode: string;
  config: StalenessConfig;
}) {
  const intent = getSessionIntent();
  const breaks = getBreaksSinceIntent();
  const sessionMinutes = sessionStartedAt
    ? (Date.now() - sessionStartedAt) / 60000
    : 0;
  const staleness = computeStaleness(breaks, sessionMinutes, config.params);

  console.log("[StalenessHint]", { mode, intent, breaks, sessionMinutes: sessionMinutes.toFixed(1), staleness: staleness.toFixed(3), dismissed, dismissedAtStaleness });

  if (!intent) return null;

  // Thresholds per mode
  const showThreshold = mode === "working" ? config.showThresholdWorking : config.showThresholdBreaking;

  if (staleness < showThreshold) return null;

  // Re-show if staleness has crossed into a higher threshold band since dismiss
  const thresholds = [config.showThresholdBreaking, config.prominentThreshold, config.showThresholdWorking].sort((a, b) => a - b);
  const currentBand = thresholds.filter((t) => staleness >= t).length;
  const dismissedBand = dismissedAtStaleness !== null
    ? thresholds.filter((t) => dismissedAtStaleness >= t).length
    : 0;

  if (dismissed && currentBand <= dismissedBand) return null;

  // During work mode, always subtle
  const isProminent = mode === "breaking" && staleness >= config.prominentThreshold;

  return (
    <div
      className={`p-3 rounded-lg ${
        isProminent ? "bg-yellow-100 border border-yellow-300" : "bg-gray-50 border border-gray-200"
      }`}
    >
      <p className={`mb-2 ${isProminent ? "text-sm text-gray-800" : "text-xs text-gray-500"}`}>
        Still working on{" "}
        <span className={isProminent ? "font-medium" : ""}>"{intent}"</span>?
      </p>
      <div className="flex space-x-2">
        <button
          type="button"
          onClick={() => onDismiss(staleness)}
          className={`px-2 py-1 rounded ${
            isProminent
              ? "text-xs text-gray-600 hover:bg-yellow-200"
              : "text-xs text-gray-400 hover:bg-gray-100"
          }`}
        >
          Dismiss
        </button>
        <button
          type="button"
          onClick={onClear}
          className={`px-2 py-1 rounded ${
            isProminent
              ? "text-xs text-yellow-700 hover:bg-yellow-200 font-medium"
              : "text-xs text-gray-500 hover:bg-gray-100"
          }`}
        >
          Clear
        </button>
      </div>
    </div>
  );
}


