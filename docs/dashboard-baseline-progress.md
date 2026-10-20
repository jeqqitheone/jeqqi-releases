# J.E.Q.Q.I. screenshot layout baseline — 2026-10-19

- [x] Apply the screenshot's main structure to the shared Dev/production baseline.
- [x] Keep text, metadata and controls inside their intended panels.
- [x] Coordinate panel spacing, padding, borders, typography and button sizes.
- [x] Make the Dev editor entry reliably reachable outside the editable canvas.
- [x] Preserve the freeform editor, conditional layouts and application data behavior.
- [x] Qualify source, optimized Dev assets and production assets at desktop and smaller sizes.
- [x] Build a fresh isolated Dev executable.

The desktop layout uses a 45% left column and 55% right column with an 8px gap. The active task sits above the timer on the left. The Break Wallet occupies the timer's right side; the ratio and paired Session/Lifetime stats follow below. Task navigation and the tall task workspace occupy the right column. Branding remains upper-left, Salah spans the center, and the paired streak/calendar cards remain upper-right beneath Getting Started, Log in and Settings.

The active-task card now grows with its contents. Due, Projected and Margin remain inside it, followed by estimate controls. It no longer uses the previous 35dvh scrolling restriction. Shared CSS defines consistent padding, one-pixel panel borders, a font hierarchy, 40px primary controls, 36px task-toolbar controls and 32px compact adjustment/period controls. The clock scales against its container and actual character count. Wallet contents can wrap instead of pushing their panel wider. Header icons retain square dimensions. The calendar and streak use equal 112–120px tiles. Existing theme colors and personalization settings still supply their presentation.

The account-control container now fits its actual controls. A rendered pointer check caught its former full-row box intercepting Getting Started even though the visible labels did not overlap. All three top utility controls now pass real hit-target checks.

At widths below 960px or heights below 700px, whole panels stack and the main area scrolls. Shorter desktop windows can scroll the left-side controls into view instead of compressing or clipping their contents. No-active-task states align the timer and browser at the top. Both Salah Visible and Salah Hidden remain supported.

Edit Layout and Restore Default Layout now live in one fixed body portal, outside every editable panel. The existing canvas painter promotes this utility surface last in the browser's top layer. Dev reserves bottom padding for it so it does not cover session actions. Its real pointer access was qualified even with a layer-100 task workspace covering the entire window, and with adjustment/tutorial surfaces open. During editing, the existing editor controls remain available. The enforced Salah acknowledgement lock continues to block editor access and shortcuts. Production contains neither the utility surface nor its reserved strip.

This changes the coded baseline. Existing saved Dev overrides and both conditional profiles are retained and still take precedence. The existing Restore Default Layout action returns the selected variant to the new coded baseline. No automatic layout reset or migration was added. No new application `if` statement or runtime UI wording was introduced.

Application files changed:

- `src/frontend/components/continuation-layout.css`: shared geometry, proportions, contained metadata, typography, controls and responsive layout.
- `src/frontend/components/FreeformEditor.tsx`: consolidate the header/recovery entries into one protected body portal.
- `src/frontend/components/dev-layout.css`: bounded, scrollable pinned utility strip and reserved Dev viewport space.

Qualification/workflow files changed:

- `scripts/qual-dashboard-rendered.mts`: new Dev/production layout, containment, utility hit-target, no-active-task and editor-reachability checks.
- `scripts/qual-freeform-rendered.mts`: use the new layout's measured positions for overlap/scaling exercises; wait for rendered inspector values after keyboard nudge. The title exercise avoids covering a later prayer-time target.
- `quals/layout-editor-ui.qual.tsx` and `quals/salah-refinement.qual.tsx`: replace obsolete header-entry/layout assertions with the requested baseline contracts.
- `package.json`: add `quals:dashboard-rendered`.

Results:

- 2,085 JavaScript quals across 126 files; 28 Rust quals; typecheck and UI language scan passed.
- 214 rendered qualification groups passed with zero page errors: source and optimized Dev each passed 17 dashboard groups, 46 freeform groups, 25 conditional-layout groups and 10 startup-recovery cases; production passed 16 dashboard groups and two Dev-exclusion checks.
- Rendered sizes: 1920×1030, 1382×850, 1000×760, 1382×650, 800×650, 640×560 and 390×844, each with Salah visible and hidden.
- Dev and production shared panel geometry was compared across all 14 combinations. The stacked task browser naturally follows the additional Dev-only Wallet qual row. The Dev footer and that row are deliberately absent from production.
- Production Main and Settings expose no Dev metadata, editor, shortcuts or layout-storage access.
- The 223 other existing frontend files in the starting snapshot remain byte-identical, including timer/accounting, task, calendar, streak, theme, Salah and layout-storage logic. Existing comments were preserved. Live Dev and production profiles were not accessed or changed.
- Rendered checks use headless Edge with synthetic data and mocked native IPC. They do not constitute a native executable launch. The installed production executable was not replaced.

Fresh executable: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-dashboard-baseline.exe`.

Product J.E.Q.Q.I. Dev; version 0.1.10; 22,917,120 bytes; unsigned; built with the isolated Dev configuration and locked dependencies. It was not launched, installed, signed or published.

SHA-256: `a4131267adb00dfec1b0b8e2379c81c923f43e7dd886b3339e6e12050416b8f5`.

Evidence: [validation](dashboard-baseline-validation.json), [preservation](dashboard-baseline-preservation.json), [changed files](dashboard-baseline-changed-files.json), [Dev wide](screenshots/dashboard-baseline/dev-wide.png), [production wide](screenshots/dashboard-baseline/production-wide.png), [Dev desktop](screenshots/dashboard-baseline/dev-desktop.png), [production desktop](screenshots/dashboard-baseline/production-desktop.png), [production without Salah](screenshots/dashboard-baseline/production-salah-hidden.png).
