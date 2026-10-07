import workCue from "../sounds/work-start.wav?url";
import emptyCue from "../sounds/wallet-empty.wav?url";
import { getNotificationPreferences } from "./notification-service.ts";

export type TimerCue = "work" | "empty";
const cues: Record<TimerCue, string> = { work: workCue, empty: emptyCue };
const played = new Set<string>();
export async function playTimerCue(cue: TimerCue, eventId: string): Promise<void> {
  if (played.has(eventId) || typeof Audio === "undefined") return;
  played.add(eventId);
  if (cue === "empty" && !getNotificationPreferences().breakThreshold) return;
  const audio = new Audio(cues[cue]);
  audio.volume = 0.25;
  // Autoplay denial has a local resolution: timer accounting continues and the visual state remains authoritative.
  try { await audio.play(); }
  catch (error) { console.warn("Timer sound could not be played.", error); }
}
