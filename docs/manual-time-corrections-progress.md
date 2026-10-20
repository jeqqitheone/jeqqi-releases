# Manual time corrections checkpoint

Newer checkpoint: [reorder, confirmation and desktop layout](./reorder-confirm-layout-progress.md).

This checkpoint extends the current uncommitted batch and [additional Salah reminders checkpoint](./additional-salah-reminders-progress.md). The user's selected behavior is now qualified: the large Working clock displays cumulative corrected session Work. Version remains 0.1.10. No commit, installation, executable launch, signing, publication, production-profile access or real Cold Turkey command occurred.

## Main-task checklist

- [x] **Authoritative correction model:** new manual Work entries carry explicit source/reason, session or historical scope, task attribution, treatment and any known intervals. Raw timer events remain intact; projections apply auditable corrections.
- [x] **Work/session/task consistency:** the required 25m Work + 25m recorded Pause becomes 50m Work, 50m task Focused Work and 50m Elapsed, with effective Pause 0m and mode still paused. Resume plus five minutes produces 55m for all three. The large Working clock uses cumulative session Work.
- [x] **Active timer continuity:** 35m active Work + 15m correction displays 50m, then 60m after ten further minutes. The live Work segment and start time remain intact; native wallet earning is not duplicated.
- [x] **Elapsed and historical chronology:** recorded Pause/Away/Break reclassification does not add wall-clock time twice. Explicit additional historical intervals integrate where supported. Missing timestamps do not invalidate otherwise supported elapsed time; genuinely unobserved gaps retain a marked known lower bound.
- [x] **Wallet, debt and grace:** corrected Work earns at its selected ratio; reclassified Break refunds actual consumption while accounting for grace. Debt analysis uses the corrected interval. Continuing Break budgets, delayed confirmation and reversal retain durable grace compensation records.
- [x] **Reversal and audit history:** corrections appear with scope, treatment, timing and source in adjustment history. Deletion reverses their effects once. Timed corrections use reversal and replacement; dependent corrections from the same live Break reverse newest first, with the older Delete action disabled and explained.
- [x] **History, lifetime, analytics and estimates:** session archives, lifetime totals, task focus, Pause/Away/Break durations, debt metrics, completion ratios and projected finish use corrected values without adding the ledger twice. Reversals update those projections.
- [x] **Persistence and compatibility:** reload, startup recovery and full backup/restore retain corrections and session baselines. Legacy date-only entries keep their accounting without invented timestamps or session assignment. Salah and Off Duty are excluded from automatic reclassification.
- [x] **Existing behavior preserved:** manual correction creates no task-completion reward, fake task completion, new session or task switch. Prior header/calendar, Salah reminders and acknowledgement-based lock work remain in the uncommitted batch.
- [x] **Qualification and integrity:** 2,003 JS quals across 117 files pass, along with typecheck, production/Dev builds, locked debug and Windows release Cargo checks, version validation, dependency audits, production Dev-exclusion, original-comment preservation and whitespace checks.
- [x] **Fresh isolated Dev executable:** successfully built and verified below without launching. Existing Dev executables were preserved, and production frontend output was restored afterward.

## Root cause

There were two separate issues. The Add Work handler applied the manual ledger entry and task/wallet deltas, but it did not update the timer's `totalWorkTime` session accumulator. Session Stats therefore continued using the old native baseline. The real App qual reproduced 25m instead of 50m immediately after adding the missing 25m. The large Working display also used only the current live run; the user explicitly selected cumulative corrected session Work for that display.

Elapsed did not contain a blanket rule rejecting manual entries. Its duty sampler marks gaps when the runtime changes or consecutive observations are more than 30 seconds apart. Previously, one unsupported gap made a run return null, and one null run made the entire task Elapsed unavailable. Date-only manual Work entries supplied no interval that could resolve chronology. The App qual reproduced Unavailable with the paused interval represented by a long observation gap. The correction now supplies its recorded interval, and the elapsed projection combines known duty windows, closed native mode intervals, tracked Work segments and correction timing, counting their union once. Other genuinely unresolved intervals remain excluded and visibly marked rather than discarding all known time.

The required scenario was qualified in the shared accounting layer and through the real App component with synthetic timer/storage fixtures. These are interaction/state quals, not a launched desktop or pixel-rendered verification.

## Correction model and user behavior

New entries retain the existing manual ledger identity, operation IDs, revisions, timestamps and deleted state. Optional `correction` metadata identifies `manual-correction` / `user-adjustment`, session ID/start or historical scope, `reclassify` / `additional`, and precise interval slices when known. Each slice records its original classification and any original Break grace interval.

Adjust Time defaults to using recent tracked time when a sufficient matching amount is available. Candidates are recent recorded Pause, Away or Break in the selected current session/date and task context, excluding already corrected slices and reset boundaries. The newest eligible time is used first. The preview shows exactly which intervals will be corrected; confirmation retains those selected intervals even if time advances. Current session versus Historical Work and the existing task selector keep attribution explicit.

Added historical Work can use an exact start/end, immediately before the current tracked period, or unspecified timing. Explicit ranges must match the duration, be in the past and avoid recorded native intervals. Unspecified time changes Work accounting while its preview/history explains the chronology limit. No timestamp or additional elapsed duration is inferred from a date-only entry.

Session baselines store the already included manual Work and Break amounts. Reconciliation applies only the difference between those baselines and the current ledger projection. The current live Work segment is preserved. Session archival stores raw totals, while history and lifetime readers apply the same ledger projection once. Startup reconciliation uses the persisted ledger, and existing full backups include the new fields and records.

Timed corrections are immutable: Delete reverses them, and a replacement can then be added. Existing legacy/unplaced entries retain editable behavior. Command replay is idempotent. Multiple dependent corrections to the same live Break must reverse newest first; independent corrections do not acquire that restriction. Grace compensation entries are associated, read-only audit records rather than separately editable wallet entries.

## Wallet, analytics and legacy handling

Manual Work earns `minutes / ratio`. Reclassified Break additionally refunds the amount actually spent, excluding its grace interval. Continuing Break state receives the corrected budget. Where later grace use differs from the original native trajectory, associated wallet-adjustment records preserve that difference durably, including undo after further Break or resumed Work. The qualified cases include repeated newest-first reversals and time passing between preview and confirmation.

Raw wallet snapshots and raw timer events remain stored. Debt analysis moves a known correction's wallet effect to its actual interval and neutralizes its later ledger posting, preventing a duplicate credit. Effective Pause/Away/Break intervals omit reclassified time. Work metrics, task Focused Work, ratios, estimate accuracy, projected finish and completed-run focus projections use the correction. Manual adjustments do not create reward grants.

Legacy entries remain valid and keep their original task/lifetime/wallet effects. A date alone is insufficient to attach an old entry to a session or extend elapsed time. Supported recorded chronology remains available around it. Where only part of a task's chronology is known, the UI displays `Elapsed ≥` the known duration and explains the excluded unobserved interval. Exact turnaround aggregates exclude incomplete lower bounds. No claim is made that missing historical chronology can be recovered without evidence.

## Exact files changed in this task

Application source: 14 existing files and 3 new utilities.

- `src/frontend/index.tsx`: shared adjustment handler, corrected session persistence and cumulative Working display.
- `src/frontend/components/ManualAccounting.tsx`: scope/treatment/timing controls, interval preview/history, reversal rules.
- `src/frontend/components/TaskElapsed.tsx`: known lower-bound display and projected completion rows.
- `src/frontend/utils/accounting-validation.ts`: persisted session baseline validation.
- `src/frontend/utils/analytics-engine.ts`: corrected interruption and duration metrics.
- `src/frontend/utils/break-analytics.ts`: correction-aware debt projection and ledger posting identification.
- `src/frontend/utils/headline-stats.ts`: lifetime accounting without duplicate projected deltas.
- `src/frontend/utils/local-history.ts`: corrected archive/aggregate/summary views and raw archival totals.
- `src/frontend/utils/local-startup.ts`: ledger-to-session reconciliation at startup.
- `src/frontend/utils/manual-accounting.ts`: correction metadata validation and shared manual totals/refunds.
- `src/frontend/utils/session-corrections.ts`: effective Pause/Away/Break interval subtraction.
- `src/frontend/utils/task-elapsed.ts`: supported chronology union, partial readings and corrected completion projections.
- `src/frontend/utils/timer-actions.ts`: clear prior manual baselines when a new session starts.
- `src/shared/types.ts`: optional timer/session projection baselines.
- `src/frontend/utils/work-correction-data.ts` (new): correction types, timing validation, union and Break refund calculations.
- `src/frontend/utils/work-adjustments.ts` (new): planning, session reconciliation, atomic correction/reversal and grace accounting.
- `src/frontend/utils/work-wallet-projection.ts` (new): effective historical debt trace.

Qualification and reporting:

- `quals/work-adjustments.qual.ts` (new): 18 accounting/chronology/persistence/reversal quals covering the requested cases.
- `quals/manual-accounting-ui.qual.tsx`: required real App correction/resume sequence and corrected session expectations.
- `quals/personal-ui.qual.tsx`: cumulative Working clock expectation authorized by the user.
- `quals/task-elapsed.qual.ts`: retain supported lower bounds around genuinely unobserved gaps.
- `docs/manual-time-corrections-progress.md` (new): this checkpoint.
- `docs/additional-salah-reminders-progress.md`: link to this newer checkpoint.

No native source, dependency or version change was required for this task. Existing human comments were preserved exactly. No new explicit `if` statements were added to application code; existing guards were reused, and obsolete early-return restrictions were removed.

## Validation

- Full JS: **2,003 passed across 117 files**, `npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`.
- New correction group: **18 passed**, including both variants of delayed reversal, grace compensation and the required 50m to 55m scenario.
- Typecheck: `npm.cmd run typecheck` passes.
- Production Vite: **234 modules**; isolated Dev Vite: **257 modules**. Both pass. Production output was rebuilt after the Dev executable finished.
- `cargo check --locked --manifest-path src-tauri/Cargo.toml` and the Windows MSVC release-profile check pass. Rust source was unchanged in this task, so Rust quals were not rerun.
- Exact release version validation: **0.1.10**, pass.
- Production and full dependency audits: **0 vulnerabilities** each. Both completed after network authorization; the full audit was initially rejected by automatic review and subsequently approved after verifying the lockfile contained only public registry dependencies.
- Original comment tokens preserved in **332 baseline source/qual files**; AGENTS.md hash unchanged. No introduced trailing whitespace; `git diff --check` passes. Existing whitespace was preserved.
- Final production output excludes Dev layout/simulation assets and controls, includes the new correction UI, and retains the exact Aqsa audio hash `133c6f7e80699c7c7120bb8f372d73925d0f83048ad37fd2862c70c1f9884016`.
- No rendered/native/audio checks or desktop executable launch were performed. Browser/native control surfaces were unavailable. All runtime assertions above use synthetic fixtures and React interaction/state quals.

## Fresh isolated Dev executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-time-corrections.exe`

- Product: **J.E.Q.Q.I. Dev**; identifier: **com.jeqqi.desktop.dev**; version: **0.1.10**.
- Size: **22,880,256 bytes**; modified UTC: **2026-10-16T00:55:27.6066160Z**.
- SHA-256: **c00d8cbbeb21529f33bd8c3e541f904c23f9d7f59050a71cb1784177aa9b284c**.
- Signature: **NotSigned**. PE header, embedded Dev identity and product metadata verified without launching.
- Build: `cargo tauri build --no-bundle --config src-tauri/target/time-corrections.dev.conf.json -- --locked`, with `JEQQI_DEV_WALLET=1` and `CARGO_TARGET_DIR=src-tauri/target/isolated-dev`; exit code 0.
- The temporary ignored config differs from the existing Dev config only in output binary name. Previous Dev executables were preserved. No installer/updater bundle was created.
