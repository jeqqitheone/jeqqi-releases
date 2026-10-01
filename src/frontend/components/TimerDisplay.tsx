/** @jsxImportSource react */
import type { TaskRecord, TimerState } from "../../shared/types.ts";
import { getSessionIntent } from "../utils/passphrase.ts";
import { ActionButtons } from "./ActionButtons.tsx";
import { Card } from "./Card.tsx";
import type { UseOnboardingReturn } from "../hooks/useOnboarding.ts";

interface TimerDisplayProps {
  state: TimerState;
  currentSessionTime: number;
  savedBreakMinutes: number;
  formatTime: (seconds: number) => string;
  formatMinutes: (minutes: number) => string;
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

export function TimerDisplay({
  state,
  currentSessionTime,
  savedBreakMinutes,
  formatTime,
  formatMinutes,
  onStartWork,
  onTakeBreak,
  onResumeWork,
  onPause,
  onResumePausedWork,
  onOffDuty,
  onResumeOffDuty,
  onAwayReasonSelect,
  onBreakActivitySelect,
  awayReasonOpen,
  breakActivityOpen,
  tasks,
  activeTaskId,
  onTaskChange,
  intentValue,
  onIntentChange,
  intentAutoFocus,
  onClearIntent,
  onSubmitWorkingIntent,
  onboarding,
}: TimerDisplayProps) {
  const stateClasses = {
    working: "bg-green-100 pulse-work",
    breaking: "bg-blue-100 pulse-break",
    paused: "bg-amber-100",
    off_duty: "bg-gray-100",
    idle: "bg-gray-100",
  };

  return (
    <Card className="px-4 pt-6 pb-4 sm:px-8 sm:pt-8">
      <div className="text-center">
        <div className={`inline-block p-6 rounded-lg mb-4 ${stateClasses[state.mode]}`}>
          <div className="font-mono text-5xl sm:text-6xl font-medium tabular-nums text-gray-800">
            {formatTime(currentSessionTime)}
          </div>
        </div>
        <div className="mb-1 text-xl font-semibold">
          {state.mode === "idle" && "Ready to start"}
          {state.mode === "working" && "Working"}
          {state.mode === "breaking" && "Breaking"}
          {state.mode === "paused" && "Away"}
          {state.mode === "off_duty" && "Off Duty"}
        </div>
        {state.mode !== "idle" && getSessionIntent() && (
          <div className="mb-4 flex items-center justify-center gap-1.5">
            <span className="text-sm text-gray-400 italic">{getSessionIntent()}</span>
            <button
              type="button"
              onClick={onClearIntent}
              className="text-gray-300 hover:text-gray-500 transition-colors"
              title="Clear intent"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
                <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z" />
              </svg>
            </button>
          </div>
        )}
        {(state.mode === "idle" || !getSessionIntent()) && <div className="mb-3" />}
      </div>

      {savedBreakMinutes !== 0 && (
        <div className="p-3 mb-4 bg-blue-50 rounded-lg">
          <span className="font-medium text-blue-700">
            Break balance: {formatMinutes(savedBreakMinutes)}
          </span>
        </div>
      )}

      <ActionButtons
        state={state}
        onStartWork={onStartWork}
        onTakeBreak={onTakeBreak}
        onResumeWork={onResumeWork}
        onPause={onPause}
        onResumePausedWork={onResumePausedWork}
        onOffDuty={onOffDuty}
        onResumeOffDuty={onResumeOffDuty}
        onAwayReasonSelect={onAwayReasonSelect}
        onBreakActivitySelect={onBreakActivitySelect}
        awayReasonOpen={awayReasonOpen}
        breakActivityOpen={breakActivityOpen}
        tasks={tasks}
        activeTaskId={activeTaskId}
        onTaskChange={onTaskChange}
        intentValue={intentValue}
        onIntentChange={onIntentChange}
        intentAutoFocus={intentAutoFocus}
        onClearIntent={onClearIntent}
        onSubmitWorkingIntent={onSubmitWorkingIntent}
        onboarding={onboarding}
      />
    </Card>
  );
}


