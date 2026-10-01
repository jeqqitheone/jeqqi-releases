import type { ProductivityEvent } from "../src/shared/types.ts";
import { MINUTE, T0, productivity, timer } from "./fixtures.ts";

const event = (id: string, type: ProductivityEvent["type"], minutes: number,
  metadata?: ProductivityEvent["metadata"]): ProductivityEvent =>
  ({ id, type, timestamp: new Date(T0 + minutes * MINUTE).toISOString(), ...(metadata ? { metadata } : {}) });

export function legacyHistory() {
  // The pre-Behavior writer emitted Focus boundaries without metadata, including the stop on Reset Session.
  const archived = [event("archive-start", "focus_started", -120), event("archive-stop", "focus_stopped", -110)];
  const timelineEvents = [
    event("old-start", "focus_started", -90), event("old-stop", "focus_stopped", -60),
    event("old-break", "break_started", -60, { balanceAtStart: 10, ratio: 3 }),
    event("old-break-end", "break_ended", -20, { balanceAtEnd: -30 }),
    event("old-resume", "focus_started", -20), event("old-away-stop", "focus_stopped", -15),
    event("old-away", "away_started", -15, { reason: "Interruption" }),
    event("old-return", "resume_started", -10), event("old-return-focus", "focus_started", -10),
    event("old-off-stop", "focus_stopped", -5), event("old-off", "off_duty_started", -5, { balanceAtEnd: -80 / 3 }),
  ];
  const segments = [[-120, -110], [-90, -60], [-20, -15], [-10, -5]].map(([from, to]) =>
    ({ taskId: "task-1", startedAt: new Date(T0 + from * MINUTE).toISOString(), endedAt: new Date(T0 + to * MINUTE).toISOString() }));
  const store = productivity({ timelineEvents, segments, sessionHistory: [{
    id: "old-session", intent: null, startedAt: archived[0].timestamp, endedAt: archived[1].timestamp,
    workTime: 10, breakTime: 0, events: archived, focusSegments: segments.slice(0, 1),
  }] });
  store.tasks[0].actualFocusMinutes = 57;
  const state = timer({ mode: "off_duty", savedBreakMinutes: -80 / 3, totalWorkTime: 40,
    totalBreakTime: 40, sessionStartedAt: T0 - 90 * MINUTE });
  return { store, state };
}
