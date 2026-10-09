# Personalization and Analytics working-tree report

Implemented only the remaining personalization/usability items. This is uncommitted development work on master, HEAD `466d5e8b4c41c06ea4b1dc0298bd15f8898873be`. Application version remains 0.1.7; Node metadata remains 1.0.0. The published/frozen v0.1.7 installer and updater manifest retain their approved hashes. No production data, Cold Turkey configuration, private signing key, or release state was accessed or changed by this work.

## Appearance

Six solid RGB color inputs; no arbitrary CSS input. Presets copy their values into the saved configuration. Editing a color changes the selection to Custom without changing a preset. Foregrounds use whichever of black/white has the higher WCAG contrast ratio; every solid RGB background admits at least 4.5:1. The same foreground choice covers panels, status colors, buttons, secondary text, disabled controls and native control color schemes. Disabled controls retain readable text with dashed borders. Focus rings and progress outlines preserve boundaries when a chosen accent resembles a panel. The existing scheduled-pressure hue calculation is unchanged.

Values, in background / panel / accent / success / warning / danger order:

| Preset | Background | Panel | Accent | Success | Warning | Danger |
| --- | --- | --- | --- | --- | --- | --- |
| JEQQI Default | #111827 | #1f2937 | #93c5fd | #86efac | #fcd34d | #fca5a5 |
| Dark Crimson | #180d13 | #2b1822 | #fb7185 | #a3e635 | #fbbf24 | #f87171 |
| Forest | #101c16 | #1c3025 | #86efac | #4ade80 | #fcd34d | #fca5a5 |
| Ocean | #0b1929 | #142c43 | #67e8f9 | #86efac | #fde047 | #fda4af |
| Purple Night | #191326 | #2b2040 | #c4b5fd | #a7f3d0 | #fcd34d | #fda4af |
| Amber | #20190e | #362b19 | #fbbf24 | #bef264 | #fde68a | #fca5a5 |
| Monochrome | #141414 | #292929 | #e5e5e5 | #d4d4d4 | #bcbcbc | #a3a3a3 |
| Red + Black | #080808 | #1b1414 | #f87171 | #86efac | #fcd34d | #fca5a5 |
| Green + Black | #080c09 | #172019 | #4ade80 | #86efac | #fcd34d | #fca5a5 |
| Blue + White | #f1f5f9 | #ffffff | #1d4ed8 | #166534 | #854d0e | #b91c1c |

Existing profiles retain their Light/Dark/System appearance until a preset or custom color is selected. Selecting Light/Dark/System returns to that legacy appearance and clears the preset override. Restore JEQQI Default applies the listed palette; Restore appearance defaults restores System appearance and the default style/motion settings. The compact preview demonstrates all six colors and contrasting text.

Panel style: Rounded / Moderate / Square. Timer size: Compact / Standard / Large, all constrained to available width. Motion: Full / Reduced / Off. Full uses small press feedback, progress transitions, completion fading and a brief check-in pop; no new permanent loops. An OS reduced-motion preference limits Full to Reduced. Off disables nonessential animation/transitions. Functionality never depends on animation.

## Settings, sounds, toasts and media

`jeqqi.personalization.v1` stores the versioned theme, panel/timer/motion choices, eight sound selections, five independent toast visual/text selections, and Analytics collapse preferences. A toast's audio uses the same canonical event selection shown in Sounds; there is no second competing sound setting.

Sound events: Start Session / Start Work; Resume Work; Start Break; Break Wallet Empty; Task Complete; All Tasks Complete; Streak / Log Today; Warning / Error. Each supports Default / None / Custom audio and Test Sound. Defaults retain the existing Work cue for Start/Resume, Wallet Empty cue and Goku WAV. Events without a pre-existing cue default to silence. Existing Wallet Empty notification preference and event deduplication remain in force.

Toast events: Task Complete; All Tasks Complete; Streak Logged; Session Started; Break Wallet Empty. Each supports Default / None / Custom image/GIF, its independent audio choice, and Default / Custom plain text. None for visual removes media; the text remains readable. New ordinary event defaults are compact text toasts. The existing final-actionable-task trigger is unchanged; final completion takes presentation priority over an ordinary task toast. Completion feedback remains on its existing path.

Default All Tasks Complete still uses the same Goku GIF and WAV, heading `All tasks complete`, exact subtitle `You’re incredible. You did really well, all on your own.`, and existing dynamic compact task/focus statistics. Restore Default restores this presentation. Neither preview nor sounds award wallet credit or mutate tasks, sessions, streaks, accounting/history, filters or Cold Turkey.

Audio-backed toasts appear on playback start and dismiss on ended. Missing/stalled playback is bounded by watchdogs; autoplay failure retains readable presentation for four seconds. Missing custom assets show Unavailable rather than silently substituting another asset. Silent toasts use three seconds. Media fits within five rem and scales; ordinary text wraps without an internal scrollbar. Custom text is React plain text, limited to 500 characters; HTML is never interpreted.

Local file inputs support GIF / PNG / JPG / JPEG / WebP, at most 8 MiB each; WAV / MP3, at most 12 MiB each. Import verifies extension, file signature and decoding. Images must be at most 8192 pixels per side and 16 million pixels total; custom audio must be finite and at most 120 seconds. Metadata decoding has a ten-second limit. Managed storage has a 64 MiB total cap.

Blobs live in the current WebView profile's IndexedDB (`jeqqi-presentation-assets`, media store), identified by SHA-256 content hashes. They are not stored in source, dist or target. Identical media is deduplicated. Asset-management operations are serialized; replacement/removal/reset prunes only unreferenced assets. Settings checks presence without loading media bytes; playback resolves assets lazily. Object URLs are generated per use and revoked on cleanup; no object URL is persisted. Test Sound stops its previous preview, and navigation stops the preview. Toast previews use the same presentation player without emitting real events.

CSP changes only add `media-src 'self' blob:` to production and Dev policies for managed local audio. Script, connection, updater key/endpoint and identity settings are unchanged. There are no remote media paths, shell commands, executable file types or custom markup paths.

Appearance and sound/toast resets are separate and preserve unrelated state. Wipe's existing keep-appearance choice now also retains the new appearance options, while sound/toast preferences and referenced custom media are cleared.

## Backup policy

Full JSON backup/restore includes the new settings, custom text and stable asset references, not binary media. The existing synchronous JSON format is retained. A same-profile restore can reuse a matching managed asset that still exists. A different profile/machine, or a removed asset, requires selecting the original local file again. Settings displays Unavailable and Replace; runtime failures are bounded and do not substitute another file. The Settings note explicitly says configuration only. Old backups without this key restore personalization defaults rather than retaining destination preferences. This is not a portable binary-media backup.

## Help and Analytics

The existing WalletResetHelp hover/focus tooltip markup and CSS were generalized to InfoHelp and reused. Existing Sort and School YouTube help remain. Added supplied/reused help covers Work:Break ratio, Break Debt, Expected Effort, Focused Time, Projected, Margin, Behavior Score, Focus continuity, Task stability, utilization, overrun, debt episodes/depth/repayment, insufficient historical data, Time of day and Analyze My Data.

Exact new concept copy:

- Ratio: Earn 1 minute of break for every [current ratio] minutes of focused work.
- Break Debt: You used more break time than you had earned. Work pays this back before adding spendable break.
- Expected Effort: How demanding you expect this task to feel, from 1 to 10.
- Focused Time: Focused Time is the actual duration, independent of estimates.
- Projected: When you're expected to finish based on your current pace.
- Margin: How much time is left between your projected finish and the deadline. Negative means you're projected to finish late.
- Behavior Score: A personal JEQQI summary based on your recent work and rest patterns. It is not a scientific measure of productivity.
- Focus continuity: How consistently you stayed in focused Work without unnecessary interruptions.
- Task stability: How consistently your Work stayed attached to intended tasks.
- Utilization: How much of the break time you earned was actually used.
- Overrun: Break time used beyond what was available.
- Debt episode: A period when your Break Wallet stayed below zero.
- Deepest debt: The lowest Break Wallet balance reached during this period.
- Average debt depth: How far below zero your wallet was on average during debt periods.
- Repayment duration: How long it took to return from negative Break Wallet to zero.
- Unavailable: Some older records don't contain enough detail to calculate this accurately.
- Time of day: Shows when your timed focused Work happened during the selected period.
- Analyze My Data: Summarizes patterns across your recorded JEQQI activity.

Analytics is grouped into:

1. At-a-glance: four original focus/interval summary cards.
2. Work patterns: Away time/share, existing pause/resume/switch counts, unchanged Recent Behavior values with compact component bars, and the same 24-hour chart.
3. Break & Wallet: manual quantities, all six Break Overview metrics, all ten Debt metrics, correction/reset details, recorded daily/ratio Patterns and methodological details.
4. Task performance: completion count, existing over/under-estimate counts, aligned task rows retaining names/intervals/actual/estimate/over-under plus existing Expected Effort, exact category durations/percentages with proportional bars.

Analyze My Data remains a separate card. Today / 7d / 30d / Month / Year / All use their existing range calculations and explicit selected states. Debt, Patterns, scored-day details and Focus by task use persisted UI collapse preferences; task rows start open. All old Break/Debt metrics and conservative Unavailable values remain reachable. Analytics retains the existing internal workspace scroll; the supported desktop two-column outer layout is unchanged.

Removed only redundant always-visible explanation: the ratio paragraph now lives in its header tooltip; the generic Behavior heuristic paragraph is in its help; complete accounting data no longer gets an unnecessary repeated accounting-only paragraph. Incomplete-data warnings and detailed methodology remain. No analytics formula or policy engine was changed.

## Validation

- JS: 1,288 passed across 59 files (`npm run quals -- --maxWorkers=4`).
- New focused personalization quals: 49 across two new files. Existing receipt/accounting/grace/Goku/due-time integration quals also passed.
- Rust: 28 passed (`cargo test --locked`), no Rust source changes in this request.
- Frontend typecheck and production-flag Vite build: passed; the production output excluded the Dev wallet module.
- `cargo check --locked`: passed.
- `cargo check --locked --release --target x86_64-pc-windows-msvc`: passed.
- Exact current version/tag validation (`npm run release:validate -- v0.1.7`): passed.
- Production npm audit: zero vulnerabilities. Full audit: one pre-existing high-severity source-map-js advisory, GHSA-68fv-2mgg-jv7q. No dependencies changed.
- Diff/whitespace and existing-comment preservation checks: passed.
- Scope review confirms unchanged accounting/policy/Behavior formula engines, updater identity/configuration apart from local-media CSP, version sources, Node metadata, original GIF/WAV bytes and frozen v0.1.7 installer/manifest hashes.
- Fresh isolated Dev compile: passed, debug/no-bundle with the isolated identifier and Dev wallet flag. One fresh named executable was produced; not launched. A first wrapper invocation stopped on an existing Cargo warning before compilation; correcting shell stderr handling required no source change.

Browser automation was unavailable (no connected browser). Rendered visual/audio approval is not claimed. Quals exercise React presentation, event wiring, local-media validation, preview isolation, playback lifecycle, settings persistence/reset, and retained Analytics/accounting behavior.

## Fresh executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\ui-polish-dev\debug\jeqqi-dev-personalization-analytics.exe`

24,270,336 bytes; J.E.Q.Q.I. Dev 0.1.7. SHA-256: `46918932F78AEE35F446993454F9A49769ED37140A7C6DBB27212DDC6D4DD4C1`. Written UTC: 2026-10-08T00:53:38.1179613Z.

## Manual visual/audio checklist

Close the old Dev instance, launch only the fresh executable above, and leave Dev real Cold Turkey control OFF.

1. In Settings, inspect each preset/live preview; edit a color and confirm Custom; check readable text, selected tabs, disabled controls, badges and progress. Check Blue + White as well as dark presets.
2. Check panel style, all timer sizes and Full/Reduced/Off. Check appearance default reset and retained core settings.
3. Test event Default / None / local WAV or MP3. Rapid Test Sound clicks should replace the prior preview; no wallet/task/session/history/streak mutation should occur.
4. Preview each toast. Check custom local image/GIF, independent audio and plain custom text; no internal scrollbar. Check audio-ended dismissal and three-second silent dismissal.
5. Restore All Tasks Complete defaults and preview the unchanged Goku GIF/WAV/subtitle/compact statistics. Real completion still uses the existing final-actionable transition; previews do not complete tasks.
6. Restart Dev and confirm selected colors/style/motion/text and local custom media remain available. Check Replace/Remove and separate reset controls.
7. Navigate Dashboard → Analytics. Inspect four groups, all existing metrics/deeper sections, range selection, Behavior component bars, task/category rows and time-of-day chart. Collapse/reopen a detail and confirm persistence after restart. Check hover and keyboard-focus help.
8. Confirm the normal desktop Main layout remains two columns with no outer page scrollbar; Analytics may scroll internally.
9. Export a Dev backup, inspect the configuration-only asset policy, and check restore in Dev without touching production. Missing media should be explicitly Unavailable and require Replace.

Do not enable real Cold Turkey control for this presentation check. No production installer, signing, version bump, commit, push, tag or publication was performed.

## Exact request scope

34 files changed relative to the request-start snapshot: 25 previously existing files modified (including earlier untracked Goku/Dev qual files), and nine newly added files. All other pre-existing work is preserved. Investigation helpers, validation logs and build outputs are ignored under target; they are not source additions.

- `docs/personalization-analytics.md` (new in this request)
- `quals/break-analytics-ui.qual.tsx`
- `quals/dev-wallet-app.qual.tsx`
- `quals/personal-ui.qual.tsx`
- `quals/personalization-ui.qual.tsx` (new in this request)
- `quals/personalization.qual.ts` (new in this request)
- `quals/streak-behavior-ui.qual.tsx`
- `quals/task-celebration.qual.tsx`
- `quals/usability-ui.qual.tsx`
- `src-tauri/tauri.conf.json`
- `src-tauri/tauri.dev.conf.json`
- `src/frontend/components/AnalyticsDetails.tsx` (new in this request)
- `src/frontend/components/BehaviorScorePanel.tsx`
- `src/frontend/components/BreakAnalyticsPanel.tsx`
- `src/frontend/components/BreakFractionSettings.tsx`
- `src/frontend/components/CheckInControl.tsx`
- `src/frontend/components/ExpectedEffortSelector.tsx`
- `src/frontend/components/PersonalizationSettings.tsx` (new in this request)
- `src/frontend/components/ProductivityHub.tsx`
- `src/frontend/components/ProductivitySettings.tsx`
- `src/frontend/components/TaskCelebration.tsx`
- `src/frontend/components/TimerContainer.tsx`
- `src/frontend/components/TimerDisplay.tsx`
- `src/frontend/components/WalletResetHelp.tsx`
- `src/frontend/hooks/usePersonalization.ts` (new in this request)
- `src/frontend/index.tsx`
- `src/frontend/settings.tsx`
- `src/frontend/style.css`
- `src/frontend/utils/data-backup.ts`
- `src/frontend/utils/data-management.ts`
- `src/frontend/utils/personalization-assets.ts` (new in this request)
- `src/frontend/utils/personalization.ts` (new in this request)
- `src/frontend/utils/presentation-events.ts` (new in this request)
- `src/frontend/utils/timer-sounds.ts`

## Explicit guard review

New or changed if-statements are listed below. The timer transition conditions are existing conditions with presentation calls attached, not new policy branches. All other added guards concern presentation, validated media, deduplication, asynchronous lifecycle, or explicitly requested media cleanup; none choose accounting or task semantics.

`src/frontend/components/AnalyticsDetails.tsx`

```ts
if ((latest.collapsed[id] ?? !initialOpen) === collapsed) return;
```

`src/frontend/components/TaskCelebration.tsx`

```ts
if (duplicate || (active.current && (kind !== "allTasksComplete" || activeKind.current === "allTasksComplete"))) return false;
```

`src/frontend/components/TaskCelebration.tsx`

```ts
if (disposed) { urls.forEach(releaseUrl); return; }
```

`src/frontend/components/TaskCelebration.tsx`

```ts
if (sound === null) { setVisible(true); schedule(3000); return; }
```

`src/frontend/utils/personalization-assets.ts`

```ts
if (existing !== undefined) return ref;
```

`src/frontend/utils/personalization.ts`

```ts
if (value.mode !== "custom") return;
```

`src/frontend/utils/presentation-events.ts`

```ts
if (cancelled || url === null) { releaseUrl(url); return; }
```

`src/frontend/utils/presentation-events.ts`

```ts
if (consumed.has(id)) return;
```

`src/frontend/utils/presentation-events.ts`

```ts
if (TOAST_EVENTS.includes(kind as ToastEvent) && listeners.size > 0) {
```

`src/frontend/utils/presentation-events.ts`

```ts
if (accepted) return;
```

`src/frontend/utils/presentation-events.ts`

```ts
if (url === null || typeof Audio === "undefined") { releaseUrl(url); return; }
```

`src/frontend/components/TimerContainer.tsx`

```ts
if (mode === "breaking") { incrementBreaksSinceIntent(); logEvent("break_started"); void presentEvent("startBreak", `${state.sessionId}:${at}:break`); }
```

`src/frontend/components/TimerContainer.tsx`

```ts
if (mode === "working" && state.mode !== "working") void playTimerCue("work", `${state.sessionId}:${at}:work`, "resumeWork");
```

`src/frontend/utils/data-management.ts`

```ts
if (assetReferences(personalization).length > 0) await pruneAssets([]);
```
