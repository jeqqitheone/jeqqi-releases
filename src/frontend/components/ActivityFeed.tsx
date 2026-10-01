/** @jsxImportSource react */

import React from "react";
import type { TimerEventLog } from "../../shared/types.ts";

const eventLabels: Record<string, string> = {
  work_started: "started working",
  break_started: "took a break",
  work_resumed: "resumed working",
  pause_started: "paused work",
  big_break_started: "took a big break",
  session_reset: "reset their session",
  break_fraction_changed: "changed break fraction",
  intent_set: "set an intent",
  intent_cleared: "cleared their intent",
};

function formatRelativeTime(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function ActivityFeed({ events }: { events: TimerEventLog[] }) {
  if (events.length === 0) return null;

  const displayEvents = events.slice(0, 10);

  return (
    <div className="mt-3 border-t border-gray-100 pt-2">
      <div className="text-xs font-medium text-gray-500 mb-1">Recent activity</div>
      <div className="max-h-32 overflow-y-auto space-y-0.5">
        {displayEvents.map((event) => (
          <div key={event.id} className="flex items-baseline gap-1 text-xs text-gray-500">
            <span className="font-medium text-gray-600 truncate max-w-[8rem]">{event.displayName}</span>
            <span>
              {event.eventType === "nudge" && event.metadata?.targetDisplayName
                ? `nudged ${event.metadata.targetDisplayName} ðŸ«·`
                : event.eventType === "intent_set" && event.metadata?.intent
                ? `set intent to "${event.metadata.intent}"`
                : (eventLabels[event.eventType] ?? event.eventType)}
            </span>
            <span className="text-gray-400 ml-auto whitespace-nowrap">{formatRelativeTime(event.timestamp)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}


