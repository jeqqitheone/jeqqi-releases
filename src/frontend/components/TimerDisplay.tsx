import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import type { CSSProperties, ReactNode } from "react";
import type { TaskRecord, TimerState } from "../../shared/types.ts";
import { ActionButtons } from "./ActionButtons.tsx";
import { InfoHelp } from "./WalletResetHelp.tsx";
import { Card } from "./Card.tsx";
import type { UseOnboardingReturn } from "../hooks/useOnboarding.ts";

interface TimerDisplayProps {
  state: TimerState;
  focus?: boolean;
  focusWallet?: boolean;
  focusReset?: boolean;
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
  focus=false,
  focusWallet=true,
  focusReset=false,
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
    <Card disabled={state.scheduledPause!==undefined} className={`timer-card px-4 pt-6 pb-4 sm:px-8 sm:pt-8 ${focus?"focus-timer":""} ${focus&&!focusWallet?"focus-wallet-hidden":""} ${focus&&focusReset?"focus-wallet-tools":""}`} layoutId={layoutEditingBuild ? "timer-display-timer-card-84a5eb" : undefined}>
      <div className="timer-readout text-center" data-layout-id={layoutEditingBuild ? "timer-display-timer-readout-7cfc80" : undefined}>
        <div className={`timer-face inline-block p-6 rounded-lg mb-4 ${stateClasses[state.mode]}`} data-layout-id={layoutEditingBuild ? "timer-display-div-93b65c" : undefined}>
          <div className="timer-value font-mono text-5xl sm:text-6xl font-medium tabular-nums text-gray-800" style={{ "--timer-length": timerText.length } as CSSProperties} data-layout-id={layoutEditingBuild ? "timer-display-timer-value-6b5362" : undefined}>
            {timerText}
          </div>
          <div className="timer-mode mb-1 text-xl font-semibold" data-layout-id={layoutEditingBuild ? "timer-display-timer-mode-29f417" : undefined}>
            {state.mode === "idle" && "Ready to start"}
            {state.mode === "working" && "Working"}
            {state.mode === "breaking" && "Breaking"}
            {state.mode === "paused" && "Away"}
            {state.mode === "tracking_paused" && "Paused"}
            {state.mode === "off_duty" && "Off Duty"}
          </div>
        </div>
      </div>

        <div className="break-wallet p-3 mb-4 bg-blue-50 rounded-lg" data-state={walletState} data-layout-id={layoutEditingBuild ? "timer-display-break-wallet-0d5ad3" : undefined}>
          {/* TODO: human review of the English Break Wallet label. */}
          <h2 className="wallet-heading" data-layout-id={layoutEditingBuild ? "timer-display-wallet-heading-ab521c" : undefined}>Break Wallet <InfoHelp label="Break Debt" text="Work pays this back before adding spendable break."  layoutId={layoutEditingBuild ? "timer-display-info-help-76a245" : undefined}/></h2>
          <div className="wallet-value" data-layout-id={layoutEditingBuild ? "timer-display-wallet-value-8ad8a7" : undefined}>{formatMinutes(savedBreakMinutes)}</div>
          {/* TODO: human review of the English available/debt status labels. */}
          <div className="wallet-state" data-layout-id={layoutEditingBuild ? "timer-display-wallet-state-ca8681" : undefined}>{walletState}</div>
          {walletControls}
        </div>

      <div className="timer-actions" data-layout-id={layoutEditingBuild ? "timer-display-timer-actions-d98ce6" : undefined}>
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


