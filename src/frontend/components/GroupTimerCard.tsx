/** @jsxImportSource react */

import React, { useEffect, useRef, useState } from "react";
import type { GroupMemberState } from "../../shared/types.ts";
import { Badge } from "./ui/index.ts";

function formatElapsed(startTime: number | null): string {
  if (!startTime) return "00:00";
  const elapsed = Math.max(0, Math.floor((Date.now() - startTime) / 1000));
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60);
  const s = elapsed % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const modeConfig = {
  working: { label: "Working", dotColor: "green" as const, bg: "bg-green-50 border-green-200" },
  breaking: { label: "Breaking", dotColor: "blue" as const, bg: "bg-blue-50 border-blue-200" },
  paused: { label: "Paused", dotColor: "gray" as const, bg: "bg-gray-50 border-gray-200" },
  idle: { label: "Idle", dotColor: "gray" as const, bg: "bg-gray-50 border-gray-200" },
};

function formatFraction(value: number): string {
  const denominators = [2, 3, 4, 5, 6, 8, 10];
  for (const d of denominators) {
    const n = Math.round(value * d);
    if (Math.abs(n / d - value) < 0.01) return `${n}/${d}`;
  }
  return `${Math.round(value * 100)}%`;
}

export function GroupTimerCard({ member, isSelf, onDisplayNameChange, onNudge }: {
  member: GroupMemberState;
  isSelf?: boolean;
  onDisplayNameChange?: (name: string | null) => void;
  onNudge?: () => void;
}) {
  const [, setTick] = useState(0);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const config = modeConfig[member.mode];

  useEffect(() => {
    if (member.mode === "idle") return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [member.mode]);

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus();
  }, [editing]);

  const startTime = member.mode === "working" ? member.workStartTime : member.breakStartTime;

  const commitEdit = () => {
    const trimmed = editValue.trim();
    onDisplayNameChange?.(trimmed || null);
    setEditing(false);
  };

  return (
    <div className={`rounded-lg border p-3 ${config.bg}`}>
      {isSelf && onDisplayNameChange ? (
        editing ? (
          <input
            ref={inputRef}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdit();
              if (e.key === "Escape") setEditing(false);
            }}
            onBlur={commitEdit}
            className="text-xs font-medium text-gray-600 mb-1 w-full bg-transparent border-b border-gray-400 outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => { setEditValue(member.displayName ?? ""); setEditing(true); }}
            className="text-xs font-medium text-gray-600 truncate mb-1 cursor-pointer hover:underline bg-transparent border-none p-0 text-left w-full"
          >
            {member.displayName || "Set name"}
          </button>
        )
      ) : member.displayName ? (
        <div className="text-xs font-medium text-gray-600 truncate mb-1">{member.displayName}</div>
      ) : null}
      {isSelf && (
        <div className="text-xs text-gray-400 mb-1">that's you â¤ï¸</div>
      )}
      <div className="flex items-center gap-2 mb-1">
        <Badge variant="dot" color={config.dotColor} />
        <span className="text-xs font-medium text-gray-700">{config.label}</span>
        {member.breakFraction != null && (
          <span className="text-xs text-gray-400">{formatFraction(member.breakFraction)}</span>
        )}
      </div>
      <div className="font-mono text-lg text-gray-800">
        {member.mode === "idle" ? "--:--" : formatElapsed(startTime)}
      </div>
      {member.sessionIntent && member.mode !== "idle" && (
        <div className="text-xs italic text-gray-500 truncate mt-1">{member.sessionIntent}</div>
      )}
      {!isSelf && onNudge && (
        <button
          type="button"
          onClick={onNudge}
          className="mt-1 text-sm opacity-40 hover:opacity-100 transition-opacity bg-transparent border-none cursor-pointer p-0"
          title={`Nudge ${member.displayName ?? "them"}`}
        >
          ðŸ«·
        </button>
      )}
    </div>
  );
}


