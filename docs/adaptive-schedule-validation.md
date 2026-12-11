# Adaptive Lifestyle and Automatic Fasting Schedule

November 5, 2026. This work extends the existing uncommitted checkout. Installed production J.E.Q.Q.I. v0.1.14 and its data were not modified. No installed or isolated Dev executable, privileged service or native enforcement window was launched. No commit, version change, signing, installation, deployment, cloud upload or synchronization was performed.

The feature is disabled by default. Entry: **Settings → General → Timer & Sessions → Open Adaptive Schedule**. Saving preferences is explicit; previewing a timetable does not enable the feature or assert that sleep, fasting or an activity occurred.

## 1. Scheduling architecture

Seven small modules separate configuration/types, civil-time conversion, fasting classification, deterministic planning, validated storage, occurrence actions and reminder transport. They reuse existing prayer calculations, calendar preferences, timer actions, Web Locks, notification boundaries and full-backup transactions. The [compatibility inventory](adaptive-schedule-compatibility.md) was recorded before implementation.

`planSchedule` is a pure bounded candidate solver. Protected prayer windows and fixed local appointments are placed first; sleep opportunity is reserved; flexible roots and their relative dependents are then considered by priority. Candidate costs favor valid dependent chains, existing placement, preferred start, preferred duration and practical meal spacing. Conflicting fixed commitments remain visible. This is deterministic planning, not a globally optimal constraint solver.

## 2. Adaptation and minimal movement

The running feature calculates fourteen days ahead. The interface offers seven-day, fourteen-day and thirty-one-day views, tomorrow and representative seasonal previews. Custom activities support weekday/date/range recurrence and fixed, flexible or relative timing. Preparation, travel and cleanup reserve real occupied intervals. Capacity-derived durations can use an available forty-minute opening instead of unnecessarily reducing a forty-five-minute activity to its thirty-minute minimum.

Relative dependent chains influence flexible parent placement. Changing a fixed gym anchor updates a dependent shower; unrelated placements are favored and retained when feasible. Before/after changes and one-day overrides are shown. Elapsed, reported-complete, active and explicitly postponed occurrences retain stable identities and original timestamps.

## 3. Seasons, DST and location

Prayer anchors use the existing saved location, IANA timezone, calculation method, Asr method and adjustments. Actual timestamps determine elapsed duration. Fixed 15:00 appointments retain their local clock time across DST, while prayer-relative events follow their new calculated timestamps.

Nonexistent local appointments are reported rather than silently shifted. Repeated local times select the earlier occurrence and display a review notice. Both offsets are retained by the conversion helper. Non-hour offsets are qualified. Historical occurrences retain their original timezone; future plans use the new configuration. Intl formatters are reused by timezone to avoid repeated formatter construction.

## 4. Tahajjud and sleep

Default wake is thirty minutes before Fajr, with optional twenty-minute Tahajjud. Sleep opportunity defaults to 510 minutes, a configurable twenty-minute latency and twenty-minute wind-down. The configurable adult minimum starts at 420 minutes. Bedtime is planned backward around protected obligations, with optional split/post-Fajr sleep and an explicit morning boundary.

Sleep opportunities are proposals, never measured sleep. A residual target deficit is reported instead of creating a few-minute nap; new segments require at least forty-five minutes of opportunity. Fixed appointments and Salah are never silently shortened to claim the target was met. Infeasible targets show conflicts and alternatives. See the [evidence assessment](adaptive-schedule-evidence.md) for the distinction between health guidance, preferences and engineering heuristics.

## 5. Meals

Breakfast defaults to twenty-five minutes within twenty to thirty; lunch and dinner default to thirty-five within thirty to forty-five. Durations, preparation, cleanup, travel, priorities and windows are editable. These are convenience defaults, not scientifically proven meal lengths.

Placement respects wake, protected sleep, prayers, appointments and latest starts. Flexible meals have a soft three-hour spacing preference; an explicit relative Iftar/dinner arrangement takes precedence. Latest boundaries and buffers remain hard constraints. There is no nutritional prescription or invented religious cutoff.

## 6. Hybrid enforcement

The default warning is ten minutes before start. An occurrence supports explicit start, one ordinary fifteen-minute postponement, one reasoned deadline exception within the total extension cap, dismissal and a configurable reminder/persistent/prominent in-app boundary. A proposal lists changed dependents, new and latest starts, remaining allowance and conflicts. Sleep and other fixed commitments are not moved by an exception.

The default pause-on-start policy is OFF. When explicitly enabled, clicking **Pause tracking and start** invokes the existing timer's Pause Tracking action. The activity record is committed only after the saved timer confirms tracking-paused for the same session. There is no new earning mode and no automatic resume. A recovery action disables personal interruptions with an owner reason and retained audit.

Prominent interruption is limited to the application. No operating-system lock, multi-monitor lock overlay, privileged enforcement or general Cold Turkey unlock is implemented. Existing Salah enforcement takes priority.

## 7. Fixed anchors and custom activities

The editor includes name, category, enabled state, preferred/fixed time, earliest/latest starts, duration bounds, priority, preparation/travel/cleanup, relative anchor/edge/offset, recurrence, notifications, enforcement and mock access request. Gym, school, travel, household, hygiene, worship and other personal activities share this model. Different weekday/weekend routines can use separate recurring activities or one-day overrides. Disabling a recurring activity preserves its identity and prior history.

## 8. Free Period

The initial proposal is ninety minutes, with a sixty-to-ninety-minute range. Its duration, placement, recurrence and other fields are editable. It competes for remaining personal time after higher-priority commitments. Failure to fit is visible, not resolved by deleting protected sleep.

It is independent of earned Breaks: no wallet spending, debt, Work credit, reward, task completion or forced session termination is introduced.

## 9. Ramadan planning

When optional fasting planning is enabled, projected Ramadan days automatically replace breakfast/lunch with Suhur and Iftar, place Iftar exactly at calculated Maghrib, optionally anchor dinner afterward and recalculate available personal/sleep time. Custom nighttime worship can be represented as an ordinary fixed/relative activity.

Suhur preparation/eating/cleanup finish at Fajr. Coordinated fasting wake moves earlier when the configured Tahajjud and Suhur need more than thirty minutes. Disabling coordination preserves the selected wake and reports the conflict. Iftar shares the Maghrib planning window and cannot bypass the existing Salah lock. Daytime fasting exercise generates an advisory; fixed gym appointments are not silently moved.

## 10. Voluntary fasting

Optional weekly days, White Days, Arafah, selected Muharram 9/10/11 and selected Shawwal dates or an explicit Shawwal 2–7 proposal operate without daily activation. Multiple matching reasons create one date-level plan, not duplicate fasts. No selection automatically records an observed fast. A one-day not-fasting override preserves the later recurring pattern.

## 11. Custom fasting dates

Custom rules support explicit Gregorian dates, weekdays, annual Gregorian/Hijri selections, start/end recurrence limits, notes and explicit date confirmation. Existing rules can be edited. One-day overrides and owner-reported observed/not-observed history remain separate. Removing a future rule does not remove elapsed occurrences or prior observation reports. Reports cannot be generated automatically by previews.

## 12. Moon-sighting confirmation

The saved Islamic calendar method and adjustment provide projections. An owner can enter a chosen authority and a twenty-nine/thirty-day Ramadan range. A materially incompatible range is retained for review instead of relabeling unrelated months. Valid explicit boundaries define the following Eid exclusion. Replanning changes future proposals while elapsed occurrences and observation reports remain stored.

There is no automated moon-sighting service, external authority verification or inference of personal religious/medical eligibility.

## 13. Fasting exclusions and sources

Ordinary plans exclude Eid al-Fitr, Eid al-Adha and Dhul Hijjah 11–13, including White Day thirteen. A conflicting custom entry remains stored and reviewable. There is no generic Hajj override; the specific sacrifice-related exception is not treated as universal permission.

The [evidence document](adaptive-schedule-evidence.md) links Qur'an 2:187, the relevant Sahih collections, White Days/weekday reports, the Shawwal report and official Ibn Baz/Dar al-Ifta explanations. It distinguishes scholarly options from hadith grading and records an unresolved suggested URL instead of claiming it was verified. No new Qur'an quotation or motivational attribution was invented.

## 14. Cold Turkey access policy

Access evaluation is pure, synthetic and always returns `authorized: false`. Built-in meals and Free Period can produce a time-bounded selective YouTube preview only while explicitly active, in an eligible non-earning timer mode and outside Salah. Custom labels cannot grant permission. Preview windows are capped separately at ninety minutes for meals and 180 for Free Period, even if planning durations are longer.

Existing earned-Break authorization remains in the existing independent controller policy. The schedule does not disable a general Work block, issue IPC commands, start/stop Cold Turkey, generate passwords, install services or claim live activation readiness. Actual selective access still requires a separately authorized and demonstrated safe controller backend.

## 15. Conflicts and recommendations

Conflicts identify the affected activities, explanation, recommended adjustment, alternatives and whether review is required. Cases include overlapping fixed appointments/prayers, short sleep, unavailable activity windows, missing/cyclic dependencies, DST gaps/folds, fasting-date exclusions and daytime exercise. A blocked postponement lists the protected commitment it would overlap.

Changing an anchor does not authorize a cascade through immutable history or protected sleep. Some infeasible candidate arrangements require explicit owner changes; the planner does not claim to solve every globally feasible combination.

## 16. Existing Work economy

The engine, recurrence, fasting, preview, reminder and activity-report modules never mutate core accounting records. The only optional connection to the timer is an explicitly clicked existing Pause Tracking action. Genuine Work preceding that action is settled by the existing timer once; the personal activity earns nothing.

Quals cover Work, Break, Away, idle, Off Duty and tracking-paused eligibility, Salah holds, wallet/debt/recovery regressions, history, manual corrections, repeated delivery, reload and backup/restore. In the rendered enabled workflow, two existing minutes of Work settle once at the saved ratio; ten subsequent personal minutes produce zero additional Work or wallet credit. Reporting finished leaves tracking paused.

The dedicated page uses the same task-duty handling as Settings for any genuinely ongoing session. Visiting a planning page is not permission to rewrite accounting or end the session.

## 17. UI and approved-layout preservation

A dedicated page provides Today, Week, Activities, Preferences, Fasting and History. Timeline cards show actual reserved intervals, buffers, timezone, planned/reported status and placement explanation. Previous-evening starts include their date. Previews, conflicts, overrides, custom editors and observation controls use the existing theme variables.

The only Settings placement change is a General-category link. The main header, Salah/streak/calendar arrangement, navigation row, restored left workspace, task scrolling, freeform layouts, Settings category structure and Focus Mode are preserved. No schedule panel is inserted into the dashboard. The optional due-activity prompt is a portal and contributes no layout height when absent.

Rendered checks include five sizes/themes, expanded sections, labeled form fields, keyboard view navigation, unsaved-navigation cancellation, saved/reloaded settings and multiple custom dates. Separate normal-browser checks cover account-scoped guest storage without a native bridge or cloud data requests.

## 18. Persistence, restart and recovery

The versioned local key is `jeqqi.adaptive.v1`. Strict schema/finite-time/identifier/range validation occurs before writes. Web Locks serialize updates; compare-and-set rejects stale writes. Occurrence stages are claimed before notification transport, so repeated renders/tabs/restarts do not repeat a stage. Unconfirmed notification delivery is audited rather than reported as a displayed banner.

Expired windows or stale starts do not replay enforcement after downtime. Salah suppresses personal prompts and holds reported activity timing without extending access expiry. History is never silently pruned. Unsupported or malformed schedule data stops the feature visibly; original bytes remain available for recovery.

Full local backup validates and restores the schedule using the existing transaction. Old backups remain compatible and omit the absent feature key; restoring an old backup clears the newer optional schedule key rather than mixing unrelated state. The native snapshot allowlist accepts only this exact additional key. No Firestore rule, service scope, consent or cloud pointer changed.

Stored-event/audit limits are explicit validation limits, not an unlimited archive. Reaching one fails visibly and requires review/export; it does not silently discard history.

## 19. Validation evidence

Detailed command logs and JSON/screenshot evidence are under `src-tauri/target/adaptive-*` and the existing rendered qualification directories. The final artifact and result summary follow below.

The JavaScript suite uses four workers to avoid host contention. A run performed alongside several headless browsers hit five-second timeouts; it is not counted as passing. A source-rendered run interrupted by a Vite source reload is likewise not counted. The source-frozen reruns passed. Isolated Node timer harnesses mock the newly mounted prompt UI; their original accounting assertions remain intact. Separate real headless browser workflows qualify the enabled prompt integration.

Windows credential/DPAPI quals initially failed inside the restricted sandbox. Repeating the same synthetic quals with authorized OS access passed; they did not inspect production credentials or invoke Cold Turkey. Headless rendering and mock transport are not native Windows banner, audio or human-interaction verification.

## 20. Files changed in this task

- New engine/storage: `src/frontend/utils/adaptive-{types,time,fasting,plan,store,actions,runtime}.ts`.
- New UI: `src/frontend/components/AdaptiveSchedule.tsx`, `AdaptivePrompt.tsx`, `adaptive-schedule.css`.
- New entry points: `src/frontend/adaptive.html`, `adaptive.tsx`, `browser/adaptive.ts`.
- Existing integration: `TimerContainer.tsx`, `settings.tsx`, `utils/data-backup.ts`, `src-tauri/src/cloud_backups.rs`, `vite.config.mts`, `vite.web.config.mts`.
- New quals: `quals/adaptive-{schedule,runtime,reliability,delivery}.qual.ts`.
- Existing qual harness/inventory updates: `quals/timer-focus.qual.tsx`, `quals/combined-refinement.qual.tsx`, `quals/element-inventory.qual.ts`, `docs/element-layout-source-inventory.json`.
- New rendered/audit scripts: `scripts/qual-adaptive-{rendered,runtime-rendered,web}.mts`, `scripts/audit-adaptive-branches.mts`, `scripts/verify-adaptive-artifact.mts`.
- Expanded production exclusion: `scripts/qual-layout-production.mts` covers the new page.
- New documentation: this report, compatibility inventory, evidence assessment and [every explicit if statement](adaptive-schedule-branches.md).

The many other existing uncommitted features remain in place; this list identifies this task's integration points rather than presenting the entire accumulated batch as newly written.

## 21. Isolated Dev artifact

The existing trusted isolated build helper uses `com.jeqqi.desktop.dev`, a unique executable name, locked/offline Cargo dependencies and source-before/after hash verification. It produces no installer or updater artifact. The existing checkout version is retained; this is not a production release. The verified artifact receipt is recorded in the final results below.

## 22. Remaining limitations and authorization boundaries

- The solver minimizes a bounded placement cost; it does not prove global optimality or infer actual sleep/fasting.
- Reminder delivery requires the application/page process to remain running. Its renderer checks every fifteen seconds and on focus/storage changes. Native minimized-window timer throttling, real sleep/wake delivery and Windows suppression were not interactively verified under the no-Computer-Use/no-launch restriction. No terminated-process background daemon is claimed.
- No real banner, Adhan audio, Salah overlay or Cold Turkey command was triggered. Existing native enforcement remains authoritative.
- No live selective YouTube permission, protected-controller activation, OS lock or service installation is authorized or implemented by this feature.
- Moon-sighting confirmation is owner-entered. Personal health/exemption decisions and the specific Hajj exception require the chosen qualified authority.
- Automatic backups/synchronization and real-data cloud uploads remain unchanged and disabled in synthetic qualification profiles. No Firebase configuration or deployed web application was changed.
- Production installation, controller activation and any stronger enforcement require separate authorization. The new executable is left unlaunched as requested.

## Final verified results

| Qualification | Result |
| --- | --- |
| Full JavaScript, including the English gate | 2,484 passed across 175 files; fifty new adaptive cases |
| Rust application library, locked/offline | 66 passed |
| Controller, locked/offline, synthetic fixtures | 44 passed plus the Windows cross-process authorization qualification |
| Frontend typecheck | Passed |
| Locked/offline Cargo check | Passed |
| Production frontend and browser builds | Passed |
| Production Dev exclusions | Dashboard, Settings and Adaptive Schedule passed; no editor metadata, shortcuts or layout-storage access |
| Approved dashboard/header | Thirteen source and thirteen built cases passed; baseline geometry and accounting preserved, page scrolling absent |
| Existing Settings/Focus workflow | Five source and five built cases passed |
| Focus states/themes/viewports | Thirty-eight source cases passed |
| Freeform editor/recovery | Forty-eight source and forty-eight built checks passed |
| New schedule UI | Five source and five built size/theme workflows passed, including expanded fasting settings, labels, keyboard order, draft protection and persisted custom dates |
| Explicit personal activity | Two built workflows passed: default no automatic pause, and explicit existing tracking-pause/start/reload/finish with actual wallet, Focus, economy, corrections, reset and check-in fields preserved |
| Browser-only schedule | Three sizes passed without a native bridge, Dev controls or Firestore data requests |
| npm audit | Zero reported vulnerabilities |
| Native Cargo audit | Zero entries in the vulnerability category; seven existing informational/yanked warnings remain |
| Controller Cargo audit | Zero reported vulnerabilities or warnings |
| Artifact integrity | All 367 recorded source hashes and the copied executable match; zero source mismatches |

The seven native dependency warnings are `proc-macro-error` 1.0.4, `zbus_names` 4.3.4, `zvariant` 5.15.0 and `zvariant_derive` 5.15.0 (unmaintained); `glib` 0.18.5 (an existing unsound-iterator advisory in the non-Windows GTK dependency path); and yanked `async-executor` 1.14.0 / `yoke-derive` 0.8.3. These are not represented as a completely warning-free security audit. No unrelated dependency migration was made. Existing Vite dynamic-import and web chunk-size advisories also remain non-fatal build warnings.

Artifact:

```text
C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\ui-overhaul-artifacts-20261105T203812Z\jeqqi-dev-ui-overhaul-20261105T203812Z.exe
SHA-256: 126A7FF41581B4E3C7A093124B4578BA2A13FA094F82CDED92FFBF2E768F8EC7
Bytes: 24455168
Identity: com.jeqqi.desktop.dev
Launched: false
Signed: false
Updater artifacts: false
```

`artifact.json` and `source-hashes.json` are beside the executable. `src-tauri/target/adaptive-validation-summary.json` records the consolidated machine-readable checkpoint. `scripts/verify-adaptive-artifact.mts` repeats receipt/hash/source/rendered-result checks.

Installed production reports version 0.1.14. Its executable still has SHA-256 `91C40892245D405C58AA224B87E0E729F7D92D6B0A961D151619108FCB1B4661`, matching the pre-task baseline. Its profile was neither opened nor written. HEAD remains `ad9f3793181e946e659beeaecd83c65da09dc2d1`; all feature work remains uncommitted.

The implementation's 57 explicit if statements are individually listed in the branch audit. Existing human-written comments and permanent AGENTS.md rules were not rewritten.
