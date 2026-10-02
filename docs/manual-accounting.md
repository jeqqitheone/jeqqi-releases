# Manual accounting

Open **Adjust Time** directly below the main timer. It is the only home for adding
Work, adding Break, adjusting the Break Wallet, and inspecting/editing/deleting
manual entries. All actions require a preview and confirmation. Defaults are
today's local date, the active task (or No task), and the current Work:Break ratio.
Duration uses the existing parser: `45m`, `90m`, `1h`, `1h 30m`, `2h 15m`.

Backdated Work and Break intentionally correct the **current** wallet. They do not
reconstruct when a timer was running. Wallet reset previews use neutral
discard/clear wording and show the current balance, correction, and result.
The reset amount is captured again at confirmation because a running native
timer can change the balance while the preview is open.

## Source of truth

`ProductivityStore.manualEntries` is an ordered ledger saved in the existing
productivity localStorage record. It is not a second copy of native Focus segments.
Each entry has an ID, `source: "manual"`, `version: 1`, creation/update timestamps,
revision, applied operation IDs, effective local date, note, and deletion marker.

| Kind | Stored quantity | Focus | Actual Break | Wallet correction |
| --- | --- | --- | --- | --- |
| `work` | minutes, ratio, task ID/title snapshot | minutes | 0 | minutes / ratio |
| `break` | minutes | 0 | minutes | -minutes |
| `wallet_adjustment` | signed delta | 0 | 0 | delta |
| `wallet_reset` | balance immediately before confirmation | 0 | 0 | -balanceBefore |

Manual Focus and Break come only from active ledger records. No synthetic timed
segments or native boundary events are created. The native task record's cached
`actualFocusMinutes` continues to contain its previous/native committed total;
the existing `actualFocusMinutes(store, taskId, now)` accessor adds the task's
manual ledger quantities and any real open Focus interval exactly once. Task
progress, sorting, and estimate comparisons use that accessor. Historical task
associations remain inspectable through the recorded ID/title even after the
task itself is deleted.

Dashboard/goal progress, active days, Analytics ranges, task/category totals, and
daily/weekly History summaries include manual quantities. Analytics exposes
manual Focus, manual Break, and total actual Break separately. Timed-session
counts, average/median/longest session duration, time-of-day charts, and the
session timeline do not acquire manual sessions or invented clock times.
Imported historical segments keep their existing interpretation.

The existing segment CSV export remains a timed-segment export; full backups
include the complete manual ledger.

## Native accounting and Behavior

The wallet is a projection of the native balance plus the ordered manual ledger.
Native `savedBreakMinutes`, `totalWorkTime`, `totalBreakTime`, start timestamps,
and timer modes are not changed by manual entry operations. Work earns its
chosen entry ratio, rather than reusing whatever ratio is configured later.
Break subtracts its entered quantity, including into negative balances.

Behavior Days and every scoring component continue reading only their existing
native timer/boundary inputs. Manual corrections do not create Behavior Days,
check-ins, streak dates, observed task switches, debt-began events, or Work
repayment events. Later native boundaries still sample the native balance, not
the manually corrected wallet. Debt analytics reports the current wallet,
native balance, and manual correction separately; organic debt metrics use the
native balance. Thus manually clearing debt is never counted as Work repayment.

Wallet resets are accounting boundaries in ledger insertion order, independent of
an entry's effective date or wall-clock timestamp. The most recent active reset
after the latest Reset Session clear wins. Its record retains the historical
`balanceBefore` and stores `walletBoundary: { nativeBalance }`, captured at
confirmation. Current wallet = current native balance minus that native anchor,
plus active Work/Break/adjustment contributions after the boundary. Fractional
resets therefore reach exactly zero without epsilon clamping. Later native
activity earns/uses Break normally; native timer/scoring state is unchanged.

**Reset Session clears the complete current wallet**, as requested. The
`manualWalletCleared: { through, balance }` marker excludes the entire ledger
prefix through that insertion position. Native Reset Session independently
sets the native wallet to zero, so this marker's native anchor is zero. The
legacy `balance` snapshot remains readable but no longer participates in the
current wallet calculation. Resetting does not edit, delete, or reorder history.

Editing/deleting pre-boundary Work or Break changes historical Focus, task
Focus, or Break only. It cannot revive discarded wallet effects. Post-boundary
entries, including newly added backdated entries, affect the current wallet
normally. Deleting an old reset behind a newer boundary has no current effect.
Deleting the latest manual reset deliberately reverses that boundary and uses
the previous applicable boundary; a Reset Session clear is never reversed by
manual reset deletion.

## Edits, deletion, persistence, and backup

Edits retain the entry ID, ledger position, and creation time. Replacing 90m/3:1
with 60m/3:1 changes Focus by -30m and, for a post-boundary entry, the wallet by
-10m. Changing the task moves only that entry's contribution. Deleting a
post-boundary 45m Break returns 45m to the wallet. Pre-boundary corrections leave
the current wallet unchanged.
Deletion keeps a tombstone so repeated deletion cannot reverse quantities twice.
Work, Break, and signed wallet adjustments can be edited. Wallet resets can be
deleted/reversed; their original reset balance cannot be edited in the UI.

Each preview retains its operation/entry IDs. Repeating the same confirmation
does nothing after its first application. Stale edits fail rather than replacing
newer revisions. There is no similarity-based duplicate detection. Different
entries with identical date/duration/note are legitimate.

A manual operation validates its result, then saves the ledger in one
localStorage write. All quantities derive from that record, so edits/deletions do
not require separate task/timer writes that could partially apply. Existing
backup version 1 includes the optional ledger and wallet clear boundary. Older
backups without a ledger retain zero manual contribution. Legacy manual ledgers
without a boundary keep normal wallet effects. Legacy reset records without a
native anchor infer it from their stored, unedited ledger; the first manual
mutation freezes that metadata before changing any quantities. No production
profile is accessed for this compatibility handling. Earlier lost reset inputs
cannot be reconstructed if history was already edited by the prior implementation.
Strict validation rejects
invalid provenance, dates, quantities, ratios, revisions, operation IDs,
duplicates, extra entry fields, or invalid clear boundaries before restore
writes. Existing restore rollback behavior is preserved.

Effective dates are `YYYY-MM-DD` local calendar dates, not parsed UTC instants.
Range inclusion compares local date keys. Week-number arithmetic may use a UTC
calendar representation of that supplied date; it never converts the entry's
date/time zone or claims a native clock boundary. Existing native History's date
convention is preserved. Rolling Analytics ranges begin at local midnight and
the month range begins on the first local date of the month.

## Verification and limits

The manual accounting quals cover required cases A–AC; the existing Resume Work
quals cover AD. UI quals render the real App and cover previews, duplicate
confirmation, parsing, edit/delete, wallet +/- and reset, backdating, reload,
backup/restore, Reset Session, fractional live resets, and a complete native
lifecycle compared with a control run. Existing native quals are unchanged. The
superseded pre-clear manual wallet
expectations now require the discarded contributions to stay excluded. New
wallet-boundary quals cover A-L, repeated boundaries, reset reversal, legacy
anchors, malformed metadata, and rendered edit/delete previews for both clear
paths. No new application if-statements were introduced by the boundary fix.

Native smoke testing uses only `npm.cmd run tauri:dev:isolated`, identity
`com.jeqqi.desktop.dev`. Production identity/configuration/version are unchanged.
No production profile is accessed or copied. The attempted Dev launch failed
when WebView2 returned `0x800700AA` (resource in use), and Computer Use's native
pipe was unavailable. The native visual/interaction smoke check remains
unverified; deterministic rendered-App quals passed.

The new application `if` statements are the duration-validation guard and the
two ledger idempotency guards (applied operation / already deleted entry), plus
the calendar-month range selection. A qual-only `if` adds corrections to the
control-comparison run. No timer/scoring exception branches were added.

Wallet-boundary follow-up validation: 517 JavaScript quals across 19 files,
including 18 boundary quals and 4 added rendered-App quals; 3 Rust quals;
frontend typecheck; Vite production frontend build; Rust/Tauri compile check;
npm audit (zero vulnerabilities); and tracked/new-file whitespace checks pass.
No version bump, application launch, production release build, or installation
was performed by this follow-up. Production profile data was not accessed.
