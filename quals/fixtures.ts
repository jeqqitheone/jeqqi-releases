import type { TimerState } from "../src/shared/types.ts";
import { DEFAULT_STORE, type ProductivityStore } from "../src/frontend/utils/productivity.ts";

export const T0 = Date.parse("2026-10-01T14:00:00.000Z");
export const MINUTE = 60000;
export const TASK_ID = "task-1";

export function timer(overrides: Partial<TimerState> = {}): TimerState {
  return {
    mode: "idle",
    workStartTime: null,
    breakStartTime: null,
    savedBreakMinutes: 0,
    breakGraceEndsAt: null,
    breakGraceUsed: false,
    breakFraction: 1 / 3,
    totalWorkTime: 0,
    totalBreakTime: 0,
    sessionStartedAt: null,
    ...overrides,
  };
}

export function productivity(overrides: Partial<ProductivityStore> = {}): ProductivityStore {
  return {
    ...structuredClone(DEFAULT_STORE),
    activeTaskId: TASK_ID,
    tasks: [{
      id: TASK_ID,
      title: "Opus",
      category: "Work",
      legacyCategory: null,
      estimateMinutes: 60,
      actualFocusMinutes: 7,
      status: "open",
      createdAt: new Date(T0).toISOString(),
      completedAt: null,
      dueDate: null,
      dueTime: null,
      expectedEffort: 5,
      originalExpectedEffort: null,
      subtasks: [],
    }],
    ...overrides,
  };
}
