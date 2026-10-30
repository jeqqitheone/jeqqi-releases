# Debt Recovery implementation and validation

Completed 2026-10-30T09:57:03.173Z. The accumulated uncommitted batch is preserved. HEAD remains `6d2eb0a8e79b96336213a5f840110cc1f55bbded`; app version remains 0.1.12. No commit, signing, installation, release publication, push or tag was performed.

## Accounting integration

Focus Momentum and Debt Repayment Milestones extend the existing `economy` ledger and canonical Break Wallet. Normal native Work credit is unchanged and never deposited again. Both features are OFF by default and no owner profile was enabled. No standalone reference implementation is imported.

Momentum tiers start at 25/50/75 continuous eligible Work minutes (1.10/1.20/1.25?). Milestones start at 25/50/75% genuine repayment of a fixed original eligible principal (1.05/1.10/1.20?). Settings allow all six rates, the combined ceiling and recovery daily limit to be changed; the product cannot exceed 1.50?. Recovery defaults to 15 bonus minutes/day and shares the established 30-minute daily special-bonus cap with performance/streak rewards. Debt-size scaling is disabled.

Every supplemental part is capped by remaining negative balance after normal credit, fixed eligible principal, configured recovery cap and shared cap. Extra borrowing cannot increase the principal or restore consumed eligibility. Positive manual/administrative/performance movements retire principal eligibility without unlocking genuine-Work milestones. After debt is cleared, subsequent **normal** Work may earn positive Break credit; a recovery bonus itself never overflows debt.

Tracked earning provenance, policy, source window, ratio and debt basis are frozen. Deterministic per-window claims prevent replay. Gross recovery cap usage is not refunded by corrections. Removing Work replays dependent Momentum/milestones and appends down-only reversals; original awards stay immutable. Configuration changes settle the old policy then reopen at the same instant. Existing pre-feature records earn no retrospective awards. An active Salah lock rejects a policy transaction. Salah freezes earning/accounting, preserves earned Momentum across its exclusive gap and retains its existing enforcement behavior. Other interruptions reset continuous Momentum.

The recovery checkpoint tracks eligibility, not spendable currency. The current wallet remains native balance plus the existing ledger offsets/boundaries. Existing reset/carryover policies, completion formulas and historical accounting amounts remain unchanged. Clear/reset boundaries now record the recovery ledger component to prevent it reappearing after a boundary.

Recovery validation requires tracked source coverage, coherent part arithmetic, source/policy ranges, cap limits, unique ordered claims and nonnegative net entitlement. Restore checks preserve claims/reversals and reject checkpoint rewind. Reconciliation preserves a new cycle instead of resurrecting an earlier repaid one.

## Statistics and UI

The complete before/after inventory, formulas, zero/null explanations and keep/merge/hide/remove decisions for every former metric/table are in [debt-statistics-audit.md](debt-statistics-audit.md).

The new live Debt Overview presents current debt, focused repayment estimate, today's recorded repayments, active recovery multiplier and fixed-principal milestone progress. The compact main-wallet forecast uses the same capped calculation and retains its four-row footprint. Settings controls are under Timer & Session ? Debt Recovery.

Confirmed synthetic reproductions corrected omitted performance debt repayments, hidden instantaneous repayment quantities, misleading zero adjustments after missing revision history, and whole-period support incorrectly hiding a supported day's utilization. Ledger/reset changes now invalidate the history memo. Reset/manual subtotals moved to secondary details, the net activity label was corrected, and redundant median/nested zero counters were removed. Coverage is explicit; no history was invented. New Salah snapshots identify native balance separately while retaining the existing effective field and every old record.

## Validation

- JavaScript: **2,321 quals / 157 files**; latest focused debt/audit/UI suite **35/35**, and full synthetic productivity-store backup/restore equality verified.
- Rust **64/64**, service **7/7**, Firestore emulator **12/12**. No live cloud records uploaded.
- Typecheck, locked Cargo release check, production Vite build and isolated Dev executable build passed.
- Rendered: **87** checks: debt UI/settings in all ten themes at 1382?850 and 1000?760 (21), built Dev dashboard (20), production dashboard (19), conditional editor/restart (25), production Dev exclusion (2). Dashboard sizes down to 640px, Salah-visible/hidden variants, internal scroll, editor movement and profile restart remain covered. Screenshots were inspected, including the new overview and settings. No outer dashboard scrollbar was introduced.
- Dependency audits: root npm **0**, cloud npm **0**, Rust vulnerability entries **0**. Existing Cargo informational/unmaintained, glib unsoundness and yanked-package warnings remain documented in [debt-recovery-validation.json](debt-recovery-validation.json); they are not claimed resolved.
- The 696-file original source/prose rollback snapshot was hash-verified. Existing full-line/block comments in changed source were verified retained. Production executable and shortcut hashes match the initial boundary; identifiers, updater/signing configuration, dependency manifests, Firestore rules and AGENTS.md remain unchanged. Cargo was built with `--locked`; its pre-existing lockfile changes were not part of this feature.

One intermediate run was invalidated by overnight machine suspension; the clean repeat passed. The sandbox initially blocked the existing synthetic Credential Manager qual; its authorized rerun passed. Optional installer packaging failed with a socket-permission error. The requested executable-only build succeeded. None of these interrupted runs is presented as a pass.

## Executable and limits

- Executable: [jeqqi-dev-debt-recovery-20261030T095258Z.exe](C:/Users/jabib/Documents/thirdTimerDesktop/src-tauri/target/isolated-dev/release/jeqqi-dev-debt-recovery-20261030T095258Z.exe)
- SHA-256: `2C7E64913DE2590BC83D9044193E5E60D06D861F00AE8446E98E85A0EFB08D35`
- Product/version: **J.E.Q.Q.I. Dev 0.1.12**; embedded identifier **com.jeqqi.desktop.dev** verified. The copied file matches the successful build byte-for-byte. It was not launched, installed or signed.

All records used by quals were synthetic and browser-local/disposable. No owner Dev or production profile was opened, restored or edited. The new executable has not undergone a native owner-profile GUI run; rendered qualification uses actual browser rendering with mocked native IPC. Production v0.1.12 and existing production data remain untouched by this work. Missing historical provenance remains explicitly missing.

Changed files for this feature are listed separately from the earlier accumulated batch in [debt-recovery-changed-files.json](debt-recovery-changed-files.json). Raw logs and rollback source bytes are retained at `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\debt-recovery-20261029-191805`. No enablement or production action has been taken.
