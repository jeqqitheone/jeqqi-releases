import type { SchoolEndReason } from "./school-youtube.ts";

export const SCHOOL_END_REASONS: Record<SchoolEndReason, string> = {
  expired: "Expired",
  ended_manually: "Ended manually",
  task_switched: "Task switched",
  left_work: "Session ended",
  task_became_ineligible: "Task became ineligible",
  integration_disabled: "Integration disabled or block changed",
  application_restart_recovery: "App restarted or reloaded",
  adapter_failure: "Cold Turkey error",
  daily_cap: "Daily limit reached",
  settings_stricter: "Stricter settings applied",
  timing_interrupted: "Access interrupted after a timing gap",
};

const ERRORS: Record<string, string> = {
  missing: "Cold Turkey unavailable",
  tray_running: "Cold Turkey must be exited from the tray",
  invalid_name: "Block name is invalid.",
  configuration_invalid: "Cold Turkey setup needs attention",
  discovery_failed: "Cold Turkey unavailable",
  unavailable: "Cold Turkey unavailable",
  spawn_failed: "Cold Turkey unavailable",
  process_failed: "Cold Turkey setup needs attention",
  timeout: "The command outcome is unknown; check Cold Turkey.",
};

export const schoolDiagnostic = (message: string | null | undefined) => ERRORS[message ?? ""] ?? message;
