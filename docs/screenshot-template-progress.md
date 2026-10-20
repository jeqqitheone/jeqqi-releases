# Screenshot 1 built-in template

The first reference is the intended composition. The second reference was reproduced using an offline copy of the actual saved Dev layout before changing it. This pass changes the built-in template and archives incompatible main-page overrides; it does not install production or open the new executable.

## Main-task checklist

- [x] Reproduce and trace the broken saved layout.
- [x] Back up the complete isolated Dev profile before repair experiments.
- [x] Restore Screenshot 1's header and approximately 45% / 55% main columns.
- [x] Contain all Active Task information and estimate controls using natural height.
- [x] Keep the timer left and bordered Break Wallet right, with controls below the clock.
- [x] Restore ratio, Session Stats and Lifetime Stats below the timer.
- [x] Preserve navigation, filters, task cards and ordinary task reordering.
- [x] Separate the coded template revision from legacy overrides and later intentional edits.
- [x] Preserve full freeform editing and independent Salah-visible / Salah-hidden variants.
- [x] Keep the Dev entry reachable without covering productive controls.
- [x] Apply the baseline through shared production-capable CSS.
- [x] Compare fresh profiles and copies of the actual problematic saved records.
- [x] Exercise responsive DOM geometry, persistence, recovery and production exclusions.
- [x] Build a fresh isolated Dev executable without launching it.

## 1–3. Root cause and coordinate handling

The prior CSS correction retained the old freeform canvas records. The actual profile contained 198 narrow and 277 desktop records: 474 main-page overrides and one Settings override. Its saved and last-known-good layouts had no main-page overrides. All saved canvas frames were 1382 × 726.

In the Salah-visible desktop variant, Active Task was explicitly fixed at x=11.2634, y=102.4955, width=609.5101, height=115.1617. Rendering the archived source with those records produced x=11.25, y=102.4844, width=609.5, height=115.1563. Seven Active Task sections escaped the card, including the estimate actions and deadline metadata. The hidden variant reproduced three escaped sections. Parent bounds, independently frozen child dimensions/fonts, and absolute canvas positioning prevented CSS natural flow from containing them.

The measured bounds agree with the saved global canvas coordinates within browser rounding. These reproductions did not show double offsets, parent coordinates interpreted globally, or double scaling. The intentional global freeform coordinate model remains unchanged. The fault was retaining incompatible geometry over a newly coded default, without a template revision boundary.

The editor UI also acquired fixed measured dimensions when promoted to its top-layer surface. That restriction was removed for the UI portal, allowing its CSS intrinsic dimensions to work. Promoted editable application elements retain their existing freeform sizing behavior.

## 4–7. Shared layout and containment

The shared stylesheet keeps branding left, horizontal Salah center, and Getting Started / Log in / gear above equal-sized streak and date cards on the right. Header height follows the Salah bar; the right cards occupy the adjacent navigation-height space instead of imposing excessive full-width header height. Navigation reserves their horizontal footprint.

The main grid keeps Active Task left above the working column and task workspace right, at a 9:11 column ratio with 8px gaps. Active Task has consistent padding and natural height: heading/completion, identity/status, progress, three deadline columns, then estimate controls. No content is hidden to make it fit.

For the Salah-hidden template, the left side moves upward while the right navigation retains enough height for the utility cards. A nested `:has()` selector had been rejected by the browser, so its intended clearance did not apply. Replacing it with a supported selector and asserting utility-card bottoms against the workspace top fixes that actual overlap without arbitrary element offsets. The new overlap qualification first failed against the previous optimized assets.

The timer flexes into the remaining desktop height, with a minimum usable height and responsive clock font size based on its available width, window height and digit count. Its first grid row preserves its minimum content height instead of shrinking underneath the action row. Its controls stay beneath the display. The bordered wallet remains inside the right side of the timer region; heading, balance, status, forecast and Clear stay inside its border. Positive balance and debt forecast were both rendered. Visual review found a status/action overlap at the saved 1382 × 726 size that panel-containment checks alone missed; a new direct overlap assertion failed before this row-sizing correction and passes afterward.

The ratio follows the Dev wallet disclosure; Session Stats and Lifetime Stats share the next row. They are fully visible in the representative normal 1382 × 850 and maximized 1916 × 1006 / 1920 × 1030 cases. At shorter or narrower sizes the main region scrolls; whole panels stack below 960px wide or below 700px high. The timer itself does not scroll internally. Responsive fonts, utility-card dimensions, button minimum heights and panel padding replace the mismatched saved scaling.

## 8–9. Default restoration and profile migration

The coded baseline is identified by `jeqqi.dev.layout.template.v1 = screenshot-1-v1`, independently of the version-1 freeform layout schema.

Startup first uses the existing raw startup archive and validation/recovery path. The new template step then archives working, explicitly saved, last-known-good, revision, checkpoint histories and the raw editor session under `jeqqi.dev.layout.before-template.screenshot-1-v1`. It removes only pre-template main-page overrides across all three breakpoints and both Salah variants, preserving Settings / Focus overrides and checkpoint history. It homes the old editor camera and exits editing before committing the template revision marker last. Archive failure prevents migration writes; partial failures can retry without overwriting the first archive.

The actual profile's one Settings override survives. Tasks, history, timer, wallet, rewards, reminders, Salah, streaks, preferences and integration configuration are outside this migration's storage keys. The live profile has not been migrated during this pass: qualification uses copies. The next launch of the new Dev build performs the migration automatically.

After the revision marker exists, intentional new freeform edits persist unchanged. Restore Default Layout removes the current screen's overrides and returns to the natural Screenshot 1 composition. A rendered qualification moved the workspace over the whole window at layer 100, reloaded to verify persistence, opened the editor, restored defaults and compared the original panel bounds exactly.

Fresh and migrated Dev profiles produced identical result records and DOM geometry in both source and optimized assets across nine window sizes and both Salah states. The migrated case uses the exact extracted raw layout strings from the offline profile, not a hand-written approximation. It additionally injects a synthetic stale editor pan/zoom to verify camera recovery.

## 10. Production and Dev separation

The corrected arrangement lives in shared CSS and is rendered in optimized production assets too. Production excludes Dev metadata, editor controls, shortcuts and Dev layout storage access on both the main and Settings pages. No production executable, installation or data was modified.

The idle Dev entry is intrinsically sized and stays in a reserved lower-left strip. The Dev dashboard viewport ends above this footer across its full width, so partially scrolled panels cannot pass underneath the entry. Production has no reserved footer. Its warning details open above that strip. Real hit checks verify access to the entry and nearby Adjust Time control; the full-window layer-100 scenario confirms it remains accessible over deliberately unconventional customization. The existing editor toolbar, inspector, freeform moves, scaling, grouping, anchors, pan/zoom, undo/redo, save/history and modal ownership remain qualified.

## 11. Changed files in this pass

Application changes:

- `src/frontend/components/continuation-layout.css`: shared header, main columns, responsive sizing and panel containment.
- `src/frontend/components/dev-layout.css`: intrinsic Dev entry sizing and reserved Dev viewport footer space.
- `src/frontend/components/FreeformEditor.tsx`: template initialization, migrated camera state and compact archive notice.
- `src/frontend/utils/freeform-dom.ts`: stop freezing the promoted editor UI's measured size.
- `src/frontend/utils/layout-template.ts`: new archive-before-migration template revision boundary.

Qualification/support changes:

- `quals/layout-template.qual.ts` and `quals/fixtures-template-legacy-layout.json`.
- `scripts/qual-dashboard-rendered.mts` and `scripts/qual-layout-startup.mts`.
- `package.json`: rendered-template qualification command.
- This report, validation/preservation/change manifests and comparison screenshots.

The earlier uncommitted improvement batch is preserved. The pass-specific source comparison found 435 snapshot files unchanged, including timer/task/accounting/integration/Salah implementation files. Original comments in the modified application files remain exact. The sole new explicit application `if` is the template revision guard, so migration runs once and later customizations survive. Qualification harness branches select fixtures/build modes and express assertions.

## 12–14. Evidence and delivery

See [validation manifest](screenshot-template-validation.json), [preservation manifest](screenshot-template-preservation.json), and [changed files](screenshot-template-changed-files.json) for precise totals and evidence hashes.

Validation: 2092 JavaScript quals across 127 files, 28 Rust quals, typecheck, UI wording audit, Dev and production Vite builds, locked Cargo debug/release checks, and whitespace checks passed. There are 300 passing corrected-layout/editor/recovery/production rendered groups, plus four successful reproductions of the old broken layout. Template geometry was checked at nine window sizes, each with Salah shown and hidden, using fresh and actual-profile-copy fixtures in source and optimized builds. The native executable was built with locked dependencies.

Full byte-verified original Dev profile backup, 2344 files:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\template-profile-20261019T220801205Z`

The original profile bytes are in `profile\`; `manifest.json` records every file's size and SHA-256. Qualification opened a separate scratch copy, never this immutable backup. Final verification confirmed that all 2344 original live-profile files still match their backed-up bytes.

Comparison images use deterministic task/timer data and a fixed October 1 clock. Dates, prayer times, streak and lifetime values therefore differ from the reference; the comparison concerns composition and containment.

- [Before: actual legacy layout at its saved viewport](screenshots/screenshot-template/before-1382x726-visible.png)
- [Before: legacy layout at the primary reference size](screenshots/screenshot-template/before-1916x1006-visible.png)
- [After: migrated Dev, primary reference size](screenshots/screenshot-template/after-dev-1916x1006-visible.png)
- [After: migrated Dev, saved viewport](screenshots/screenshot-template/after-dev-1382x726-visible.png)
- [After: Salah hidden](screenshots/screenshot-template/after-dev-1916x1006-hidden.png)
- [After: shared production layout](screenshots/screenshot-template/after-production-1916x1006-visible.png)
- [After: wallet debt forecast](screenshots/screenshot-template/after-dev-debt.png)

Fresh executable:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-screenshot-template.exe`

Version remains 0.1.10. Size: 22,917,120 bytes. SHA-256: `03f3f9ab49165206d52b31e8f7eace15448bea4e02de53c72498ad7d6d781a3b`. Unsigned and not launched. The identifier remains isolated Dev. No commit, version bump, signing, installation, tag, push or publication occurred.

Rendered checks exercise the real React DOM in headless Edge with mocked native IPC. They verify the application components and optimized assets; this pass deliberately does not claim a native launch check because the requested new executable was not launched.
