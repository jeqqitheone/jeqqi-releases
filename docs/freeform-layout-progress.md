# J.E.Q.Q.I. freeform layout editor

Implemented on the existing uncommitted batch. The fresh isolated Dev executable is `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-freeform-layout.exe`.

- [x] Replace parent-constrained positioning with real-component canvas positioning.
- [x] Move components across their original regions in both dimensions.
- [x] Independently edit width, height, scale, typography and graphics.
- [x] Separate container resizing from scaling the contents.
- [x] Provide hierarchy, overlapping selection, groups, layers and alignment.
- [x] Provide expanded canvas navigation and accessible recovery controls.
- [x] Preserve saved layouts, checkpoints and startup migration/recovery.
- [x] Preserve restored defaults and Dev/production isolation.
- [x] Exercise the mandatory pointer and restart sequence in a rendered browser.
- [x] Run complete qualifications and build the isolated unsigned executable.

## Exact cause of the restrictions

The prior editor already registered the named panels and many individual nodes. Registration alone did not provide independent positioning. `regionBounds` limited each object to its owner; `fitRegion`, `bounded` and `guided` clamped geometry to parent/viewport bounds and content minima. The renderer rejected overlaps and unreachable controls, then restored styles. This directly caused snap-back and rejected movement.

`intrinsicContent` changed requested heights to `auto`, so independently setting the height of branding, streak, calendar and Salah regions was ineffective. `clipRegion` clipped selection overlays to parents. Detail-level hit filtering and nested overlays intercepted intended child selection. Schema limits capped legacy dimensions, scale and text size. The coordinate model stored offsets within coded Grid/Flex flow and had no pannable world canvas.

The captured pre-replacement source is in `src-tauri/target/freeform-before`. Its `DevLayout.tsx` retains the exact old functions for inspection. The active `DevLayout.tsx` now performs native Dev authorization and mounts the new editor.

## Architecture and actual capabilities

`CanvasPose` stores finite world position, independent dimensions and X/Y scale, layer, reference frame and template origin. The camera projects this world through pan and zoom. Real HTML elements use manual native popovers to escape ancestor clipping and stacking contexts while retaining their DOM parents, React handlers and underlying task/timer ownership. This matches the browser [top-layer model](https://drafts.csswg.org/css-position-4/#top-layer).

Empty inert layout slots preserve the coded flow while objects paint independently. They contain no copied interface or screenshot. The painter tracks/restores individual CSS longhands and browser-serialized values. A low-specificity author reset removes native popover defaults while retaining application theme CSS, hover styles and inherited colors.

Measured coded component boundaries participate in the same layer ordering whenever canvas overrides are present. Their baseline geometry is recomputed from the real coded layout and is not saved as a pixel override. Send backward therefore works against untouched panels, and those panels remain responsive. Custom parents keep natural children during container resizing; explicit contents scaling also transforms detached edited children.

The hierarchy uses DOM order, meaningful names, optional level filters, source identities and instance scopes. Click real elements directly, Alt-click to cycle nested/overlapping targets, or select a container in the hierarchy and use its small move grip. Shift selects multiple elements. Eight handles, independent numeric dimensions, the T font handle, optional aspect lock, font weight/alignment/wrapping, image/icon sizing, rotation for graphics, alignment, groups, copy/paste, keyboard nudge and Undo/Redo are implemented. Wheel zoom, Space/middle-drag pan and fit controls recover distant objects.

There are 1708 instrumented source sites, 1691 literal identities across 83 existing UI source files, and 88 named catalog entries. Task, subtask, reminder and date identities support individual instances; other repeated content can use templates. SVG frames keep the original SVG source identity so existing icon overrides continue to resolve. Icons remain selectable under Individual Elements.

## Persistence, responsiveness and recovery

Working overrides autosave to `jeqqi.dev.layout.v1` by screen and narrow/desktop/wide window class. Window resizing retains the selected editing class and does not delete edits. Save Layout records saved/good snapshots and prior explicit checkpoints. Portable export/import includes those checkpoints and existing recovery data. Camera/session state remains session-scoped; saved element geometry persists across process restarts.

The existing guarded startup archive runs before validation or layout repair. Invalid records recover individually, valid siblings survive, and archive failure disables editing while preserving original bytes. The obsolete nine-region pre-polish cleanup now applies only to legacy layouts without canvas records; portable canvas layouts without an old revision marker retain their canvas and typography records.

Reset Selected Element, Reset current panel, Reset current screen, Restore Last Saved, Restore Last Known Good, Restore Default Layout and the existing recovery shortcuts remain available. Recovery tools stay above dialogs. An enforced Salah overlay restores normal painting immediately and prevents editor shortcuts from changing the lock.

No live Dev or production profile was written or launched. The previous byte-verified live Dev backup remains at `src-tauri/target/dev-startup-profile-20261017T160121344Z`; see [the startup-recovery report](dev-startup-recovery.md). This pass also captured 458 existing workspace files before edits. The three restored default CSS files are byte-identical, and the captured original comment strings remain intact.

## Qualifications and observed limits

| Qualification | Result |
| --- | --- |
| Complete JavaScript suite | 2,069 passing quals in 125 files |
| Typecheck | Passed |
| Dev and production Vite builds | Passed |
| Locked Cargo debug and Windows release-profile checks | Passed; Rust source unchanged this pass |
| Source rendered checks | 46 passed |
| Optimized Dev frontend rendered checks | 46 passed |
| Startup recovery | 8 source and 8 optimized cases passed |
| Production Dev-exclusion | Main and Settings passed |
| Native Dev release build | Passed with `--locked --no-bundle` |
| Diff/whitespace and preservation audit | Passed; see JSON records |
| Native executable launch | Not performed |

The mandatory 14 actions all passed through actual mouse/keyboard interaction: title movement/font/bounds, Focus across the header, whole streak and calendar movement, Current streak and Asr typography, Salah container-only resizing, independent Wallet movement, timer-button resizing, Save, full browser-process restart with the same synthetic profile, default restoration, and ordinary timer actions afterward. Additional checks covered all handles, icon compatibility, large/negative coordinates, pan/zoom, groups, layering against untouched panels, live theme variables, task-instance isolation, settings, dialogs, tutorial text and the Salah lock.

The restart qualification closed and reopened installed Edge 155.0.4283.62 with a fresh synthetic profile under this workspace. Native IPC was explicitly mocked and external network requests were blocked. It did not launch the executable or touch a live WebView profile. Browser interaction does not establish native-window startup qualification.

Native OS select menus, CSS pseudo-elements and SVG primitive paths are edited through their owning controls/graphics. The decorative tutorial dimming mask is not an independent canvas object. Enforced Salah and editor/recovery surfaces are intentionally excluded. Hidden content becomes selectable when opened. CSS rendering precision and browser/OS size limits still apply. Deliberate overlap and offscreen placement are permitted.

Eight new explicit `if` guards handle pointer eligibility, pan start, active pointer tracking, pan movement, wheel eligibility, lock/write authorization, typing/editing eligibility, and keydown/tool eligibility. Geometry and recovery do not add parent-clamping exceptions.

## Files and artifact

The principal implementation files are `FreeformEditor.tsx`, `LayoutInspector.tsx`, `LayoutGraphic.tsx`, `DevLayout.tsx`, `dev-layout.css`, `freeform-model.ts`, `freeform-dom.ts`, `layout-catalog.ts`, `canvas-checkpoints.ts`, `dev-layout.ts`, `layout-elements.ts` and `layout-recovery.ts`. Supporting changes add stable contexts/instances and graphic frames to existing components. Quals, rendered scripts, package commands and inventories were updated. The [complete changed-files list](freeform-layout-changed-files.json), [qualification record](freeform-layout-validation.json) and [preservation audit](freeform-layout-preservation.json) give exact details.

The [default screenshot](screenshots/freeform-layout/default.png) shows the restored coded layout. The [stress layout](screenshots/freeform-layout/stress-custom.png) deliberately overlaps/repositions components for qualification. It is not a replacement default. The [restored screenshot](screenshots/freeform-layout/restored.png) follows reset and normal timer actions.

Executable: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-freeform-layout.exe`

SHA-256: `36dd0233c2f9a6185ff09a40f4f6127b2e100866860b61b5d3241ddbcb5b79f1`

Size: 22,913,024 bytes. Product: `J.E.Q.Q.I. Dev`. Version: `0.1.10`. Signature: `NotSigned`. Embedded isolated Dev identifier verified. No commit, version bump, signing, production install, push or publish was performed.

Live integrations remain unconfigured. Later setup needs a Google OAuth desktop client ID, the AI provider name/base URL/model and locally managed secret configuration, and the Notion assignment database URL plus actual property names/types and integration access. Keep keys/tokens out of chat and source control.
