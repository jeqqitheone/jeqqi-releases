# v0.1.16 interface, cosmetic and task-name refinement

## Scope and retained behavior

This batch continues the consolidated uncommitted v0.1.16 sources. It does not change achievement identities, rarity, requirements, reward amounts, Work accounting, reset policy, estimates, scheduling calculations or enforcement authorization. Installed production v0.1.15 was not opened, closed, restarted, migrated or modified. Its executable and existing process were checked read-only.

The unsigned candidate `v0.1.16-candidate-20261113T132454Z` is explicitly superseded. Its original installer, source snapshot and receipt remain intact. The signing helper rejects its supersession marker. No replacement production installer is prepared in this batch.

## Task names

The task-detail editor already supported title changes, but it saved every keystroke directly, including temporarily invalid blank names. `TaskName` now holds a local draft and provides a labeled Task name field and Save name action. Enter saves; Escape restores the current name. Empty/whitespace-only and over-500-character values cannot be saved. No confirmation dialog is added.

`renameTask` changes only the current title on the existing stable ID. It does not run task creation, completion, reward, estimate, timer or integration mutations. Current views immediately use the saved title. Historical name snapshots, integration baselines, external IDs, original predictions, remaining forecasts and accounting remain intact. Duplicate display names are permitted because names are not identifiers. Completed tasks gain Edit name in Task history. Existing audited subtask editing remains; completed subtasks can also be renamed from their parent's history entry.

## Cosmetic progression

| Distinct achievements | Collection |
| --- | --- |
| 0 | Essential readable themes, contrast, motion, timer readability, muting, notification controls and volume |
| 10 | Additional accents |
| 25 | Additional complete themes |
| 40 | First timer decorations |
| 60 | Toast appearance and custom toast text/media |
| 80 | Badge frames and earned rarity borders |
| 100 | Custom theme color editor |
| 125 | Additional sounds, custom sound files and celebration effects |
| 150 | Advanced timer, frame and theme choices |
| 175 | Completionist accent, timer, frame and theme |

Counting still uses distinct known registry identities with matching unlock IDs. No achievement condition or rarity is edited. The catalog retains Orbit (500 focused hours), Dawn (365-day streak) and Laurel (250 completed tasks). The Epic 750-hour Long-Haul Specialist also unlocks Prism; the Legendary Two Years achievement unlocks Summit. These unlock cosmetic choices only and do not create reward transactions.

Policy version two distinguishes a new progression profile from an existing saved version-one appearance. Loading an existing local profile preserves its actual selected features as explicit grandfathered entitlements. Existing custom colors, files/text, gallery decoration and saved timer/accent/frame choices remain usable even below the raised thresholds. Rights survive resets and portable backups. No unlocks or Work are fabricated. Ordinary writes cannot add grandfathered rights or equip locked choices.

Older imported backups are not silently granted new rights. Where selected version-one appearances no longer satisfy the new thresholds, use the existing explicit `migrate-legacy-cosmetics-backup.mts --approve-legacy-appearance <input> <new-output>` procedure. It now also accepts version-one cosmetic policy records, writes a separately validated copy, preserves original bytes and does not restore a profile. New modern backups round-trip directly. No actual production backup conversion was performed here.

## Catalog and real rendering

| Collection | Delivered inventory |
| --- | --- |
| Accents | 17 total: three existing basic accents, 12 added coordinated accents, Dawn and Aurora |
| Complete themes | 20 total: ten retained, eight additional palettes, advanced Obsidian Gold and Completionist |
| Timer decorations | Classic plus 14 optional styles |
| Badge frames | None plus 13 frame designs |
| Toast styles | Default plus six styles |
| Celebration effects | None plus six effects |
| Notification sounds | Event default plus six short non-musical synthesized PCM cues |

Appearance → Theme & Effects → Earned cosmetics contains a collection selector and visual cards. Every card shows a preview, name, requirement, access state and Equip/Equipped action. Locked cards can be previewed; their Equip action remains disabled. Sound previews are explicit user actions. No dependency or downloaded asset is added.

Timer decorations render on the actual timer readout. Frames render around the selected featured achievement badge in the existing Achievements interface; no profile avatar is introduced. Stored frame identifiers and entitlements can be reused by a later profile system. Theme colors retain contrast-aware text selection. The eight added palettes include light and dark choices and retain Purple Night.

Toast/celebration effects apply to real presentation components, not only gallery swatches. A rendered qualification caught background shorthand rules clearing the Progress decoration; the two theme rules now set background color without erasing intentional images. Glass also uses a distinct double frame. Surface colors and dashboard geometry are retained. Optional effects honor disabled visuals and Off/Reduced/system-reduced motion. Sound choices respect each event's None or custom-file choice; Adhan is not routed through these cues. Volume is freely adjustable, including zero. Preview failures have a local readable error and preview teardown stops playback.

## Information icons and tooltip root causes

The baseline Salah Planning icon measured **21.59375 × 36 px**. The scheduling minimum-height selector overrode the narrower shared icon rule, stretching its circular border. Shared help buttons now have a consistent **24 × 24 px** min/max box, a fixed inner glyph, no shrink/stretch, an accessible name/description and visible keyboard focus. The fix covers all `InfoHelp` users rather than a single Salah selector.

The baseline tooltip's top was **779.0625 px**, while its icon was at **96.78125 px**. The old optional positioning path treated all background schedule blocks as obstacles, including unrelated blocks behind the modal, pushing the tooltip to the bottom. Other help instances used a separate CSS-anchor path.

Every shared help instance now uses the same measured trigger, compact wrapped sizing and native manual-popover top layer. Obstacles are scoped to the current dialog where present and to visible geometry; action footers remain avoidable. ResizeObserver, capture-phase scroll listeners and visual-viewport resize/scroll keep the tooltip attached. The top layer avoids ancestor clipping/stacking conflicts without a large z-index. Hover, click and focus open it; Escape dismisses it without dismissing its dialog. A short hover bridge permits reading the bubble. Light, dark and custom themes use the active semantic dialog colors.

## Text and toolbar cleanup

The Schedule question-mark button and hitbox are removed. Getting Started remains and still opens the same ten-step tutorial. Contextual information icons remain. Salah Planning's default explanation is shortened, and detailed buffer distinctions remain in its tooltip. Reward provenance and original-effort explanations, two tutorial steps and Appearance backup wording are simplified. Existing concise activity-mode text, achievement descriptions, debt explanations, eligibility requirements and safety warnings were audited and retained where useful. No new profile, competing tutorial or settings system is introduced.

## Qualified results

- Full JavaScript: **2,889 quals in 200 files**, all passed on the final functional sources.
- Native Rust: **78 quals**, all passed; native sources did not change in this batch.
- Production rendering matrix: **30 cases** — 20 threshold/boundary profiles, six distinct preview collections, persistence/reduced motion and three desktop/theme interaction cases.
- Actual effects: **eight cases** covering all 15 actual timer choices, 14 featured-badge frame choices, seven toast styles, seven celebration choices, three grandfathering profiles and six browser-decoded sound cues. Sound durations: 55, 95, 320, 180, 240 and 120 milliseconds.
- Global help audit: **52 contexts, 248 information-icon instances**, in Light, Dark, Purple Night and Custom. Actual click/popover, bounds and Escape assertions passed for on-screen triggers. Schedule-specific geometry additionally passed at 1920×1000, 1382×900 and 1000×700, including modal scrolling, viewport resizing and four corner placements.
- Production exclusions: all three routes passed; no Dev controls, editing attributes or native enforcement calls.
- Typecheck, production Vite compilation, portable task/appearance backup-restore and ledger-preservation quals passed. English-language gate is rerun after final documentation.

Headless rendering and browser audio decoding are not native Windows GUI/audio acceptance. The new executable is not launched automatically. Genuine activity enforcement remains false in TypeScript and Rust. No real Salah/Cold Turkey command, service installation, cloud upload or production data access is used by these qualifications.

## Evidence and native acceptance

Before/after and catalog screenshots are in `docs/interface-polish-images`; rendered geometry and machine receipts are retained under `src-tauri/target/interface-polish`. The final build receipt records the executable path, SHA-256, source changes, hashes and production-preservation evidence.

Before any future signing/installation, run an updated isolated synthetic-profile native acceptance against these sources. The earlier consolidated native acceptance package predates this batch and is not acceptance evidence for these refinements. Check task/subtask renaming (active/completed), the new gallery and grandfathered choices, actual timer/featured-badge effects, Windows audio previews/muting/volume, tooltip hover/click/keyboard/scroll/resize, and dashboard/Calendar behavior at normal and maximized sizes. Keep real enforcement, sync and real-data uploads disabled. A new production candidate, signing approval and safe verified production backup/install preflight are still required later.

## Delivered artifact

Fresh isolated Dev executable (not launched):

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\cosmetics-polish-artifacts-20261113T161520Z\jeqqi-dev-cosmetics-polish-20261113T161520Z.exe`

SHA-256: `10194B4B828FE11572E37A68A0730AAF8BE622343A1E04F4E8B3C1929A2B2848`.

The executable is unsigned AMD64 v0.1.16, uses `com.jeqqi.desktop.dev`, and produces no updater artifacts. Its 424 input hashes match the final compiled sources. All 41 controller hashes and the pinned financial/achievement-registry baselines remain unchanged. [Machine receipt](interface-polish-build.json).

The final full JavaScript run used one worker and passed all 2,889 quals. An earlier parallel repeat during compilation hit a five-second Resume Work harness deadline and cascaded through that file. The unchanged nine quals passed alone, then the full suite passed serially; no timeout was relaxed and no application branch was added. The additional four-state headless rename matrix also passed; Away uses the application's existing `paused` mode, not a new mode.

### Screenshots

- [Salah Planning before](interface-polish-images/salah-before.png) / [after](interface-polish-images/salah-after.png).
- [Appearance before](interface-polish-images/appearance-before.png) / [timer gallery after](interface-polish-images/catalog-timer.png).
- [Themes](interface-polish-images/catalog-theme.png), [accents](interface-polish-images/catalog-accent.png), [badge frames](interface-polish-images/catalog-frame.png), [toast styles](interface-polish-images/catalog-toast.png), [celebrations](interface-polish-images/catalog-celebration.png), [sounds](interface-polish-images/catalog-sound.png).
- [Featured achievement with an equipped frame](interface-polish-images/featured-badge.png). All screenshot records are synthetic.

### Source files changed in this batch

- `docs/element-layout-source-inventory.json`
- `quals/achievement-refinement.qual.ts`
- `quals/cosmetic-progression.qual.ts`
- `quals/element-inventory.qual.ts`
- `quals/reward-presentation.qual.tsx`
- `quals/ui-refinement.qual.tsx`
- `scripts/refresh-element-inventory.mts`
- `src/frontend/components/CosmeticControls.tsx`
- `src/frontend/components/cosmetics.css`
- `src/frontend/components/PersonalizationSettings.tsx`
- `src/frontend/components/ProductivityHub.tsx`
- `src/frontend/components/RewardSummary.tsx`
- `src/frontend/components/SalahPlanningPanel.tsx`
- `src/frontend/components/ScheduleGuide.tsx`
- `src/frontend/components/TaskCelebration.tsx`
- `src/frontend/components/task-surfaces.css`
- `src/frontend/components/ui-refinements.css`
- `src/frontend/components/WalletResetHelp.tsx`
- `src/frontend/hooks/usePersonalization.ts`
- `src/frontend/style.css`
- `src/frontend/utils/achievement-cosmetics.ts`
- `src/frontend/utils/achievements.ts`
- `src/frontend/utils/cosmetics.ts`
- `src/frontend/utils/legacy-cosmetics.ts`
- `src/frontend/utils/personalization.ts`
- `src/frontend/utils/presentation-events.ts`
- `src/frontend/utils/schedule-guide.ts`
- `quals/interface-polish.qual.ts`
- `quals/interface-polish-baseline.json`
- `scripts/qual-task-names-rendered.mts`
- `scripts/qual-interface-production-exclusion.mts`
- `scripts/qual-interface-polish-rendered.mts`
- `scripts/qual-info-help-rendered.mts`
- `scripts/qual-cosmetic-effects-rendered.mts`
- `src/frontend/utils/cosmetic-sounds.ts`
- `src/frontend/utils/cosmetic-catalog.ts`
- `src/frontend/utils/task-name.ts`
- `src/frontend/components/CosmeticGallery.tsx`
- `src/frontend/components/TaskName.tsx`

New report/receipt files: `docs/interface-polish.md`, `docs/interface-polish-build.json`, `docs/interface-polish-branches.md` and `docs/interface-polish-images/*`. The consolidated release document now carries a supersession notice. Generated logs, fixtures, intermediate builds and the final artifact are under `src-tauri/target`; they are not production profile files.
