import { accountingStorage } from "./accounting-storage.ts";
import type { ProductivityEvent, SessionRecord, TimerEvent } from "../../shared/types.ts";

export const STORAGE_KEY = "thirdtimer_productivity_v1";

export interface LocalTimerEvent extends TimerEvent {
  id?: string | number;
}

export interface LocalRecords {
  timerEvents: LocalTimerEvent[];
  sessionHistory: SessionRecord[];
}

export function assertLocal(condition: unknown): asserts condition {
  // TODO: human review of diagnostic copy.
  if (!condition) throw new Error("Invalid local data.");
}

export function validateProductivityEvent(value: unknown): asserts value is ProductivityEvent {
  assertLocal(value !== null && typeof value === "object" && !Array.isArray(value));
  const event = value as ProductivityEvent;
  assertLocal(typeof event.id === "string" && typeof event.type === "string" &&
    typeof event.timestamp === "string" && Number.isFinite(Date.parse(event.timestamp)));
  const calendar = event.timestamp.match(/^(\d{4}-\d{2}-\d{2})(?:T|$)/)?.[1];
  assertLocal(calendar === undefined || new Date(`${calendar}T00:00:00Z`).toISOString().slice(0, 10) === calendar);
  assertLocal(event.metadata === undefined || event.metadata !== null &&
    typeof event.metadata === "object" && !Array.isArray(event.metadata));
  const metadata = event.metadata ?? {};
  const finite = (value: unknown) => typeof value === "number" && Number.isFinite(value);
  assertLocal(["balanceMinutes", "balanceAtStart", "balanceAtEnd", "breakZeroAt", "breakGraceEndsAt"].every(key =>
    metadata[key] === undefined || finite(metadata[key])));
  assertLocal((metadata.breakZeroAt === undefined) === (metadata.breakGraceEndsAt === undefined));
  assertLocal(metadata.ratio === undefined || metadata.ratio === null || finite(metadata.ratio) && (metadata.ratio as number) > 0);
  assertLocal(metadata.breakFraction === undefined || finite(metadata.breakFraction) && (metadata.breakFraction as number) > 0);
  assertLocal(metadata.behaviorVersion !== 1 || !["focus_started", "focus_stopped"].includes(event.type) ||
    finite(metadata.balanceMinutes));
}

export function readProductivityData(): Record<string, unknown> {
  const data: unknown = JSON.parse(accountingStorage().getItem(STORAGE_KEY) ?? "{}");
  assertLocal(data && typeof data === "object" && !Array.isArray(data));
  return data as Record<string, unknown>;
}

export function readLocalRecords(data = readProductivityData()): LocalRecords {
  const timerEvents = data.timerEvents ?? [];
  const sessionHistory = data.sessionHistory ?? [];
  assertLocal(Array.isArray(timerEvents) && timerEvents.every(event =>
    event && typeof event.eventType === "string" && Number.isFinite(event.timestamp)));
  assertLocal(Array.isArray(sessionHistory) && sessionHistory.every(session =>
    session && (typeof session.id === "string" || typeof session.id === "number") &&
    Number.isFinite(session.workTime) && Number.isFinite(session.breakTime) &&
    Number.isFinite(Date.parse(session.startedAt)) && Number.isFinite(Date.parse(session.endedAt))));
  return { timerEvents: [...timerEvents].sort((a, b) => a.timestamp - b.timestamp), sessionHistory };
}

export function writeLocalRecords(records: LocalRecords): void {
  const data = readProductivityData();
  readLocalRecords(data);
  readLocalRecords(records as unknown as Record<string, unknown>);
  accountingStorage().setItem(STORAGE_KEY, JSON.stringify({ ...data, ...records }));
}

export function mergeLocalRecords(incoming: Record<string, unknown>, persisted: Record<string, unknown>): Partial<LocalRecords> {
  const left = readLocalRecords(incoming);
  const right = readLocalRecords(persisted);
  // Persisted records win over stale React snapshots; imports can add records.
  const keyed = (events: LocalTimerEvent[]) => {
    const counts = new Map<string, number>();
    return events.map(event => {
      const signature = JSON.stringify(event);
      const count = counts.get(signature) ?? 0;
      counts.set(signature, count + 1);
      return [event.id ?? `${signature}:${count}`, event] as const;
    });
  };
  const timerEvents = [...new Map([...keyed(left.timerEvents), ...keyed(right.timerEvents)]).values()]
    .sort((a, b) => a.timestamp - b.timestamp);
  const sessionHistory = [...new Map([...left.sessionHistory, ...right.sessionHistory].map(session => [session.id, session])).values()];
  return {
    ...("timerEvents" in incoming || "timerEvents" in persisted ? { timerEvents } : {}),
    ...("sessionHistory" in incoming || "sessionHistory" in persisted ? { sessionHistory } : {}),
  };
}
