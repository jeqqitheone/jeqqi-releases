import type { GlobalAggregate, InsightsResponse, IntentEvent, IntentSummary, PeriodSummary, SessionPage } from "../../shared/types.ts";
import { getAuthUser } from "./auth.ts";
import { getOwnerToken } from "./passphrase.ts";
import { getUserId } from "./user-id.ts";

export async function archiveSession(opts: {
  intent: string | null;
  workTime: number;
  breakTime: number;
  breakFraction: number;
  sessionStartedAt: number | null;
}): Promise<boolean> {
  if (opts.workTime <= 0) return false;

  const ownerToken = getOwnerToken();
  const now = new Date().toISOString();
  const startedAt = opts.sessionStartedAt
    ? new Date(opts.sessionStartedAt).toISOString()
    : now;

  const payload = {
    ownerToken,
    intent: opts.intent,
    workTime: opts.workTime,
    breakTime: opts.breakTime,
    startedAt,
    endedAt: now,
    breakFraction: opts.breakFraction,
  };

  try {
    const response = await fetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const body = await response.text();
      console.error("archiveSession failed:", response.status, body);
      return false;
    }
    return true;
  } catch (error) {
    console.error("archiveSession network error:", error);
    return false;
  }
}

export interface NudgeData {
  streak: number;
  suggestedIntent: string | null;
  avgWorkMinutes: number | null;
}

export async function fetchNudges(intent: string, hour: number): Promise<NudgeData> {
  const empty: NudgeData = { streak: 0, suggestedIntent: null, avgWorkMinutes: null };
  try {
    const ownerToken = getOwnerToken();
    const params = new URLSearchParams({ ownerToken, hour: String(hour) });
    if (intent) params.set("intent", intent);
    const response = await fetch(`/api/nudges?${params}`);
    if (!response.ok) return empty;
    return await response.json();
  } catch {
    return empty;
  }
}

export async function fetchIntentSuggestions(): Promise<string[]> {
  try {
    const ownerToken = getOwnerToken();
    const response = await fetch(`/api/intents?ownerToken=${encodeURIComponent(ownerToken)}`);
    if (!response.ok) return [];
    const data = await response.json();
    return data.intents ?? [];
  } catch {
    return [];
  }
}

export async function fetchHistoryByIntent(): Promise<IntentSummary[]> {
  try {
    const ownerToken = getOwnerToken();
    const response = await fetch(`/api/history/by-intent?ownerToken=${encodeURIComponent(ownerToken)}`);
    if (!response.ok) return [];
    const json = await response.json();
    return json.data ?? [];
  } catch {
    return [];
  }
}

export async function fetchSessionTimeline(limit = 20, cursor?: string): Promise<SessionPage> {
  try {
    const ownerToken = getOwnerToken();
    let url = `/api/history/timeline?ownerToken=${encodeURIComponent(ownerToken)}&limit=${limit}`;
    if (cursor) url += `&cursor=${encodeURIComponent(cursor)}`;
    const response = await fetch(url);
    if (!response.ok) return { sessions: [], nextCursor: null };
    return await response.json();
  } catch {
    return { sessions: [], nextCursor: null };
  }
}

export async function fetchGlobalAggregate(): Promise<GlobalAggregate> {
  const empty: GlobalAggregate = { totalSessions: 0, totalWorkTime: 0, totalBreakTime: 0, avgSessionLength: 0, distinctIntents: 0, firstSessionDate: null };
  try {
    const ownerToken = getOwnerToken();
    const response = await fetch(`/api/history/aggregate?ownerToken=${encodeURIComponent(ownerToken)}`);
    if (!response.ok) return empty;
    const json = await response.json();
    return json.data ?? empty;
  } catch {
    return empty;
  }
}

export async function sendBeeminderDatapoint(opts: {
  token: string;
  goalSlug: string;
  value: number;
  comment?: string;
  timestamp?: number;
  requestid?: string;
}): Promise<boolean> {
  try {
    const response = await fetch("/api/integrations/beeminder/datapoint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts),
    });
    if (!response.ok) {
      const body = await response.text();
      console.error("sendBeeminderDatapoint failed:", response.status, body);
      return false;
    }
    return true;
  } catch (error) {
    console.error("sendBeeminderDatapoint network error:", error);
    return false;
  }
}

export async function sendTogglTimeEntry(opts: {
  token: string;
  workspaceId: string;
  description: string;
  start: string;
  duration: number;
}): Promise<boolean> {
  try {
    const response = await fetch("/api/integrations/toggl/time-entry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts),
    });
    if (!response.ok) {
      const body = await response.text();
      console.error("sendTogglTimeEntry failed:", response.status, body);
      return false;
    }
    return true;
  } catch (error) {
    console.error("sendTogglTimeEntry network error:", error);
    return false;
  }
}

export async function fetchInsights(): Promise<InsightsResponse> {
  const ownerToken = getOwnerToken();
  const response = await fetch(`/api/history/insights?ownerToken=${encodeURIComponent(ownerToken)}`);
  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error(json.error ?? "Failed to fetch insights");
  }
  const json = await response.json();
  return json.data;
}

export async function fetchLatestInsights(): Promise<{ data: InsightsResponse | null; generatedAt: string | null }> {
  try {
    const ownerToken = getOwnerToken();
    const response = await fetch(`/api/history/insights/latest?ownerToken=${encodeURIComponent(ownerToken)}`);
    if (!response.ok) return { data: null, generatedAt: null };
    const json = await response.json();
    return { data: json.data ?? null, generatedAt: json.generatedAt ?? null };
  } catch {
    return { data: null, generatedAt: null };
  }
}

export async function mergeIntents(sourceIntents: string[], targetIntent: string): Promise<boolean> {
  try {
    const ownerToken = getOwnerToken();
    const response = await fetch(`/api/history/merge-intents?ownerToken=${encodeURIComponent(ownerToken)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceIntents, targetIntent }),
    });
    if (!response.ok) {
      const body = await response.text();
      console.error("mergeIntents failed:", response.status, body);
      return false;
    }
    return true;
  } catch (error) {
    console.error("mergeIntents network error:", error);
    return false;
  }
}

export async function fetchHistorySummary(period: "daily" | "weekly"): Promise<PeriodSummary[]> {
  try {
    const ownerToken = getOwnerToken();
    const response = await fetch(`/api/history/summary?ownerToken=${encodeURIComponent(ownerToken)}&period=${period}`);
    if (!response.ok) return [];
    const json = await response.json();
    return json.data ?? [];
  } catch {
    return [];
  }
}

export async function fetchIntentEvents(): Promise<IntentEvent[]> {
  try {
    const authUser = getAuthUser();
    const url = authUser ? `/api/me/intent-events` : `/api/state/${getUserId()}/intent-events`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const json = await response.json();
    return json.events ?? [];
  } catch {
    return [];
  }
}


