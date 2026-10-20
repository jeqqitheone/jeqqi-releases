# Previous layout restoration and element editing

Completed against the existing uncommitted batch on 2026-10-17. No commit, push, signing, installation, publication, production-data change, or new executable launch was performed.

## Main-task checklist

- [x] Phase 1 — Identify and restore the previous good appearance; back up the Dev layout first.
- [x] Phase 2 — Expand the editor to contents inside bordered components.
- [x] Phase 3 — Provide Screen, Panel, Internal Sections, and Individual Elements selection.
- [x] Phase 4 — Provide direct drag/resize, keyboard adjustment, and the element inspector.
- [x] Phase 5 — Separate parent dimensions from content typography and graphic scaling.
- [x] Phase 6 — Add saved/good checkpoints, resets, portable export/import, and recovery shortcuts.
- [x] Phase 7 — Preserve parent-relative positioning, anchors, bounds, and three responsive classes.
- [x] Phase 8 — Provide outlines, eight handles, grid/neighbor snapping, guides, locking, and Undo/Redo.
- [x] Phase 9 — Instrument the major screens and dialogs; produce source and rendered coverage inventories.
- [x] Phase 10 — Keep the restored default arrangement and check six window sizes.
- [x] Phase 11 — Qualify reload persistence and portable layout recovery; retain Dev isolation.
- [x] Phase 12 — Run the full quals and actual rendered pointer/keyboard checks.
- [x] Phase 13 — Build a fresh isolated, unsigned Dev executable without launching it.

## 1. Regression causes and the restored reference

Both recent source changes and saved overrides contributed. The header-polish source changed the account/tutorial arrangement, introduced different utility-tile proportions, and made branding/Salah typography depend on container width. The saved desktop layout then imposed a roughly 196px-tall Salah bar, a 130% timer scale, an approximately −82px Focus offset, and fixed dimensions/offsets for the branding, account controls, tutorial, calendar, streak, and Active Task.

The restored reference is the implementation immediately before `jeqqi-dev-header-polish.exe`, represented by the prior `jeqqi-dev-layered-layout.exe` source state. It was recovered from the existing pre-polish snapshot, not reconstructed from memory. Immediately after restoration, the five reverted source files matched that snapshot byte for byte, and the then-existing 2,043 quals passed. Element metadata was added afterward.

Restored defaults include Log in and the settings gear in the account row; Getting Started above the square streak/calendar tiles; the original 40px square logo; fixed Salah text sizes and its original grid; and the Timer/Wallet on the left with ratio/stats below, with Active Task above the task browser on the right. No additional visual redesign was introduced.

The three restored stylesheets still match the original bytes:

| File | SHA-256 |
| --- | --- |
| `src/frontend/components/branding.css` | `b16fc31e19f13c2570909baef4fd044fd4b38732995238d64482fc526c01fdbb` |
| `src/frontend/components/salah.css` | `cb04ab73a92c35d5f84855e1bf2f407edbb551d1cc258a1cab127d60b65d4708` |
| `src/frontend/components/header-utilities.css` | `8eb3bd8dc7d2657eba19edf4623b6ebaff66d320ee5d5ad0b72fd62a8ba3800d` |

Two small Dev-only fit rules in `dev-layout.css` keep prayer names beside their mute icons and permit workspace scrolling when its contents require it. The original three stylesheets remain unchanged by those rules. The rendered checks distinguish necessary scrolling of task/settings content from unwanted body overflow or scrolling inside the timer.

## 2. Layout backup and saved-override repair

The separate pre-change backup is:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\dev-layout-before-restoration\`

It contains `current-layout.json`, extracted layout records, a manifest, and a read-only copy of the isolated Dev WebView Local Storage files. The raw database copy had a locked-file copy failure and is not represented as a transactionally consistent whole-database backup. The separately extracted valid layout JSON is the usable layout backup. Only geometry from it is included in `quals/fixtures-dev-layout-before-restoration.json`.

**The live Dev profile has not been rewritten.** On the next launch of the new build, after native isolated-Dev access is verified, the one-time `element-1` repair archives the exact raw working layout and old saved/good checkpoints before removing the nine identified `main-tasks--` desktop overrides. Other screens, other desktop records, and narrow/wide layouts are retained. The repaired layout initializes saved/good checkpoints and a visible repair notice. A rendered startup qual seeds the actual nine-override fixture and verifies the archive and repaired result.

The in-profile archive key is `jeqqi.dev.layout.before-element-repair.v1`. The complete source snapshot made before this task remains under `src-tauri/target/element-layout-baseline/`; the earlier pre-polish comparison snapshot remains `src-tauri/target/header-polish-baseline.json`.

## 3. Reverted source and preserved features

The necessary visual reversions were in `index.tsx`, `components/HelpText.tsx`, `components/branding.css`, `components/salah.css`, and `components/header-utilities.css`. Two older source-string quals were returned to their pre-polish expectations; the header-polish qual was replaced by `layout-restoration.qual.tsx`.

Preserved functionality includes Salah calculations/countdown/acknowledgement locks, reminders and Aqsa adhan, task/subtask data and ordering, manual Work corrections and cumulative session Work, Break Wallet/accounting/auto-reset, calendar reminders, streaks, integration boundaries, deterministic local analysis, Dev simulations, and existing migrations. No backend, shared model, or native Rust source file changed in this task. All original comments and AGENTS.md were preserved. Structural comparison of the 76 components that received metadata only found no application-logic changes after stripping that metadata. The five forwarding helpers and two deliberate visual reversions are excluded from that metadata-only comparison and listed separately.

Live Google, conversational AI, and Notion providers remain unconfigured. Nothing reports successful live connectivity. For later connection work, provide the public Google OAuth desktop client ID and the intended scopes/consent setup; the selected AI provider, model and public endpoint/configuration; and the Notion assignment database URL plus property IDs/types and mapping choices for title, due date, course, completion/status values, estimate, and optional Canvas ID. Provider implementations still need their native/host wiring and live qualification. Keep private credentials in the eventual secure runtime configuration, outside source control and chat.

## 4. Individual editing and coverage

The existing Edit Layout entry remains Dev-only. Four selection levels separate major workspace regions, bordered panels, internal groups, and individual controls/text/graphics. Direct clicking selects the outlined target; the Edit regions selector also reaches groups fully covered by deeper outlines. Normal application controls are inert during editing. Navigate explicitly permits navigation; Done restores the original actions. Native task drag was exercised after editing and survived another editor on/off cycle without the editor restoring the old task order.

Targets have real pointer drag, eight external resize handles, 1px arrow movement, 10px Shift+arrow movement, keyboard resizing from handles, Undo/Redo, optional 8px grid and independent neighbor snapping, guides, position locks, and optional overlap. The floating inspector docks away from the selected target and can be moved. It provides offsets, dimensions, independent scale, text typography, padding/gap/margin, alignment, and anchors. Graphical controls omit typography and keep their aspect ratio.

Changing parent dimensions freezes descendant text sizes in the same undoable operation. It does not use parent scaling. Resizing an individual task-card field applies the same source template to all instances without changing their IDs, titles, ranks, or accounting. Domain-controlled repeated lists are excluded from presentation reordering. Reused/detached DOM nodes are filtered during navigation; identity caches refresh when a node's authored source context changes.

Complete inventories:

- [Source inventory](element-layout-source-inventory.json): **1,703 source sites**, **1,691 literal source identifiers**, across **83 TSX files**, including parent source, context, location, operations, constraints, and persistence.
- [Coverage contract and rendered inventory](element-layout-coverage.json): the **88 existing named regions**, manipulation/size contracts, technical limitations, and **2,595 observed target rows** across visited screens/dialogs and levels. These rows include repeated instances and are not 2,595 unique controls.
- [Complete file list for this task](element-layout-changed-files.json).
- [Preservation checks](element-layout-preservation.json).

Coverage includes Salah prayer names/times/mutes/NEXT/countdown; timer digits/mode/selector/actions; wallet title/help/balance/state/actions; Active Task labels/values/badges/actions; streak and date/Hijri/icon fields; task navigation/filter/sort/periods/card templates; Dashboard, Analytics, History, task history, Timeline, Settings, tutorials, and dialog contents. Fixed enumerated controls have separate contexts. Records such as tasks, history, notes, and configurable reasons use shared presentation templates.

Limitations are explicit in the coverage contract: native select-popup options are controlled by the OS, while the select itself is editable; SVG primitives belong to their whole graphic; hidden content becomes selectable when opened; enforced Salah lock content and editor/recovery controls are excluded; content minima and parent bounds may reject an unsafe requested size with a visible notice. Each visible conditional state was instrumented in source, but not every possible state was rendered manually.

## 5. Storage, responsive behavior, and recovery

Working layout uses `jeqqi.dev.layout.v1`, keyed by screen and the existing narrow/desktop/wide breakpoint. New element IDs hash authored literal source IDs, their source-ID ancestry, and fixed UI contexts. They do not use DOM indices, task IDs, random generated values, or current task titles. Temporary node keys are used only for React's overlay instances.

Offsets and explicit dimensions include a parent reference size. They project uniformly with the parent width; height-only content growth does not repeatedly multiply offsets or dimensions. Flow positioning remains the default, with nine explicit anchors available. Bounds and measured content minima constrain the projected result. Scale, font size, weight, alignment and spacing remain separate values. The strict v1 schema supports only the documented numeric/enumerated fields, not arbitrary imported CSS.

Working edits autosave and participate in Undo/Redo. Save Layout creates an explicit saved checkpoint and updates the good checkpoint only when the current rendered layout has no safety warnings. The initial repaired/default layout supplies the first good checkpoint. Good status reflects the current rendered screen/breakpoint; other stored breakpoints are constrained again when displayed.

Reset Selected Element, Reset current panel, Reset current screen, breakpoint reset, and Restore Default Layout remain available. Restore Last Saved and Restore Last Known Good use separate keys. Export/Import carries working layout, saved/good checkpoints, and the original raw archive. Import validates the whole bundle before writing it. This portable layout backup is separate from the existing domain-data backup.

Ctrl+Shift+L toggles the editor. Ctrl+Shift+0 restores defaults and opens it. Invalid editor-session JSON is archived to the session key's `.invalid` suffix, reset, and reported. Invalid saved/good checkpoints produce an actionable error while default recovery remains available. Clipping, increased collisions, and newly inaccessible essential controls restore readable coded styles with notices; the editor itself is excluded from application-control collision/reachability checks. Dialog content is checked within its own surface, rather than against the dimmed workspace underneath.

Three new explicit application `if` guards were necessary: the one-time repair revision guard, the inner-element parent-bounds guard, and the logical scroll-canvas bounds guard. Other changes reuse existing guards or data filtering. The Dev rendered harness has two explicit assertion guards: missing targets and unexpected mocked IPC. The production harness repeats the unexpected-IPC guard.

## 6. Validation and its limits

- **2,053 / 2,053 quals passed across 123 files**, using `npm run quals -- --maxWorkers=2 --testTimeout=30000`.
- **33 Dev rendered checks passed**, using `npm run quals:layout-rendered`.
- **2 production rendered exclusion checks passed**, using a production frontend build and `npm run quals:layout-production`.
- TypeScript passed; locked Rust debug and release checks passed; release version validation passed at **0.1.10**; isolated Dev and production frontend builds passed.
- Original comment preservation and metadata-only structural comparison passed; backend/shared/native sources and AGENTS.md remained unchanged. Git diff whitespace check produced no errors.

The rendered suite uses installed headless Edge in an isolated browser context, synthetic tasks and wallet state, a fixed clock, blocked external network, and whitelisted mocked native IPC. It does not access the user's browser or profile. Actual pointer/keyboard interactions cover all seven requested panel contents; independent Maghrib typography, icon scaling/aspect/anchor, parent resizing, Screen movement, Internal Sections resizing, template consistency, native task dragging, saved/good recovery, export/import, real page reload, dialogs, tutorial discovery, and normal timer actions. Six default sizes were checked: 1000×700, 1000×760, 1382×726, 1600×900, 1920×1080, and 640×560. No page-width overflow, unexpected body overflow, distorted logo, or timer-inner scrollbar was found in those fixtures. Default screenshots were inspected.

The actual packaged Tauri/WebView2 application was **not launched**, as requested. Native window restart/maximize handling, native audio playback, actual Cold Turkey actions, live integrations, and every conditional dialog/state were not exercised in the new executable. Page reload qualification verifies storage/reconstruction, not a native-process restart. Source inventory and model quals cover more states than the finite rendered walkthrough. Routine existing Twind unknown-directive warnings and Node experimental type-transform/module warnings remain; the rendered walkthrough recorded no page errors.

Detailed results are in [validation evidence](element-layout-validation.json). Raw qual reports, rendered screenshots/results, build proof, and backups remain under the ignored `src-tauri/target/` directory.

## 7. Fresh Dev executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-element-layout.exe`

- Product: **J.E.Q.Q.I. Dev**, version **0.1.10**.
- Isolated identifier: **com.jeqqi.desktop.dev**.
- Size: **22,908,928 bytes**.
- SHA-256: **1863932e7ad0d85fc8c12690eb3a8a0c7b7d832bd5e918ab928d213159ae17de**.
- PE header, Dev identifier, product/version metadata, and **NotSigned** status verified.
- Built with the locked dependency graph and `--no-bundle`; **not launched**.
- The old header-polish executable remains unchanged at SHA-256 `77a1d1566d70dd39bd1d6ff20f20dcca405728b539abfddecd4de67681273201`.

After packaging, the generated frontend output was returned to a production build and production exclusion was checked again. Production application data and installed applications were not changed.
