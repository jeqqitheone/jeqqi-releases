# Reward economy and scheduled activity audit

November 11, 2026. This audit precedes implementation. Installed production v0.1.15, its profile, existing ledger entries and Cold Turkey Gate 2 are outside the mutation scope.

| Area | Current source and behavior | Planned integration |
| --- | --- | --- |
| Ordinary earnings | `timer-actions.ts`, `behavior-session.ts`: tracked Work times its recorded fraction; signed native wallet | Unchanged |
| Special reward basis | `rewards.ts::rewardBasis`: corrected, post-feature tracked provenance; milliseconds summed before conversion to minutes | Reuse exactly; manual additions and unobserved time do not qualify |
| Completion eligibility | At least ten qualifying Work minutes, once per stable task ID; previously completed migration tasks retired | Preserve |
| Completion rates | 20% dividend, 10% accuracy within inclusive 15% of first-Work estimate, 10% uninterrupted task continuity | Prospective 3%, 1%, 1%; preserve individual eligibility |
| Effort reward | Up to 10% of credit based on immutable creation effort | Keep historical grants and effort data; retire prospective monetary effort component to satisfy the approved 5% combined ceiling |
| Streak amplification | Tiered 0–35%, applies only to special pool | Prospective bounded exponential curve; preserve historical snapshots |
| Caps/recovery | Thirty-minute shared special ceiling; recovery has its own default 15-minute cap and 1.50x combined debt-only ceiling | Five-minute ordinary completion ceiling; retain recovery's existing independent settings/shared safety ceiling, never streak-multiply recovery |
| Corrections | Immutable grants plus downward reversals at the original policy/estimate/streak snapshot | Version policies so old grants never use new rates |
| Signed wallet | `manualWalletBalance` combines native, manual, reward and expiration ledgers; rewards repay negative balance first | Integrate rare milestone grants into the existing reward balance and reset boundaries |
| Reset/carryover | Durable boundary/expiration records; manual clear snapshots reward totals | Preserve; do not replay old reward balances after resets |
| Estimates | Editable `estimateMinutes`; reward plan already freezes a first-Work estimate, but task UI rewrites the visible prediction | Add explicit original provenance/lock and audited remaining forecasts; preserve legacy value and reliable reward-plan snapshots |
| Recognition | No 188-item achievement registry exists; existing check-in and behavior histories provide partial reconstruction | Data-driven local registry with explicit unknown-history states; cosmetic except approved future milestone payments |
| Timer suspension | `tracking_paused` already freezes earning without spending credit; accounting journal persists timer/store together | Compose a distinct scheduled-pause record with neutral suspension, original task/session and stable occurrence claims |
| Activity reminders | `AdaptivePrompt`, `adaptive-runtime`, `adaptive-actions`: bounded postponements and explicit user-reported starts, no native personal screen lock | Reuse occurrences, postponement and audit; separate two-stage state and gated native adapter |
| Salah | Outer `SalahGate` freezes/persists the existing state, owns native windows and acknowledgment | Keep authoritative; activity pause survives it, original activity deadline does not restart |
| Activation | `ActivityAttention.lockEnabled` is currently always false; screen-lock choices are reminder-only | Keep live activation disabled pending separately authorized native acceptance; qualify with synthetic authority only |

Implementation must not reconstruct missing historical active-interface time, guess pre-Work estimate timestamps or pay historical streak milestones. Local-only records cannot provide tamper-proof protection against an owner replacing all profile files or changing an untrusted offline clock; application-level restore/replay and rollback safeguards will be qualified and their limits reported.
