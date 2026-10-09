# Break debt grace

This local change leaves the published v0.1.7 release untouched. It preserves the existing uncommitted School YouTube native Delay-break batch.

## Accounting

Break Debt Grace Period is a nonnegative integer duration in seconds in Settings / Timer & Session. It defaults to 60; 0 gives immediate debt. The preference applies to new Break episodes. Changing it does not change a persisted episode's deadline.

An active Break continues through zero. Its signed effective wallet stays at zero during grace, then decreases from the grace deadline. For example, +10 seconds, 10 seconds of Break, 60 seconds of grace, and 20 more seconds of Break leaves -20 seconds. All 90 seconds remain normal elapsed Break; grace creates neither wallet spending nor additional elapsed time.

The existing `breakLimitAt` field is retained for data compatibility as the zero-balance timestamp, not a mode-change cutoff. `breakGraceEndsAt` persists the absolute deadline. `breakGraceUsed` is sticky across accounting settlements, so restoring positive credit after grace starts cannot earn another grace within that same continuous Break. A Break starting in existing debt spends immediately.

Work repays the signed balance at the configured ratio. Away, Pause Tracking, and Off Duty settle the outgoing Break and end its grace; their elapsed time does not spend the wallet. Windows system idle detection still applies only to Work. Input activity does not reset or control Break grace.

Wallet-empty remains a single episode marker and sound cue. It does not end Break. Debt-began is emitted only after the projected signed balance becomes negative; its boundary timestamp and balance describe the actual zero crossing after grace. Repayment uses its actual timestamp. Reload does not invent historical debt events for legacy negative balances.

Break history records zero/grace boundaries so analytics retain the flat zero interval. Local-day samples include those recorded balance boundaries. Break corrections remove elapsed time but refund only time that actually spent the wallet, excluding grace. Existing signed balances, optional legacy fields, backup/restore, and timestamp reconstruction remain supported.

## Removed causes and additional reproduced issues

- Removed `expireBreak`, its automatic Pause transition, the elapsed-time cap, and the zero/debt prohibition on taking Break.
- Preserved exact zero anchors for fractional manual wallet credit.
- Qualified and prevented grace renewal after positive credit and another settlement.
- Qualified and prevented refunds for unspent grace in Adjust Time.
- Qualified and corrected delayed-Resume debt timestamps and stale-clock negative Work projections.
- Qualified and corrected interpolation of phantom debt into the previous local day during grace.

## Conditional scope

No input-activity branch was added. The existing wallet-exhaustion effect now only records the marker; its guards still wait for loading/Break/start validity, the zero timestamp, and one handling per episode. The debt effect retains its actual-sign-crossing guard and chooses the persisted Break boundary or Work repayment time. The new `recordWalletEmpty` guard refuses a non-exhausted state or an already-recorded episode. Duration and persisted-field validation use assertions. Settings displays an error when validation/loading/saving fails rather than repairing the input. The shared grace-overlap calculation is used by wallet projection, corrections, and historical analytics.

No School pass duration, Cold Turkey command, eligibility policy, quota, cooldown, Strict Mode, configured block name, or native controller was changed by this accounting work.

## Exact file scope

These 31 files contain changes from this request. The shared `data-backup.ts` file preserves its prior School diff and adds only the grace-validator import and call. The other 19 pre-existing School files remain byte-for-byte unchanged from the starting worktree.

```text
docs/break-debt-grace.md
quals/behavior-days.qual.ts
quals/behavior-lifecycle.qual.tsx
quals/break-grace-ui.qual.tsx
quals/break-grace.qual.ts
quals/debt-events.qual.tsx
quals/fixtures.ts
quals/personal-ui.qual.tsx
quals/timer-actions.qual.ts
quals/timer-focus.qual.tsx
quals/usability-accounting.qual.ts
quals/usability-ui.qual.tsx
src/frontend/components/BreakGraceSettings.tsx
src/frontend/components/TimerContainer.tsx
src/frontend/components/TimerDisplay.tsx
src/frontend/index.tsx
src/frontend/settings.tsx
src/frontend/utils/accounting-validation.ts
src/frontend/utils/behavior-days.ts
src/frontend/utils/behavior-session.ts
src/frontend/utils/break-analytics.ts
src/frontend/utils/break-grace.ts
src/frontend/utils/data-backup.ts
src/frontend/utils/headline-stats.ts
src/frontend/utils/local-records.ts
src/frontend/utils/local-startup.ts
src/frontend/utils/productivity.ts
src/frontend/utils/session-corrections.ts
src/frontend/utils/timer-actions.ts
src/frontend/utils/timer-policy.ts
src/shared/types.ts
```

## Validation and Dev artifact

- 1,182 JavaScript quals across 52 files, including 38 new grace quals, passed.
- 28 Rust quals passed. Frontend typecheck, Vite build, locked Cargo check, Windows release-profile check with native quals compiled, and exact v0.1.7 validation passed.
- Diff checks and added-file whitespace checks passed. Original source/qual comment lines were preserved verbatim. Cargo, release metadata, permissions, Node metadata, and git index remain unchanged.
- Full npm audit retains one pre-existing high-severity development dependency advisory for source-map-js; production-only audit reports zero vulnerabilities. No dependency changes were made.
- Isolated debug/no-bundle Dev compile passed. Fresh executable: `src-tauri/target/ui-polish-dev/debug/jeqqi-dev-debt-grace.exe`. It identifies as J.E.Q.Q.I. Dev, version 0.1.7, with com.jeqqi.desktop.dev configuration. SHA-256: `75BEE7FB14F3FFF196BF4FDF481DACE78B311C0697EBE33521D9ACA09400176E`.
- The executable was not launched. No production installer, signing, private-key access, real Cold Turkey command, production-data change, staging, commit, tag, push, or publication was performed.
