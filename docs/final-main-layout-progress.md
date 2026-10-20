# Final main-page layout adjustments

The approved composition is retained. This pass moves Focus above Active Task, sizes the dashboard from its actual remaining viewport space, and adds task-list paging when needed. No new layout-template revision, reset or saved-layout migration was introduced.

## Main-task checklist

- [x] Preserve the approved header, main columns and section hierarchy.
- [x] Move Focus immediately above Active Task without changing its action, theme or font.
- [x] Preserve Focus's original freeform identity and all existing task-row identities.
- [x] Remove conflicting workspace height estimates and minimum heights.
- [x] Fit paused and working dashboards at normal and maximized desktop sizes.
- [x] Keep the task workspace dynamically filling the right column.
- [x] Keep long lists accessible through measured viewport paging and local wheel/keyboard navigation.
- [x] Preserve filtering, period grouping, sorting, task editing and manual ordering.
- [x] Preserve independent Salah-visible and Salah-hidden custom layouts.
- [x] Keep the existing reserved Dev toolbar and production exclusions.
- [x] Run JavaScript, TypeScript, Rust, build and rendered quals.
- [x] Build a fresh isolated Dev executable without launching it.

## Scrollbar cause

The main root already used `100dvh` and a remaining-space grid row. Its descendants contradicted that budget: `.workspace-content` independently requested `clamp(24rem, calc(100dvh - 10rem), 52rem)`, the desktop override imposed a 24rem minimum, and `.task-browser` imposed a 30rem minimum. Navigation, padding, utility-card clearance, the existing School YouTube disclosure and the Dev footer still had to fit alongside those requests. The main region used `overflow-y:auto`, so it exposed the excess as a scrollbar.

The left column had its own minimum-content pressure. In the before rendering at 1000 × 760, both stats cards ended at y=826.28125 while the usable region ended at y=716. The timer retained a 15rem minimum even after shorter-window rules attempted to reduce it, because the original selector was more specific. These are coded sizing conflicts, not a new saved-layout failure.

Theme padding also overrode the navigation's reserved right-side utility footprint. At narrow desktop widths the final tabs could sit underneath the utility cards. The clearance selector now has sufficient specificity, allowing tabs to wrap within their actual available width.

## Viewport and Focus placement

The root keeps its actual `100dvh` height. Its header and any error row take their natural assigned space; the main row receives the remaining height through `minmax(0,1fr)`. No JavaScript header-height estimate or fixed task-panel height is used.

The desktop main grid now has debt, Focus, Active Task and working rows on the left, with the existing task browser spanning the right. Focus is outside the Active Task card, shares its left edge, and is separated by the existing dashboard gap. It keeps the original button, handler, font classes and theme classes. Without an active task it remains above the timer.

Focus retains both its registered editor region and its original source IDs. Its relocated DOM subtree carries a Dev-only original-parent alias used for source identity, so moving it does not orphan existing element-level overrides. This does not write or migrate saved records. Existing task rows keep their original DOM ancestry: the paging component returns a fragment instead of adding wrapping elements around the list or its groups.

At desktop heights from 700 to 899px, smaller panel padding/gaps and control minimum heights allow the left sections to fit. The timer keeps natural minimum-content rows and proportionate digits; the wallet keeps its own border and readable contents. Narrow desktop Salah padding is adjusted so the existing prayer/countdown structure fits the header's height. Branding, utility controls and card placement retain their arrangement.

## Tasks workspace and long lists

The right browser has `min-height:0`. The workspace uses `flex:1 1 0`, `height:auto` and `min-height:0`, filling the real remainder after navigation and before the existing School YouTube disclosure when that feature is present. The entire right column reaches the usable bottom, with no fixed-height gap below it.

The task list remains the existing ordered, grouped DOM. A `ResizeObserver` measures its viewport and group heights. Numeric previous/next controls appear only when the list overflows. They step through viewport-sized portions of the list; the final step clamps to the actual bottom. Native task-list wheel and keyboard scrolling remain available, including access to expanded task details. The list's native scrollbar is replaced by the visible pager; the outer dashboard does not grow with the number of assignments.

This is viewport paging, not server pagination or a fixed number of tasks per page. No tasks are discarded, truncated from the dataset, or removed from their period/order group. Changing browser filters, sort or period returns to the first page. Paging disappears when filtered results fit, without reserving an empty pager row. Page navigation uses numeric labels and arrows, with a TODO review comment; no new generated English product wording was added.

Rendered quals visit all 60 synthetic assignments across three period groups, operate the pager and wheel, expand task editing, reorder across a visible page boundary, filter to Today, and reduce results to one category so the pager disappears.

## Dev controls and smaller windows

The existing compact lower-left Dev toolbar and reserved footer are unchanged. The dashboard viewport ends above that strip, so productive controls cannot scroll underneath it. Production reserves no Dev footer and exposes no editor metadata or shortcuts.

The complete representative dashboard fits at 1000 × 760, 1382 × 850, 1916 × 1006 and 1920 × 1030, with Salah shown and hidden. A working session with an estimated task and a long title also fits at 1000 × 760. At genuinely constrained sizes (including 640 × 560), the existing main-region scrolling/stacking remains available so panels and actions stay reachable. The outer application document does not need to grow to hold tasks.

## Preserved behavior and validation

No timer, wallet, Salah, calendar, streak, reward, integration or persistence logic was rewritten. There is no new layout revision marker. The source inventory retains all 1691 existing unique element IDs and adds four pager IDs; it now tracks 1712 source sites and 1695 unique IDs.

The only new explicit application `if` guards measurement setup before the DOM refs exist. Source ancestry aliasing is limited to a relocated subtree that declares its original parent. Qualification harness branches select fixtures and express assertions. Original comments are checked against the pre-pass snapshot.

JavaScript: **2095 quals across 128 files**. Rust: **28 quals**. Rendered evidence: **223 passing verification groups plus 12 before captures**, across source/optimized Dev, production, editor, conditional-layout and startup/recovery runs. Typecheck, wording audit, locked Cargo debug/release checks, isolated Dev build, production Vite build, production exclusions, startup/recovery, independent-variant persistence and rendered DOM checks are recorded in [the validation manifest](final-main-layout-validation.json). Native IPC is mocked in headless Edge for rendered checks. The executable itself was deliberately not launched.

The freeform layer-order qual now explicitly brings both test widgets above unrelated panels before testing their relative order. This removes its assumption that the overlap probe lies in otherwise empty header space; it still checks real pointer hit order for Bring forward and Send backward.

## Files and comparisons

Application files: `src/frontend/index.tsx`, `components/ProductivityHub.tsx`, `components/continuation-layout.css`, `components/TaskPages.tsx`, `utils/task-pages.ts`, and `utils/layout-elements.ts`.

Support files: `quals/task-pages.qual.ts`, the existing inventory/header/freeform quals updated for Focus's requested location, `docs/element-layout-source-inventory.json`, and the dashboard/freeform/production rendered qualification scripts. See [the changed-files manifest](final-main-layout-changed-files.json) and [preservation evidence](final-main-layout-preservation.json) for this pass separately from the earlier uncommitted batch.

- [Before: normal desktop](screenshots/final-main-layout/before-1000x760-visible.png)
- [After: normal desktop](screenshots/final-main-layout/after-dev-1000x760-visible.png)
- [After: working session and estimated task](screenshots/final-main-layout/working-1000-visible.png)
- [Before: maximized composition](screenshots/final-main-layout/before-1916x1006-visible.png)
- [After: maximized composition](screenshots/final-main-layout/after-dev-1916x1006-visible.png)
- [After: Salah hidden](screenshots/final-main-layout/after-dev-1916x1006-hidden.png)
- [After: paged task list](screenshots/final-main-layout/task-pages.png)
- [After: shared production baseline](screenshots/final-main-layout/after-production-1000x760-visible.png)

The images use fixed synthetic task, clock and account data for reproducibility.

## Fresh executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-final-main.exe`

Version remains 0.1.10. The executable is unsigned and has not been launched. Its SHA-256 and byte size are in the validation manifest. No commit, version bump, signing, production installation, push or publication was performed. The live Dev and production profiles were not opened or modified by this pass.
