# Islamic midnight tooltip correction - November 4, 2026

## Cause and correction

The existing `InfoHelp` tooltip inherited `white-space: nowrap` from `.salah-midnight`. Its shared CSS anchor placement did not reserve space for prayer cells. The correction retains `InfoHelp`, its accessible label/description relationship, stable layout identifiers and shared theme tokens.

- The shared tooltip text explicitly wraps naturally instead of inheriting a single-line layout.
- The midnight tooltip measures 272 pixels wide, with 10-pixel vertical / 12-pixel horizontal padding, a 0.4rem corner radius, readable 13-pixel default text and the existing shared line height. The exact requested explanation renders over three lines in every qualified theme.
- Optional obstacle-aware placement in the shared component uses the information button's actual bounding rectangle. It first tries centered space above the icon, including clearance above any intersecting prayer cells. If that cannot fit, it tries below, right and left. Viewport edges have an eight-pixel margin.
- The tooltip uses a manual HTML popover in the browser top layer. It stays attached to the same component in the DOM, preserving inherited theme variables and avoiding clipping/stacking problems inside transformed freeform panels.
- Resize, captured scroll, visual-viewport changes and element-size changes update placement while open. Hover and keyboard focus use the same tooltip. Its observers/listeners are removed when it closes or unmounts.
- Ordinary information tooltips retain their existing CSS-anchor placement; only the midnight call opts into prayer-obstacle avoidance. The common text-wrapping correction also prevents inherited no-wrap styles elsewhere.

There is one new explicit runtime `if`: the shared positioning effect returns while the adaptive tooltip is closed or not requested. This avoids attaching observers or manipulating popovers for ordinary tooltips. Candidate selection, viewport containment and overlap scoring are centralized in the pure `placeTooltip` helper. It explicitly copies measured width/height so a measurement's old coordinates cannot replace the chosen position. If every possible placement is obstructed in an impossible viewport, it keeps the card in the viewport and minimizes overlap; none of the qualified cases needed that compromise.

The exact content remains:

> Islamic midnight is the halfway point between Maghrib and the following morning's Fajr.

## Validation

| Check | Result | Evidence under `src-tauri/target/` |
| --- | --- | --- |
| Full JavaScript suite | 2,425 passed, 168 files. Includes existing Salah scheduling, delayed-lock, notification, accounting and persistence quals. | `midnight-tooltip-js-quals.log` |
| Focused component/domain regressions | 65 passed across six files. | `midnight-tooltip-quals.log` |
| Placement algorithm | Ten cases, including centered above, top/bottom/left/right edges, protected prayer rectangles, side placement, measured-size regression and visual-viewport offsets. Included in full suite. | `quals/tooltip-placement.qual.ts` |
| Source header rendering | 132 cases, 78 tooltip placements. | `midnight-tooltip-rendered-source.log`, `islamic-night-rendered-dev-source-tooltip/results.json` |
| Production frontend rendering | 66 cases, 45 tooltip placements. | `midnight-tooltip-rendered-production.log`, `islamic-night-rendered-production-tooltip/results.json` |
| Bundled Dev rendering | 132 cases, 78 tooltip placements. | `midnight-tooltip-rendered-dev-built.log`, `islamic-night-rendered-dev-built-tooltip/results.json` |
| Hover/focus and live resize | Four additional header cases, 14 tooltip placements using both input methods and actual viewport resizing while focused. | `midnight-tooltip-interaction.log`, `islamic-night-rendered-dev-built-tooltip-quick/results.json` |
| Typecheck | Passed. | `midnight-tooltip-typecheck.log` |
| Production frontend build | Passed; existing ineffective dynamic-import warning remains. | `midnight-tooltip-production-build.log` |
| Production Dev exclusion | Main and Settings routes passed. | `midnight-tooltip-production-exclusion.log` |
| English-language gate | Required in full quals/builds and repeated after this report. | `midnight-tooltip-language-final.log` |

The rendering matrix includes all ten preset themes plus a synthetic custom theme; 1000×760, 1382×850 and 1920×1030 viewports; visible/hidden Salah variants; default and saved 460-pixel-wide bars; and center/left/right/bottom viewport placements. Tooltip checks confirm exact text, three wrapped lines, no internal clipping/overflow, complete viewport containment, top-layer display and zero intersection with prayer cells or NEXT. Saved working/saved/good layout strings remain byte-for-byte unchanged. The relevant screenshots were inspected in headless output.

The measured source results were uniformly 272 pixels wide and three lines, with zero prayer overlap. Placement was below the top header and above lower-positioned bars. Side placement is separately qualified by deterministic geometry. Header information remains unaltered. Floating cards can cover other nearby dashboard content while open; the prayer-information exclusion is the deliberate placement constraint.

These are headless browser and synthetic data checks. No Computer Use, foreground control, actual Windows application window, real toast, audio, lock or production profile was used. The native executable is built for a later owner inspection and is not launched automatically.

## Changed files and preservation

- `src/frontend/components/WalletResetHelp.tsx`: optional adaptive placement within the existing `InfoHelp` component.
- `src/frontend/components/SalahBar.tsx`: the midnight icon opts into avoiding `.salah-time` and `.salah-next`.
- `src/frontend/components/ui-refinements.css`: text wrapping and bounded adaptive tooltip appearance.
- `src/frontend/utils/tooltip-placement.ts`: pure geometry and placement policy.
- `quals/tooltip-placement.qual.ts`: placement and regression quals.
- `scripts/qual-islamic-night-rendered.mts`: hover/focus, wrapping, theme, edge and resize checks.
- `docs/element-layout-source-inventory.json`: updated source line locations; the same 2,025 sites and 2,008 IDs remain.
- This report.

No calculation, displayed timestamp, Isha timing setting, prayer schedule, Adhan, notification, enforcement or accounting implementation was changed. Existing uncommitted work is retained. Production remains v0.1.13 with installed executable SHA-256 `1EC7D0FE6EF5ACC22666BE39A6FCABD62C0AEDF279A7201DC14AD62275026A6B`. No commit, version change, signing, installation, upload or publication was performed.

## Fresh isolated Dev artifact

Build exit code: **0**. The build used the existing isolated identity, locked offline Cargo dependencies, one build job and `--no-bundle`.

Path: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\midnight-tooltip-artifacts-20261104T125656Z\jeqqi-dev-midnight-tooltip-20261104T125656Z.exe`

SHA-256: `A898184362863646A42B2BE23D859341E9C5C183BEA4E11C2933D8937D3CCFF2`

Product: `J.E.Q.Q.I. Dev`; version: `0.1.13`; identity: `com.jeqqi.desktop.dev`. The executable is unsigned and was not launched. Its verified metadata is recorded in the adjacent `artifact.json`. No installer or updater artifacts were generated.
