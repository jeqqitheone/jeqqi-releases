# Left rail and Analytics presentation refinement

1. **Exact files changed in this pass:**
   - `src/frontend/components/TimerDisplay.tsx`
   - `src/frontend/components/HeadlineStats.tsx`
   - `src/frontend/components/ProductivityHub.tsx`
   - `src/frontend/style.css`
   - `quals/personal-ui.qual.tsx`
   - `docs/left-rail-analytics-refinement.md` (new)

   Earlier uncommitted redesign work and the pre-existing `.vscode/settings.json` were preserved. This list is relative to this pass's starting snapshot.

2. **Timer/Wallet proportions:** Desktop timer-card tracks now use `minmax(0, 2fr) minmax(0, 1fr)`, approximately 67/33. The overall app remains 45/55. Timer text scales from 2.5rem to a bounded 3.5rem. The wallet caps its width at 10rem rather than stretching into a strip. Smaller windows retain the existing stacking fallback.

3. **Wallet presentation:** Separate `Break Wallet` heading, prominent formatted balance, and small `available`/`debt` label. Zero is available; negative balances are debt. The existing formatter and wallet value are unchanged. A square aspect ratio, centered contents, and debt color provide the compact status presentation. The repeated `Break balance` wording is removed from this card. Existing comments were preserved and new label copy has a TODO review comment.

4. **State actions:** The existing action area spans both timer-card columns below Timer and Wallet. All state-action callbacks, task selection, prompts, and onboarding behavior remain unchanged.

5. **Stats sizing:** Equal column tracks and stretch alignment give Session Stats and Lifetime Stats matching widths and row heights. Equal automatic rows also retain matching heights when stacked. A larger Session card, including expanded details or onboarding, determines the shared height; no filler content was added to Lifetime.

6. **Lifetime copy:** Removed the permanently visible `Saved history + current session + manual Work and Break.` paragraph. Its heading and all three headline metrics remain.

7. **Session details:** Preserved the default-collapsed `Session details` disclosure, accounted Work + Break, elapsed duration, and existing onboarding content. Neither headline metrics nor calculations moved into the disclosure.

8. **Analytics live balance:** Removed the `Current break balance` metric from Analytics. The other ten metric expressions, range controls, breakdowns, chart, Behavior Score, and analysis behavior remain unchanged.

9. **Analytics reflow:** Analytics uses wrapping flex rows with each metric allowed to grow from a 9rem basis. A partially filled last row shares the available width rather than leaving unused grid cells. Cards wrap responsively and long values can wrap. Dashboard's existing grid is unchanged. No filler metric was added.

10. **Break utilization:** Not added. The existing `Break earned at ratio` expression applies the current timer ratio to historical timed Focus. The current summary does not establish historical earned Break with each past Work ratio. Treating that expression as actual historical earnings would introduce an assumption prohibited by this request. Core accounting and the existing metric were left unchanged.

11. **Quals:** Preserved all existing quals and added six presentation cases: positive/zero/negative wallet values and labels; matched headline-card structure with retained Session details and removed Lifetime paragraph; ten Analytics metrics with no live balance/filler and finite zero-earned values; and stylesheet contracts for timer priority, full-width actions, matched stats, wrapping metric rows, preserved 45/55, and no rail overflow rule. The stylesheet qual checks declarations, not actual browser geometry. Rendered cases also assert navigation/presentation does not mutate backup data. No existing accounting, Behavior, manual-accounting, or calculation qual files changed.

12. **Validation:** 541 JavaScript quals across 21 files passed; all 3 Rust quals passed. Typecheck, Vite production build, locked Rust/Tauri `cargo check`, and `git diff --check` passed. `npm audit` found zero vulnerabilities. The isolated Dev app also compiled and launched successfully. No dependency, production version, native source, or production configuration changes were made. Snapshot comparison confirms all original comment bytes were preserved and all other frontend, qual, and Rust files remained identical. No new application `if` statements were introduced; the wallet uses one sign-based presentation choice.

13. **Isolated Dev review:** The previous Dev process had exited. Launched only `npm.cmd run tauri:dev:isolated`, which started Vite on port 1421 and `src-tauri/target/isolated-dev/debug/app.exe`; verified the executable path of the resulting process. Startup reached the client and emitted Twind `UNKNOWN_DIRECTIVE` warnings for custom stylesheet classes. Native computer-use failed because its native pipe was unavailable, so no screenshot or interactive visual review was possible. Production was not launched or accessed.

14. **Visual limits:** Actual desktop/narrow-window geometry, simultaneous left-control fit, perceived timer/wallet balance, equal measured card dimensions, expanded Session details, and Analytics wrapping remain visually unverified. The declaration and rendered quals pass, but they do not substitute for pixel inspection. Existing workspace selection, internal content scrolling, task creation, active-task placement, Main-only ratio/help, Settings-only Data Management, and personal-UI cleanup remain covered by passing quals.
