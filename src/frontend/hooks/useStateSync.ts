import { useCallback, useEffect, useRef, useState } from "react";
import type { TimerState, VersionedTimerState } from "../../shared/types.ts";
import { loadState, saveState } from "../utils/state-persistence.ts";
import { getDisplayName, setDisplayName, getSessionIntent, setSessionIntent } from "../utils/passphrase.ts";

const POLL_INTERVAL_MS = 5000;

interface UseStateSyncOptions {
  authUser: { id: string } | null;
  state: TimerState;
  setState: (s: TimerState | ((prev: TimerState) => TimerState)) => void;
  isLoading: boolean;
}

interface UseStateSyncResult {
  conflictState: VersionedTimerState | null;
  resolveConflict: (choice: "local" | "remote") => void;
}

export function useStateSync({
  authUser,
  state,
  setState,
  isLoading,
}: UseStateSyncOptions): UseStateSyncResult {
  const [conflictState, setConflictState] = useState<VersionedTimerState | null>(null);
  const knownVersionRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Track whether local state has changed since last successful save
  const prevStateRef = useRef<string>("");

  // Mark dirty when state changes
  useEffect(() => {
    if (isLoading || !authUser) return;
    const serialized = JSON.stringify(state);
    if (prevStateRef.current && serialized !== prevStateRef.current) {
      dirtyRef.current = true;
    }
  }, [state, isLoading, authUser]);

  // Save with optimistic concurrency
  const syncSave = useCallback(async (stateToSave: TimerState) => {
    if (!authUser || savingRef.current) return;
    savingRef.current = true;

    try {
      const result = await saveState(stateToSave, {
        expectedVersion: knownVersionRef.current ?? undefined,
      });

      if (result.conflict && result.currentState) {
        setConflictState(result.currentState);
      } else if (result.success && result.version != null) {
        knownVersionRef.current = result.version;
        dirtyRef.current = false;
        prevStateRef.current = JSON.stringify(stateToSave);
      }
    } finally {
      savingRef.current = false;
    }
  }, [authUser]);

  // Debounced save on state changes (replaces debouncedSaveState for auth users)
  useEffect(() => {
    if (isLoading || !authUser || !dirtyRef.current) return;

    const timeout = setTimeout(() => {
      syncSave(state);
    }, 500);

    return () => clearTimeout(timeout);
  }, [state, isLoading, authUser, syncSave]);

  // Poll for remote changes
  useEffect(() => {
    if (!authUser || isLoading) return;

    let active = true;

    const poll = async () => {
      if (!active || conflictState) return;
      try {
        const remote = await loadState() as VersionedTimerState | null;
        if (!active || !remote || remote.version == null) return;

        // Sync display name from server whenever it differs
        if (remote.displayName !== undefined && remote.displayName !== getDisplayName()) {
          setDisplayName(remote.displayName);
        }

        // Sync session intent from server whenever it differs
        if (remote.sessionIntent !== undefined && remote.sessionIntent !== getSessionIntent()) {
          setSessionIntent(remote.sessionIntent);
        }

        // First poll â€” just record the version
        if (knownVersionRef.current === null) {
          knownVersionRef.current = remote.version;
          prevStateRef.current = JSON.stringify(stateRef.current);
          return;
        }

        if (remote.version > knownVersionRef.current) {
          if (!dirtyRef.current) {
            // No local changes â€” auto-apply remote state
            knownVersionRef.current = remote.version;
            const { version: _, displayName: _dn, sessionIntent: _si, ...timerState } = remote;
            setState(timerState);
            prevStateRef.current = JSON.stringify(timerState);
          } else {
            // Local changes exist â€” conflict
            setConflictState(remote);
          }
        }
      } catch {
        // Network error â€” skip this poll
      }
    };

    // Immediate poll on mount / tab focus
    poll();

    const interval = setInterval(poll, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        poll();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [authUser, isLoading, setState, conflictState]);

  // Resolve conflict
  const resolveConflict = useCallback(async (choice: "local" | "remote") => {
    if (!conflictState) return;

    if (choice === "remote") {
      // Apply remote state locally
      const { version, displayName: _dn, sessionIntent: _si, ...timerState } = conflictState;
      if (conflictState.displayName !== undefined && conflictState.displayName !== getDisplayName()) {
        setDisplayName(conflictState.displayName);
      }
      if (conflictState.sessionIntent !== undefined && conflictState.sessionIntent !== getSessionIntent()) {
        setSessionIntent(conflictState.sessionIntent);
      }
      knownVersionRef.current = version;
      setState(timerState);
      prevStateRef.current = JSON.stringify(timerState);
      dirtyRef.current = false;
    } else {
      // Force-save local state
      const result = await saveState(stateRef.current, { forceVersion: true });
      if (result.success && result.version != null) {
        knownVersionRef.current = result.version;
        dirtyRef.current = false;
        prevStateRef.current = JSON.stringify(stateRef.current);
      }
    }

    setConflictState(null);
  }, [conflictState, setState]);

  return { conflictState, resolveConflict };
}


