/** @jsxImportSource react */
import type { CSSProperties, ReactNode } from "react";
import type { TaskRecord, TimerState } from "../../shared/types.ts";
import { ActionButtons } from "./ActionButtons.tsx";
import { InfoHelp } from "./WalletResetHelp.tsx";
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
  onPauseTracking?: () => void;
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
  onboarding: UseOnboardingReturn;
  walletControls?: ReactNode;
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
  onPauseTracking,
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
  onboarding,
  walletControls,
}: TimerDisplayProps) {
  const stateClasses = {
    working: "bg-green-100 pulse-work",
    breaking: "bg-blue-100 pulse-break",
    paused: "bg-amber-100",
    tracking_paused: "bg-gray-100",
    off_duty: "bg-gray-100",
    idle: "bg-gray-100",
  };

  const timerText = formatTime(currentSessionTime);
  const walletState = savedBreakMinutes < 0 ? "debt" : "available";

  return (
    <Card className="timer-card px-4 pt-6 pb-4 sm:px-8 sm:pt-8">
      <div className="timer-readout text-center">
        <div className={`timer-face inline-block p-6 rounded-lg mb-4 ${stateClasses[state.mode]}`}>
          <div className="timer-value font-mono text-5xl sm:text-6xl font-medium tabular-nums text-gray-800" style={{ "--timer-length": timerText.length } as CSSProperties}>
            {timerText}
          </div>
          <div className="timer-mode mb-1 text-xl font-semibold">
            {state.mode === "idle" && "Ready to start"}
            {state.mode === "working" && "Working"}
            {state.mode === "breaking" && "Breaking"}
            {state.mode === "paused" && "Away"}
            {state.mode === "tracking_paused" && "Paused"}
            {state.mode === "off_duty" && "Off Duty"}
          </div>
        </div>
      </div>

        <div className="break-wallet p-3 mb-4 bg-blue-50 rounded-lg" data-state={walletState}>
          {/* TODO: human review of the English Break Wallet label. */}
          <h2 className="wallet-heading">Break Wallet <InfoHelp label="Break Debt" text="You used more break time than you had earned. Work pays this back before adding spendable break." /></h2>
          <div className="wallet-value">{formatMinutes(savedBreakMinutes)}</div>
          {/* TODO: human review of the English available/debt status labels. */}
          <div className="wallet-state">{walletState}</div>
          {walletControls}
        </div>

      <div className="timer-actions">
      <ActionButtons
        state={state}
        onStartWork={onStartWork}
        onTakeBreak={onTakeBreak}
        onResumeWork={onResumeWork}
        onPause={onPause}
        onPauseTracking={onPauseTracking}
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
        onboarding={onboarding}
      />
      </div>
    </Card>
  );
}


