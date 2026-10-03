import type { TaskRecord, TimerState } from "../../shared/types.ts";
import { taskDeadlineTimestamp } from "../../shared/utils.ts";

function projectedFinish(task: TaskRecord, actual: number, state: TimerState, balance: number, now: number): number | null {
  if (task.estimateMinutes == null) return null;
  if (state.mode === "off_duty") return null;
  const projectionTime = state.mode === "tracking_paused" ? state.trackingPausedAt! : now;
  const remaining = Math.max(task.estimateMinutes - actual, 0);
  if (remaining === 0) return projectionTime;

  const futureBreak = remaining * state.breakFraction;
  const availableBreak = Math.max(0, balance + futureBreak);
  return projectionTime + (remaining + availableBreak) * 60000;
}

// TODO: human review of the canonical schedule labels supplied in the specification.
export function taskSchedule(task: TaskRecord, actual: number, state: TimerState, balance: number, now: number) {
  const projected = projectedFinish(task, actual, state, balance, now);
  const deadline = task.dueDate ? taskDeadlineTimestamp(task.dueDate, task.dueTime) : null;
  const margin = deadline === null || projected === null ? null : (deadline - projected) / 60000;
  const tone = deadline === null ? "neutral"
    : now > deadline ? "past-due"
    : projected === null ? "neutral"
    : projected > deadline ? "projected-late"
    : margin! <= 120 ? "tight" : "on-track";
  const label = deadline === null ? "No due date" : {
    "past-due": "Past due", "projected-late": "Projected late", tight: "Tight", "on-track": "On track", neutral: "Upcoming",
  }[tone];
  return { deadline, projected, margin, tone, label };
}

export type TaskSchedule = ReturnType<typeof taskSchedule>;
