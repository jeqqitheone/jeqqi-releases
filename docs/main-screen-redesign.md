# Main-screen organization redesign

1. **Files changed:**
   - `src/frontend/index.tsx`
   - `src/frontend/style.css`
   - `src/frontend/settings.tsx`
   - `src/frontend/components/BreakFractionSettings.tsx`
   - `src/frontend/components/HelpText.tsx`
   - `src/frontend/components/HeadlineStats.tsx` (new)
   - `src/frontend/components/ProductivityHub.tsx`
   - `src/frontend/components/SessionStats.tsx`
   - `src/frontend/components/TimerContainer.tsx`
   - `src/frontend/components/TimerDisplay.tsx`
   - `src/frontend/utils/headline-stats.ts` (new)
   - `quals/headline-stats.qual.ts` (new)
   - `quals/personal-ui.qual.tsx`
   - `docs/main-screen-redesign.md` (new)

2. **Old Session Stats / Lifetime Stats:** Inspection found that the old card was already session-specific: it used `totalWorkTime` and `totalBreakTime`, which Reset Session clears, plus the running interval. Therefore its values and Session Stats label are retained. A separate Lifetime Stats card sums saved local history before the current session, current native timer totals, and existing manual Work/Break totals. Current-session focus history is excluded from the historical subtotal to avoid counting it twice. Imported archives and older unarchived focus use the existing `localSessions()` representation. The old card was not relabeled with misleading lifetime semantics.

3. **Current Session definition:** The existing `sessionStartedAt` boundary is established when Work starts with no prior boundary. Work, Break, Away, Off Duty, and re-entry retain it until Reset Session clears it. A calendar-day boundary, Behavior Day, task switch, or uninterrupted Work interval does not define a new session. No new boundary or stored counter was added.

4. **Session fields:** Work Time, Break Time, Efficiency, Accounted Work + Break, and Elapsed since session start. Work and Break retain the previous native committed-plus-live calculations. Efficiency remains Work divided by Work + Break. Accounted time excludes Away and Off Duty; elapsed time includes both. The current Break Wallet, including existing manual wallet corrections, is always displayed with the timer, including a zero balance. Away totals, earned-break totals, and session task counters were omitted rather than reconstructed inaccurately.

5. **Reset Session:** The existing handler still commits the current native activity, archives session totals when Work is positive, clears the current wallet through existing manual-wallet boundaries, resets the timer to idle, and sets `sessionStartedAt` to null. Session headline totals become zero; lifetime totals retain the archived activity. Starting Work establishes the next boundary. Rendered App quals exercise the real reset and restart handlers.

6. **Main layout:** Compact header with account control, check-in/streak, and Getting Started. At desktop width, the left column holds the timer, state controls, wallet, ratio, Adjust Time, and Reset Session. The right column holds adjacent headline-stat cards, the existing productivity navigation, the active task, and compact task management. Deeper analytics retain their existing views. Reset Session remains beside working controls and is grayed out in the previously unavailable idle/zero-Work state.

7. **Tasks:** Manage tasks is a native, initially collapsed `<details>` control with a task count. It retains creation, editing, estimates, categories, priorities, due dates/times, completion/reopening, deletion, subtasks, filters, sorting, and switching. Its task list has a 22rem maximum height, vertical scrolling, a keyboard-focusable region, and a vertical resize handle. The active-task summary and estimate editing stay outside it and remain visible when another productivity view is selected, including while Away. Management follows the existing Tasks-view selection; only its contents hide on other views. Rendered quals check 80 tasks, active estimate editing/saving while management is collapsed, and active-task visibility across all views.

8. **Ratio:** Work:Break ratio / Break Fraction has one Main-screen home immediately below the timer. All five fractions, existing Settings preset descriptions, persistence, and timer calculation behavior are retained. The current ratio also appears as Work:Break (for example, 3:1). Existing Settings changes emitted no ratio events; Main likewise does not invent a new event stream. A rendered qual checks the persisted timer snapshot and unchanged productivity/history payload after a ratio edit.

9. **Getting Started:** One canonical native `<details>` control in the header, collapsed on mount regardless of the old help-seen flag. Native summary activation supplies keyboard access and collapsed/expanded state. The retained/refined English help covers Work, Break, Away, Off Duty, Break Wallet, debt, Work:Break ratio, and Reset Session. It does not write a new preference.

10. **Settings:** The duplicate ratio/Timer configuration section and How it works presentation were removed. Local Profile, Auto Off Duty/system idle, notification controls, appearance, daily Focus goal, checkpoints, Focus Mode configuration, and Data Management remain. No timer, active-task controls, or headline stats were added to Settings. Existing comments, including indentation, were preserved; the removed handler's comment moved with the Main ratio handler.

11. **Manual accounting:** Adjust Time remains a single reachable control beside the timer. Its component and accounting implementation were not edited. Work/Break entries contribute through the existing manual totals to lifetime presentation; they do not change native session totals. Wallet adjustments, resets, task selection, edit/delete/reversal behavior, and archive/backup formats retain existing implementations. All manual-accounting and wallet-boundary quals pass.

12. **Responsive behavior:** Below 960px the columns stack in working-state-first order. At 600px and above, session/lifetime cards sit side by side; below that they stack. Grid tracks use `minmax(0, ...)`, task inputs/selects respect panel width, long active-task titles wrap, and lists scroll internally. Existing Focus Mode visibility preferences continue to control optional sections. Actual desktop/narrow-window overflow and pixel layout could not be visually verified with the available tooling.

13. **Quals:** Added five deterministic calculation quals for native/live modes, midnight-spanning elapsed time, task-segment deduplication, reset/restart, manual-history exclusion, and imported/older history. Added seven rendered App quals for canonical ratio/help homes, ratio persistence/history preservation, 80-task organization, active estimate editing, reset/restart, active-task visibility across views, and timer transitions between display ticks. Headline stats sample time at render rather than reusing a tick that predates a transition; timer arithmetic is unchanged. Updated the old personal-UI ratio-location assertion to require one Main ratio component. Existing Behavior Score, native timer/accounting, manual-accounting, backup, cleanup, and Dev-profile isolation suites were not weakened.

14. **Validation:**
   - All JavaScript quals: **529 passed**, 20 files.
   - All Rust quals: **3 passed**, zero failures; binary and doc-qual targets had zero cases.
   - `npm.cmd run typecheck`: passed.
   - `npm.cmd run build` (Vite production frontend build): passed.
   - `cargo check --manifest-path src-tauri/Cargo.toml --locked`: passed with the isolated artifact directory.
   - Isolated Tauri development compile/launch: compiled and running.
   - `npm.cmd audit`: **0 vulnerabilities**, after retrying the network-restricted attempt with endpoint access.
   - `git diff --check`: passed.
   - Production version/configuration, NOTICE attribution, and production storage were not modified. No production release was built or installed.

15. **Isolated Dev smoke review:** Only `npm.cmd run tauri:dev:isolated` was launched. The sandboxed attempt compiled but failed with WebView2 HRESULT `0x800700AA`; process inspection found no remaining isolated Dev process to stop. Relaunch with access to the Dev profile succeeded. The running executable was verified under `src-tauri/target/isolated-dev/debug/`, and its WebView2 command line used `AppData/Local/com.jeqqi.desktop.dev/EBWebView`. Vite served current source on port 1421 and received frontend console output. Native computer-use access failed twice with “Computer Use native pipe is unavailable.” No screenshots, desktop-width visual inspection, or narrower-window visual inspection were performed. Layout verification relies on the rendered React quals and source/CSS review. Dev remains running for review.

16. **Human judgment:** No implementation decision requires approval to complete this requested pass. Pixel spacing, the 960px column breakpoint, and the 22rem task-list height remain visually unverified. English copy has TODO review comments as required. This report does not claim a measured scrolling reduction or a completed visual review.
