# Session check-ins and calendar weeks

A successful **Start Session** records its local calendar date through the same
idempotent `logCheckIn` operation as the fire control. The callback runs after
the Working state and session identity have been established. Timer state and
check-in history are persisted through the accounting transaction. Resume,
Break, Away, pause/resume, task selection, startup and passive midnight rollover
do not call it.

`checkInDates` remains the streak source of truth. New timeline records identify
`session-start` or `manual-checkin`; legacy dated history stays unchanged. The
header retains yesterday's unbroken streak until today is logged. Reward grants
keep their existing completion-time streak snapshot; this display change does
not change reward eligibility or reprice settled grants. Longest-streak math
compares consecutive local dates across DST.

There is **no automatic missed-day repair** and no historical check-in editor.
Explicit owner recovery uses a separate local backup helper outside the public
source boundary. It checks the approved profile fingerprint, input SHA-256 and
dated history, preserves the input, and produces a separate repaired backup.
The repair records `migration-repair` provenance and a `checkInRepair` marker.
The owner explicitly restores that copy through the existing backup flow.
Restart and restore preserve the marker; an already-applied operation is a no-op.
No repair invokes reward calculation.

**Settings → Timer & Session → Calendar → Week starts on** supports Monday
(default, including legacy profiles) and Sunday. `calendarWeeks` supplies local
midnight intervals with exclusive ends, including month/year/DST boundaries.
Tasks' This Week/Next Week and All headings use the persisted preference without
changing due values. History calendar-week summaries use the same boundary and
label each week with its start date. History's existing daily summary dating is
unchanged. Analytics and Analyze My Data currently expose rolling 7d/30d ranges,
not calendar-week ranges; those retain their existing definitions.

New Weekly/Every 2 Weeks reset drafts use the selected first day unless a reset
weekday was explicitly selected or a schedule already exists. Existing schedules,
reset history, next boundary and biweekly anchor are preserved when the calendar
preference changes. Saving a new schedule still establishes a future boundary;
changing the week preference alone never resets the wallet.

Full backups retain the preference, dates, timeline provenance and recovery marker.
Dev Feature Tests contains seven deterministic in-memory check-in/recovery
scenarios. Its compile-time/native guards and preview invocation guard exclude
production; previews do not write a profile or dispatch Cold Turkey commands.
