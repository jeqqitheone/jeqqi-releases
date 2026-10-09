# Performance rewards and final working-tree refinements

Initial batch completed on 2026-10-08, on top of the pre-existing uncommitted batch. The owner subsequently approved manual verification of the latest integrated Dev build; final pre-commit results and the accepted opaque logo are recorded in effort-theme-refinements.md. Earlier validation/artifact records below remain historical.

HEAD remains 466d5e8b4c41c06ea4b1dc0298bd15f8898873be on master. App version remains 0.1.7; Node package metadata remains 1.0.0. This Dev executable contains the current working tree, not only the published commit.

Current effort/theme extensions and the latest artifact are documented in [effort-theme-refinements.md](effort-theme-refinements.md). Validation/artifact/scope records below describe the initial batch; current reward/tutorial rules include the subsequent extensions.

## UI refinements

The streak confirmation inherited the general celebration toast dimensions and placement. It now has a separate compact pill class, minimal padding, no media area/internal scrolling, supplied singular/plural copy, placement below the header, and a two-second dwell. Custom audio cannot extend it indefinitely or dismiss it before that dwell. Check-in logic, persistence, fire action/shake, theme/motion settings and other celebration timing remain unchanged.

Advanced previously occupied its own dashboard grid area instead of flowing immediately after Local Profile. Data Management, Local Profile and Advanced now share a right-column wrapper with rows auto / auto / minmax(0,1fr). Advanced follows Profile with the existing 0.6rem gap and fills the remaining height; expanded contents scroll internally. Short desktop heights reserve room for Advanced and constrain the preceding two panels.

Rendered Settings checks passed at 1200×850 and 1200×560 without outer scrolling, with Advanced closed and open. At 1000×760 and 800×650, the existing responsive page-flow scrolling remains; panels do not overlap. This does not claim a static three-column layout at every narrow width.

Header order is Log in → Settings gear → Focus. The gear is an 18px SVG link to the same /settings.html destination, with Settings accessible label/title and existing theme hover/focus hooks.

Time of day retains all 24 hourly buckets and calculations. Labels and accessible descriptions now run from 12 AM through 11 PM. Every third axis label remains visible to avoid crowding; all 24 remain available through assistive technology and hover titles.

## Exact reward rules

W is corrected post-migration native tracked task Work. C is its normal Break credit at original earning fractions:

C = sum(segment duration × original breakFraction).

Work durations accumulate in milliseconds before one conversion to the existing minute-based accounting unit. No intermediate whole-minute rounding is performed.

Task eligibility requires W ≥ 10 minutes.

- Completion Dividend = 20% of C.
- Estimate Accuracy Bonus = 10% of C, only when W is within inclusive ±15% of the estimate committed at first native Work.
- Task Continuity Bonus = 10% of C, only when the active assignment was never changed away from that open task before completion.
- Expected Effort Bonus = 0% / 2.5% / 5% / 7.5% / 10% of C for creation effort 1–3 / 4–5 / 6–7 / 8–9 / 10. Unavailable historical creation effort earns no Effort Bonus.
- Base pool = sum of eligible components, at most 50% of C.
- Streak amplification = base pool × completion-time streak rate.
- Calculated reward = base pool × (1 + streak rate).
- Granted reward = min(calculated, max(0, 30 minutes − original-local-day net special usage)).

| Streak | Special-pool amplification |
| --- | --- |
| 0–2 days | 0% |
| 3–6 | 5% |
| 7–13 | 10% |
| 14–20 | 15% |
| 21–29 | 20% |
| 30–44 | 25% |
| 45–59 | 30% |
| 60+ | 35% |

Normal Work:Break earning remains unchanged and is never streak-multiplied or capped.

Only native tracked earning provenance qualifies. Manual additions, imported/ambiguous historical segments, Away, Pause, Break, Off Duty and Dev wallet sandbox state cannot mint special rewards. Only the immutable creation-time Expected Effort affects the Effort Bonus; later editable effort does not. Goku remains a celebration and grants no additional value.

### Planning, continuity, once-only state and migration

At first native Work, the estimate is persisted as the immutable committed estimate. Later planning edits do not change it. No estimate at first Work means no Accuracy Bonus for that task. Historical Work does not receive a fabricated committed estimate or retroactive reward.

Changing the active assignment to another task or No Task permanently forfeits only Continuity Bonus. Returning does not restore it. Break/Pause/Away, session end/restart, app reload, editing and viewing another task preserve continuity. Completion itself does not forfeit continuity.

A durable grant record is created even for zero entitlement; completion/reopen/recompletion and reload cannot grant again. Already-completed tasks at migration are retired. Eligibility starts at the persisted feature boundary; old Work and normal accounting remain intact. Historical continuity is explicitly unavailable when it cannot be established.

New-task auto-activation during Work uses the existing authoritative switch path, committing preceding No Task Work before beginning new-task provenance. An already-running migrated profile initializes missing provenance at the migration boundary without borrowing earlier Work. The timer task-selection callback consumes current state, so ratio changes while remaining in Work cannot capture the previous fraction.

### Cap, signed wallet and corrections

The cap uses durable grants/reversals indexed by original local completion date. Midnight selects the new day's allowance without resetting or duplicating ledger records; unused allowance does not carry forward. Weekend-only wallet Clear does not reset cap or once-only state.

Rewards enter the existing signed wallet. A negative balance consumes them first; audit records separate debt repaid from positive spendable value. Clear/manual wallet-reset boundaries snapshot accumulated rewards so old bonuses do not reappear after clearing.

Removing eligible Work before completion reduces the basis. Removing it afterward recomputes entitlement at the original completion time, committed estimate, continuity and streak snapshot. Only downward auditable reward adjustments are allowed; corrections cannot newly manufacture Accuracy Bonus or grant value. Reversals can reduce positive wallet or expose/increase debt and reduce net usage on the original grant date.

Task deletion retains original earning identity for provenance. Historical selection uses that identity while presenting the current No Task assignment. Global and archived copies are deduplicated by interval, preferring current global segments.

## Presentation, Analytics, debt forecast and Off Duty

Ordinary completion adds a compact bonus/component summary. Final actionable-task completion retains Goku, the exact subtitle and normal audio-based dismissal, adding only a small reward amount line. No toast scrolling was introduced.

Reward History presents task/generation IDs, timestamp, Work/credit basis, committed estimate, component eligibility/amounts, continuity reason, streak snapshot, cap reduction, grant, debt/positive settlement and subsequent reversals. Original grants remain immutable.

Special rewards Analytics contains 12 metrics: normal Break credit; Completion Dividend; Accuracy Bonus; Continuity Bonus; Expected Effort Bonus earned; streak amplification; cap loss; debt repaid; accuracy rate; continuity success rate; eligible completions without switching; continuity forfeits. Earned component totals are apportioned to actual capped/reversed entitlement. Normal-credit reporting is explicitly scoped to reliable post-feature provenance; debt repaid in this section concerns special rewards. Existing normal Work/debt analytics remain available. No overall score was added; Behavior Score algorithms were not rewritten.

The negative-wallet forecast is remaining debt / current breakFraction, shown as approximate focused Work with the supplied note that task bonuses may reduce it. It updates through the existing wallet/ratio projection and does not reinterpret historical credit.

After Off Duty activates, a theme-aware red advisory lists up to five open overdue/due-today tasks plus the remaining count. It checks all tasks independently of filters, excludes future/undated/completed tasks, and never gates Off Duty or grants rewards.

## Lifetime Work correction

Adjust Lifetime Work lives inside Lifetime Stats with the supplied explanation. Existing current-session Adjust Time remains separate.

Selection is by local date and Task/No Task, with available historical duration, amount, optional note and preview. Only closed native historical slices whose original earning boundaries agree are selectable. Live-session slices, ambiguous imports, manual additions and previously removed slices are excluded; excessive requests fail before mutation.

The command records immutable exclusions against actual intervals, grouped by historical session. It reverses normal credit using each original fraction and reconciles special rewards. Current-session Work totals/start remain unchanged; running Break is settled/reopened through the existing grace and budget path.

Corrected projections update task focus/progress, categories, hourly Analytics, Lifetime Stats, session/archive totals and behavior inputs. History retains affected date/task/session, Work removed, original credit reversal, special adjustment, wallet consequence and optional note. Identical command replay is idempotent; conflicting replay is rejected.

## Schema, persistence and restore

ProductivityStore.economy is versioned and contains migration timestamp, retired task IDs, immutable estimate/continuity plans, open earning provenance, grants and negative reversals.

TaskFocusSegment.earning contains version, tracked source, session ID, original task ID, earning start and original fraction.

Historical SessionCorrection adds scope, command ID, historical date, requested amount, original credit reversal, reward adjustment, wallet before/after and optional note, retaining existing interval exclusions/session fields.

Wallet clear/reset snapshots include accumulated reward balance. Tutorial completion/skipping uses versioned preference jeqqi_tutorial_v1.

Full backup includes the economy through existing productivity data and the new tutorial UI preference. Restore validates the economy and rejects rollback of durable reward/correction/continuity/accounting records before any storage write. Fresh-profile restore and unchanged backups preserve the ledger without replay or cap reset.

## Tutorial

Getting Started launches 11 explanatory spotlight steps:

1. Check-in / Streak
2. Timer / Session
3. Work:Break ratio
4. Break Wallet / Debt
5. Tasks / Active Task
6. Due / Projected / Margin / Expected Effort
7. Filter / Sort
8. Adjust Time
9. Analytics / History
10. Focus Mode
11. Settings / Personalization / Backup

The portal makes the app inert and blocks ordinary interaction; it never invokes highlighted actions/native commands. Back, Next, Skip/Exit, Escape and trapped keyboard focus are supported. Final Exit records completion; Skip/Exit records skipping. It never auto-launches on reload; Getting Started can restart it.

Hidden ancestors are temporarily revealed and internal scrollers bring targets into view. Focus, hidden state and scroll offsets restore afterward. Saved Focus Mode preferences remain unchanged while the tutorial temporarily reveals required controls. Viewport-aware measurement selects usable space, narrows the popover as needed and remeasures on resize/scroll. Theme tokens and Full/Reduced/Off motion are respected.

## Exact owner-provided logo and active icons

Windows redirected the supplied Desktop path to C:/Users/jabib/OneDrive - Habib/Desktop/Jeqqi Timer Logo.png. Its exact bytes were copied to:

src/frontend/assets/branding/jeqqi-logo.png

Original and active-source SHA-256:

64A42456BC737B605F0551AB2BE9BA5378252764E4B87D718DA2311856D6DE52

The header displays this image at 40×40 using object-fit: contain, retaining product name/subtitle. Both frontend pages reference it for favicon/apple icon. No recreation, recoloring or reinterpretation was performed.

The Tauri icon pipeline derived these permanent desktop assets from that exact PNG:

- src-tauri/icons/32x32.png
- src-tauri/icons/128x128.png
- src-tauri/icons/128x128@2x.png
- src-tauri/icons/icon.ico
- src-tauri/icons/icon.icns
- src-tauri/icons/icon.png

Existing Tauri icon configuration is unchanged. Windows ICO contains required small/large resolutions. There was no separate Dev icon configuration; Dev title, product name, executable name and com.jeqqi.desktop.dev remain distinct. The fresh Dev executable compiles the icons; no production installer was built to exercise installer/shortcut icons.

## Explicit conditional guards

New literal if-statements:

- Rewards: initialize once; reject non-Work/synthetic earning; preserve stores without economy in continuity/reconciliation/validation; reject duplicate/retired/synthetic grants. Six guards.
- Historical correction: return an already-applied identical command without duplication. One guard.
- Tutorial: fail for a missing target; exit on Escape; ignore non-Tab keys; wrap Shift+Tab at the first control and Tab at the last. Five guards.

The existing Work hydration condition was extended for migrated missing provenance. Ratio callback, millisecond aggregation and deleted-task deduplication required no new if-statements.

## Initial validation (before the effort/theme extensions)

| Check | Result |
| --- | --- |
| Full JavaScript quals | 1,417 passed / 69 files |
| Rust quals | 28 passed |
| Frontend typecheck | Passed |
| Production Vite build | Passed; Dev wallet module excluded |
| Cargo check --locked | Passed |
| Windows cargo check --release --locked | Passed |
| Exact version validation | Passed for v0.1.7 |
| npm audit --omit=dev | 0 vulnerabilities |
| Full npm audit | 1 existing high dev-only source-map-js advisory, GHSA-68fv-2mgg-jv7q |
| Diff/whitespace | Passed |
| Existing comment text | Preserved against beginning-of-request snapshot |
| Rendered built frontend | Four Settings viewports/open Advanced; header/logo; streak; 12 actual tutorial targets; reward/Goku; debt forecast; 11 reward metrics; 24 AM/PM labels; red Off Duty advisory passed |
| Isolated Dev no-bundle compile | Passed; not launched |

The initial unconstrained full JS run exceeded an existing five-second qual timeout under parallel worker load. Its lifecycle quals passed alone; final full runs use two workers with the timeout unchanged. New-task auto-activation expectations now require the correct preceding No Task segment. Failing quals established the stale ratio callback, deleted-task selection and exact-duration boundary before fixes.

New dedicated quals: rewards 45; historical correction 18; historical UI 6; reward presentation 7; notices 3; streak 5; tutorial/header 12; logo/icon integrity 2. Actual App integration has nine quals including one-task/Goku/reload, completion during Break, ratio-change/task-selection and Off Duty.

Dependency versions/lockfiles were not changed. The full-audit issue is recorded rather than silently fixed in this batch.

## Initial Dev artifact and preserved boundaries

Launch path:

C:/Users/jabib/Documents/thirdTimerDesktop/src-tauri/target/ui-polish-dev/debug/jeqqi-dev-performance-refinements.exe

Product: J.E.Q.Q.I. Dev. Version: 0.1.7. Debug isolated identity, --no-bundle --locked, Dev wallet qualification enabled. Not launched. Final size/hash/timestamp: src-tauri/target/performance-refinements-dev-artifact.json.

The pre-existing uncommitted work remains. Relative to this request's initial snapshot, Cargo.toml/Cargo.lock, package.json/package-lock.json, both Tauri configs, native Cold Turkey source and the three autogenerated Cold Turkey permission files are byte-identical.

Frozen published v0.1.7 installer SHA-256:

2DCE8131898EE92E09C240C01959F110A2D16981B16170A73404AFFC207ED3E1

Frozen published manifest SHA-256:

4F800ED808015148AD295A9EC93E83A1CEF882857B4ED2FDBEE4CB14DA1A290C

No production profile/data was read or altered. No real Cold Turkey commands were sent. No signing key was accessed. No signing, production installer build, staging, commit, tag, push or publication occurred.


## Exact files changed for the initial batch

Relative to the saved beginning-of-request working-tree snapshot, not a claim that these files were clean against HEAD.

### Existing files updated (37)

- quals/backup-restore.qual.ts
- quals/current-integration.qual.tsx
- quals/dev-wallet.qual.tsx
- quals/header-theme.qual.tsx
- quals/legacy-history.qual.ts
- quals/personal-ui.qual.tsx
- quals/streak-behavior-ui.qual.tsx
- quals/task-schedule.qual.tsx
- quals/timer-focus.qual.tsx
- quals/ui-polish.qual.tsx
- quals/ui-refinement.qual.tsx
- src-tauri/icons/128x128.png
- src-tauri/icons/128x128@2x.png
- src-tauri/icons/32x32.png
- src-tauri/icons/icon.icns
- src-tauri/icons/icon.ico
- src-tauri/icons/icon.png
- src/frontend/components/HeadlineStats.tsx
- src/frontend/components/HelpText.tsx
- src/frontend/components/ManualAccounting.tsx
- src/frontend/components/ProductivityHub.tsx
- src/frontend/components/TaskCelebration.tsx
- src/frontend/components/TimerContainer.tsx
- src/frontend/images.d.ts
- src/frontend/index.html
- src/frontend/index.tsx
- src/frontend/settings.html
- src/frontend/settings.tsx
- src/frontend/style.css
- src/frontend/utils/accounting-validation.ts
- src/frontend/utils/behavior-session.ts
- src/frontend/utils/data-backup.ts
- src/frontend/utils/local-history.ts
- src/frontend/utils/manual-accounting.ts
- src/frontend/utils/productivity.ts
- src/frontend/utils/session-corrections.ts
- src/shared/types.ts

### Files added (25)

- docs/performance-rewards.md
- quals/economy-notices.qual.tsx
- quals/lifetime-corrections-ui.qual.tsx
- quals/lifetime-corrections.qual.ts
- quals/logo-assets.qual.tsx
- quals/reward-presentation.qual.tsx
- quals/rewards.qual.ts
- quals/streak-toast-layout.qual.tsx
- quals/tutorial-branding.qual.tsx
- src/frontend/assets/branding/jeqqi-logo.png
- src/frontend/components/BrandLogo.tsx
- src/frontend/components/EconomyNotices.tsx
- src/frontend/components/LifetimeWorkCorrection.tsx
- src/frontend/components/RewardSummary.tsx
- src/frontend/components/SettingsLink.tsx
- src/frontend/components/SpotlightTutorial.tsx
- src/frontend/components/branding.css
- src/frontend/components/economy-notices.css
- src/frontend/components/tutorial.css
- src/frontend/economy.css
- src/frontend/styles.d.ts
- src/frontend/utils/hour-label.ts
- src/frontend/utils/lifetime-corrections.ts
- src/frontend/utils/rewards.ts
- src/frontend/utils/tutorial.ts

No beginning-of-request file was removed.


Final artifact size: 25245184 bytes. SHA-256: FCE063D0C4ED8060A30DD010F4D2C1B23EC4197D8EB4DD93C1BF8BE0233BAD8C. Fresh executable timestamp (UTC): 2026-10-08T14:43:25.4392181Z.
