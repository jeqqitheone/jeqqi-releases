/** @jsxImportSource react */
import { useLayoutEffect, useRef, useState } from "react";
import { popoverPosition } from "../utils/popover-position.ts";
import "./away-reason.css";
import type { TaskRecord, TimerState } from "../../shared/types.ts";
import { Button } from "./Button.tsx";
import { OnboardingTip } from "./OnboardingTip.tsx";
import type { UseOnboardingReturn } from "../hooks/useOnboarding.ts";

interface ActionButtonsProps {
  state: TimerState;
  breakAvailable?: boolean;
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

export function AwayReasonChooser({ onSelect }: { onSelect: (reason: string, detail?: string) => void }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const panel = popover.current, control = anchor.current;
    if (!panel || !control) return;
    const pane = control.closest<HTMLElement>(".working-column")!;
    const position = () => {
      if (!panel.matches(":popover-open")) return;
      const r = pane.getBoundingClientRect();
      const left = Math.max(8, r.left + 8), top = Math.max(8, r.top + 8);
      const bounds = { x: left, y: top, width: Math.min(innerWidth - 8, r.right - 8) - left, height: Math.min(innerHeight - 8, r.bottom - 8) - top };
      panel.style.maxWidth = `${bounds.width}px`;
      const p = popoverPosition(control.getBoundingClientRect(), panel.getBoundingClientRect(), bounds);
      panel.style.left = `${p.left}px`; panel.style.top = `${p.top}px`;
    };
    const toggle = () => {
      const visible = panel.matches(":popover-open");
      setOpen(visible);
      if (!visible && (document.activeElement === document.body || panel.contains(document.activeElement))) control.focus({ preventScroll: true });
    };
    panel.addEventListener("toggle", toggle);
    panel.showPopover(); position(); panel.querySelector<HTMLButtonElement>("button")!.focus({ preventScroll: true });
    const observer = new ResizeObserver(position); observer.observe(panel); observer.observe(pane);
    window.addEventListener("resize", position); window.addEventListener("scroll", position, true);
    return () => { observer.disconnect(); panel.removeEventListener("toggle", toggle); window.removeEventListener("resize", position); window.removeEventListener("scroll", position, true); };
  }, []);
  return <>
    <button ref={anchor} type="button" className="away-reason-anchor text-center text-sm text-gray-500" aria-haspopup="dialog" aria-expanded={open} onClick={() => { popover.current!.showPopover(); popover.current!.querySelector<HTMLButtonElement>("button")!.focus({ preventScroll: true }); }}>Away</button>
    <div ref={popover} {...{ popover: "auto" }} role="dialog" aria-label="Away reason" className="away-reason-popover" data-transient-ui>
      <ReasonPrompt title="Away reason" options={["Food", "Bathroom", "Ibadah", "Gym", "School", "Interruption", "Needed to step away", "Other", "Skip"]} onSelect={(reason, detail) => {
        popover.current?.hidePopover();
        anchor.current?.parentElement!.querySelector<HTMLButtonElement>(":scope > button:not(.away-reason-anchor)")!.focus({ preventScroll: true });
        onSelect(reason, detail);
      }} />
    </div>
  </>;
}

export function ActionButtons({
  state,
  breakAvailable = true,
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
  awayReasonOpen = false,
  breakActivityOpen = false,
  tasks,
  activeTaskId,
  onTaskChange,
  onboarding,
}: ActionButtonsProps) {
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
            Start Session
          </Button>
        </>
      )}

      {state.mode === "working" && (
        <div className="working-controls space-y-2">
          <label className="block text-sm text-gray-600">Working on:
            <select value={activeTaskId ?? ""} onChange={(event) => onTaskChange(event.target.value || null)} className="w-full rounded-lg text-sm border border-gray-300 px-3 py-2 mt-1">
              <option value="">No task</option>
              {tasks.filter((task) => task.status === "open").map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
            </select>
          </label>
          <Button
            type="button"
            onClick={onTakeBreak}
            disabled={!breakAvailable}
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

        </div>
      )}

      {state.mode === "breaking" && (
        <>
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
          {onAwayReasonSelect && awayReasonOpen ? <AwayReasonChooser onSelect={onAwayReasonSelect} /> : <div className="text-center text-sm text-gray-500">Away</div>}
          <Button type="button" onClick={onResumePausedWork} className="w-full" variant="primary" size="lg">Resume Work</Button>
        </div>
      )}

      {/* TODO: human review of the exact session lifecycle labels from the specification. */}
      {state.mode === "tracking_paused" && <div className="paused-resume-controls">
        <Button type="button" onClick={onResumePausedWork} variant="primary" size="sm">Resume Work</Button>
        <Button type="button" onClick={onTakeBreak}
            disabled={!breakAvailable} variant="secondary" size="sm">Take Break</Button>
      </div>}
      {!["idle", "off_duty"].includes(state.mode) && <div className="session-controls">
        {state.mode !== "paused" && <Button type="button" onClick={onPause} variant="warning" size="sm" title="Away — your saved break balance is preserved">Away</Button>}
        <Button type="button" onClick={onPauseTracking!} disabled={state.mode === "tracking_paused"} variant="secondary" size="sm">Pause Tracking</Button>
        <Button type="button" onClick={onOffDuty} variant="secondary" size="sm">End Session</Button>
      </div>}
      {state.mode === "off_duty" && (
        <div className="space-y-2">
          <Button type="button" onClick={onResumeOffDuty} className="w-full" variant="primary" size="lg">Start Session</Button>
        </div>
      )}
    </div>
  );
}

