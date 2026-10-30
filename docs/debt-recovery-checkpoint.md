# Completed checkpoint

This batch is complete. The current results, artifact and limits are in [debt-recovery-report.md](debt-recovery-report.md), [debt-statistics-audit.md](debt-statistics-audit.md) and [debt-recovery-validation.json](debt-recovery-validation.json). The unfinished development notes below are retained as historical working notes, not current status.

# Debt recovery development checkpoint — October 29, 2026

This is an unfinished, uncommitted development batch. Keep installed production v0.1.12 and every owner profile untouched. No commit, version bump, signing, installation, publication, tag or push is authorized. The owner explicitly superseded the standalone-reference request: implement independently inside the existing accounting architecture; do not import a reference file.

## Existing state and evidence

The entire previously uncommitted integration/calendar/notification/task-order batch is retained. Source/prose before copies and SHA-256 hashes are under `src-tauri/target/debt-recovery-20261029-191805/before`; `src-tauri/target/current-debt-recovery.txt` points to that evidence directory. Production executable/shortcut hashes are in its `production-boundary.json`. All qualification records are synthetic. No owner data has been queried to attribute a particular live zero; the statistic audit currently establishes calculation/source behavior and synthetic reproductions.

The permanent final section of AGENTS.md requires English and overrides its old Latin-first instruction. Preserve all human-written comments exactly. Call tests quals. Do not spawn agents. Mention necessary if-statements/guards to the owner; minimize branches. Do not add a second wallet.

## Integration implemented so far

- New `src/frontend/utils/debt-recovery.ts`: debt-only entitlement calculation, fixed eligible principal, continuous Work Momentum, repayment milestones, shared caps, immutable claims/reversals, pure live projection, correction replay and trace projection.
- Optional `economy.recovery` extends the existing economy ledger. `Earning.recovery` freezes source/policy/balance/eligibility provenance. `rewardBalance` includes only the supplemental amount once; the native normal Work fraction stays unchanged. There is no separate wallet balance.
- Both mechanics default OFF and absent old data returns the original store without new fields. Presets: Momentum at 25/50/75 eligible uninterrupted Work minutes with 1.10/1.20/1.25 rates; milestones at 25/50/75% repayment of fixed eligible debt with 1.05/1.10/1.20 rates. Combined configurable cap cannot exceed 1.50. Recovery daily limit defaults to 15 minutes and shares existing 30-minute special-bonus cap. Additional debt-size scaling is absent/disabled.
- A recovery cycle's principal never grows from additional borrowing. Base Work plus the supplement consumes that fixed eligibility budget; extra borrowing does not create fresh bonus eligibility. A genuinely cleared wallet permits a later new cycle. Cap usage is gross; reversals cannot refund recovery cap.
- Piecewise calculation splits at actual tier, payoff, fixed-budget, cap and local-midnight boundaries. It excludes Salah and correction windows, preserves Momentum across a Salah-only gap, resets after non-Salah gaps, and never overflows a supplemental part into positive credit. Subsequent ordinary Work can earn normal spendable credit after debt clears.
- `commitFocus` settles recovery; `beginRewardWork` captures its basis. Settings controls/configuration transaction still need implementation. The configuration helper requires no open Focus, so UI must settle with `settleSession`, configure, then `reopenSession`, atomically persist store/timer and save state.
- Live Main wallet and timer callback use pure `projectRecovery`. Completion rewards settle/renew partial recovery before wallet movements; task completion now passes the already committed store's wallet. Manual adjustments settle and renew recovery without splitting native Focus. Wallet-clear renews the basis after the existing clear boundary. Automatic wallet reset previews include pending recovery.
- Manual reset/clear boundaries have optional recovery component metadata, still inside the existing canonical boundary. `walletLedgerBoundary` is extracted from the old canonical reducer; `manualWalletBalance` uses it. `recoveryOffsetBefore` on new performance grants prevents double-counting their effective wallet snapshots during analytics.
- Corrections append down-only recovery reversals; original claims remain byte-identical. Dependent Momentum and milestone progress replay from corrected genuine Work. A correction before the first bonus must update the checkpoint even with no monetary reversal. This was reproduced and fixed. A removed trailing interval resets Momentum. Gross daily cap remains consumed.
- Existing restore protection now retains recovery claims/reversals and rejects a recovery checkpoint observed before the current one. More adversarial schema/provenance and cloud compatibility qualifications remain necessary.

The engine currently has six early-return if-statements: unconfigured/disabled/no-open/sandbox path; no eligible new elapsed interval; existing claim ID; renewal without a native basis/state; empty correction ledger; optional legacy data absent. Trace projection adds a no-recovery return and an instantaneous-point/reset branch. These must be explicitly explained to the owner in a progress update; this explanation is still pending.

## Statistic audit changes already started

`quals/debt-statistics-audit.qual.ts` first reproduced four failures, then passed after calculation changes:

1. Total recorded debt repayments excluded earned completion bonuses. Reward movements now contribute to repayments and are earned resolutions, not administrative adjustments. Exact reward wallet snapshots support instantaneous quantities.
2. Zero-duration but known wallet movements produced debtCoverage=none because coverage counted only elapsed minutes. Supported snapshots now yield partial quantity coverage; no durations are invented.
3. Edited manual movements could display a complete zero adjustment total. `correctionComplete` now reports missing revision detail.
4. One unknown day's source data poisoned all daily utilization. `BreakPattern` now carries per-day/per-ratio earned/taken support. The UI still needs to consume those flags.

Recovery trace projection adds continuous supplements by recorded accrual window, reset prefix handling and current-posting reversal movements. It leaves normal earned credit unchanged. New Salah events retain existing effective `balanceMinutes` and also record `nativeBalanceMinutes`; analytics prefers the native field to avoid counting offsets twice. Old events are not rewritten; ambiguous old snapshot domains must be reported rather than invented.

Important UI audit findings still to implement/report:

- Historical debt episode/depth/time metrics count observed borrowing episodes, excluding correction-origin/unattributed debt. A zero cannot be presented as current debt being zero. Separate current wallet truth from historical coverage.
- Average/longest repayment duration are null without a supported completed repayment; display that reason rather than generic Unavailable. Average depth needs a timed borrowing sample. Median depth is redundant and can leave the primary UI while remaining in analysis data.
- Current “Net Break balance change” is normal earned minus elapsed Break, excludes bonuses/resets/grace effects, and is not actual wallet change. Rename clearly, preserve calculation/history.
- Carryover/expiry zeros mean no matching recorded reset events; retain in secondary Break details. Manual Work/Break subtotals duplicate primary totals and belong in details.
- Keep observed episode counts, deepest borrowing and time below zero as historical details with partial/no-history explanations. Explain the seven correction/reset/incomplete/carried/mixed detail counts; remove the redundant nested “More details” zero disclosure.
- Daily/ratio table support must use row coverage, not the selected period's global flag. Active-day averages should be labelled as active-day averages.
- Fix `useAnalyticsSummary` history memo dependencies to include economy and walletReset, not just event/manual arrays.

## Remaining main work

- [ ] Finish broad accounting adversarial quals: midnight/DST caps, shared completion/streak cap, positive reward during another active task, resets/carryover/clear, correction reversals across several claims, disabled behavior, malformed source records, restart and restore replay protection.
- [ ] Strengthen `validateRecovery`: validate new open basis fully, claims' genuine tracked source coverage/identity and reversal entitlement/date invariants. Do not silently repair malformed accounting.
- [ ] Add Settings controls, all OFF by default; six rate inputs, hard maximum combined cap, daily limit, explicit no debt-size scaling. Saving must settle/reopen native Work safely and reject an active Salah transaction. Preserve existing settings and unsaved-navigation behavior.
- [ ] Add a useful live Debt Overview: current debt, focused Work repayment projection, today's recorded repayments, actual currently eligible multiplier, fixed-principal milestone progress. Live values need store/timer/balance passed through DashboardWorkspace/AnalyticsView. Do not fabricate current values when live context is absent.
- [ ] Use the same calculation for the compact main DebtForecast without increasing its four-row footprint. Projection must respect caps and fixed principal, not promise a wall-clock payoff. Add a recovery-aware zero-crossing timestamp to the existing debt event effect; its old base-ratio interpolation ignores acceleration.
- [ ] Redesign BreakAnalyticsPanel's historical presentation and coverage messages; preserve required functionality and every human comment. Provide a complete before/after source/calculation/zero/null/usefulness/decision audit for every original statistic and table.
- [ ] Qualify source-based zero/null cases and new UI with React and real rendered browser checks, themes, narrow/desktop sizes, no outer dashboard scrolling and editor separation.
- [ ] Refresh Dev element inventory (new JSX must use guarded layout IDs); update inventory counts/quals legitimately.
- [ ] Run final full JavaScript, Rust/locked Windows release, service/Firestore, typecheck, Vite, production exclusion, history/reset/backup/restart and audits. No live integrations or records uploaded.
- [ ] Build a uniquely named isolated **normal Dev** executable with the existing isolated build helper; no installer or production action is needed. Do not update the installed Toast Dev package for this task.
- [ ] Verify production boundary hashes and unchanged identities/version/signing/updater settings; consolidate report, changed-file list, audit and exact executable path. Distinguish unavailable native/hardware checks from rendered passes.

## Latest qualification evidence

`recovery-before.log`: expected missing-module QDD failure before implementation.
`recovery-first.log`: six initial recovery quals pass.
`engine-regression.log`: initial recovery/reward/reset/Work-correction regression subset passes.
`recovery-adversarial-before.log`: expected failure for a zero-bonus correction retaining stale progress.
`recovery-adversarial.log`: fourteen recovery quals pass (includes partition invariance, borrowing, manual exclusion, dependent corrections, Salah, policy freeze, restart/backup).
`statistics-before.log`: expected four statistic failures before changes.
`statistics-regression.log`: recovery + statistic audit + existing break analytics + wallet boundary subset passes.
`typecheck-statistics.log`: inspect final contents; a command ran typecheck then quals without propagating the typecheck exit separately. Do not claim typecheck passed until the log is checked or the correct command is rerun.

No final executable has been built for this debt-recovery batch yet. Do not present this checkpoint as completion.
