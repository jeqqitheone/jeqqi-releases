# Session lifecycle, tasks, and Lifetime Stats

1. **Initial state:** `feature/session-task-polish`; clean working tree.
2. **Changed files:** exact inventory below. No version, updater key, endpoint, dependency, signing, or Rust implementation changes.
3. **Session definition:** an explicit container beginning with Start Session and ending with End Session. Work, Break, Away, and Paused are intervals in that container. New sessions have persistent IDs; even equal timestamps cannot merge them. Focus intervals and legacy archives remain readable.
4. **Start Session:** enters Work, resets Session Stats, creates one session ID, and preserves the Break Wallet. A previously unarchived legacy Off Duty session is archived before its counters reset.
5. **End Session:** settles the active Work/Break interval, enters Off Duty, archives the session, and freezes both counters and elapsed duration. It preserves the wallet, including debt. Work-only automatic idle cutoffs also archive, including while Settings is open.
6. **Paused:** the new persisted mode is `tracking_paused`, displayed as Paused. It earns/spends no Break, credits no Focus or task time, and contributes no Away. Resume Work, Take Break, Away, and End Session remain available. The projected finish uses the pause timestamp. Paused has its own archived duration and does not add an interruption penalty; Behavior Score weights are unchanged.
7. **Previous Reset Session:** the UI action is Clear Break Wallet, followed by Confirm/Cancel. It preserves the session and its counters, while retaining the existing manual-wallet clear boundary. Legacy `session_reset` records and the old utility remain readable. New records carry the active mode so a wallet clear does not terminate Away/Paused history or stop native earning/spending reconstruction.
8. **Session Stats:** reset only on Start Session; settle through internal transitions; freeze on End Session and remain inspectable while Off Duty. A subsequent session starts at zero.
9. **Completed tasks:** disappear immediately from Tasks, retain their complete records, and appear in Task history. Reopen Task preserves recorded completion data; completion/reopen events preserve successive lifecycle timestamps. Existing Focus history and tags remain available below the archive.
10. **Task cards:** default to title, category/priority, progress, schedule badge, readable date, and Complete. Existing editors and subtasks live inside Edit. Completed records have no archive deletion action.
11. **Active task:** one prominent header badge; separate Due, Projected, and Margin cells; focus/estimate progress and existing estimate controls remain available.
12. **Schedule status:** On track is green, Tight amber, Past due red, and No due date neutral. Tight retains the existing 120-minute risk boundary. A projected finish beyond the deadline is Past due even when the date has not arrived. Missing projections are neutral Upcoming unless already past due. Progress stays blue and measures Focus/estimate only.
13. **Dates:** native numeric date/time editors remain available inside Edit. Read-only due dates use long month/day/year, with time when supplied. Projection includes date and time.
14. **Lifetime baseline:** earliest authoritative native Work evidence, using native Focus boundaries, legacy native archives, and the running timer. There is no hard-coded date. A legacy archive provides the baseline when detailed boundaries are unavailable.
15. **Imported Focus:** segment-only imported history is excluded from headline Lifetime Stats, including imports whose timestamps overlap native Work. Native Work totals use native boundaries rather than summing imported segments. Broader Analytics and Focus history retain imported segments.
16. **Manual history:** valid Work/Break on or after the baseline's local calendar date contribute to Lifetime Stats. Date-only manual entries have calendar-day precision. Earlier manual entries never move the baseline. Wallet adjustments/resets are excluded from Work and Break. Existing wallet semantics and broader historical totals remain intact.
17. **Compatibility:** optional session ID, end timestamp, pause timestamp, explicit-session marker, and paused duration are additive. Backup/restore validates new fields and accepts legacy records. Legacy `paused` still means Away. Midnight, task switching, idle policy, existing ratios, manual boundaries, and debt accounting have deterministic quals. Human-written comment lines were preserved.
18. **JavaScript quals:** 707 passing across 30 files, including 32 added cases. Superseded session-count/lifecycle expectations were updated; accounting and historical analytics regressions were retained.
19. **Rust quals:** 11 passing.
20. **Validation:** full JavaScript quals, Rust quals, frontend typecheck, Vite build, `cargo check --locked`, isolated Dev debug compile, npm audit, and `git diff --check` pass. Audit found zero vulnerabilities. Only isolated Dev was run. No production Tauri build, installer, install, or publication was performed.
21. **Visual review:** isolated Dev was identified through its native updater identity as availability `dev`, version `0.1.5`. Review covered light/dark, desktop and narrow layouts, Start/End, Work/Break/Away/Paused, fixed Paused projection, editable dates, completion/archive/reopen, and matched headline-card heights. Desktop content fits at 1000×760, 1280×720, and 1600×900; smaller 800×600 and 640×560 views use the existing vertical layout without horizontal overflow. Temporary Dev records were restored exactly and the review process stopped. No functional QA remains assigned to the user; copy carries the required human-review TODOs.

## Exact changed files

```text
docs/session-task-lifetime-polish.md
quals/behavior-lifecycle.qual.tsx
quals/headline-stats.qual.ts
quals/legacy-history.qual.ts
quals/lifetime-native.qual.ts
quals/local-history.qual.ts
quals/manual-accounting-ui.qual.tsx
quals/manual-accounting.qual.ts
quals/personal-ui.qual.tsx
quals/resume-work.qual.tsx
quals/session-lifecycle.qual.ts
quals/session-task-ui.qual.tsx
quals/streak-behavior-ui.qual.tsx
quals/timer-actions.qual.ts
quals/timer-focus.qual.tsx
src/frontend/components/ActionButtons.tsx
src/frontend/components/HeadlineStats.tsx
src/frontend/components/HelpText.tsx
src/frontend/components/HistoryView.tsx
src/frontend/components/ProductivityHub.tsx
src/frontend/components/SessionStats.tsx
src/frontend/components/TimerContainer.tsx
src/frontend/components/TimerDisplay.tsx
src/frontend/index.tsx
src/frontend/settings.tsx
src/frontend/style.css
src/frontend/utils/analytics-engine.ts
src/frontend/utils/behavior-days.ts
src/frontend/utils/behavior-score.ts
src/frontend/utils/behavior-session.ts
src/frontend/utils/break-analytics.ts
src/frontend/utils/data-backup.ts
src/frontend/utils/headline-stats.ts
src/frontend/utils/history-api.ts
src/frontend/utils/local-history.ts
src/frontend/utils/timer-actions.ts
src/shared/types.ts
```

The ignored `src-tauri/target/ui-review` directory contains review screenshots and the temporary review script. Generated updater-permission files were restored byte-for-byte after Cargo regenerated their line endings.

The native computer-use pipe was unavailable, so review used isolated Dev's WebView2 CDP connection. An automatic approval review initially rejected a repeated Dev launch while two newly added boundary quals were failing; the action was retried only after those corrections and passing checks.
