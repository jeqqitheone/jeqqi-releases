/** @jsxImportSource react */

import type { VersionedTimerState, TimerState } from "../../shared/types.ts";

interface ConflictDialogProps {
  localState: TimerState;
  remoteState: VersionedTimerState;
  onResolve: (choice: "local" | "remote") => void;
}

function formatMode(mode: string): string {
  return mode === "idle" ? "Idle" : mode === "working" ? "Working" : mode === "paused" ? "Away" : mode === "off_duty" ? "Off Duty" : "On break";
}

function formatMinutes(minutes: number): string {
  if (minutes < 1) return "< 1 min";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return `${h}h ${m}m`;
}

export function ConflictDialog({ localState, remoteState, onResolve }: ConflictDialogProps) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[1001] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
        <h2 className="text-lg font-bold text-gray-800 mb-2">
          Timer updated on another device
        </h2>
        <p className="text-sm text-gray-600 mb-4">
          Choose which version to keep:
        </p>

        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="border rounded-lg p-3 bg-blue-50 border-blue-200">
            <div className="text-xs font-semibold text-blue-700 mb-2 uppercase">This device</div>
            <div className="text-sm space-y-1">
              <div><span className="text-gray-500">Status:</span> {formatMode(localState.mode)}</div>
              <div><span className="text-gray-500">Work:</span> {formatMinutes(localState.totalWorkTime)}</div>
              <div><span className="text-gray-500">Break:</span> {formatMinutes(localState.totalBreakTime)}</div>
            </div>
          </div>
          <div className="border rounded-lg p-3 bg-amber-50 border-amber-200">
            <div className="text-xs font-semibold text-amber-700 mb-2 uppercase">Other device</div>
            <div className="text-sm space-y-1">
              <div><span className="text-gray-500">Status:</span> {formatMode(remoteState.mode)}</div>
              <div><span className="text-gray-500">Work:</span> {formatMinutes(remoteState.totalWorkTime)}</div>
              <div><span className="text-gray-500">Break:</span> {formatMinutes(remoteState.totalBreakTime)}</div>
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => onResolve("local")}
            className="flex-1 px-4 py-2 text-sm font-medium rounded-lg border border-blue-300 bg-blue-100 text-blue-800 hover:bg-blue-200 transition-colors"
          >
            Keep this device
          </button>
          <button
            type="button"
            onClick={() => onResolve("remote")}
            className="flex-1 px-4 py-2 text-sm font-medium rounded-lg border border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200 transition-colors"
          >
            Use other device
          </button>
        </div>
      </div>
    </div>
  );
}


