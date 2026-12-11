# Achievement rarity, cosmetics and unified collection

This batch continues the uncommitted v0.1.16 source without a version bump. Installed production remains v0.1.15 and was not opened, closed, migrated or modified. No real profile data was read. No genuine Work, Salah/activity enforcement, Adhan, Cold Turkey command, protected service or cloud upload was triggered. Computer Use was not used. The new Dev artifact is built without automatic launch, signing, installation or publication.

## Rarity review

All 188 definitions were reviewed by their actual metric, target and qualifying conditions. The [complete before/after audit](achievement-rarity-audit.json) supplies one row and justification per achievement. The [updated registry](achievement-registry.json) preserves every identifier, name, category metadata, metric, target, source, history rule, secret flag and reward amount. Seventy-nine rarities changed.

| Rarity | Previous | Revised |
| --- | ---: | ---: |
| Common | 69 | 87 |
| Rare | 56 | 68 |
| Epic | 39 | 20 |
| Legendary | 24 | 13 |

Common covers finite setup/exploration and short initial Work/action milestones. Rare covers substantial finite Work, repeated completions, narrower prediction accuracy and several genuine active days. Epic covers sustained consistency, large Work totals or repeated precision. Legendary is reserved for multi-year consistency/tenure and exceptional lifetime totals. Counts were not balanced to a quota. Secret status does not increase rarity: five secrets are Common and one is Rare.

Examples: first Dashboard visit and the schedule tutorial are Common; 50 completed tasks is Rare; 500 focused Work hours is Epic; 2,500 focused Work hours and a 1,000-day check-in streak are Legendary. A 30-day rolling efficiency window is not assumed to require activity on every day. A task-count metric is not given an invented minimum Work duration. Observed app usage and elapsed tenure remain distinct from genuine focused Work. Lower Work:Break ratios do not make an otherwise identical 30-minute Work achievement harder.

The review script is `scripts/review-achievement-rarity.mts`; its fixed pre-refinement fixture is included in quals. Rarity is derived from transparent metric-specific bands and the actual target. Category does not enter the decision. The old rarity of each changed definition is retained solely to validate an already earned, selected legacy decoration; it does not change the new displayed rarity or mint another achievement.

## Unified gallery

The category selector and category-progress section are removed. The collection has All/Locked/Unlocked, rarity, search, closest-to-completion and recently-unlocked controls. Search uses the visible requirement; locked secret names and requirements do not participate. Sorts likewise do not expose hidden secret progress. Rendering stays paginated at 24 cards.

Cards show a fixed-size icon, name, textual rarity, concise requirement and state. Quantifiable multi-step progress appears where relevant; boolean actions and unknown historical metrics do not receive misleading zero bars. Earned achievements show completed progress even when a rolling metric has subsequently changed. Locked secrets show neither requirement nor progress. Rarity has text and different icon/border shapes, not color alone.

Dates, evidence/eligibility details, specific rewards and historical-recognition caveats live in expanded details. The repeated economy paragraph and duplicate milestone/reward header text are removed. Original-estimate statistics remain available behind a disclosure. Existing financial explanations remain in reward information and the economy documentation.

An actual browser pagination check found that achievement toast text could intercept underlying buttons. Informational toast content now allows pointer input through, while its Close button remains interactive. Focus/Salah presentation guards remain unchanged.

## Cosmetic progression

| Distinct achievements | Optional feature | Actual control |
| ---: | --- | --- |
| 5 | Accent presets | Mint, Sky, Rose; also the existing earned gallery accent selector |
| 15 | Additional themes | Six additional existing presets and Daily Random Palette |
| 25 | Custom theme colors | Complete existing six-color editor |
| 40 | Custom toast appearance | Custom text and ordinary toast image/GIF selection |
| 60 | Additional notification sounds | Existing local WAV/MP3 selection |
| 80 | Custom celebration effects | Custom All Tasks Complete image/GIF |
| 100 | Advanced theme/timer cosmetics | Outline timer and the existing earned gallery timer-border selector |
| 150 | Completionist collection | Aurora accent and Aurora timer decoration |

Three exclusive achievement rewards are independent of the numeric thresholds:

| Achievement | Cosmetic |
| --- | --- |
| `collection.c.7`: 500 focused Work hours | Orbit timer: static orbit ring and soft timer-text emphasis |
| `streak.365`: 365-day check-in streak | Dawn accent |
| `collection.h.7`: 250 completed tasks | Laurel badge frame, shown when a badge is selected |

Each earned achievement still offers its existing badge/title. The new feature rewards have distinct identifiers and one source each. They award no minutes, debt reduction, currency or additional ledger receipt. General thresholds count only distinct registered unlock IDs whose record identity matches the key; aliases, unknown IDs and repeated events add nothing.

Settings → Appearance keeps locked options visible with short requirements and counts. Locked full-color controls are disabled; custom audio/image options and file inputs are disabled without locking Default/None, removal or restore actions. Earned cosmetics use the existing theme subscription and persist like other appearance settings. Appearance reset clears new and old decorative selections while retaining grandfathered rights and earned achievement records.

Basic Light/Dark/System modes, JEQQI Default, Purple Night, Monochrome and Blue + White remain free. So do background/panel contrast controls, derived readable foregrounds, panel shape, timer size, reduced/off motion, notification switches, volume/mute and Salah functionality. Changing contrast does not require the optional full color editor. Three distinct free theme previews are available before any unlock, preventing the Palette Chameleon secret from depending on its own cosmetic gate. The custom-appearance achievement requires the 25-achievement editor; at least 25 independent achievements can be earned without that editor. Specific reward conditions do not require their own cosmetic.

## Grandfathering and restore behavior

An existing personalization record without the new cosmetics policy is migrated from its actual configured features. The selected theme, colors, sounds, media/text, motion and sizing are retained. Only used optional feature families receive grandfathered access; no achievements are invented. This versioned receipt persists through restart, defaults reset and full backup/restore.

An already selected legacy gallery accent/border is also preserved. The original rarity mapping validates its earned source after reclassification. The selection receives a small versioned grandfathering receipt when processed or edited. Ordinary new profiles begin with an empty receipt and cannot use the old gallery controls to bypass 5/100 thresholds. Concurrent merging preserves those rights, and restore rejects their loss. Clearing a decoration does not revoke its grandfathered access.

Entitlement is checked at the central personalization save boundary and before restore writes. Malformed receipts, unknown feature IDs and new-format unentitled settings fail rather than silently reverting the appearance. Export upgrades legacy cosmetic metadata in the backup copy without refreshing the daily palette or writing financial records. Restore validation does not refresh or mutate the destination before rejecting an invalid cosmetic configuration.

A fully older backup without a cosmetics receipt can be restored with the current profile's existing grandfathered rights. In an empty destination, an unentitled optional customization is deliberately rejected. For a genuinely owned older backup, an explicit conversion tool is provided:

```powershell
node --experimental-transform-types scripts/migrate-legacy-cosmetics-backup.mts --approve-legacy-appearance "<trusted older backup.json>" ".\src-tauri\target\achievement-refinement\migrated-copy.json"
```

It validates the full backup and older personalization schema, creates only a new isolated output file, grants only the already configured feature families, preserves all productivity/timer records and verifies that the original input bytes remain unchanged. It never restores or opens a profile. This approval flag records owner intent; it is not authentication or proof of historical ownership. No real backup was passed to it during this batch.

This is an offline, owner-controlled application. Supported UI/save/restore paths reject unentitled new settings and duplicate identities. They cannot cryptographically prove achievements or grandfathering against deliberate edits to the entire local profile, backup or executable. Secret visibility is a UI property; the client bundle contains the catalog. Custom asset configuration is backed up; portable binary media storage remains the existing separate limitation.

## Preservation and validation

The complete registry comparison verifies unchanged IDs and unlock conditions for all 188 achievements, including all 23 original milestone amounts. Source hashes for `rewards.ts`, `debt-recovery.ts`, `wallet-reset.ts` and `productivity.ts` match this batch's entry snapshot. Production configuration/version and Cargo version files also match. No completion rate, ordinary cap, streak formula, debt-first payout, reset/carryover policy or historical grant was changed.

Synthetic profiles cover 0, 5, 15, 25, 40, 60, 80, 100, 150 and 188 unlocks. All ten passed actual rendered Appearance checks, local media selections, restart persistence and exact comparison of task/timer records before and after cosmetic actions. All ten also pass full backup/restore with identical productivity records and selections. Additional rendered checks cover zero-profile keyboard navigation skipping locked options, free theme previews earning their secret normally, existing custom-color access, old gallery access, the three specific rewards, and 1920×1000 / 1382×726 / 1000×700 layouts in Purple Night, Light and Custom themes.

Final totals and the fresh artifact receipt are recorded in `achievement-cosmetic-build.json` after the build. No headless or Rust result is presented as native Windows GUI acceptance. Two preexisting achievements involving scheduled-activity resume still depend on the separately gated activity feature. Their conditions are unchanged; genuine activity enforcement remains disabled in both TypeScript and Rust.

The previous unsigned v0.1.16 candidate and native acceptance package are retained as immutable historical artifacts. They predate this refinement and must not be signed/installed as the refined release. No new production installer was prepared in this batch.

## Final results and deliverables

| Qualification | Result |
| --- | --- |
| Full JavaScript | 2,803 passed in 199 files; 49 additional quals over the entry checkpoint |
| Native Rust | 77 passed; no application window or genuine enforcement launched |
| Typecheck | Passed |
| Production frontend | Built and qualified |
| Isolated Dev frontend/executable | Built; nine preservation/layout browser scenarios repeated against its bundled frontend |
| Appearance thresholds | All ten requested profiles passed rendered checks |
| Preservation / specific rewards / layouts | Nine production and nine Dev scenarios passed |
| Economy and estimate rendered regressions | Five passed |
| Header / Calendar interactions | Three desktop scenarios passed |
| Production exclusions | Main, Settings and Adaptive routes passed |
| English | Zero violations; repeated after final documentation |
| Source integrity | 419 build inputs hash-verified; zero mismatches |
| Production preservation | Installed 0.1.15 executable hash unchanged; no production profile access or lifecycle change |

The fresh executable is:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\achievement-cosmetics-artifacts-20261112T191604Z\jeqqi-dev-achievement-cosmetics-20261112T191604Z.exe`

SHA-256: `F89740EB0F388719E076D64E857F8CCC5FBCD3B67D89F65B942FFFEB2F1D1C82`.

It is an unsigned 24,661,504-byte AMD64 executable, version 0.1.16, identity `com.jeqqi.desktop.dev`. No installer/updater artifact was generated. It has not been launched. HEAD remains `ad9f3793181e946e659beeaecd83c65da09dc2d1`; nothing was committed.

[Machine-readable results and exact changed/new source files](achievement-cosmetic-build.json) list 20 modified and 14 new source/qual/helper files relative to the prior frozen candidate. Documentation, the rarity registry/audit, refreshed element inventory and screenshot files are additional deliverables. The principal implementation files are `achievement-catalog.ts`, `achievement-view.ts`, `achievement-cosmetics.ts`, `cosmetics.ts`, `legacy-cosmetics.ts`, `achievements.ts`, `personalization.ts`, `data-backup.ts`, `Achievements.tsx`, `CosmeticControls.tsx`, `PersonalizationSettings.tsx`, `DailyPaletteSettings.tsx`, `usePersonalization.ts` and the achievement/cosmetic styles. The [branch audit](achievement-cosmetic-branches.md) records the new decisions and exact if-statement inventory.

Rendered comparisons use only synthetic profiles and headless Edge. They are not native Windows screenshots:

| View | Before | After |
| --- | --- | --- |
| Achievement collection | [Before](achievement-refinement-images/before-gallery.png) | [Unified gallery](achievement-refinement-images/after-gallery.png) |
| Appearance | [Before](achievement-refinement-images/before-appearance.png) | [New user / locked](achievement-refinement-images/after-appearance-locked.png), [earned controls](achievement-refinement-images/after-appearance-earned.png) |
| Existing custom colors | — | [Grandfathered and usable](achievement-refinement-images/grandfathered-colors.png) |

The before assets were copied from the exact previously validated browser build before any source changes. The comparison profiles deliberately seed cosmetic counts for UI qualification; their historical streak/Work badges do not represent genuine user activity. Separate domain and accounting quals verify the actual earning conditions and no financial inflation.

Remaining limitations are native Windows GUI acceptance, the separately disabled activity-enforcement feature and its two dependent achievements, owner-controlled local-record tampering, and the explicitly approved older-backup conversion when an empty destination has no entitlement. No new dependency was introduced; lockfiles and native configuration are unchanged. Existing security audit evidence therefore remains applicable, including the previously disclosed cached Rust advisory database limitation. No live account, cloud or Cold Turkey qualification was attempted during this cosmetic pass.
