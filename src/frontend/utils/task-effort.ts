import type { ExpectedEffort } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";

// Expected Effort describes anticipated demand; estimates alone represent duration.
export const EFFORT_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const LABELS = ["Trivial — almost no effort", "Very easy", "Easy", "Light-moderate", "Moderate", "Moderately demanding", "Hard", "Very demanding", "Extremely demanding", "Maximum effort"] as const;
const LEGACY: Record<string, ExpectedEffort> = { Low: 3, Medium: 5, High: 8 };

export function validateEffort(value: unknown): asserts value is ExpectedEffort {
  assertLocal(typeof value === "number" && EFFORT_VALUES.includes(value as ExpectedEffort));
}
export function readEffort(task: { expectedEffort?: unknown; priority?: unknown }): ExpectedEffort {
  assertLocal(task.priority === undefined || typeof task.priority === "string" && Object.hasOwn(LEGACY, task.priority));
  const value = task.expectedEffort === undefined ? LEGACY[task.priority as string] ?? 5 : task.expectedEffort;
  validateEffort(value);
  return value;
}
export function effortLabel(value: ExpectedEffort): string {
  validateEffort(value);
  return LABELS[value - 1];
}
export function migrateTaskEffort<T extends { tasks: object[] }>(store: T): T {
  return { ...store, tasks: store.tasks.map(task => {
    const { priority, ...rest } = task as { priority?: unknown; expectedEffort?: unknown };
    const original = (rest as { originalExpectedEffort?: unknown }).originalExpectedEffort ?? null;
    original !== null && validateEffort(original);
    return { ...rest, expectedEffort: readEffort(task), originalExpectedEffort: original };
  }) };
}
