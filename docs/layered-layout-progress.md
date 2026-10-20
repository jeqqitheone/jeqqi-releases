# Layered layout customization checkpoint

This checkpoint extends the current uncommitted batch and [reorder/confirmation/layout checkpoint](./reorder-confirm-layout-progress.md). The user explicitly selected **Keep Dev-only**. Version remains 0.1.10. No commit, installation, executable launch, signing, publication, production-profile access or real Cold Turkey command occurred.

## Main-task checklist

- [x] **Three layout levels:** explicit Screen Layout, Panel Layout and Advanced Inner Layout modes, using an approved registry rather than arbitrary DOM/text selection.
- [x] **Screen customization:** registered major cards, workspaces, header utilities, Salah, tasks, dashboard/analytics, history/timeline and Settings regions retain bounded drag and now support eight edge/corner resize handles, scale, locks, alignment, spacing and anchors.
- [x] **Panel customization:** 33 registered internal sections support structured sibling reordering, sensible size limits, horizontal/vertical alignment, gap/padding and local panel reset. Real DOM order follows section order for reading/focus navigation.
- [x] **Advanced inner customization:** six approved inner items are separately adjustable within their owning region. Individual task cards, arbitrary text fragments, every icon/character and transient modal contents are not exposed as free-floating objects.
- [x] **Safety and readability:** scales are constrained to 100–150%, gap/padding to 0–32px, and geometry to the available parent/viewport and content minima. New overlap is rejected by default, including across containers; an explicit per-item Allow overlap opt-in exists. Unreachable/clipped controls cause visible recovery to readable defaults.
- [x] **Editing usability:** clear enter/exit toggle, edit-only outlines, keyboard nudges, snap option, locked item feedback, eight resize targets and inspector fields. Existing task/subtask ordering and dialog precedence remain intact.
- [x] **Persistence and portability:** accepted edits, undo and redo save immediately under the guarded Dev layout key. New overrides are scoped by screen and window class. Existing four-field layouts remain valid. Export/import provides a complete Dev layout backup independently of ordinary task/accounting backups.
- [x] **Reset and recovery:** selected item, owning panel, current screen, current breakpoint and all layouts can reset. Invalid stored regions are omitted individually with explicit notices; invalid window-class records do not discard other classes. Imports reject invalid input before applying it. Legacy shared locks and local reset shadows are qualified.
- [x] **Existing behavior preserved:** this pass changes only the Dev layout editor, its model/helpers, Dev CSS, quals and reports. Production frontend output retains its prior asset hashes. No timer/task/accounting, prayer enforcement, theme, media or integration implementation changed.
- [x] **Qualification and integrity:** 2,038 JS quals across 120 files pass, including 26 new layout quals. Typecheck, production/Dev builds, locked debug/release Cargo checks, exact version, original-comment preservation, whitespace and production exclusion checks pass.
- [x] **Fresh isolated Dev executable:** built successfully, metadata/identity verified without launching, previous executables preserved and production frontend output restored.
- [ ] **Actual rendered checks:** unavailable. Browser/app inventory was empty and the in-app browser returned “Browser is not available: iab”. The three-size checks below use synthetic geometry, not screenshots or a real browser layout engine. No native/rendered/audio checks or executable launch are claimed.

## Architecture

The existing capability-guarded Dev editor remains the single entry point, lazily selected by the existing Dev build flag in Main and Settings. Production does not import or bundle the editor, inspector, layout DOM helpers or Dev layout CSS. The native isolated-Dev capability check still precedes editor storage reads and writes.

The version-1 layout model retains its original required `dx`, `dy`, `width` and `height` fields. Optional validated fields add `scale`, `locked`, `overlap`, `order`, `gap`, `padding`, `alignX`, `alignY` and `anchor`. Unknown fields and invalid numeric/token values fail validation. User-supplied CSS, selectors, HTML and script are never accepted by the import format.

Offsets continue to supplement coded Grid/Flex layout rather than replacing the app with absolute positioning. Scaling uses CSS `zoom`, which participates in layout sizing; unlike a transform-only preview, it affects the layout box. [MDN documents this behavior](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/zoom). Geometry calculations account for cumulative layout zoom, content minima and viewport/parent bounds. Scale intentionally starts at 100% so customization cannot shrink the approved text/control defaults further.

Internal order is represented by ranks for approved siblings. Reordering moves real existing nodes among their known slots, preserving noneditable siblings and their positions. Existing Grid areas follow those slots, and descendants keep their component/event identity. This avoids displaying a different order while retaining the original DOM keyboard order. Observer-driven checks reapply bounds after content or window changes; the observer is suspended around the editor's own measurement/reordering work to avoid observing those mutations recursively.

The editor measures intrinsic content before accepting constrained sizes. Some content-first regions retain automatic height with a minimum rather than an arbitrarily clipped fixed height. Requested dimensions may therefore be limited and produce a visible explanation. Parent movement remains bounded by available workspace/viewport space, and Panel/Inner adjustments additionally use the owning panel's bounds. Existing intended ancestor/descendant containment is not treated as a collision. Explicit Allow overlap permits an intentional overlap without adding a free-form z-index editor.

## Editable inventory

There are **88 registered approved targets**: **49 Screen**, **33 Panel**, **6 Advanced Inner**. Targets appear when present and visibly measurable on the current screen; the registry is not a promise that all 88 are simultaneously rendered. The exact IDs, names, levels, owner panels, selectors and minimum sizes are listed in [layered-layout-inventory.json](./layered-layout-inventory.json).

| Level | Editable regions |
| --- | --- |
| Screen Layout | Main header and workspaces; branding; Salah bar; utility group; account-controls region; Focus; Getting Started; streak; calendar; navigation/filter controls; Timer / Session; Break Wallet; Active Task; ratio; Session/Lifetime Stats; task browser; School YouTube; Focus status; dashboard overview/Today and five metric cards; analytics sections/analysis; history, task-history and timeline regions; Settings workspace and its major sections. |
| Panel Layout | Prayer location/calculation/times/mode/reminder/testing sections; Away/Break reason sections; Google/Notion sections; Log in/account block and Settings gear; timer readout, mode, working-on row, primary action and session action rows; wallet title, balance, state, forecast and action groups; Active Task identity/title/status/focus/elapsed/deadline/estimate sections; Gregorian and Hijri date groups; task-list presentation; dashboard values. |
| Advanced Inner Layout | Primary timer value; check-in action; current streak; longest streak; history heading; timeline heading. |

Screen and Panel modes expose approved rectangular groups. Advanced mode is an explicit separate selection. It does not expose individual task cards, every info icon, arbitrary badges, each helper-text line, every calendar day marker, character-level text or arbitrary transient dialogs. Calendar reminders and the existing monthly overlay keep their behavior; resizing/scaling the compact calendar does not turn it into a full calendar page.

Section ordering is limited to approved siblings under a real shared parent. It does not reparent sections across unrelated panels, alter task/subtask rank, change a due date or move accounting data. The task-list presentation can adjust its padding and group spacing; task-row drag remains the separate qualified task ordering system. Settings sections can reorder in their existing workspace while retaining their responsive column layout.

## Persistence, reset and recovery

- Dev layout data remains in `jeqqi.dev.layout.v1`; editor-session data remains separate. No layout data is written into productivity/timer state.
- New edits use explicit screen keys for Tasks, Dashboard, Analytics, History, Task history, Timeline, Focus and Settings. Window classes are narrow, desktop and wide; short windows below 700px use narrow, matching the app's short-window fallback.
- Commit, undo and redo persist immediately. Save Dev Layout remains available. Cancelling a pointer gesture does not commit its preview.
- Export Layout Spec includes the model and measured context. Import accepts that existing wrapper or the raw layout model, validates it completely and then commits. Ordinary full task/accounting backups continue to exclude Dev-only editor state; export/import is the appropriate portable Dev layout backup.
- Reset selected item affects the selected target in the current screen/window class. Reset current panel includes its registered descendants. Reset current screen affects that screen in the current class. Reset current breakpoint clears all screen overrides in that class. Reset all Dev layouts clears all layout classes/screens after the existing explicit confirmation.
- Old global overrides remain readable. A local reset shadows an inherited legacy override with local defaults, preserving its effect on other screens. Legacy locks remain effective until explicitly unlocked/reset.
- Invalid saved overrides recover individually with a visible target/window-class notice. Corrupt class objects recover only that class; other classes survive. An entirely unreadable/unsupported root format falls back to defaults with an explicit diagnostic. Invalid imports never partially replace the current layout.
- Geometrically unsafe stored requests retain their metadata but render constrained/readable defaults with a warning. Reset or edit the affected panel to replace them. No missing geometry is invented or silently treated as a successful unrestricted move.

## Qualification evidence

The first new model run reproduced six missing-feature failures before implementation. The final new group contains **15 model quals and 11 mounted-editor/DOM-helper quals**. It covers scale validation and persistence, eight-edge resize geometry, anchors, section permutation, panel reset, scoped recovery, strict import, actual editor pointer handlers, autosave/remount, keyboard nudges, locking, import feedback, real-node slot order, critical-control clipping, cross-container collision opt-in, anchored drag continuity and legacy lock/reset behavior.

Synthetic geometry at **640×560, 1000×760 and 1920×1080** verifies that undersized/out-of-bounds saved panel requests remain readable and inside their available pane, with a visible notice. These checks use a deterministic element fixture; they do not establish pixel-perfect browser rendering, actual Windows hit testing or computed layout across all real content combinations. Existing production-access and compilation-exclusion quals remain passing.

## Exact files changed in this pass

- `src/frontend/components/DevLayout.tsx`: approved inventory/ownership and three levels; inspector integration; edge resizing; zoom-aware bounds; section order; autosave; locks; import; recovery; scoped reset; content-change rechecks.
- `src/frontend/components/dev-layout.css`: inspector styling, all eight resize targets, minimum editor control sizes and task-list spacing.
- `src/frontend/utils/dev-layout.ts`: optional validated structured fields, short-window class helper, strict import, scoped saved-data recovery, edge resize/anchor/order/reset helpers and reusable overlap area.
- `src/frontend/components/LayoutInspector.tsx` (new): size/scale, lock, spacing, alignment, anchor, overlap and section-order controls, plus owning-panel reset.
- `src/frontend/utils/layout-dom.ts` (new): real-node slot ordering, cumulative zoom, style projection, cross-container collision detection and control-reachability checks.
- `quals/layered-layout.qual.ts` (new): 15 model quals.
- `quals/layered-layout-ui.qual.tsx` (new): 11 editor/DOM/geometry quals.
- `docs/layered-layout-inventory.json` (new): complete approved-target inventory.
- `docs/layered-layout-progress.md` (new): this checkpoint.
- `docs/reorder-confirm-layout-progress.md`: link to this newer checkpoint.

Existing human comments retain their original characters/whitespace. No new explicit application `if` statements were added. No dependency, Rust source, native config, version, task/accounting or production-layout file changed in this pass.

## Validation

- Full JS: **2,038 passed across 120 files**, `npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`.
- New layout group: **26 passed**. Existing layout/access quals, manual Work Confirm, cumulative Work, task/subtask ordering, Salah and other batch quals remain in the passing full suite.
- `npm.cmd run typecheck`: pass.
- `npm.cmd run release:prepare`: pass; exact version **0.1.10** and production Vite **234 modules**.
- Isolated Dev Vite: **259 modules**, pass.
- `cargo check --locked --manifest-path src-tauri/Cargo.toml`: pass.
- `cargo check --locked --release --target x86_64-pc-windows-msvc --manifest-path src-tauri/Cargo.toml`: pass. Existing nonfatal path-canonicalization warning remains.
- Rust source was unchanged in this pass; Rust quals were not rerun.
- Original comment/whitespace preservation across **356 baseline files**, AGENTS.md integrity, `git diff --check`, new-file whitespace and inventory integrity checks pass.
- Final production assets exclude the editor, inspector, DOM helper controls and Dev simulation modules. The production asset hashes match the preceding checkpoint. Aqsa audio remains unchanged.
- Actual rendered/native/audio verification remains unavailable, as recorded above. No new executable was launched.

## Fresh isolated Dev executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-layered-layout.exe`

- Product: **J.E.Q.Q.I. Dev**; identifier: **com.jeqqi.desktop.dev**; version: **0.1.10**.
- Size: **22,888,448 bytes**; modified UTC: **2026-10-16T13:02:09.5676301Z**.
- SHA-256: **f339f08bbe3593af892a13cdde9dd1e2579f4e47f428797047613bd076a51787**.
- Signature: **NotSigned**. PE header, embedded Dev identifier and product metadata verified without launching.
- Build: `cargo tauri build --no-bundle --config src-tauri/target/layered-layout.dev.conf.json -- --locked`, with `JEQQI_DEV_WALLET=1` and `CARGO_TARGET_DIR=src-tauri/target/isolated-dev`; exit code 0.
- Temporary ignored config differs from the existing Dev config only in binary name. Existing Dev executables remain intact. Production frontend output was rebuilt after compilation finished. No installer/updater bundle was created.
