import type { TimerEvent, TimerEventLog, TimerEventType } from "../../shared/types.ts";
import { getAuthUser } from "./auth.ts";
import { getDisplayName } from "./passphrase.ts";
import { getUserId } from "./user-id.ts";

const eventQueue: TimerEvent[] = [];
let flushTimer: number | null = null;
const FLUSH_INTERVAL_MS = 3_000;

export function logEvent(eventType: TimerEventType, metadata?: Record<string, unknown>): void {
  eventQueue.push({
    eventType,
    timestamp: Date.now(),
    metadata,
  });
  scheduleFlush();
}

function scheduleFlush(): void {
  if (flushTimer !== null) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushEvents();
  }, FLUSH_INTERVAL_MS);
}

function drainQueue(): TimerEvent[] {
  return eventQueue.splice(0, eventQueue.length);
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

async function flushEvents(): Promise<void> {
  const events = drainQueue();
  if (events.length === 0) return;

  try {
    const response = await fetch(getFlushUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPayload(events)),
    });
    if (!response.ok) {
      eventQueue.unshift(...events);
      scheduleFlush();
    }
  } catch {
    eventQueue.unshift(...events);
    scheduleFlush();
  }
}

function flushEventsViaBeacon(): void {
  const events = drainQueue();
  if (events.length === 0) return;

  const blob = new Blob([JSON.stringify(buildPayload(events))], { type: "application/json" });
  const ok = navigator.sendBeacon(getFlushUrl(), blob);
  if (!ok) {
    eventQueue.unshift(...events);
  }
}

export function initEventFlushing(): void {
  window.addEventListener("beforeunload", () => {
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    flushEventsViaBeacon();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      if (flushTimer !== null) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      flushEventsViaBeacon();
    }
  });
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


