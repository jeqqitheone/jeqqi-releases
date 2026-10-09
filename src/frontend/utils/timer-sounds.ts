import { getNotificationPreferences } from "./notification-service.ts";
import { presentEvent } from "./presentation-events.ts";
import type { SoundEvent } from "./personalization.ts";

export type TimerCue = "work" | "empty";
const played = new Set<string>();
export async function playTimerCue(cue: TimerCue, eventId: string, kind: SoundEvent = cue === "work" ? "sessionStarted" : "walletEmpty", summary = ""): Promise<void> {
  if (played.has(eventId) || typeof Audio === "undefined") return;
  played.add(eventId);
  if (cue === "empty" && !getNotificationPreferences().breakThreshold) return;
  // Autoplay denial has a local resolution: timer accounting continues and the visual state remains authoritative.
  try { await presentEvent(kind, eventId, summary); }
  catch (error) { console.warn("Timer sound could not be played.", error); }
}
