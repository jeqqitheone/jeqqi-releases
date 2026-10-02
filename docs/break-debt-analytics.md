# Historical Break and debt analytics

Analytics derives this information from existing native events, archived event copies, manual entries and recorded Reset Session boundaries. It does not read the live wallet, generate advice, persist summaries, change accounting, or introduce a backup schema. Imported segment-only Focus remains in broad Focus analytics and contributes no Break, ratio, debt or repayment history.

## Recorded wallet trace

Native balance snapshots are native quantities; manual wallet offsets are applied separately in posting order. Archived and timeline events are deduplicated by event ID, with the timeline copy taking precedence. Recorded reset boundaries clear the effective wallet and earlier manual contributions. Legacy balance-change anchors are administrative observations, not Work earnings.

Native Work intervals use authoritative endpoint earnings where available. Matching recorded ratios and balance movement support linear interpolation. Native Break consumes one minute per minute; unchanged Away/Off Duty balances support constant intervals. Native crossing observations have one-second polling resolution, so consistency checks allow one poll of balance movement. Missing optional legacy snapshots are legitimate unknowns; present corrupt metadata still fails validation.

An unrecorded within-Work ratio change can leave supported total endpoint earnings but unsupported intermediate debt. Those earnings are included only when the entire affected interval belongs to the selected period, and assigned to its completion day. Partial-period earnings from that interval are unavailable. No present-day ratio is applied to old or imported Focus.

Open Work/Break tails are not projected from live state. Recorded negative crossings can remain unresolved, but elapsed time and depth stop at supported observations. A finite unknown interval interrupts an episode as incomplete. An isolated negative snapshot or standalone native debt marker never invents a missing effective crossing.

## Episodes and provenance

A debt episode starts at a supported effective crossing from nonnegative to negative and continues until recovery to nonnegative. Additional negative observations, deeper Break and ratio changes do not create another episode. Episodes originating in direct corrections are tracked separately from activity-origin episodes.

Recovery classifications are:

- Work: all recovery came through recorded earned Break.
- Adjustment: an administrative change ended the episode.
- Reset: Reset to 0 or Reset Session ended the episode.
- Mixed: correction affected the episode before Work completed recovery.
- Incomplete: missing history interrupted the recorded episode.
- Unresolved: no supported ending exists at the selected cutoff.

Partial corrections never count as earned Break or repayment. Negative corrections never count as Break consumption or overrun. Later real Work against correction-origin debt is earned repayment, with that origin identified separately. Break overrun is actual recorded consumption below zero, including consumption within correction-origin debt; it excludes the correction itself.

Effective depth and elapsed time describe activity-origin episodes, and correction-affected episodes are identified separately. These describe recorded wallet behavior; they are not a counterfactual estimate of what would have happened without corrections.

## Manual accounting and resets

Manual Work contributes its latest nondeleted historical quantity and earns Break at its recorded ratio. Manual Break contributes its latest nondeleted historical quantity. These totals use the entry's activity date, as existing analytics does. Wallet effects use the actual posting timestamp, not an invented activity time. A backdated activity date does not backdate its wallet effect.

Unedited manual postings can deepen or repay debt only where the native wallet baseline is supported. Their elapsed recovery measures posting-to-recovery time, not manual Work duration. Manual-only quantities remain available without inventing a native starting balance.

Edited/deleted entries retain no earlier amount. Their previous effective-wallet movement is therefore unknown; subsequent debt continuity is unavailable until a supported reset recovers the baseline. An authoritative recorded wallet-reset native anchor takes precedence over interpolation. A clear-prefix marker lacking its Reset Session timestamp cannot be assigned an invented historical time.

The existing current-wallet boundary semantics are unchanged: edits before Reset Session or the latest wallet reset can correct historical Work/Break totals without changing the current wallet; post-boundary entries retain their normal editable wallet effects. All analytics are read-only and derived; reload and version-1 full backup/restore use the existing authoritative records.

## Metrics and period boundaries

The existing today, 7d, 30d, month, year and all-time filters select the history. Timed intervals are clipped at the selected bounds. Manual quantities are date-granular and use the selected calendar dates. Instant postings at a cutoff are included.

Debt episode count includes activity-origin episodes overlapping the period, with carried episodes identified separately. Daily and ratio episode counts count starts within the period. A carried episode is not restarted at midnight or at a period boundary. Future corrections and repayments are excluded from the selected cutoff.

Deepest debt is the largest supported depth inside the period. Time below zero is the clipped supported elapsed duration. Average depth is time-weighted over those intervals; median episode depth is the median of each episode's maximum supported depth within the period. Instant manual movements can supply an episode maximum but do not fabricate time-weighted duration.

Total overrun and earned repayment include only supported portions inside the period. Pure Work repayment counts and average/longest repayment durations include episodes completed through Work by the cutoff; durations include only their elapsed portion inside the selected period. Adjustment, reset, mixed and incomplete endings are separate.

Break earned and taken include native activity plus manual historical quantities. Net activity change is earned minus taken. Direct corrections remain separate. Utilization is taken / earned, only with complete recorded activity totals and positive earnings. Zero earnings displays **No earned break**; incomplete or absent accounting displays unavailable/insufficient data rather than an invented percentage. A supported zero taken with positive earnings is 0%.

Debt coverage is none, partial or complete for the selected recorded trace. Partial metrics represent supported observations, not proof that excluded intervals contained no debt. The active-days debt percentage is unavailable when coverage is incomplete. Activity averages describe recorded active dates only.

## Presentation and performance

Break Overview and Debt share compact sections inside the existing bounded Analytics workspace. Patterns is expandable and includes daily debt/utilization (the most recent 31 recorded days), active-day summaries, and recorded ratio earnings/taken/episode/depth relationships. Ratio relationships are descriptive; unknown ratios remain explicitly unknown. No debt time-of-day reconstruction or new weekly filter was added.

History preparation sorts and scans relevant event/ledger arrays once per change to those arrays. Behavior Day-only changes and ordinary timer ticks reuse prepared history. Period summaries refresh on recorded-history changes, period changes and minute boundaries, independently of the live balance. The deterministic derivation is linear after sorting; daily subdivision scales with the calendar days actually represented. No database, migration, cache persistence or analytics dependency was added.

The implementation was qualified against no debt, continuous/deepening/multiple episodes, partial/full repayment, midnight and period crossings, administrative/mixed recovery, manual provenance, zero earnings, imported/legacy history, ratio uncertainty, manual edits/reset boundaries, future cutoffs, reload and backup restore. Runtime review uses isolated J.E.Q.Q.I. Dev only.

Validation for this change: 675 JavaScript quals across 27 files (37 new cases), 11 Rust quals, frontend typecheck, Vite build, cargo check, isolated debug Dev compile, npm audit with zero vulnerabilities, and diff whitespace checks passed. Native Dev WebView2 review covered known-cycle values, administrative recovery, zero-earned utilization, manual-only quantities, legacy/imported states, light/dark appearance and responsive viewports. Temporary Dev fixture records were restored exactly and the review process was closed. No production build, installation, version bump or publication occurred.

A 70,000-event / 10,000-episode check retained expected earned/taken/repaid quantities. The existing Break/Away interval lookup also uses a reverse scan instead of repeatedly slicing the remaining history. Ordinary timer ticks and Behavior Day-only renders do not rescan debt history; new postings refresh the timestamp cutoff immediately. Benchmark timings are environment-dependent, not a performance guarantee.
