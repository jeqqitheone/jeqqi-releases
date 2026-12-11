# Visual Adaptive Schedule

This change continues the existing uncommitted Adaptive Schedule implementation. It adds a local visual editor over the same planner and storage key, rather than a second scheduling or productivity system. No live Notion, Firebase, Cold Turkey, Salah lock or production-profile operation was performed.

## Completed user-facing changes

- Day and seven-column Week timelines, a Month overview, date navigation and a current-time line. Block position follows local time; height represents elapsed duration. Overlapping blocks receive separate lanes. The calendar owns its scrolling; the dashboard remains fixed.
- Actual pointer dragging, cross-day moves where the destination is available, lower-edge resizing, quarter-hour empty-slot creation and keyboard-accessible activity editing. The grid defaults to 15 minutes and supports 5, 10, 15, 30 and 60 minutes. Dragging only changes a temporary preview.
- A compact activity editor with name, timing, duration and recurrence. Advanced retains windows, minimum/maximum duration, priority, buffers, anchors, colors and the inactive access preview. Relative activities retain their anchor; changing to Fixed or Flexible requires an explicit selection. Tahajjud remains relative to Fajr.
- Review-before-save comparisons include dependent changes, unchanged activities, conflicts and alternatives. A flexible activity that cannot use the requested preferred time explicitly reports its actual proposed time. Confirm rechecks the preference revision, generated events and warnings against the reviewed proposal.
- Occurrence, following-occurrences and entire-series scopes. Existing one-day overrides retain priority. Custom activities can be duplicated or soft-deleted. A moved one-off keeps a stable occurrence UID; its duplicate receives a fresh activity ID and the displayed date.
- Selectable Breakfast, Lunch, Dinner, Free Period, Gym, Tahajjud, Wind-down and Sleep templates plus custom activities. Existing durations are retained. Gym detection prevents the template from creating a second existing Gym activity.
- Shared natural duration entry, normalized previews, optional hours/minutes fields and category presets. Examples include `60`, `60m`, `1h`, `1.5h` and `8h 30m`. Invalid, negative, fractional-minute and clock-time inputs do not save. Signed anchor offsets use an explicit Before/After control, including at zero.
- Per-activity Notify, Hybrid, Lock screen and None choices, with optional bulk defaults. Hybrid exposes warning, postponement and recovery controls. Lock appearance, minimum display duration and postponement preferences can be stored, but `lockEnabled` must remain false. **Lock screen currently delivers a reminder only; actual personal screen locking is not implemented or approved for activation.**
- Semantic activity colors with black/white text selected for at least 4.5:1 contrast. A scoped rule preserves these colors under custom themes without changing other themed buttons. Short blocks retain their names; complete times remain in accessible labels and the editor.
- View Schedule above the branding opens an in-app workspace while the dashboard stays mounted. Back to Dashboard restores the existing view. The brief transition respects reduced motion. The separate Focus row has been replaced by a compact control beside View Schedule. Salah, streak and calendar card coordinates remain unchanged in the 13 desktop layout cases; utilities retain the navigation centerline.

## Configuration audit

| Previous presentation | Current presentation | Preserved capability |
| --- | --- | --- |
| Full activity forms and explanatory text presented together | Visual timeline and compact editor | The existing activity rules and planner remain authoritative |
| Rebuilding common activities individually | Multi-select routine templates and Customize actions | Existing durations and custom activities remain editable |
| Minute-only numeric fields | One shared natural-duration component | Exact integer-minute storage and activity bounds |
| Recurrence details mixed with routine entry | Once / Every day / Weekdays / Custom, plus scoped edits | Weekdays, explicit dates, annual and Hijri recurrence, start/end limits |
| Reminder and interruption terminology spread across controls | When this activity starts: Notify / Hybrid / Lock screen / None | Existing hybrid limits, explicit non-earning pause and recovery |
| All constraints visible at once | Advanced disclosure | Priority, travel/preparation/cleanup, relative anchors, bounded windows and access preview |
| Research and solver explanations in the ordinary schedule | Collapsed planning explanation, advanced preferences and technical documents | Necessary safety, fasting confirmation and infeasibility explanations remain |
| Schedule accessed through Settings | View Schedule on the dashboard | Settings retains a separate entry; legacy detailed views are available at `adaptive.html?advanced=1` |
| Full-width Focus row under the header | Compact Focus beside View Schedule | Focus Mode and saved freeform layout data remain |

The sleep, fasting and historical reporting controls remain available through **Preferences → Sleep, fasting and advanced preferences**. Unsaved advanced drafts require Save or Discard before returning; Escape cannot silently discard them. Dialog focus is restored when a focused action becomes disabled, so Escape and Tab continue to work after Discard.

## Planner, history and storage

Storage remains `jeqqi.adaptive.v1`, version 1. New metadata is explicitly optional: old records load without being rewritten merely to add defaults. Exact-key validation still rejects unknown fields, invalid dates/colors/durations, duplicate revisions and any attempt to enable a personal lock. No migration alters productivity history.

Optional revision rules select effective activity or sleep preferences by date. Exact-day revisions and existing date overrides take precedence over broader series rules. An accepted edit appends audit metadata and reconciles future occurrences. Active, elapsed, completed, skipped and postponed occurrences cannot be moved through the visual editor. Review confirmation rejects stale preferences or a changed proposal.

Reconciliation now cancels removed future plans only within the dates actually covered by the generated plan. Looking at or editing a distant calendar period cannot cancel unrelated planned records outside that horizon. Past records and their original timing remain retained.

Sleep edits continue to allocate protected sleep opportunity and report shortfalls rather than move prayer or fixed commitments. Resizing changes the total sleep target; it does not claim measured sleep. Night and post-Fajr preferred starts remain separately scoped. Dragging night sleep across midnight retains the correct morning routine and civil date. The existing latency, wind-down, split-sleep and minimum-target constraints remain in effect.

Salah entries and default Suhur blocks are excluded from the visual timetable, while the planner still uses them as protected constraints. Fasting preferences, Ramadan confirmations, voluntary patterns, exclusions, seasonal calculations, DST validation and fasting reports remain. Daytime meals are suppressed on planned fasts and Dinner remains coordinated with Maghrib. Iftar stays anchored to Maghrib; its duration is edited through fasting preferences.

The edit layer never calls timer, Work, wallet, debt, reward, task-completion or Cold Turkey accounting actions. The existing explicit personal-activity start mechanism remains the only way to pause tracking from a hybrid prompt. Notify and inactive Lock choices leave Work tracking unchanged. Salah retains priority.

## Future Notion mapping — no connection implemented

| Local value | Future optional mapping |
| --- | --- |
| Activity UUID / stable built-in ID | Source activity ID |
| Occurrence UID, or existing date/activity ID | Stable external occurrence identity |
| Revision and scoped date range | Optimistic concurrency and recurrence scope |
| Start/end epoch timestamps and IANA zone | ISO timestamps plus original time zone |
| Fixed/flexible/relative rule and anchor | Structured scheduling metadata, not a flattened moved block |
| Audit timestamp and operation | Change provenance |

A future connector must require explicit authentication and mapping, distinguish plans from reported activity, detect conflicts before writing, and preserve one-day exceptions and historical records. Nothing in this implementation uploads records or requires a Notion workspace.

## Validation and limits

The final machine-readable totals, source hashes and artifact receipt are recorded by `scripts/verify-visual-artifact.mts` in `src-tauri/target/visual-validation-summary.json`.

| Qualification | Result |
| --- | --- |
| Full JavaScript suite | 2,539 passed across 177 files |
| Natural-duration, visual edit and existing Adaptive domain quals | Included in the full suite; recurrence scopes, relative chains, resize, distant horizons, midnight sleep, fasting, DST, stale edits and backup/restore covered |
| Native app Rust | 66 passed |
| Controller Rust | 41 passed, including synthetic Windows credential protection and cross-process service authorization |
| Typecheck and locked Cargo check | Passed |
| Production Vite, web and isolated Dev builds | Passed |
| Visual pointer workflows | Five sizes/themes: 1920×1000, 1382×726, 1000×700, 390×844 and 640×800; source and built frontend |
| Desktop fixed-layout regression | 13 cases: visible/hidden Salah, timer modes/sizes and display scaling |
| Dashboard/calendar hit-testing | Default and custom freeform layouts; native-style scrollbar interaction, utility clicks, reminders and Escape |
| Freeform editor | 48 built-frontend checks |
| Settings and Focus | Five UI-overhaul cases and 38 Focus state/theme/viewport cases |
| Detailed Adaptive preferences | Five responsive built-frontend workflows |
| Explicit personal-activity accounting | Two built-frontend workflows; no duplicate Work or wallet credit |
| Browser-only advanced schedule | Three sizes without a native bridge or cloud data requests |
| Production exclusions | Main, Settings and visual schedule contain no Dev metadata/editor/storage access |
| English gate | Zero violations |
| npm audit | Zero reported vulnerabilities |
| Rust advisory audit | Zero entries in the vulnerability category; five existing warnings in the cached November 5 advisory database: four unmaintained dependencies and the non-Windows `glib` unsound-iterator advisory |

The Rust audit warnings are `proc-macro-error`, `zbus_names`, `zvariant`, `zvariant_derive` and `glib`. Earlier validation also reported yanked `async-executor`/`yoke-derive`; this offline advisory run does not establish a fresh registry yank-status check. No unrelated dependency migration was made. Existing Vite mixed static/dynamic import and web chunk-size warnings remain.

Rendered interaction checks use **headless Microsoft Edge and synthetic profiles**. No native application was launched, no desktop input was controlled, and no real toast, audio, OS lock or Cold Turkey activation was performed. This is not a claim of native manual Windows verification.

Very short blocks show a compact title; open the editor for complete details. Week view can scroll horizontally inside the calendar on narrow screens. DST scheduling uses real timestamps and rejects nonexistent local appointments; the timetable retains a 24-hour civil-time axis, so DST transition-day block height can differ from its clock-label span. Repeated local fixed appointments can select their earlier/later occurrence in Advanced. Actual sleep remains a plan, not a measured health record.

All explicit schedule `if` statements, their source locations and purposes are listed in `docs/adaptive-schedule-branches.md`. The compact-control move grip also has a small-width placement expression to avoid colliding with resize handles. Existing human comments were preserved.

## Files in this change

Source files changed relative to the previously completed November 6 11:03 Dev artifact:

- `src/frontend/adaptive.tsx`, `index.tsx`
- `components/AdaptivePrompt.tsx`, `AdaptiveSchedule.tsx`, `FreeformEditor.tsx`, `workspace-ui.css`
- New `components/VisualSchedule.tsx`, `ScheduleCalendar.tsx`, `ScheduleActivityEditor.tsx`, `ScheduleTemplates.tsx`, `ScheduleDuration.tsx`, `useScheduleDialog.ts`, `visual-schedule.css`
- `utils/adaptive-types.ts`, `adaptive-store.ts`, `adaptive-plan.ts`, `adaptive-actions.ts`, `adaptive-time.ts`, `editor-grip.ts`
- New `utils/schedule-duration.ts`, `schedule-canvas.ts`, `schedule-rules.ts`, `schedule-edits.ts`

Qualification/support changes: `quals/schedule-duration.qual.ts`, `visual-schedule.qual.ts`, `editor-grip.qual.ts`, `element-inventory.qual.ts`; `scripts/qual-visual-schedule.mts`, `qual-adaptive-rendered.mts`, `qual-adaptive-web.mts`, `qual-dashboard-restoration.mts`, `qual-freeform-rendered.mts`, `qual-layout-production.mts`, `audit-adaptive-branches.mts`, `verify-visual-artifact.mts`; the refreshed element inventory and this report. The accumulated earlier feature batch remains uncommitted.

## Final artifact

```text
C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\ui-overhaul-artifacts-20261106T144037Z\jeqqi-dev-ui-overhaul-20261106T144037Z.exe
SHA-256: 17FAA496063505C74C3EE6389041B2AA56D95061280BE0CD0BD36381B38DEBE8
Identity: com.jeqqi.desktop.dev
Bytes: 24471552
Launched: false
Signed: false
Updater artifacts: false
```

`artifact.json` and `source-hashes.json` are beside the executable. No version bump, commit, signing, installation, deployment, push or tag was performed. Installed production v0.1.14 and its profile were left untouched; its executable hash still matches the pre-task baseline.
