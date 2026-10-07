# Usability and current-session accounting

Prepared on `master`, starting from clean HEAD `02406f6086e576301027ea6eeca88d0d3d6d74d5`. This document records the reviewed feature boundary; release versioning is a separate commit. At feature review, app version is 0.1.6; Node metadata remains 1.0.0. Cold Turkey and School YouTube policy, native commands, configuration, and permissions are unchanged. No production app/data was accessed, no real Cold Turkey command was dispatched, and no installer, signing, installation, or publication was performed.

## Release preparation 0.1.7

Feature commit: `5f0c0c6c95e876d540d199015a99b3b96ef1e78b`. App version sources are prepared as **0.1.7**, with exact expected tag **v0.1.7** and independent Node metadata **1.0.0**. The separate release/version commit does not change behavior. Installed/signed production remains 0.1.6. The signed 0.1.7 candidate awaits the owner-controlled password/build step; no installer, installation or publication is claimed. The validation below records the feature freeze at 0.1.6; After versioning, all 1,111 JS quals (49 files), 25 Rust quals, typecheck, Vite build, locked Cargo check, Windows release-profile Cargo check and isolated Dev compilation passed. Exact `v0.1.7` validation passed and `v0.1.6` was rejected. Dependency/audit results are unchanged. Cold Turkey anti-bypass qualification resumes only after the signed candidate is frozen.

## Intended behavior

- Manual wallet resets are permitted only on Saturday/Sunday using the local calendar. Both action-level reset helpers and manual-ledger reset commands enforce the policy; a small hover/keyboard-focus information tooltip explains the restriction without a dashboard sentence.
- Voluntary Break requires a positive effective wallet. Its deadline is fixed from the available balance. On exhaustion it settles at the deadline, switches to Pause Tracking, and leaves effective balance exactly zero. A delayed tick or late manual exit cannot add voluntary Break debt. Persisted negative balances/history are retained; Work continues repaying them.
- Bundled sounds: a 0.18-second Work tick and 1.05-second wallet-empty cue, both at volume 0.25. No previous audio volume setting exists. The empty cue follows the existing Break-threshold notification preference. Intentional Start/Resume Work plays a cue; restoration, correction, rerender, and midnight processing do not. Expired-restoration alarms are suppressed; event IDs prevent repeated playback within a runtime.
- Open compact task headings now expose one small Complete button beside the existing schedule badge and Edit label. Details retain Reopen only for completed tasks and the existing Delete action. The button calls the exact existing completion handler, stops click propagation/default summary activation, and synchronously guards repeated activation while exposing disabled/aria-busy state. Its local state is discarded when completion removes the control; reopening creates a fresh usable control. No dialog, completion reward, new task-state path or row-height allocation is added.
- Completion feedback uses the current revised estimate and net task-focused Work. No estimate means no estimate comparison. The existing flexible parser remains unchanged; the shared display formatter shows hours/minutes/seconds without changing minute-based storage.
- Existing task estimates are editable in an expanded row. Actual focused Work is unchanged by estimate edits. One row expands at a time. Collapsed rows retain three scan lines: title/status/edit, category/effort, and focus/estimate/due. Expanded details alone have a bounded secondary scroll region. Active selection and Due Today/Overdue remain visible. Corrected history intervals retain editable tags. Active Task now exposes its progress, deadline metadata and estimate controls directly, without a disclosure or internal scrollbar.
- Actionable means every open task that is undated, due today, or overdue using the local date. Future-dated and completed tasks are excluded; filters do not redefine the set. Completing the last actionable task sends an acknowledgment, completion count and today's focus duration through the existing top notification lane. The Complete handler retains the original actionable predicate and summary calculations; filters, render ticks and restoration cannot trigger it. The normal success notification includes the acknowledgment and compact completion statistics, auto-dismisses after three seconds plus its closing animation, and supports click/Enter/Space dismissal. The former all-tasks-finished banner and its CSS are removed; Tasks retains its existing empty-state copy. Nothing awards wallet credit. It is not replayed on mount/reload.
- All user-facing Latin placeholders introduced by this batch are now English, under the latest explicit instruction. Their translation TODOs were removed. Untouched historical application comments/copy remain unchanged.

## Expected Effort

New tasks store `expectedEffort` as an integer 1–10. The shared creation/edit slider shows its selected number and the exact user-supplied label, including `1 — Trivial — almost no effort`. Compact rows and completed-task history show `Effort n/10 · label`; Active Task shows `Expected Effort: n/10 · label`. Estimates, actual focused Work, completion state and wallet values are independent.

Known legacy `priority` values migrate deterministically: Low → 3 (Easy), Medium → 5 (Moderate), High → 8 (Very demanding). The old field is removed from canonical saved/exported tasks. Historically absent fields retain the old Medium default as 5. An existing valid numeric value is authoritative; unknown legacy values or invalid numeric values fail validation without being clamped. All other task fields, including unknown user-owned fields, are preserved by the effort migration.

Migration occurs outside the existing legacy loader's recovery catch, so effort corruption cannot be interpreted as an empty task store. Ordinary save, paired accounting-journal persistence/recovery, full-backup export and full/legacy restore use the same migration. Exports do not rewrite the source storage. Backup/storage versions and minute-based duration units are unchanged; this is forward migration, not a promise that old executables understand new numeric data. No production data was read.

The task browser uses numeric effort directly for its range filter and ascending/descending sort. No priority, urgency, due-pressure or productivity score uses effort. Estimates and due states remain separate filter/sort dimensions.

## Dashboard and navigation

The no-document-scroll desktop target is a **CSS viewport of at least 960 x 700 pixels**, with standard collapsed secondary content. This is the usable WebView viewport, not the outside window frame; OS scaling affects it. Below either breakpoint, the one-column fallback permits page scrolling rather than reducing legibility.

The viewport-filling main container uses `100dvh`, grid rows `auto auto minmax(0, 1fr)` and minimum-size constraints, without hiding document overflow. Header/title, streak/Log Today, Settings/Login and the independent Focus control share the compact top region. The desktop main grid retains 45/55 columns (`minmax(0, 9fr) minmax(0, 11fr)`), two rows (`auto minmax(0, 1fr)`) and areas `"active browser" "working browser"`. Active Task occupies only the upper-left content-sized region; the timer/session rail follows below it. The browser spans both rows on the right and begins beside Active Task rather than beneath it. Existing wrapper elements use `display: contents` to participate in the main grid without changing component ownership or task handlers.

When no Active Task panel is rendered, the working column spans both desktop grid rows and stretches to the available height. Its timer/wallet/control card flexes into the freed space, with a flexible centered readout row and an automatic-height control row. The timer uses a larger width/character-count-bounded font (26cqw, capped at 7rem); wallet remains centered and visible, while ratio and stats retain compact content sizing. No placeholder, filler padding, panel scrollbar or document-overflow masking is added. Selecting an active task returns to the approved content-sized active/timer composition. Focus mode, which hides the Active Task panel, uses the same reclaimed space. Right workspace allocation and the below-breakpoint scrolling fallback are unchanged.

Active Task is recomposed as a narrow single-column grid: identity/status/category/effort, progress, three-column Due/Projected/Margin metadata, then estimate controls. The progress/actions wrapper uses `display: contents` to put estimate controls beneath metadata while retaining existing event handlers and component state. Vertical card padding is 0.3rem and row gap is 0.2rem. The progress label, 0.375rem bar and over-estimate text retain their compact spacing. Metric labels remain subtle, with 0.875rem values and 0.1rem label/value separation. There is no height cap, clipping, disclosure or scrolling in Active Task. Its concise Due date retains the full year/time; the long date/time remains in its hover title. Expanded task details retain their long date presentation. Projected timestamps, margin, estimate percentage and schedule calculations are unchanged. This Active Task presentation remains unchanged in the current refinement.

With an active task, timer, wallet, ratio and headline stats retain ordinary content sizing without internal scrolling; only the no-active-panel timer card flexes into the available height. The standalone bottom action row is removed. Break Wallet contains the compact red Clear action (accessible name/title: Clear Break Wallet), the unchanged confirmation/onboarding content and the existing weekend tooltip. Wallet padding/gaps and label line heights reclaim room for this control without reducing the timer or wallet value font sizes. Session Stats contains Adjust Time alongside Session details in its existing footer; Lifetime Stats has no adjustment control. The existing Adjust Time overlay, its state, ledger/correction handlers and accounting guards are unchanged; the entry point follows Session Stats visibility. The ratio heading selector targets the actual CardHeader element instead of an unused h2; its supporting line, stats headings/values/labels and timer-control stack have compact line heights/gaps, with the ratio heading sized consistently with its controls. The right browser orders navigation first, the flexible selected workspace second, and collapsed-by-default School YouTube Access last. School YouTube has no flex shrink, remains mounted while switching tabs, and retains its existing bounded expanded-content scrolling. Tasks remains the primary internally scrollable list; there is no fixed list maximum. Compact row sizing remains unchanged. Expanded task details retain `clamp(7rem, 22dvh, 11rem)` and keyboard focus. Filter/Sort and Add Task open temporary popovers rather than permanently consuming rows. Long analytical views and temporary overlays retain their bounded scrolling. The overall two-column structure has been visually approved by the user. The previous build still had slight document overflow. This refinement removes the bottom action row and its reserved gap, and explicitly bounds dashboard-only body/root height to 100dvh with zero margins/padding and min-height: 0. Settings and the smaller-viewport fallback are unaffected. No overflow hiding is used to conceal inaccessible content. The user approved the subsequent dashboard shell; its root/header, active-task and right-workspace layout contracts remain unchanged in this pass.

Adjust Time now has one action group and one shared contextual form: Add Work, Subtract Work, Add Break, Subtract Break and Adjust Break Wallet. Add actions retain the existing manual ledger, edit/delete/reset previews and date/task/ratio semantics. Subtraction shows only current-session eligibility, Duration and Note; no editable date/task/ratio or separate correction form remains. Selected add actions use blue emphasis, subtraction uses restrained amber emphasis, and all actions expose aria-pressed. Confirmation previews distinguish adding time from removing eligible tracked time, reversing original Work credit or restoring consumed Break. Eligibility is rechecked before confirmation; an ended session disables stale correction previews. Accounting handlers, restrictions and calculation code are retained.

Adjustment history is one chronological list of manual additions/adjustments (including existing edit/delete controls) and immutable session corrections. Records identify Added Work/Break, Adjusted/Reset Break Wallet and Subtracted Work/Break, and retain dates, notes, task/session information and wallet deltas. Corrections now accept an optional string note in their existing record; records without notes remain valid, storage/backup versions are unchanged, and no accounting quantities or timer semantics changed. Preview projections never persist records. The old SessionCorrection component and its unused styles were removed.

The weekend reset tooltip remains exactly: "Manual Break Wallet reset is available on Saturday and Sunday." Its button has aria-describedby; hover and keyboard focus reveal the same tooltip.

## Workspace consolidation and theme

Before consolidation, Dashboard contained today's focus/goal, timed-focus interval count, current wallet, completed-task count, active-day count, Due Today/Overdue task-name lists, and a balance assessment. Analytics contained selectable ranges (today/7d/30d/month/year/all), eight focus/manual/Away metrics, break/debt analysis, Behavior Score, focus/estimate comparisons by task, category totals, time-of-day distribution, and Analyze My Data. Today's focus overlaps between them; due task-name lists duplicate Tasks scanning. Analytics' historical analysis and the overview's current context remain useful distinct sections.

Top-level workspace destinations are now Tasks, Dashboard, History, Task history and Timeline. Dashboard owns compact Overview/Analytics section buttons. Overview retains its existing summary calculations and replaces due task-name lists with counts. All former Analytics content, ranges and Analyze My Data remain reachable within Dashboard. Tasks remains the only task browser/management surface. The approved dashboard shell, viewport sizing, active-task composition and School YouTube placement are unchanged; selected workspace content retains internal scrolling.

History summary cards used bg-gray-50 while the existing dark surface rules covered bg-white and metric. Those three cards now use the shared metric surface and theme text colors. History's Timeline button is not disabled by its implementation; its inactive light pill styling caused the reported clash. Inactive/selected/hover/focus styles and genuine disabled workspace buttons now have dark-compatible surfaces and borders. Other workspace cards already use Card/metric surfaces; scoped gray-surface coverage handles the same shared light classes, and textarea styling matches existing dark inputs. History fetches, calculations and Timeline availability are unchanged.

## Task-browser rules

- Filters use OR within category/due/completion selections and AND across dimensions. An empty category or due selection means all; an empty completion selection means none. Clear filters restores Open only, all categories/due states, effort 1-10, any estimate and any active state.
- Supported task categories are School, Work and Personal. The current task model has no project field or reliable edit timestamp. Project filtering remains visibly unavailable with an explanation. Unsupported Recent activity sorting is omitted entirely; no synthetic timestamps or projects are introduced.
- Due-state groups follow the existing local-calendar task browser: dates before today are Overdue, today's date is Due Today, later dates Upcoming, absent dates No due date. A task due earlier today can still have a Past due schedule badge. Actual due-date sorting includes the stored due time.
- Effort range uses integers 1-10. Duration bands preserve precise stored minutes: `<30`, `<60`, `<120`, `[120,240)`, `[240,480)`, `>=480`. An active duration band excludes unestimated tasks.
- Up to three distinct ordered sort dimensions apply lexicographically, not as a combined score. The UI supports adding, removing, reordering, reversing and resetting rules. Default remains Newest first. Zero rules uses the explicit creation/ID fallback.
- Sorts cover creation, deadline, numeric effort, precise estimate, Estimate Progress, Focused Time, due-state groups, active state and title. Estimate Progress is actual net focused Work divided by the current positive estimate; Focused Time is the actual net duration independent of estimates. Neither claims physical assignment completion.
- Missing due dates and estimates sort last in either direction. Zero estimates also sort last for Estimate Progress. Ties use newest creation timestamp then ascending task ID, independent of incoming array order.
- Overdue first orders Overdue/Today/Upcoming; Due Today first orders Today/Overdue/Upcoming; Upcoming first orders Upcoming/Today/Overdue. Reverse reverses those dated groups. No due date stays last in either direction.
- Focused Time and Estimate Progress ordering use committed accounting, excluding the open ticking interval. Live focus readouts still update. Accounting commits, task edits and local-day changes refresh ordering; ordinary one-second ticks do not reshuffle rows.
- Preferences use the separate `jeqqi.taskBrowser` localStorage key. They do not mutate tasks and are deliberately excluded from task-content backups. Invalid/unknown saved options reset visibly to defaults. Invalid task records still fail existing accounting validation; preference recovery does not reset task data.
- Filter chips remove individual selections/dimensions. The compact sort summary uses abbreviated labels in precedence order, wrapping between complete rule labels instead of clipping behind an ellipsis. Full labels remain in the Sort panel and summary hover title. Sort contains the numbered rules and add/reorder/reverse/remove/reset controls, without technical paragraphs or an unavailable Recent activity control. A small accessible info icon near Sort tasks reveals only: "Rules apply from 1 to 3. Missing values sort last." Hover and keyboard focus use the same tooltip. Accounting/ID/tick/formula explanations stay in this document, outside the normal UI. Escape/Close dismisses the nonmodal popup and returns focus to its button.

## Correction math and invariants

All quantities below use minutes. Let `N` be settled native wallet credit, `M` the existing manual-ledger offset, and `W = N + M` the effective wallet. Work's earning fraction is `f = 1 / ratio`.

1. Settle the outgoing live interval once at the correction time. Work adds elapsed time to the current-session Work total and raw task segment, and adds `elapsed * f` to `N`. Break adds bounded elapsed time to the Break total and subtracts that elapsed time from `N`.
2. Remove the newest eligible intervals first, within the current unfinished session only. For Work slices `(x_i, f_i, task_i)`, `X = sum(x_i)`, `Work' = Work - X`, `N' = N - sum(x_i * f_i)`, and each affected task's net actual focus decreases by its own removed slices. For Break, `Break' = Break - X` and `N' = N + X`. `M` is unchanged by a session correction.
3. Every subtraction must be positive and no larger than both the relevant session amount and the eligible recorded duration. Invalid amounts fail before writes. Original-ratio evidence must agree across boundaries/current live state; ambiguous legacy intervals are not guessed or rewritten and are unavailable for correction.
4. Raw segments/events and raw accumulated task counters remain available as provenance. Immutable correction slices exclude removed time in net task, interval, history and analytics projections. Current timer totals are already net; no second subtraction is applied to them. Completed sessions cannot be edited by this control.
5. Each correction records an ID, session ID/start, timestamp, kind, exact interval/task/fraction slices, removed minutes and wallet delta, plus the resulting native-balance event. Daily ranges clip the remaining intervals at local midnight. Prior daily summaries touched by a current-session correction are recomputed; unrelated finalized dates remain unchanged. The native Lifetime Stats baseline remains based on original native history.
6. An active Break deadline after correction/ledger adjustment is `now + max(0, W') * 60000`. The saved exact budget is `max(0, W')`, with canonical ending native balance `min(N', -M)`. At exhaustion of a positive budget, the whole exact budget is consumed and native balance becomes `-M`, so `W = 0` without a floating-point timestamp residue. Already-negative balances are preserved rather than forgiven. Reversing Work credit already spent can expose administrative debt; clamping that debt would violate the wallet equation. It stops further voluntary Break consumption and is repaid by Work.
7. A separate optional physical-run anchor preserves the displayed continuous Work/Break clock across accounting settlement. Removed slices within that run are subtracted once from its display; settlement alone does not reset the clock. The optional run anchor, exact Break budget, ending native balance and deadline accept older saved states without a migration.
8. Timer/productivity accounting changes are validated before a recovery journal is written. Interrupted paired writes are completed idempotently on load. A full-backup restore clears a pending accounting journal so it cannot overwrite the restored backup.

## Validation

- Full JavaScript suite: **1,111 quals / 49 files passed**, with `npm.cmd run quals -- --maxWorkers=2`. The combined batch adds 148 quals to the original 963: 34 accounting, 41 usability UI, 25 Expected Effort, 45 task browser and three workspace/theme quals. Existing quals retain their accounting assertions; row-targeting quals now select their named task instead of assuming an array position when timestamps tie.
- All Rust quals: **25 passed** with locked Cargo dependencies in the isolated artifact directory. Native source/configuration/permissions are unchanged.
- Frontend typecheck, Vite build, locked Cargo check, exact `v0.1.6` version/tag validation, fresh isolated Dev debug/no-bundle/no-sign compile, human-comment preservation audit and diff/new-text whitespace checks passed.
- `npm audit`: one high-severity advisory in unchanged dev-only `source-map-js@1.2.1` through PostCSS/Vite: [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q). `npm audit --omit=dev`: zero vulnerabilities. Dependencies and lockfiles are unchanged.
- JS quals cover OR/AND filters, precise bands, effort ranges, completion/active selections, all sort directions, two/three-rule precedence, duplicates, stable ties, missing/zero estimates, committed/live distinction, visible preference recovery, persistence and unchanged task backups. UI quals cover the unified Adjust Time form, preserved correction accounting, tooltip accessibility, Active Task's composed grouping and exposed core information, compact Sort copy/summary and desktop CSS sizing/scrolling contracts. The two-column pass updates the desktop placement/narrow Active Task contracts and adds a mounted UI qual for navigation/workspace/School ordering, collapsed default and stable School component identity across all five top-level tabs, with persisted data unchanged. Four relevant quals were demonstrated failing before the layout change and passing afterward. A fifth red-then-green qual covers actual left-rail headings/control density and the absence of clipping/scroll rules in its panels. The card-control refinement demonstrated three updated/new contracts failing before implementation: wallet/Session Stats control placement, viewport/root sizing without masking, and wallet-local tooltip provenance. Lifecycle mocks render the relocated slots so the existing reset-accounting scenarios continue exercising their handlers. Schedule consistency quals compare the full Due hover title to expanded details while still comparing Projected/Margin and progress values directly.
- The latest five feature quals were red before implementation and green afterward: unified actions/fields, correction preview/history/note persistence, optional-note compatibility/validation, Dashboard ownership/content reachability and History theme. Two further quals cover excess Work/Break durations and stale previews after session end. Existing Add Work/Add Break/wallet edit/delete/reset, correction debt/original-ratio math and resume-accounting assertions remain intact; navigation helpers now enter Dashboard before Analytics.
- The idle-layout and two completion-route contracts failed before implementation and passed afterward. Four new quals cover idle/active panel presence and desktop allocation, top-lane completion statistics/expiry/reload with no wallet bonus, filters/restored completion state, and manual dismissal/future-only completion. The existing completion feedback qual now asserts a single notification dispatch across rerenders. Full mounted App coverage verifies the real callback wiring and persistence. Source comments and existing application if-statements are unchanged.
- Seven compact-row cases failed before implementation and passed afterward; an eighth covers deferred store commits. Coverage includes a single visible Complete entry point with no expanded duplicate, click isolation/correct non-active task, under/over/exact estimate feedback, rapid/stale activation with one persisted completion and final notification, completed-row absence and existing Reopen behavior, and disabled/aria-busy state during a delayed commit. Existing mounted App completion/accounting and task stability/archive quals now exercise the moved control using realistic click events. The shared completion handler is unchanged.
- Browser/native automation surfaces are unavailable in this session. No pixel measurements or audible review are claimed. The user approved the dashboard shell, unified Adjust Time, History theme and consolidated Dashboard. Pixel-level approval of the latest idle/compact-control refinements is not claimed. The latest owner instruction authorizes freezing and locally committing the batch after final review and non-destructive validation; production smoke verification remains a separate step.

## Fresh isolated Dev verification

Executable: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\ui-polish-dev\debug\jeqqi-dev-freeze.exe`. Compiled only, not launched. It retains `com.jeqqi.desktop.dev`, using a temporary build-only main-binary-name override to avoid the older executable's rename conflict. The temporary file was removed. No checked-in configuration changed; no signing key was accessed.

Keep real Cold Turkey control OFF/default mock and use isolated Dev data only.

1. At a usable viewport of at least 960 x 700, confirm no outer/right-edge document scrollbar; header, streak/Log Today, Settings/Login, timer/wallet, controls, ratio, both stats cards, Active Task, collapsed School YouTube, navigation and Tasks coexist legibly. Resize upward and verify Tasks uses the extra height; resize below the breakpoint and verify the readable scrolling fallback.
2. Verify Active Task occupies only the upper-left region. Identity/status and category/effort precede grouped focused/estimated/percentage text, progress bar and over-estimate text; Due/Projected/Margin form a compact three-column row, with estimate controls below. All information must fit without scrolling, clipping or overlap. Include past-due/over-estimate tasks and a longer title. Check the concise Due date retains its full year/time and long hover title. Verify the right-side tabs/workspace begin at the top beside Active Task, and collapsed School YouTube is underneath the workspace. Switch all five top-level tabs and confirm this structure remains stable.
3. With at least six tasks and secondary content collapsed, verify approximately 4-6 compact rows fit. Confirm open rows show Complete beside the readable due/status badge and Edit without increasing row height substantially. Complete a non-active row while collapsed and confirm no expansion/selection; verify completed rows omit Complete and Reopen remains in its existing details/history location. Scroll only the task list for more; expand one long task and check its bounded detail region. Selection, due states, estimates and effort remain readable.
4. Open Adjust Time from Session Stats. Confirm one shared form with five clear selected actions, contextual fields, concise matching previews and one history list. Check Add Work/Add Break/wallet edits and Subtract Work/Subtract Break, cancellation, excess-duration disabling and ended-session restrictions. Confirm notes/history survive an isolated Dev restart; no real Cold Turkey commands are needed.
5. Verify the compact red Clear action is inside Break Wallet, that the wallet is not significantly taller, and that weekday reset stays disabled and its small info icon shows the concise weekend restriction on both hover and keyboard focus, without a permanent explanatory dashboard line.
6. Open Filter; combine School/Work, Overdue/Today and effort ranges. Verify OR within groups and AND between groups, precise duration bands, Open/Completed and active filters. Remove chips and Clear filters. Project is correctly unavailable.
7. Open Sort; add up to three distinct rules, change direction/priority, remove rules and Reset sort. Compare Focused Time versus Estimate Progress; missing/zero estimates stay last. Confirm Recent activity and the technical paragraphs are absent. Hover/focus the Sort info icon for the short optional tooltip. Check that the toolbar summary uses complete short labels without an awkward ellipsis, with full values in the open panel. Confirm the popovers do not consume permanent task-list height and keyboard Escape restores focus.
8. Restart only isolated Dev and verify browser preferences persist without changing task data. Observe an active Work interval: readouts tick while focus-based order remains stable until a meaningful accounting commit.
9. In dark theme, open History Summary and check all three summary cards, inactive/selected Timeline pill, keyboard focus and disabled controls. Open Dashboard: Overview uses due counts; Analytics retains all ranges, historical panels, breakdowns and Analyze My Data. Verify only five top-level tabs remain and scrolling stays inside the workspace.
10. Clear the active selection in isolated Dev and verify the timer/wallet/control card fills the reclaimed left-column height with a larger centered timer; ratio/stats remain compact, the right workspace is unchanged and no document scrollbar appears at the desktop target. Select a task again and confirm the approved compact Active Task/timer layout returns.
11. Complete the last actionable task and verify the normal top success notification contains the correct completion count/today's focused Work summary, auto-dismisses and supports click/Enter/Space dismissal. The Tasks browser has no all-completed banner. Verify filtering to zero rows and reloading completed state produce no acknowledgment. Use isolated Dev data; no real Cold Turkey commands are needed.
12. Retain the existing combined checks for Work/empty-wallet sounds, automatic Break expiry at zero, estimate completion feedback, numeric effort migration/editing and all-actionable-tasks acknowledgment. No real Cold Turkey commands are needed for this layout verification.

## Final freeze scope

The owner deferred the Goku GIF/audio feature. Its component, focused qual and supplied assets are excluded from this release, and its hook/imports/styles/audio type and integration quals are removed. The four files are preserved, with hash verification, in ignored `src-tauri/target/deferred-goku/` for later work. No deferred asset is imported or bundled. The normal completion notification and compact Complete control remain.

The final boundary below contains the accounting, Expected Effort, task-browser, unified Adjust Time, Dashboard/History/theme, idle-layout, ordinary completion notification and compact Complete changes only. Cold Turkey native/policy/hooks, School YouTube controller, permissions, updater key/endpoint, application identity, package metadata and dependency lockfiles are unchanged. Human-authored comments are preserved; no new Latin or translation-placeholder TODO copy remains. Existing English-review comments from HEAD are retained unchanged.

Review found no concrete functional release blocker. Accounting quals cover wallet limits/debt/exact expiry, original-fraction current-session corrections, range-clipped history, journal recovery and backup preservation. Effort migration and browser preference validation are independently qualified. The compact button reuses the shared completion handler and rejects repeated activation before React updates. Desktop viewport/scroll contracts are qualified; native pixel measurements are not claimed. Signing, candidate installation and external Cold Turkey experiments remain separate stages.

## Exact combined changed-file boundary

37 modified tracked files + 18 new files = **55 files**. The original 59-file tree included four deferred Goku paths; excluding those paths yields this release boundary. Nothing outside this boundary belongs in the feature commit.

| Status | Path |
|---|---|
| Modified | `quals/behavior-days.qual.ts` |
| Modified | `quals/behavior-lifecycle.qual.tsx` |
| Modified | `quals/break-analytics-ui.qual.tsx` |
| Modified | `quals/break-analytics.qual.ts` |
| Modified | `quals/debt-events.qual.tsx` |
| Modified | `quals/fixtures.ts` |
| Modified | `quals/headline-stats.qual.ts` |
| Modified | `quals/manual-accounting-ui.qual.tsx` |
| Modified | `quals/manual-accounting.qual.ts` |
| Modified | `quals/personal-ui.qual.tsx` |
| Modified | `quals/resume-work.qual.tsx` |
| Modified | `quals/session-task-ui.qual.tsx` |
| Modified | `quals/streak-behavior-ui.qual.tsx` |
| Modified | `quals/task-schedule.qual.tsx` |
| Modified | `quals/timer-actions.qual.ts` |
| Modified | `quals/timer-focus.qual.tsx` |
| Modified | `quals/wallet-boundary.qual.ts` |
| Modified | `src/frontend/components/ActionButtons.tsx` |
| Modified | `src/frontend/components/HeadlineStats.tsx` |
| Modified | `src/frontend/components/HistoryView.tsx` |
| Modified | `src/frontend/components/ManualAccounting.tsx` |
| Modified | `src/frontend/components/ProductivityHub.tsx` |
| Modified | `src/frontend/components/TimerContainer.tsx` |
| Modified | `src/frontend/components/TimerDisplay.tsx` |
| Modified | `src/frontend/index.tsx` |
| Modified | `src/frontend/style.css` |
| Modified | `src/frontend/utils/analytics-engine.ts` |
| Modified | `src/frontend/utils/behavior-days.ts` |
| Modified | `src/frontend/utils/behavior-session.ts` |
| Modified | `src/frontend/utils/break-analytics.ts` |
| Modified | `src/frontend/utils/data-backup.ts` |
| Modified | `src/frontend/utils/headline-stats.ts` |
| Modified | `src/frontend/utils/local-history.ts` |
| Modified | `src/frontend/utils/manual-accounting.ts` |
| Modified | `src/frontend/utils/productivity.ts` |
| Modified | `src/frontend/utils/timer-actions.ts` |
| Modified | `src/shared/types.ts` |
| New | `docs/usability-accounting.md` |
| New | `quals/expected-effort.qual.tsx` |
| New | `quals/task-browser.qual.tsx` |
| New | `quals/usability-accounting.qual.ts` |
| New | `quals/usability-ui.qual.tsx` |
| New | `src/frontend/audio.d.ts` |
| New | `src/frontend/components/ExpectedEffortSelector.tsx` |
| New | `src/frontend/components/TaskBrowserControls.tsx` |
| New | `src/frontend/components/WalletResetHelp.tsx` |
| New | `src/frontend/sounds/wallet-empty.wav` |
| New | `src/frontend/sounds/work-start.wav` |
| New | `src/frontend/utils/accounting-persistence.ts` |
| New | `src/frontend/utils/accounting-validation.ts` |
| New | `src/frontend/utils/session-corrections.ts` |
| New | `src/frontend/utils/task-browser.ts` |
| New | `src/frontend/utils/task-effort.ts` |
| New | `src/frontend/utils/timer-policy.ts` |
| New | `src/frontend/utils/timer-sounds.ts` |

## New/changed guard sites

These are the explicit `if` sites touched by this batch (including retained guards on edited lines). Range filtering and assertions provide the remaining numeric/session restrictions. This dashboard/filter/sort pass removes the old four-branch task sort function and adds no `if` statements. Its comparisons, filter predicates and UI choices remain explicit; preference corruption has one locally resolved validation catch. No Cold Turkey guard was changed.

`src/frontend/components/TimerContainer.tsx`

```ts
if (result.newState === state) return;
if (mode === "breaking") { incrementBreaksSinceIntent(); logEvent("break_started"); }
if (mode === "working" && state.mode !== "working") void playTimerCue("work", `${state.sessionId}:${at}:work`);
if (end) onProductivityEvent?.(end, state.mode === "breaking" ? breakEndAt(state, at) : at, { balanceAtEnd: result.newState.savedBreakMinutes });
if (isBreakEmpty(state, at)) {
if (runMinutes) return Math.floor(runMinutes(currentTime) * 60);
```

`src/frontend/index.tsx`

```ts
if (isBreakEmpty(state, now)) void playTimerCue("empty", `${state.sessionId}:${state.breakStartTime}:empty`);
if (!TimerActions.canResetWallet(now)) return;
if (productivity.manualEntries?.some(entry => entry.operationIds.includes(command.id))) return;
if (command.action !== "delete" && command.data.kind === "wallet_reset" && !TimerActions.canResetWallet(at)) return;
if (nextState !== state) { setState(nextState); void saveState(nextState).then(result => assertLocal(result.success)); }
if (isLoading || state.mode !== "breaking" || state.breakStartTime === null) return;
if (result === null) return;
if (emptyHandled.current === id) return;
if (at > restoredAt.current) void playTimerCue("empty", id);
if (previous != null && ((previous < 0 && currentBreakBalance >= 0) || (previous >= 0 && currentBreakBalance < 0))) {
```

`src/frontend/utils/behavior-days.ts`

```ts
if (!events.some(item => time(item) <= at && item.type === "focus_started" && item.metadata?.behaviorVersion === 1)) return store;
```

`src/frontend/utils/break-analytics.ts`

```ts
if (from >= to) continue;
```

`src/frontend/utils/manual-accounting.ts`

```ts
if (command.action !== "delete" && command.data.kind === "wallet_reset" && !canResetWallet(at)) return store;
```

`src/frontend/utils/productivity.ts`

```ts
if (task.estimateMinutes === null) return null;
```

`src/frontend/utils/timer-actions.ts`

```ts
if (walletBalance(totalAvailableBreak) <= 0) return { newState: currentState };
if (result.newState === currentState) return result;
if (!canResetWallet()) return { newState: currentState };
if (mode === currentState.mode) return { newState: currentState };
if (mode === "breaking" && available <= 0) return { newState: currentState };
if (!canResetWallet(now)) return { newState: currentState };
if (state.mode !== "breaking" || state.breakLimitAt == null || now < state.breakLimitAt) return null;
```

`src/frontend/utils/accounting-persistence.ts`

```ts
if (raw === null) return;
```

`src/frontend/utils/session-corrections.ts`

```ts
if (!(store.sessionCorrections ?? []).length) return events;
if (end?.type === pairEnd) replacements.set(end.id, []);
if (state.sessionStartedAt === null || ["idle", "off_duty"].includes(state.mode)) return [];
if (taken > 0) slices.push({ ...slice, start: slice.end - taken * 60000 });
if (start === null) return 0;
```

`src/frontend/utils/timer-sounds.ts`

```ts
if (played.has(eventId) || typeof Audio === "undefined") return;
if (cue === "empty" && !getNotificationPreferences().breakThreshold) return;
```
