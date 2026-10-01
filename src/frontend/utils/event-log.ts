import type { TimerEvent, TimerEventLog, TimerEventType } from "../../shared/types.ts";
import { getAuthUser } from "./auth.ts";
import { getDisplayName } from "./passphrase.ts";
import { getUserId } from "./user-id.ts";
import { readLocalRecords, writeLocalRecords } from "./local-records.ts";

export function logEvent(eventType: TimerEventType, metadata?: Record<string, unknown>): void {
  const records = readLocalRecords();
  writeLocalRecords({ ...records, timerEvents: [...records.timerEvents, {
    id: crypto.randomUUID(), eventType, timestamp: Date.now(), metadata,
  }] });
}

function getFlushUrl(): string {
  return getAuthUser() ? "/api/me/events" : "/api/events";
}

function buildPayload(events: TimerEvent[]): Record<string, unknown> {
  const base: Record<string, unknown> = { events, passphrase: null, displayName: getDisplayName() };
  if (!getAuthUser()) {
    base.userId = getUserId();
  }
  return base;
}

export async function sendNudge(targetDisplayName: string, passphrase: string): Promise<boolean> {
  const events = [{ eventType: "nudge" as TimerEventType, timestamp: Date.now(), metadata: { targetDisplayName } }];
  const payload = { ...buildPayload(events), passphrase };
  try {
    const response = await fetch(getFlushUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function fetchMyEvents(): Promise<TimerEventLog[]> {
  try {
    const authUser = getAuthUser();
    const url = authUser ? `/api/me/events` : `/api/state/${getUserId()}/events`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    return data.events ?? [];
  } catch {
    return [];
  }
}


