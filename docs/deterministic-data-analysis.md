# Local trend analysis and task surfaces

This approved development batch builds on v0.1.8. Accounting, rewards, Behavior Score, persistence schemas, School YouTube control, production identity and release configuration are unchanged.

## Report

Analyze My Data lives inside Analytics and takes the selected range. Pressing Analyze My Data or Refresh analysis creates a pure, synchronous snapshot. Timer ticks and range changes do not rewrite an open report; its period remains displayed until explicitly refreshed. No network, AI, storage writes or native commands are used.

Sections: Summary; What went well; What needs attention; Work patterns; Task performance; Break & Wallet; Rewards; Best times / conditions; Changes from the previous period; Suggested adjustments. Findings expose their recorded evidence, source metrics and sample size through Why? Source metrics and data coverage are optional disclosures. Eight primary findings are shown at most; View all findings reveals secondary observations. Positive/attention summaries contain at most four findings each. No negative finding or suggestion is manufactured for neutral data.

### Period rules

- Today: local midnight to the snapshot; compare to the previous final scorable Behavior Day when available, otherwise yesterday. Unequal elapsed exposure suppresses the comparison until exposure is comparable.
- 7d / 30d: retain Analytics' inclusive six/twenty-nine preceding dates plus today. Previous windows shift by seven/thirty local calendar days and end at the same local clock time. This compares matched partial-day exposure rather than a partial current window with seven/thirty complete previous days.
- Month: current calendar month to the snapshot, versus the previous calendar month through the matching day/clock position, clamped to that month's last date.
- Year: year to date versus the previous year's matching calendar position; February 29 clamps to February 28 when necessary.
- All: all recorded history; no artificial previous period.

Calendar arithmetic preserves local clocks across DST. Comparisons require the first recorded activity no later than the previous start, three active dates per multi-day period (one for Today), and elapsed exposure within 80–120%. These are conservative sample/observation checks, not proof that every minute was recorded. Reports describe recorded activity, never unseen activity. Zero previous values have an absolute change and an explicit unavailable percentage.

### Metrics and reliability

Work: total/manual Focus, count/mean/median/longest timed intervals, active days, pauses/resumes, Away duration/share/reasons, switches and switches per Focus hour, and hourly distribution. Timed segments are clipped to the range, split at hour boundaries and corrected using existing accounting helpers. Manual Focus is not assigned an invented clock time.

Tasks: completion timestamps, task/category Focus, estimate mean/median percentage error, ±15% accuracy, committed estimate provenance, continuity eligibility/success, original effort groups and saved deadline values. Edited current estimates never substitute for committed estimates. At least five completed tasks with positive committed estimates are needed for forecasting patterns; category patterns require five and a median error over 20%. Original effort comparisons require five tasks each in original 4–6 and 8–10 groups. Missing original effort is not inferred. Current task/category/deadline labels cannot establish historical edits; the report explicitly qualifies these limitations. Saved date-only deadlines are not assigned an invented time.

Break/Wallet: existing recorded earnings/use/utilization, net activity, corrections, debt frequency/coverage, deepest/mean/median debt, overrun, time below zero, repayment quantities/duration and resolved/unresolved episodes. Incomplete earning/use coverage suppresses utilization interpretation. Unknown debt depth is unavailable, not an inferred zero. Recovery patterns require three repaid episodes. Normal earned rest is never a negative finding.

Rewards: calculated Completion Dividend, Accuracy, Continuity, Expected Effort and streak amplification; recorded grants, cap reduction/days, grant-time debt repayment and dated reversals. Components are pre-cap; net ledger movement and reversals use their posting times in the selected range. Later corrections are not silently backdated into a prior snapshot. Continuity interpretation requires five eligible grants; cap recurrence needs two affected dates. Reward output does not recommend manipulating tasks or estimates.

Consistency: check-ins and the five existing Behavior Score components, averaged only over at least three final scorable days. The unchanged scientific-measurement disclaimer remains visible. Time-of-day interpretation requires six intervals over three dates and a three-hour window containing at least 40% of timed Focus. The report calls this the most-used Work window, never automatically the best concentration window.

### Ranking and suggestions

Finding priorities are explicit and deterministic: debt (85), material debt trend (80), switching (70), accuracy/recovery/cap/continuity and supported interval trends, then descriptive allocation/consistency. Material changes add bounded magnitude weight; sample size and stable finding ID break ties. Interval trends require at least 15% movement plus corroborating switching-rate direction; switching trends require 0.5/hour change; accuracy trends require five tasks in each period and a 15 percentage-point change; debt/recovery changes require five minutes and reliable coverage. A 2% interval change cannot outrank substantial debt.

At most three adjustments are linked to finding IDs: frequent switching, a forecasting accuracy gap, or at least three recorded debt episodes. No finding means no corresponding recommendation. Merely using earned Break or working outside the most-used time window does not generate advice.

The new conditional branches serve only: All/Today period selection; insufficient comparison coverage; sample gates for interval/trend/switch/estimate/category/effort/continuity/Away/completion/reward/debt/recovery/score/hour findings; change-magnitude/corroboration checks; complete Break-history checks; recurring cap/debt checks; and absence-of-data explanations. They do not branch accounting or native control. Theme derivation adds no conditional branches beyond the existing foreground contrast selection.

## Dev qualification

The existing compile-time and native isolated-profile guard protects Analyze My Data Scenarios. Inputs are new in-memory stores only. Preview Analysis and Reset Analysis Preview do not write tasks, wallet, history, preferences, streak or reward-cap state, and do not dispatch native control.

Scenarios: Strong improvement; High task switching; Poor estimate accuracy; Heavy Break Debt; Strong debt recovery; Morning productivity pattern; High continuity; Reward-cap-heavy period; Insufficient data; Mixed/neutral period. Synthetic economy records pass the existing validator. Theme Control Preview has local-only preset selection and inert normal/active task cards with title, metadata, status, Complete and Edit.

## Muted theme surfaces

The oversaturation originated in the broad `.task-edit` accent-control rule: `.task-edit` is a complete expandable task container, not a small button. That selector no longer applies the small-control fill. Legacy dark summary/deadline text also overrode readable foregrounds on light custom palettes; task text now inherits its surface foreground.

`themeVariables` derives RGB surfaces from panel and tone, rounding each channel: `(1 − influence) × panel + influence × accent`. Normal accent surface uses 12%, hover 18%, selected 24%. Danger/success surfaces use 12% when needed. The token foreground selects black or white by the existing WCAG contrast calculation, at least 4.5:1 for these opaque surfaces. Normal, hovered and selected task rows, Active Task and Focus Mode status use subdued surfaces; compact buttons, badges and progress accents retain strong semantic colors. Disabled customization retains light/dark default surfaces. No additional stored color setting is required.

## Validation and artifacts

Source quals cover selected ranges, calendar boundaries, positive/negative/neutral findings, minimum samples, zero-denominator handling, switching/interval/accuracy/debt/recovery/continuity/reward/effort evidence, ranking, correction posting times, source explanations, linked suggestions, read-only snapshots, inert guarded previews and every preset's derived contrast.

Rendered qualification uses a separate headless Edge profile and synthetic local storage under ignored `src-tauri/target/analysis-browser`. It covers all ten presets, two custom palettes, normal/hover/active rows, compact height, readable title/metadata, no outer scrollbar, all ten analysis scenarios, snapshot retention across range changes, refresh, and absence of Dev controls in the production frontend. Screenshots, fixtures, build-only Dev configuration, logs and evidence remain ignored. No installed app or production data is used.

The original analysis qualification executable was `src-tauri/target/ui-polish-dev/debug/jeqqi-dev-trend-analysis.exe`, built with the Dev identity, no bundle, updater artifacts disabled and the existing Dev feature build flag enabled. The current combined release boundary has been manually approved. Current frontend and Tauri icon assets use the accepted transparent logo; the owner's authoritative source is `C:\Users\jabib\Desktop\Jeqqi Timer Logo.png`. The source-controlled asset is `src/frontend/assets/branding/jeqqi-logo.png`; no Desktop file is required at runtime.

## Working-tree boundary

Eleven modified tracked files:

- `quals/current-integration.qual.tsx`
- `quals/dev-features.qual.tsx`
- `quals/semantic-theme.qual.tsx`
- `quals/streak-behavior-ui.qual.tsx`
- `src/frontend/components/DevFeatureTests.tsx`
- `src/frontend/components/ProductivityHub.tsx`
- `src/frontend/components/interactive-theme.css`
- `src/frontend/index.tsx`
- `src/frontend/settings.tsx`
- `src/frontend/utils/analytics-engine.ts`
- `src/frontend/utils/personalization.ts`

Eight new files:

- `docs/deterministic-data-analysis.md`
- `quals/data-analysis-ui.qual.tsx`
- `quals/data-analysis.qual.ts`
- `quals/task-surfaces.qual.ts`
- `src/frontend/components/DataAnalysisReport.tsx`
- `src/frontend/components/task-surfaces.css`
- `src/frontend/utils/data-analysis.ts`
- `src/frontend/utils/dev-analysis.ts`

The final machine-readable validation record is ignored at `src-tauri/target/analysis-verification.json`. Native source, application/package versions, updater/signing configuration, dependency manifests, lockfiles, persisted schemas and frozen production installer/signature artifacts are outside this change.
