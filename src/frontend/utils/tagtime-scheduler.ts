import { nextPingAfter } from "../../shared/tagtime.ts";
import { logEvent } from "./event-log.ts";
import { getTagTimeEnabled, getTagTimeGap } from "./passphrase.ts";

/**
 * Start the TagTime ping scheduler. Returns a cleanup function.
 * Fires browser notifications at stochastic intervals and logs tagtime_ping events.
 */
export function startTagTimeScheduler(
  getTimerMode: () => string,
): () => void {
  let timerId: number | undefined;
  let stopped = false;

  function scheduleNext() {
    if (stopped) return;
    if (!getTagTimeEnabled()) return;

    const avgGap = getTagTimeGap();
    const nowSec = Math.floor(Date.now() / 1000);
    const { time: nextPingSec } = nextPingAfter(nowSec + 1, avgGap);
    const delayMs = Math.max(0, (nextPingSec - nowSec) * 1000);

    timerId = setTimeout(() => {
      if (stopped) return;
      firePing(getTimerMode());
      scheduleNext();
    }, delayMs) as unknown as number;
  }

  function firePing(mode: string) {
    // Log the event
    logEvent("tagtime_ping", { mode });

    // Show browser notification
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      const body = mode === "working"
        ? "What are you working on?"
        : "What are you doing?";
      new Notification("TagTime Ping", {
        body,
        icon: "/icons/icon.svg",
      });
    }
  }

  // Handle tab visibility changes â€” browser may throttle background timeouts
  function onVisibilityChange() {
    if (document.visibilityState === "visible" && !stopped) {
      if (timerId !== undefined) {
        clearTimeout(timerId);
        timerId = undefined;
      }
      // Check if we missed any pings while hidden
      const avgGap = getTagTimeGap();
      const nowSec = Math.floor(Date.now() / 1000);
      const { time: nextPingSec } = nextPingAfter(nowSec, avgGap);
      if (nextPingSec <= nowSec) {
        // We're past a ping time â€” fire it now
        firePing(getTimerMode());
      }
      scheduleNext();
    }
  }

  document.addEventListener("visibilitychange", onVisibilityChange);
  scheduleNext();

  return () => {
    stopped = true;
    if (timerId !== undefined) {
      clearTimeout(timerId);
      timerId = undefined;
    }
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}


