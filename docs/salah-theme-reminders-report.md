# Salah theme and reminder refinement

Continues the uncommitted v0.1.11 navigation/native-protection batch. The new executable was built but not launched, as requested. Installed production and owner profiles were not changed.

- [x] Use the app's current shared theme on Main and companion lock windows.
- [x] Support light, dark, system, all ten presets, custom palettes and daily palettes.
- [x] Keep current appearance on restart and synchronize palette storage changes.
- [x] Remove outer reminder quotes while preserving all wording, references and stable selection.
- [x] Preserve quoted history/backup compatibility and the eight-reminder exclusion window.
- [x] Qualify readable contrast, controls, references and long-text fit.
- [x] Preserve minimum/acknowledgment enforcement, accounting freeze and native close/monitor code.
- [x] Build a fresh distinct Dev executable without launching it.

## Theme implementation

`SalahOverlay` imports the existing shared dialog theme CSS in every entry point, including the native companion entry. It uses `--dialog-page`, `--dialog-panel`, `--dialog-text`, border and semantic accent-button variables. The lock no longer defines its own light/dark palette. The shared dark selector now also recognizes the existing `thirdtimer-dark` class on the HTML element. The panel participates in the common dialog controls, hover and focus rules.

The existing personalization hook remains authoritative for presets, custom colors and deterministic daily palettes. It now refreshes across same-origin storage events. A small Salah appearance hook reads the current persisted light/dark/system preference, uses the existing `applyAppearance`, and listens for storage, focus and system color-scheme changes. There is no additional Salah theme preference.

Frozen Salah accounting snapshots can contain an older `appearance` value. `persistSalahAccounting` restores the same snapshot accounting values while preserving the current appearance preference. Startup, freeze and acknowledgment use that wrapper. The wrapper never changes the native lock record, minimum deadline, occurrence key, timer values or accounting calculations. Its qualification checks the restored timer/tasks and the retained preference independently.

Custom colors use the existing contrast-derived black/white foregrounds and semantic color helpers. Rendered normal text and acknowledgment button contrast is at least 4.5:1 in every qualified palette, including intentionally low-contrast custom surface/accent choices. Focus outlines use readable panel text. Disabled styles remain readable with a dashed boundary.

## Reminder and typography implementation

The source contains all 60 original reminders, in the same order, with stable `salah-01` through `salah-60` identities. A discriminated data model separates 23 Quran reminders with explicit references from 37 custom reminders without references. No verses, references, ellipses, apostrophes or meaningful internal quotes were changed.

The source pool stores text without outer quote marks. A boundary-only compatibility formatter accepts previously stored curly or straight outer quotes, including Quran references following the quoted verse. Unknown reminder wording still fails validation. Previously saved occurrence/history strings are accepted without a migration rewrite; rendering maps them to their original canonical identity. Canonical aliases also share the same recent-selection exclusion, so a legacy quoted reminder cannot immediately recur under its unquoted spelling.

`It is time for Salah` is the main heading, with the prayer name above it. The reminder follows in bounded responsive typography; Quran references use a smaller separate citation line. Custom reminders have no citation. CSS explicitly disables generated quotation marks. The source and asset render qualifications exercise long Quran/custom reminders through the actual companion component at 1920 x 1030, 640 x 560 and 480 x 400, including acknowledgment and close notices. They check clipping, panel bounds and unwanted scrolling.

## Validation

- Full JavaScript: **2,129 passed in 135 files**. The new presentation file adds five preservation/compatibility quals.
- Affected Salah group passed; existing native integration quals still pass for freeze, acknowledgment, one-time notification and synchronized companion state.
- Rust: **39 passed**. Native guard/window enforcement source was not changed in this refinement.
- Typecheck, production Vite build, locked offline Cargo dev/release checks and isolated Windows release build passed.
- Production theme rendering: **17 theme cases**, Main plus two companion fixtures (**51 initial surfaces**), reload, live storage updates, focus/hover/disabled control checks and **102 long-reminder/viewport cases**, with zero recorded page errors.
- Production dashboard rendering: **19 named checks** across 12 viewport/Salah combinations. Other dashboard panels and navigation geometry remain intact.
- Production Dev-exclusion: **2 checks**, Main and Settings, with no Dev editing metadata, shortcuts or Dev layout-storage access.
- `git diff --check` passes with Git's expected LF/CRLF conversion notices.
- Existing reminder fixtures remain unchanged. The old whole-Salah-stylesheet hash qual now keeps strict hashes for branding/utilities and the unchanged Salah-bar/settings CSS suffix; requested lock styling is qualified by rendering instead.

Theme evidence: `src-tauri/target/salah-presentation/results.json` and its PNGs. These are isolated browser/native-IPC fixtures, not a claim of a fresh native executable or physical multi-monitor launch. The previous batch's native enforcement evidence remains separate. No live Work session or real Cold Turkey command was issued.

No new application `if` statements were introduced. Discriminated reminder kinds select reference presentation; normalization uses anchored replacements and lookup assertions. The new browser qualification has three exact IPC command checks and asserts unexpected commands rather than accepting arbitrary native calls.

## Fresh build

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-salah-theme-reminders.exe`

SHA256: `0B557AC277677EA533EA985CC63072DD05416F9130578FFBF178926806007297`.

Version remains **0.1.11**. This executable was **not launched**. No signing, installation, commit, push, tag, publication or public updater manifest was performed.

Installed production executable SHA256 remains `CCB68AD566BB3204F895780126A455AEF3A7CD35FE276BEF5CA97DFC8AA41A7D`.

## Files changed for this refinement

- `src/frontend/components/SalahGate.tsx`
- `src/frontend/components/NativeSalahBootstrap.tsx`
- `src/frontend/components/dialog-theme.css`
- `src/frontend/components/salah.css`
- `src/frontend/components/salah-native.css`
- `src/frontend/hooks/usePersonalization.ts`
- `src/frontend/hooks/useSalahAppearance.ts` (new)
- `src/frontend/utils/salah-appearance.ts` (new)
- `src/frontend/utils/salah-reminders.ts`
- `src/frontend/utils/salah.ts`
- `quals/layout-restoration.qual.tsx`
- `quals/salah-refinement.qual.tsx`
- `quals/salah-native.qual.tsx`
- `quals/salah-presentation.qual.tsx` (new)
- `scripts/qual-salah-presentation.mts` (new)
- `docs/salah-theme-reminders-report.md` (new)
- `docs/salah-native-protection-progress.md` (follow-up pointer)
