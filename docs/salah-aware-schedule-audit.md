# Salah-aware Adaptive Schedule audit

November 7, 2026. Audit completed before implementation changes. Cold Turkey Gate 2 is deferred at the owner's request; no live operation ran.

| Feature before this batch | Status | Source and verified behavior | Gap |
| --- | --- | --- | --- |
| Five prayer constraints | IMPLEMENTED | `adaptive-plan.ts:planSchedule` calls authoritative `prayerDay` for every expanded civil date, inserts five fixed planning entries and supplies them to `gaps`. | No separate scheduling controls. |
| Prayer-performance time | PARTIALLY IMPLEMENTED | Every reservation lasts `PrayerSettings.minimumMinutes`. | It incorrectly treats the enforced minimum as the personal planning duration. |
| Preparation, congregation and travel buffers | MISSING for prayer reservations | `makeOccurrence` already supports preparation/travel for ordinary activities; prayer entries use zero buffers. | Reuse the interval model for prayer-specific configuration. |
| Flexible activities around prayers | IMPLEMENTED | `planSchedule` scores feasible candidates from free gaps, includes duration bounds, buffers and dependent chains. Existing adaptive quals exercise protected gaps and actual parent/child placements. | Prayer-specific reasons and reservation policy are missing. |
| Fixed conflicts | IMPLEMENTED | Fixed entries remain visible, conflict records require review, and `canApplySchedulePreview` prevents unsafe application. | Messages identify names but omit the reserved prayer interval. |
| Smart Reflow | IMPLEMENTED | `previewScheduleEdit` and `acceptSchedulePreview` use `planSchedule`, compare original/proposed events, preserve unrelated placements and require confirmation. | New prayer-policy changes need the same preview/confirmation route. |
| Relative activity dependencies | IMPLEMENTED | Prayer and Wake instants are anchors; ordinary activity Start/End includes buffers. `groupFor` tests parent candidates with relative descendants. | No competing resolver is needed. |
| Daily/seasonal/DST changes | IMPLEMENTED | Per-date `prayerDay`, IANA `wallTimes`, elapsed-time `dayTimeline`, and recalculation on date/settings changes. | Visual prayer markers are absent. |
| Prayer acknowledgments/history | IMPLEMENTED boundary | Salah remains authoritative; planning entries are excluded by `tickAdaptive` eligibility. Frozen past events and pinned active/completed activities are preserved. | Acknowledgment is not evidence of a personal prayer duration; do not repurpose it or create duplicate delivery. |
| Delayed Isha | PARTIALLY IMPLEMENTED | `lockSchedule` adds a separate delayed lock reservation while leaving the actual prayer anchor unchanged. | Calendar hides both; separate actual, performance and enforcement indicators are needed. |
| Tahajjud and sleep | IMPLEMENTED | Default wake is 30 minutes before Fajr; sleep gaps, wind-down, latency, split sleep and explicit shortfalls already exist. | Post-Fajr sleep currently also hardcodes the lock minimum rather than the protected reservation end. |
| Jumu'ah commitments | PARTIALLY IMPLEMENTED | A user can already create a fixed recurring Friday activity. | No dedicated congregation/travel configuration integrated with prayer scheduling. |
| Day/Week Salah markers and shading | MISSING | `visualActivities` excludes Salah from editable `calendarBlocks`. | Add a separate informational layer, preserving the exclusion and existing activity geometry. |
| 12-hour clocks | IMPLEMENTED | `ScheduleClock`, `formatScheduleInstant` and DST tick labels use AM/PM; machine-readable times stay HH:mm. | Reuse these formatters for all new labels. |

Existing quals and rendered workflows inspected: `adaptive-schedule.qual.ts`, `adaptive-runtime.qual.ts`, `schedule-corrections.qual.ts`, `schedule-dst.qual.ts`, `visual-schedule.qual.ts`, `qual-schedule-corrections.mts` and `qual-schedule-dst-rendered.mts`. The audit is based on consuming code and placement assertions, not merely editor options. Final new qualifications and implementation evidence will be recorded in the companion validation report.

Implementation scope: extend the existing reservation model, planner and Smart Reflow review; add optional backwards-compatible Adaptive preferences and an informational calendar layer. Leave Salah calculations, acknowledgment/enforcement, delivery, timer/accounting, fasting and Cold Turkey logic unchanged. New personal scheduling recommendations are editable planning preferences, not religious requirements or measured prayer/sleep durations.
