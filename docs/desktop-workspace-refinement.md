# Desktop workspace refinement

1. **Exact files changed for this refinement:**
   - `src/frontend/index.tsx`
   - `src/frontend/style.css`
   - `src/frontend/components/HeadlineStats.tsx`
   - `src/frontend/components/ProductivityHub.tsx`
   - `src/frontend/components/ManualAccounting.tsx`
   - `src/frontend/components/WorkspaceOverlay.tsx` (new)
   - `quals/personal-ui.qual.tsx`
   - `quals/workspace-overlay.qual.tsx` (new)
   - `docs/desktop-workspace-refinement.md` (new)

   Earlier main-screen redesign edits remain in the working tree. The list above identifies this refinement's changes relative to its starting snapshot.

2. **App shell:** Main has a header followed by a working rail and a right workspace. At widths of at least 960 CSS pixels and heights of at least 700 CSS pixels, CSS bounds the shell to `100dvh`. The right region contains a stable active-task summary, navigation, and one selected content region. Settings remains a dedicated view. Existing Focus mode behavior is preserved.

3. **Working rail:** Timer, Work/Break/Away/Off Duty controls, Break Wallet, Work:Break ratio, Session Stats, Lifetime Stats, Adjust Time, and Reset Session. Switching workspace views preserves the rendered timer and rail instances. The rail can scroll internally when its controls need more height.

4. **Workspace navigation:** Tasks, Analytics, History, Dashboard, Task history, and Timeline. Exactly one view is selected; buttons expose `aria-pressed`. The hidden Tasks panel stays mounted to retain drafts and filters while other views are selected.

5. **Task creation:** `+ Add Task` expands a compact form inside the same Tasks panel. Successful creation and Cancel collapse it. Existing validation and task creation commands remain intact. Invalid estimates leave the form open. Cancel does not create a record. The creation area is independently bounded so its contents remain reachable in limited space.

6. **Task scrolling:** The task list fills the remaining Tasks panel space with `min-height: 0` and `overflow-y: auto`. Header and filters are outside the list. The list remains keyboard focusable. Filters, sorting, completion, subtasks, priorities, categories, estimates, dates, and task switching retain their handlers.

7. **Active task:** Its existing summary sits above navigation, outside the selected workspace. Title, category, progress, deadline/ETA/margin, and estimate adjustment controls remain available across all workspace views. Long active summaries have their own bounded scroll area.

8. **Analytics:** Analytics and Analyze My Data occupy the selected, internally scrollable workspace. Today/7d/30d/month/year/all controls, Recent Behavior Score, task/category breakdowns, and calculations are preserved. Native history is no longer appended to Analytics.

9. **History:** The selected History workspace contains the existing native HistoryView plus manual-entry inspection, including effective dates, timestamps, notes, amounts, and deleted markers. Manual history rendering is shared with Adjust Time. Editing/deletion remain in Adjust Time with the existing preview and confirmation flow. Task history and Timeline remain separate selectable views.

10. **Stats:** Session Stats and Lifetime Stats sit together in the working rail. Accounted and elapsed session details use a default-collapsed disclosure. The stats calculation utility and timer/reset lifecycle were unchanged by this refinement. Session Stats remain tied to the Reset Session lifecycle; Lifetime Stats remain cumulative. Rendered reset and calculation quals pass.

11. **Getting Started:** Remains Main-only and default-collapsed with its explanatory content unchanged. Expanded content is an absolutely positioned, height-bounded dropdown rather than another page-height section.

12. **Responsive fallback:** Below the desktop width/height threshold, regions stack and page scrolling is allowed. The workspace retains a bounded height; navigation and filters wrap. Grid tracks and relevant controls permit shrinking. Horizontal page overflow and exact pixel fit have not been verified in a browser.

13. **Quals:** Updated obsolete task-management layout expectations while retaining their active-editor and 80-task assertions. Extended existing timer/active-task navigation checks to History. Added rendered quals for exclusive selection and stable rail/stats, integrated task creation with validation/save/cancel, Analytics ranges and independent native/manual History, and Adjust Time overlay lifecycle. Added a labelled-dialog keyboard qual covering Tab wrapping, hidden/disabled controls, Escape, and focus restoration. Existing accounting, Behavior Score, manual-accounting, backup, and stats calculation qual files remain unchanged.

14. **Validation:** 534 JavaScript quals across 21 files and 3 Rust quals passed. Typecheck, Vite production build, locked Rust/Tauri `cargo check`, and `git diff --check` passed. `npm audit` reported zero vulnerabilities. Rust validation used `src-tauri/target/isolated-dev`. No dependency, version, Rust source, or production configuration changes were made. Original comment lines in changed files were compared against the starting snapshot and preserved byte-for-byte. Two new application `if` statements handle Escape dismissal and Tab focus cycling in the overlay; they were explicitly reported.

15. **Isolated Dev review:** Reused the already-running Dev app started through `npm.cmd run tauri:dev:isolated`. Verified the isolated launch script, Vite port 1421, and `src-tauri/target/isolated-dev/debug/app.exe` process. Native computer-use could not connect because its native pipe was unavailable. The in-app browser was also unavailable. No screenshots or native interaction review could be performed, and production was not launched or accessed.

16. **Remaining visual judgment:** The implementation and deterministic rendered quals are complete. Actual normal/narrow window geometry, text density, horizontal overflow, and scroll behavior with creation, Getting Started, and Adjust Time open remain visually unverified because the inspection tools were unavailable. There is no intentional accounting, persistence, or feature regression in this refinement.
