# Reward economy, recognition, estimates and scheduled pauses

November 12, 2026. Continued the existing uncommitted development batch. No production profile or installed executable was opened for writing; no real Work session, Salah lock, activity surface, Cold Turkey operation, service, cloud upload, release, commit or version change was performed. The isolated executable is built without launch. Native activity activation remains hard-disabled.

## Delivery checklist

- [x] Inspect the existing financial and activity architecture before implementation: [audit](economy-activity-audit.md).
- [x] Version prospective completion rewards while preserving historical grants and reversals.
- [x] Implement the bounded streak multiplier and all 23 once-only milestone payments.
- [x] Implement the 188-definition collection, persistent recognition, filters, notifications and cosmetics.
- [x] Separate locked original predictions from editable remaining-Work forecasts and audited corrections.
- [x] Implement and qualify neutral two-stage pause accounting, recovery and Salah priority.
- [x] Implement the native surface adapter and watchdog with activation disabled.
- [x] Qualify synthetic financial persistence, restoration, repeated events and ledger integrity.
- [x] Exercise the gallery, estimate corrections, milestone settlement, Calendar and dashboard with headless browser interaction.
- [x] Complete final build-evidence recording below.
- [ ] Native Windows activity-surface acceptance, separately authorized activation and live integration. These are intentionally outside this development session.

## 1. Financial policy

| Component | Historical policy | Prospective policy 2 |
| --- | --- | --- |
| Ordinary Work credit | Actual qualifying Work at its recorded ratio | Unchanged |
| Completion Dividend | 20% of eligible credit | 3% |
| Accuracy | 10%, inclusive original-estimate ±15% | 1%, same boundary; reliable pre-Work original and no audited scope/entry correction |
| Continuity | 10% if no task switch forfeited it | 1%, same continuity rule |
| Creation-effort monetary component | Up to 10%, when original provenance existed | 0%; creation effort and historical payments remain intact |
| Completion eligibility | Ten qualifying native Work minutes; once per task | Preserved |
| Streak amplification | Historical recorded tier | `1 + 0.5 * (1 - exp(-(d / 500)^2))` |
| Ordinary completion allowance | Historical 30-minute safety ceiling | Five minutes per local accounting day, after amplification |

New grants contain `policy: 2`. A missing policy continues to mean the original calculation. Reconciliation evaluates the original policy and recorded estimate, eligibility, streak rate and effort snapshot; it only posts downward reversals. It does not reprice or delete prior grants.

The five-minute cap applies to prospective ordinary completion bonuses. Earlier same-day ordinary awards consume that allowance; legitimate older payments are never clawed back merely because the new cap is smaller. The existing shared 30-minute special/recovery safety ceiling remains in force. Debt Recovery retains its independent configuration, default-off behavior, existing cap and maximum 1.50 debt-only multiplier. Streaks never multiply ordinary Work earnings or Debt Recovery. `debt-recovery.ts` matches its pre-batch SHA-256.

Milestone payments join the existing derived reward balance; there is no parallel wallet. They repay a negative signed balance before adding spendable credit. They are outside the ordinary five-minute completion cap and remain subject to ordinary scheduled expiration, clear and carryover snapshots. Milestone settlement during an active Break uses the existing settlement/reopening path and accounting journal, so the same Break episode is rebudgeted with its prior grace usage preserved.

## 2. Streak progression and payments

Every milestone has a stable `streak.<days>` identity and a single durable payment receipt. Recognition is permanent across subsequent streak breaks. A reliable historical streak may unlock its badge with an unknown original unlock time; initialization pays nothing. A new post-activation manual/session check-in can pay a newly crossed milestone. Migration repairs, evaluation, notification display, app reload and collection rebuild do not independently pay it.

| Days | One-time minutes | Days | One-time minutes |
| --- | --- | --- | --- |
| 3 | 0.25 | 300 | 5 |
| 7 | 0.50 | 365 | 6 |
| 14 | 0.75 | 500 | 8 |
| 21 | 1 | 730 | 10 |
| 30 | 1.25 | 1,000 | 15 |
| 45 | 1.50 | 1,095 | 15 |
| 60 | 2 | 1,460 | 16 |
| 90 | 2.50 | 1,825 | 18 |
| 120 | 3 | 2,555 | 20 |
| 150 | 3.50 | 2,920 | 22 |
| 180 | 4 | 3,650 | 25 |
| 240 | 4.50 | | |

## 3. Economic simulations

The reproducible [simulation](economy-simulation.json) comes from `scripts/qual-economy-simulation.mts`. A task whose genuine Work already earned 40 minutes has a base completion pool of `1.2 + 0.4 + 0.4 = 2` minutes when all three conditions qualify.

| Streak days | Multiplier | Completion minutes before remaining cap |
| --- | --- | --- |
| 30 | 1.001797 | 2.003594 |
| 180 | 1.060777 | 2.121553 |
| 365 | 1.206550 | 2.413100 |
| 730 | 1.440676 | 2.881353 |
| 1,000 | 1.490842 | 2.981684 |

Ordinary Work credit stays 40 in every row. Twelve same-day synthetic completions stop at five total bonus minutes. The simulation covers negative, crossing-zero and positive settlement. The persistence quals separately exercise cap reuse, corrections, debt, clear, carryover, reset idempotency, historical policy, restore and restart.

## 4. Complete registry and recognition sources

There are exactly **188** definitions: 23 Streak Milestones, sixteen categories of ten, and five additional Estimation Accuracy achievements. The complete names, descriptions, stable IDs, metrics, thresholds, sources, rarity, secret visibility and payment amounts are in [the full registry](achievement-registry.json) and `achievement-catalog.ts`.

| Rarity | Count |
| --- | --- |
| Common | 69 |
| Rare | 56 |
| Epic | 39 |
| Legendary | 24 |

Six definitions are Secret. Secret is a visibility attribute independent of rarity. Locked secret cards conceal their names, requirements and progress. General achievements pay no Break credit.

The sixteen categories are App Tenure; Active Application Usage; Lifetime Focused Work; Single-Day Focus; Work Session Patterns; Efficiency; Work:Break Ratios; Lifetime Tasks; Daily Task Accomplishments; Planning and Estimation; Subtasks and Projects; Break Wallet and Economy; Adaptive Schedule; Sustainable Consistency; Customization and Exploration; Silly and Secret Achievements.

Sources and safeguards:

- Native earning provenance, corrected Focus segments and known archived sessions establish Work and ratio history. A current ratio does not rewrite earlier ratios. Unknown historical ratio/efficiency metrics display unavailable rather than a success.
- Day-boundary and reward-rebudgeting accounting slices do not count as completed earned Breaks. A separate qualification proves that a single genuinely ended Break counts once.
- Session efficiency needs 45 actual Work minutes and a known positive denominator. Daily efficiency also needs 45 actual Work minutes. Weekly efficiency needs four days with at least 15 minutes each and at least five Work hours; rolling 30-day efficiency needs fifteen Work hours. Short poor-efficiency observations remain in period denominators.
- Tenure uses reliable native first-use evidence when available, otherwise the known recognition activation date. Imported task creation dates cannot backdate tenure.
- Active UI time is sampled only with a visible, focused page and recent input, with at most twenty seconds per sample. No key contents, screenshots, remote analytics or background-open duration are captured. Unobserved historical UI time is not invented.
- Completion IDs persist across reopen; known Canvas/Notion identities retain aliases across reimport. Removed records cannot revoke an already unlocked badge. Detailed metrics cannot reconstruct deleted or unrecorded history that was never saved.
- Settings, navigation and other exploratory achievements use successful local UI actions. Evidence is compacted to the small set sufficient to prove the specified thresholds, rather than an indefinite navigation log. Quals preserve every reached threshold through 1,000 synthetic visits without combining separate visits into single-visit achievements.
- Debt-free calendar-day recognition is conservative: only continuously observed, nonnegative signed-wallet days qualify. Unknown gaps break the observed chain; the UI labels this prospective tracking. It does not assert that an older unobserved day had debt.
- Valid relative/automatic schedule recognition requires an actual generated placement. Reflow, prayer-conflict resolution and preserved sleep use applied review evidence; a dropdown selection or unsaved proposal does not prove success.

The Dashboard has a third internal section, Achievements; the five primary navigation tabs are preserved. The collection shows recent recognition/rewards, category progress, category/rarity/status filters, 24 cards per page, milestone progress, detail disclosures and estimation statistics. Selected badge/title are displayed as profile recognition. Earned rarity accents decorate unlocked cards, and selected timer borders apply without changing accounting or essential feature access. Notifications can be disabled without disabling recognition and are deferred by the protected pause/Salah UI.

## 5. Original predictions, forecasts and accuracy

`task-estimates.ts` lazily attaches metadata when an estimate is used or native Work begins, so a read-only load need not rewrite old task fields. Reliable existing first-Work reward plans can establish an original; unverifiable already-worked tasks remain legacy, and estimates first entered after Work remain late. Missing entry timestamps stay null.

Before Work, editing can change the prediction. At first native Work it locks. Afterward the quick adjustments and ordinary editor change **remaining Work**, and the task's planning total is actual Work plus remaining forecast. The initial prediction is not overwritten. Each actual change records prior/new remaining time, task, revision identity, timestamp and focused Work at revision; no-op edits add no revision. Notion estimate updates use the same forecast path without replacing a locked prediction.

Estimate details show original, actual, remaining, predicted total, lock provenance, revisions and the completed-task error. Exceptional entry/scope corrections keep the genuine initial original and add a reasoned separate baseline. They do not change Work, wallet or past reward entries and cannot manufacture ordinary accuracy eligibility. Ordinary saves and restores reject rewrites/removal of locked provenance and existing revision/correction evidence.

Accuracy uses `abs(actual - original) / original * 100`, for completed tasks with reliable locked originals and at least ten minutes in both original and actual Work. Late/legacy originals and corrected baselines are excluded. Statistics show eligible count, average and median error, percentages within 10%/20%, and first-five versus latest-five improvement after ten eligible tasks. No forecast adjustment can improve the original estimate. Completion feedback likewise compares to the original when metadata exists.

## 6. Two-stage activity pause

The typed `scheduledPause` record composes the established neutral `tracking_paused` state. It preserves the task/session, original prior mode, occurrence identities, start, absolute deadline, elapsed/remaining time and prior Break grace. A single atomic checkpoint closes genuine Work once. Idle/Off Duty/non-Work states do not invent a session.

Stage One uses a five-minute default, with global/per-activity 1–30-minute configuration. Its app-local overlay traps focus, makes background content inert and blocks ordinary Escape dismissal. The prepared native adapter uses the existing main Tauri window, not Windows account locking. The native lease uses a wall deadline and monotonic backstop, deduplicates an existing lease and retains recovery state if an OS restoration fails. No Cold Turkey command is involved.

At expiry the full-screen overlay releases; Stage Two preserves a paused timer and requires the explicit Resume Work/return action. Ordinary timer, ratio, manual accounting and task-mutation controls are disabled while the pause exists; Settings and emergency recovery remain accessible. Returning validates the same original task/session, an open task and absence of active Salah. It never automatically ends a task, resumes Work at an activity's planned end or spends Break credit. Returning from a non-Work state is not counted as a Work-resumption achievement.

Occurrence claims persist in the existing timeline. Overlaps are priority/start/identity sorted, add names to one pause and do not restart its deadline. Already claimed occurrences are not replayed. Hybrid uses its existing bounded firm/postponed start. Deleted or changed schedule rows cannot erase an already persisted pause. A resumed empty/deleted original task requires explicit recovery; no replacement task is guessed.

The existing outer SalahGate and native prayer clock remain authoritative. Salah preempts the personal surface, retains its original personal deadline and restores Stage Two if it expired. Salah acknowledgment alone does not resume the personal pause. A rollback releases the personal full-screen phase safely, keeps Work suspended and disallows ordinary resume until the clock catches up. Sleep/restart after expiry returns to Stage Two, with no unobserved Work. Synthetic backup, journal replay, restart and Salah-overlap quals cover these state/data paths.

**Activation remains disabled in both TypeScript and Rust.** Current settings cannot activate a real personal lock, and no native surface was exercised. Stale, unobserved new starts are not replayed after a long gap. Native multi-monitor/foreground/sleep/close behavior still requires the separately approved process in [the acceptance guide](scheduled-activity-native-acceptance.md).

## 7. Integrity, limitations and validation evidence

Local receipts, unique identities, strict schema validation, append-only reversals, immutable originals, persisted occurrence claims, accounting journaling and stale-restore rejection prevent supported application replay paths from duplicating rewards or Work credit. They do not make an offline, owner-controlled profile or system clock tamper-proof. Replacing every local file, patching the executable or fabricating source history outside the supported app remains outside that guarantee.

Malformed saved financial/pause records fail validation rather than silently fabricating time or deleting history. Typed emergency recovery releases a personal pause while keeping tracking suspended and cannot bypass Salah. A truly malformed profile may require restoring a verified backup or an owner-directed narrow repair; this batch does not promise automatic reconstruction of unknown data.

Final machine-readable artifact and validation details are recorded in `economy-activity-build.json` after the final source-hash-verified Dev build. The source branch inventory is [documented separately](economy-activity-branches.md). No unperformed native test is included in automated pass totals.

Existing Rust audit warnings remain informational: four unmaintained crates and the non-Windows GLib unsoundness advisory in the cached database. The audit ran with `--no-fetch`; it is not a claim of a newly fetched advisory database. npm reported zero vulnerabilities. No dependency or production updater configuration was changed by this batch.

## Final verification and executable

| Check | Result |
| --- | --- |
| Full JavaScript quals | 2,742 passed in 195 files; two workers avoid resource-related five-second timeouts |
| Added JavaScript coverage | 85 additional quals over the 2,657-qual checkpoint |
| Rust application quals | 74 passed, including five new activity/backup qualifications |
| Rust check | Locked, offline check passed |
| TypeScript | Passed |
| Frontend builds | Production and isolated Dev passed |
| Production exclusion | Main, Settings and Adaptive routes exclude Dev controls/metadata/storage access |
| Production rendered workflows | Five economy/activity, three dashboard/Calendar, four Schedule UX and five schedule-correction scenarios |
| Dev rendered workflows | Five economy/activity and three custom-layout dashboard/Calendar scenarios |
| English audit | Passed with zero violations; also runs in full quals and builds |
| npm audit | Zero vulnerabilities |
| Cached Rust audit | Zero vulnerabilities; five informational warnings, database not freshly fetched |
| Artifact inputs | 412 files hash-verified, zero mismatches |
| Preserved sources | All 41 controller files match their pre-build hashes; Debt Recovery matches its pre-batch hash |
| Native activity surface | Not launched or accepted; both activation gates remain false |

Desktop rendered checks cover 1920×1000, 1382×726 and 1000×700, including Light, Purple Night and Custom themes. Existing schedule workflows additionally cover smaller/mobile layouts. Calendar testing uses real headless browser hit-testing, mouse-wheel and scrollbar-thumb input, top/bottom access, reminder editing, keyboard focus and Escape. Header/nav centerline spread is 0px; the page has no outer scrolling in tested desktop layouts. The gallery remains paginated at 24 cards. The 10,000-segment metric qual passes without persistent writes; removing repeated Set copying reduced that qual group to under one second on the qualification machine.

The build remains version **0.1.15**, product **J.E.Q.Q.I. Dev**, identity **com.jeqqi.desktop.dev**. It is unsigned, AMD64, has no Authenticode certificate table, and was not launched. No installer or updater artifacts were generated.

Executable:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\economy-activity-artifacts-20261112T171318Z\jeqqi-dev-economy-activity-20261112T171318Z.exe`

SHA-256:

`33A8CA6F9FA15BCC7B720FF29E99012033090DCF3F76C1675058501BD1783196`

Size: 24,649,728 bytes. [Artifact and qualification evidence](economy-activity-build.json). [Files changed or added for this batch](economy-activity-files.json). The previously accumulated uncommitted changes were preserved. HEAD remains `ad9f3793181e946e659beeaecd83c65da09dc2d1`.

Remaining limitations are the explicitly gated native acceptance/activation, conservative unavailable historical metrics, and the limits of an offline owner-controlled profile/clock described above. Production data migration was qualified only with synthetic backups and fixtures; no real production migration or production GUI smoke test was performed or claimed.
