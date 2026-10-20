import type { ProductivityStore } from "./productivity.ts";
import { assertLocal } from "./local-records.ts";

export interface AwayReason { id: string; text: string; enabled: boolean }
// TODO: human review of the unchanged default reason text supplied in the specification.
export const awayDefaults = (): AwayReason[] => ["Food", "Bathroom", "Ibadah", "Gym", "School", "Interruption", "Needed to step away"]
  .map((text, index) => ({ id: `default:${index}`, text, enabled: true }));
export const validAwayText = (text: string) => text.trim().length > 0 && text.length <= 80 && !["Other", "Skip"].includes(text);

export function validateAwayReasons(value: unknown): asserts value is AwayReason[] {
  assertLocal(Array.isArray(value));
  value.forEach(reason => {
    assertLocal(reason !== null && typeof reason === "object");
    assertLocal(typeof reason.id === "string" && reason.id.length > 0 && typeof reason.text === "string" && validAwayText(reason.text) && typeof reason.enabled === "boolean");
  });
  assertLocal(new Set(value.map(reason => reason.id)).size === value.length);
  assertLocal(new Set(value.map(reason=>reason.text.trim().toLocaleLowerCase())).size===value.length);
}

export function awayReasons(store: Pick<ProductivityStore, "awayReasons">): AwayReason[] {
  const reasons = store.awayReasons ?? awayDefaults();
  validateAwayReasons(reasons);
  return reasons;
}
