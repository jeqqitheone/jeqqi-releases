# Reorder, confirmation and desktop layout checkpoint

Newer checkpoint: [layered layout customization](./layered-layout-progress.md).

This checkpoint extends the current uncommitted batch and [manual time corrections checkpoint](./manual-time-corrections-progress.md). Version remains 0.1.10. No commit, executable launch, installation, signing, publication, production-profile access or real Cold Turkey command occurred.

## Main-task checklist

- [x] **Windows task/subtask drag configuration:** both production and isolated Dev windows now set `dragDropEnabled: false`, allowing frontend HTML5 drag/drop instead of Tauri's native handler.
- [x] **Manual task ordering:** dedicated enabled handles, accepted same-group drop targets, before/after insertion indicators and a compact task-title preview. The React interaction qual performs C above A, remounts with C/A/B, then moves C down to A/C/B.
- [x] **Automatic sorting:** the accepted alternative remains in place: handles are disabled, the page explains choosing Manual, and the handle title says “Choose Manual sort to reorder tasks”. Selecting Manual enables actual drag handlers and arrow controls.
- [x] **Task order persistence and data boundaries:** navigation, period/filter changes, automatic-sort round trips, remount and backup/restore preserve manual ranks. Reordering changes ordering metadata without appending new task-history events or changing task accounting/domain fields.
- [x] **Period groups:** grouped All accepts moves within the same displayed semantic group and rejects cross-period drops. Reordering never changes due dates. Inclusive period views retain their existing due-date membership.
- [x] **Subtask ordering:** the same Windows configuration and dedicated handle implementation apply. Drag and arrows share the existing persisted subtask order, including completed subtasks; a subtask drag cannot become a task move.
- [x] **Dev layout interaction:** panel-edit mode explicitly disables reorder buttons, sets draggable to false and explains the temporary pause. Original disabled/draggable/title/inert states are restored on exit. Adjustment dialogs are exempt from the editor's control suspension.
- [x] **Manual Work confirmation:** valid previews remain enabled; click and form submission apply once and close. Accounting persistence now precedes the duplicate-command guard update, so a failed write does not make a retry silently do nothing. Failures remain visible with their reason and an editable draft.
- [x] **Cumulative Work accounting preserved:** the real App 25m Work + 25m Pause correction still reaches 50m while paused and 55m after five resumed minutes. Previous wallet/debt/grace/reversal, elapsed, task, lifetime and backup quals remain passing.
- [x] **Header refinement:** equal compact utility cards enlarged from 100px to 112px at the default root font size; account controls top-aligned, tighter row gaps/bottom margin, stronger date readout and explicit three-row tracks. Account/settings, Getting Started, Focus and calendar/streak placement remain established.
- [x] **Desktop timer layout:** the timer column gets the full desktop content height, with Active Task above the browser in the right column. The explicit timer-column scroll rule is removed; contents remain in visible flow. Narrow/short-window fallback rules retain their existing scrolling layout.
- [x] **Qualification and build:** 2,012 JS quals across 118 files, typecheck, production/Dev frontend builds, locked debug and Windows release Cargo checks, version, production Dev-exclusion, comment-preservation and whitespace checks pass. Fresh isolated Dev executable built and verified without launching.
- [ ] **Live Windows cursor/click and rendered geometry verification:** unavailable in this session. The UI inventory had no browsers/apps and opening an in-app browser returned “Browser is not available: iab”. No native, browser-rendered, pixel, audio or launched-executable checks are claimed.

## Task and subtask drag root cause

Both window configs omitted `dragDropEnabled`, leaving Tauri's native drag/drop handler enabled. [Tauri's configuration reference](https://v2.tauri.app/reference/config/#windowconfig) documents that this handler must be disabled for HTML5 drag/drop on Windows because it replaces WebView2's handler. The existing React-only quals directly invoked handlers and therefore bypassed this native interception. That explains why reducer/React checks could pass while the desktop still rejected a valid drag.

Both configs now explicitly disable that native handler. No application code consumes native file-drop events; file-import inputs remain unchanged. The native configuration qual failed before this change and now passes. Actual Windows cursor behavior was not observed live because no computer/browser surface was available, and the user instructed that the new executable must not launch.

Frontend ordering retains one shared state path: task drag and arrows call `reorderVisibleTasks`, and subtask drag and arrows call `reorderSubtasks`. Namespaced drag payloads restrict drops to the appropriate displayed group/task. Valid `dragover` prevents the browser default and advertises `move`; top/bottom row halves select before/after insertion. Only the dedicated handle is draggable. The handle records its active state, stops propagation and provides a small preview containing the user's task/subtask title. Drag end clears insertion hints.

Automatic sorts deliberately retain disabled handles with the existing page explanation and clearer handle title, using the alternative the user allowed. A single-item group has no available move. Manual ranks survive other sorts and filters. Backups previously retained ranks but omitted `jeqqi.taskBrowser`, causing restored views to default to Newest first. The existing preference is now included in validated full backups; malformed browser preferences fail backup validation before writes.

New reorder operations no longer append `tasks_reordered` or `subtasks_reordered` events, following this request's “Only ordering metadata changes” rule. Existing stored events remain readable and are not removed. Task IDs, due dates, effort, focus, elapsed, completion, estimates, rewards and external identities are not edited by the qualified reorder sequence.

Dev Edit Layout's existing suspension already made controls inert. It now also makes reorder buttons visibly disabled and non-draggable, with a title explaining Edit Layout is active, then restores their original attributes. Navigate mode continues to permit ordinary controls while panel editing is suspended. This avoids simultaneous task/panel drag gestures. The user explicitly reported Edit Layout was OFF during the Confirm failure; it is not presented as that failure's cause.

## Manual Work Confirm findings and fixes

A concrete no-op retry bug was reproduced in the real App component: the handler updated `correctionRuntime` and its duplicate-command record before `persistAccounting`. If the accounting write threw, visible state remained old, but retrying the same Confirm command returned early as already applied. The new qual rejected the first journal write, reproduced 0m after the retry when 25m was expected, then passed after moving persistence ahead of those runtime updates. The duplicate guard still protects successful rapid confirmations.

The old failure also had no local error feedback. The dialog now retains the command and displays the actual failure reason; Cancel returns to its populated editable fields, and Confirm can retry. A valid Work preview is enabled. It has a native submit button and a form-submit path. Button activation prevents its extra default submit so one click cannot apply twice; Enter submission and the button click path are both qualified. Successful application closes the dialog immediately.

A separate layering defect was found in source: the adjustment dialog used z-index 100, while the Dev wallet panel used 145 and the layout toolbar used 150. An open Dev utility could therefore cover its controls even with Edit Layout OFF. Adjust Time now portals to `document.body`, outside the timer panel's containment, and shared workspace overlays use z-index 200, above Dev utilities and below the existing tutorial/Salah enforcement layers. Layout editing also excludes workspace-overlay controls from its inert selection.

The exact user's native click failure was not reproduced live. There is no evidence that the user had the Dev wallet panel open or experienced a rejected storage write. Those are concrete defects found and corrected, with the write-ordering failure reproduced in a qual; they are not asserted to prove the precise conditions of the user's reported occurrence. Existing successful React Confirm sequences already passed before this pass. Native click/keyboard hit testing remains unverified.

## Timer scroll and header layout

The scroll regression came from the desktop override in `continuation-layout.css`: `.main-layout > .working-column { overflow: auto; ... }`. The main grid also placed Active Task above Working in the same left-column vertical budget, reducing the timer/session space. An existing qual explicitly required that scrolling rule.

For the existing desktop breakpoint (at least 960px wide and 700px high), the grid now uses `working debt / working active / working browser`. Working spans the full content height; Active Task and the browser occupy the right side. The timer column uses visible overflow and a smaller gap, while its timer card can grow and retains its intrinsic minimum. No new clipping rule was added. Existing short/narrow single-column fallback behavior is preserved. This is a CSS/layout-contract check; actual rendered fit at each desktop size could not be measured here.

Header utility tiles remain two compact squares. Their shared size is now 7rem, previously 6.25rem, with a slightly larger Gregorian day. The main header uses `auto minmax(0,1fr) auto` tracks, a .15rem row gap and .25rem bottom margin, and account controls align to the top. Calendar month/reminder interactions, Hijri date, streak action/counts, Focus placement and Salah behavior retain their existing implementations. No public holidays were added.

## Exact files changed in this pass

Application/configuration (16 existing files):

- `src-tauri/tauri.conf.json`, `src-tauri/tauri.dev.conf.json`: Windows frontend drag/drop configuration.
- `src/frontend/index.tsx`: persist the correction before updating runtime/duplicate guard state.
- `src/frontend/style.css`: workspace overlay layer above Dev utilities.
- `src/frontend/components/Button.tsx`: typed mouse-event callback for native submit-default handling.
- `src/frontend/components/ManualAccounting.tsx`: body portal, failure feedback, enabled confirmation form and click/keyboard submission.
- `src/frontend/components/OrderControls.tsx`, `src/frontend/components/order-controls.css`: dedicated move handle, active state, title preview and clear automatic-sort explanation.
- `src/frontend/components/ProductivityHub.tsx`, `src/frontend/components/SubtaskRow.tsx`: pass task/subtask titles to the compact preview.
- `src/frontend/components/DevLayout.tsx`: explicit reversible reorder suspension and modal exemption.
- `src/frontend/components/continuation-layout.css`: full-height desktop Working column and removal of its scroll rule.
- `src/frontend/components/header-utilities.css`: utility sizing and tighter header tracks/spacing.
- `src/frontend/utils/task-order.ts`: only update ordering metadata; no new task-history events.
- `src/frontend/utils/task-browser.ts`: export the existing browser preference key for shared backup use.
- `src/frontend/utils/data-backup.ts`: include and validate browser preferences.

Qualification (9 existing files and 1 new file):

- `quals/follow-up-refinements.qual.tsx` (new): five quals for native config, desktop layout/header contract, portaled enabled submit, failure feedback and reversible Dev editing suspension.
- `quals/order-controls.qual.tsx`: seven interaction quals including required drag/remount/arrow sequence, preview, accepted drop, same-group boundaries, navigation/filter/period persistence and backup restoration.
- `quals/manual-accounting-ui.qual.tsx`: reproduced failed-write retry, passing cumulative Work App scenario and portal fixture.
- `quals/manual-order.qual.ts`: ordering-only history invariants.
- `quals/task-browser.qual.tsx`: validated browser backup semantics and malformed preference rejection.
- `quals/calendar-widget.qual.tsx`, `quals/salah-refinement.qual.tsx`: current header/desktop layout contracts.
- `quals/current-integration.qual.tsx`, `quals/personal-ui.qual.tsx`, `quals/usability-ui.qual.tsx`: portal renderer fixtures for existing App interaction quals.

Reporting: this new file and a link in `docs/manual-time-corrections-progress.md`.

## Validation and integrity

- Full JS: **2,012 passed across 118 files**, `npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`.
- Focused combined group: **49 passed** before the final additional All-view group qual; task ordering then passes **7** quals. All are included in the full total.
- `npm.cmd run typecheck`: pass.
- Production Vite: **234 modules**; isolated Dev Vite: **257 modules**; both pass. Final production output restored after the executable build.
- `cargo check --locked --manifest-path src-tauri/Cargo.toml`: pass.
- `cargo check --locked --release --target x86_64-pc-windows-msvc --manifest-path src-tauri/Cargo.toml`: pass.
- Release validation: **0.1.10**, pass. No Rust source or dependencies changed in this pass; Rust quals and dependency audits were not rerun.
- Original comment tokens preserved across **355 baseline files**, AGENTS.md unchanged, no introduced trailing whitespace, and `git diff --check` passes. No new explicit application `if` statements were added.
- Final production output excludes Dev simulation/editor modules and controls and includes the refined confirmation/order behavior. Aqsa audio source/build hashes remain `133c6f7e80699c7c7120bb8f372d73925d0f83048ad37fd2862c70c1f9884016`.
- Native/browser-rendered checks remain unavailable, as recorded above. React handler/DOM-order equivalents, CSS/config contracts and synthetic persistence checks are not claimed as live OS interaction or geometry evidence.

## Fresh isolated Dev executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-reorder-confirm.exe`

- Product: **J.E.Q.Q.I. Dev**; identifier: **com.jeqqi.desktop.dev**; version: **0.1.10**.
- Size: **22,884,352 bytes**; modified UTC: **2026-10-16T11:54:01.3541010Z**.
- SHA-256: **376a4126dd95e2c59faf84900f4078308d9036edf38640c08ae0bc765d685c50**.
- Signature: **NotSigned**; PE header, product metadata and embedded Dev identifier verified without launching.
- Build: `cargo tauri build --no-bundle --config src-tauri/target/reorder-confirm.dev.conf.json -- --locked`, with `JEQQI_DEV_WALLET=1` and `CARGO_TARGET_DIR=src-tauri/target/isolated-dev`; exit code 0.
- Ignored temporary config differs from the existing Dev config only in binary name and retains `dragDropEnabled: false`. Previous executables were preserved. No installer or updater bundle was built.
