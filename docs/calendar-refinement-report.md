# Islamic calendar and reminder refinement

The installed production v0.1.12 and its profile were not modified. This work continues the uncommitted calendar/integration batch. No commit, version bump, signing, installation, push, tag or publication was performed. No real Cold Turkey commands were sent.

## Main-phase checklist

- [x] 1. Replace calendar Latin and technical labels with English and readable calendar method names.
- [x] 2. Share Gregorian/Hijri date presentation across navigation, selected days, event cards, personal reminders and event notifications.
- [x] 3. Mark only the beginning and actual end of each sacred month.
- [x] 4. Introduce one prioritized event underline and an independent personal-note dot.
- [x] 5. Simplify Upcoming Islamic Dates and retain Arabic and source metadata.
- [x] 6. Use one scrolling body and fixed navigation; preserve browsing position during selection.
- [x] 7. Standardize collapsible section headers using CalendarSection.
- [x] 8. Keep note creation, editing, deletion, persistence and backup/restore.
- [x] 9. Preserve calculation methods, adjustment, timezone, sunset-night dates and fasting exceptions.
- [x] 10. Keep the compact header calendar's position, dimensions and controls.
- [x] 11. Use existing theme variables, semantic markers and selected-cell foregrounds.
- [x] 12. Add boundary, dual-date, persistence, marker and rendered interaction quals.
- [x] 13. Complete final validation and rendered checks (existing unrelated warnings documented).
- [x] 14. Deliver a fresh isolated Dev executable without launching it (standard filename remains locked).

## Presentation and date calculation

Removed visible numeric Hijri date fragments with raw method identifiers, Latin countdowns, Latin notification/fasting/Shawwal explanations, repeated categories, and the visible Source/reference label. Methods now display Umm al-Qura, Tabular (civil), or Tabular (astronomical epoch). Settings and event cards retain TODO review comments. Existing human comments are preserved.

All Hijri presentation delegates to hijriDate, with the same selected method and adjustment. formatHijriDate supplies named dates. hijriMonthRange enumerates the civil days of the displayed Gregorian month and deduplicates the actual Hijri month/year pairs, including more than two overlaps and year transitions. Month labels update with previous/next/Today and preference changes. CalendarDates supplies compact paired dates in selected-day, event and personal reminder views. Notes remain bound to their original Gregorian civil dates when the Hijri adjustment changes.

Civil cells use noon UTC for date-only conversion. The dashboard's today continues to use the existing selected prayer timezone. Islamic nights explicitly show the preceding civil sunset date; no Laylat al-Qadr date is guaranteed. All computed event dates remain projected, subject to moon sighting; no confirmation feed was invented.

## Sacred boundaries and deduplication

The existing sacred-start identifier now produces Beginning of [specific month]. sacred-month produces End of [specific month] only when the following calculated day enters another month. This handles 29/30-day months and adjustments without a hardcoded month length. Ordinary middle days have no generic sacred-month event.

The duplicate Muharram-start definition was removed. Existing saved muharram-start notification rules still match the canonical Muharram boundary. Existing delivered keys are recognized, overlapping legacy/canonical notification rules are deduplicated, and stored preferences are not rewritten. Upcoming boundaries use year/month/event identity, while other recurring event kinds retain their nearest occurrence. Event keys, rather than titles or categories, distinguish logical records. Arafah, Ashura, Eids, White Days and other distinct events remain present alongside boundaries.

## Markers, cards and themes

Marker priority is major event, significant date/boundary, voluntary fasting, informational date. Each civil cell has one event accent and at most one personal-note dot. All events remain available in day details. Major accents use a double line, significant dates a solid line, fasting a dashed line and information a dotted line. Personal notes use a separate solid dot; today has a ring and selection has a filled cell. Accessible labels/tooltips list all dates/events/reminder counts. Native buttons retain keyboard selection. An optional legend explains patterns.

Gold and green roles blend existing warning/success palette colors with readable theme foregrounds. Personal dots follow the theme accent. Selected-cell accents derive from the selected button's foreground. Pattern differences retain meaning in monochrome themes. Rendered quals measure indicator contrast against their actual surfaces.

Upcoming event cards show one name/Arabic pair and shared dual dates, with one projection notice for the section. Arabic has lang=ar, RTL direction, and an Arabic-capable font stack. Sources, fasting guidance, calculation method and alternate Hajj projections are retained inside collapsed Event details. The three requested sections use the same CalendarSection typography, padding, chevron and border rules. Repeated sections and events have Dev instance identities.

## Scrolling investigation and correction

The source had a 22rem-wide variable-height dialog and an event-reminder accordion containing 20 fieldsets / 80 timing checkboxes. This created a disproportionately long document in a constrained viewport. Selecting a day replaced the entire month overlay with another overlay and focused its textarea, discarding the calendar scroll surface. No calendar wheel interception or competing nested scrolling containers were found in the inspected source; those were not assumed to be the cause.

The dialog is now capped at 42rem wide and viewport height. Close/title and dual-month navigation stay outside the scrolling body. The flex body has min-height:0, overflow:auto and a reserved normal scrollbar gutter. Grid, day editor, event cards and accordions share that body. Timing controls show four choices for the selected event instead of rendering all 80 at once; all saved rules remain accessible. Selecting a day updates content without remounting the scroll surface or forcing textarea focus. No scrollbar is hidden and no wheel override was introduced.

Rendered checks exercise wheel scrolling, Page Up/Page Down, native scrollbar dragging, accordion expansion, keyboard day selection, note save/delete and dashboard overflow. Playwright's default --hide-scrollbars flag is disabled for the drag qualification. Mouse wheel is the tested wheel-input path; no physical touchpad hardware test is claimed.

## Preservation and branches

Storage keys and schema versions are unchanged. No personal reminder categories/types were introduced and no public holidays were added. Calendar settings and notes survive backup/restore. Save/delete immediately updates the independent note dot. The broader integration-batch hash comparison confirms unrelated files remain byte-identical to the preceding batch snapshot.

No new runtime literal if statements were added in this refinement. Requested visible states use existing preference/state checks and shared components. Artifact-copy tooling uses two explicit guards: refuse an existing first-copy destination and reject a copy hash mismatch. Later replacement is limited to the newly generated delivery executable inside the workspace. AGENTS.md was not changed.

## Validation and artifact

Final evidence: [validation JSON](calendar-refinement-validation.json). All 2,163 JavaScript quals across 141 files passed; 24 relevant quals were rerun after final Dev identity annotations. Rust: 50 passed. Service: 7 passed. Firestore emulator rules: 3 passed. Calendar render combinations: 56 production, 42 Dev; two additional runs qualified Page Up. Usual rendered checks: 48 freeform, 25 conditional, 10 startup recovery scenarios, and two production-exclusion routes passed. Frontend/backend typechecks, Vite production build, locked Cargo check, Windows release-profile check, version validation and diff/whitespace checks passed. Main/backend npm and Cargo audits report zero vulnerabilities, with six existing Cargo warnings. Calendar wording has no findings; the global audit retains the two unrelated Salah findings below.

Rendered sizes: production 1920x1030, 1366x768, 1000x760 and an additional 640x560 stress case; Dev uses the three supported desktop sizes, at or above its 1000px native minimum. All ten presets, Light, Dark, Custom and Daily palettes passed. The 640px Dev attempt was obstructed by the pre-existing always-visible Dev toolbar; it is outside the native supported size and is not claimed as passing.

Fresh executable: `src-tauri/target/isolated-dev/release/jeqqi-dev-calendar-refined.exe`.

SHA256: `12DEF0857E098E631F447BD31A217D575B1F04517AD1E444059A662AD1D54B55`.

The copy matches the final compiled app.exe byte for byte. PE product/version: J.E.Q.Q.I. Dev 0.1.12, unsigned. The native binary contains the exact DevLayout/main asset names from the final isolated build. Standard helper exit code: 1 at the final rename, because the existing Dev process locks jeqqi-dev.exe. Native compilation succeeded; NSIS bundling did not complete. No new installer is claimed. The delivered executable was not launched.

Installed production executable SHA256 remains `3D2C19A585ED779162D915AAB597C45A61CC3823701B7595B4B1B99F8BDFDFAA`. HEAD is unchanged: `6d2eb0a8e79b96336213a5f840110cc1f55bbded`.

## Exact files changed in this follow-up

See [file/hash manifest](calendar-refinement-changed-files.json), which compares against the preceding integration-batch snapshot. That preceding snapshot remains historical evidence; this report and its validation JSON describe the new artifact.

- src/frontend/utils/islamic-calendar.ts
- src/frontend/hooks/useIslamicCalendar.ts
- src/frontend/components/CalendarWidget.tsx
- src/frontend/components/IslamicCalendar.tsx
- src/frontend/components/CalendarSection.tsx (new)
- src/frontend/components/islamic-calendar.css
- src/frontend/components/WorkspaceOverlay.tsx
- scripts/qual-calendar-connections-rendered.mts
- scripts/refresh-element-inventory.mts
- quals/calendar-refinement.qual.ts (new)
- quals/calendar-widget.qual.tsx
- quals/element-inventory.qual.ts
- docs/element-layout-source-inventory.json
- docs/calendar-refinement-report.md (new)
- docs/calendar-refinement-validation.json (new)
- docs/calendar-refinement-changed-files.json (new)


Known limitations: live integration credentials remain unconfigured; the global wording audit still flags two pre-existing Salah error messages outside this task. The fresh native executable is not launched, as requested. The already-running Dev process locks the standard jeqqi-dev.exe delivery filename; native compilation succeeds but the standard Tauri rename/bundling step reports access denied. A separately named byte-verified executable is delivered without stopping that process. The older NSIS installer is not presented as fresh.
