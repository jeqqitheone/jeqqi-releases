# Compact header tiles checkpoint

The newer [additional Salah reminders checkpoint](./additional-salah-reminders-progress.md) extends this layout batch and supersedes its validation totals and Dev artifact details.

This checkpoint supersedes the layout and artifact details in [the previous header report](./header-utility-progress.md). The existing uncommitted batch is preserved. Version remains 0.1.10. No commit, executable launch, installation, signing, publication, production-profile access or real Cold Turkey command occurred.

## Main-task checklist

- [x] **Header arrangement:** Log in/account and Settings retain their upper-right grid cell and order. Focus retains its separate left-side cell and remains reachable when the header is hidden. Getting Started remains accessible above the tiles.
- [x] **Compact streak tile:** one square contains the fire action, current streak and longest streak. The fire action, checked-in state, persistence, deduplication, shared placements, rewards and motion/theme behavior retain qualification coverage.
- [x] **Mini-calendar default:** a square date tile displays Gregorian month/year, day number, weekday and calculated Umm al-Qura Hijri date. No month grid or reminder list is mounted in its default state.
- [x] **Monthly view on demand:** the corner arrow opens one bounded month panel. Today is initially selected; previous/next month, Today, six-week grid, date selection and note dots remain available. The existing three-item upcoming summary remains inside a collapsed disclosure in that panel. Closing returns to the unchanged compact tile.
- [x] **Simplified reminders:** the editor has only reminder/note text, with no type selector, type labels, type-specific sorting or type-specific markers. Multiple existing notes per date remain accessible instead of being discarded.
- [x] **Persistence and backups:** the v1 key and backup format remain readable. Legacy categories are ignored when loading; saving projects notes onto ID/date/text and removes categories. Full backup restoration, CRUD, remount persistence and malformed-date rejection pass.
- [x] **Calendar workspace regression removed:** the calendar is owned once by the header, in both normal and Focus modes. The temporary task-browser utility slot is removed, so the calendar no longer consumes task-browser width or height.
- [x] **Responsive structure and theme integration:** tiles use shared fixed square sizing and existing semantic theme variables; title, Salah and account controls retain separate grid cells. Smaller windows place Salah below the other header content. The month panel uses existing viewport height limits and scroll handling. These are source/build checks, not measured pixel checks.
- [x] **Dev layout integration:** stable region IDs, native/compile isolation and interaction exclusions remain. Minimum streak/calendar region sizes now match the compact tiles. No production Dev editor code is introduced.
- [x] **Previously approved behavior:** task workflow, Focus visibility, streak actions, Salah scheduling/countdown/lock, settings, Gregorian/Hijri clock updates and reminders remain covered by the full passing JS suite. The lock still ends only after the minimum pause plus acknowledgement.
- [x] **Automated validation:** the updated quals reproduced eight failures before implementation. The final full suite passes with 1,977 quals across 115 files. Typecheck, production/Dev Vite builds, locked Cargo checks and exact version validation pass. Existing comment tokens and AGENTS.md remain unchanged.
- [ ] **Rendered layout verification:** blocked by unavailable UI surfaces. CUA reports `apps: []`, `browsers: []`; attempting an in-app browser returns `Browser is not available: iab.` Windowed/maximized pixel spacing, clipping, overlap and appearance across theme presets have not been visually verified. No screenshots are presented as evidence.
- [x] **Fresh isolated Dev executable:** final Tauri build completed successfully under a distinct output name; version, isolated identity, signature status and hash verified. The previous executable remains unchanged. No executable was launched.

## Cause of the oversized calendar

The previous implementation passed `HeaderCalendar` through an optional `utility` prop into `ProductivityHub`/`TasksView` and rendered it before task navigation inside `.task-browser`. The widget always rendered its entire six-week grid plus an upcoming-reminder section. `.calendar-widget` had no compact inline-size/block-size limit, and its container query changed the body into two columns at 430px. It therefore filled the available right workspace width; at narrower widths the permanently expanded grid and reminder summary stacked vertically. This was a placement and default-state mistake, not a date calculation or reminder persistence defect.

## Exact new layout

The header retains its three-row grid. Branding occupies the left first two rows; Focus remains in the left third row. Log in/account followed by the square Settings gear remains in the right first row. Below it, `.header-extras` uses two fixed `6.25rem` columns with a `.4rem` column gap. Getting Started spans both columns above a streak tile and calendar tile. At a 16px root font, each tile is 100 × 100 CSS pixels and the pair is 206.4px wide. The fire target is `2.25rem` square with a `1.65rem` icon; the gear remains `2rem` square with an 18px SVG. Neither icon stretches.

At desktop widths of at least 960px with Salah visible, the Salah bar occupies the center column and spans the header rows; utilities remain in the right column. Below 960px Salah takes a full row beneath the other header content. Below 600px the utilities also move into their own full row, with Salah below them. The native app's minimum width remains 640px; the extra narrow rule also covers smaller browser previews. Title and Focus have not been moved into a different general area. Existing account forms may still expand their own row as before.

The date tile stays the same size while expanded. Its corner button opens a portaled month dialog capped at `min(22rem, 100%)`, within the existing padded, viewport-bounded WorkspaceOverlay. It does not expand a header grid track or push tasks downward. Selecting a day replaces the month content with that date's note editor in the same bounded overlay area; Close/Escape returns to the month, retaining the chosen day highlight. Closing the month returns focus through the existing overlay handling. Reopening selects today and its month. Only one dialog is mounted at a time.

Gregorian/Hijri display, prayer-location timezone, minute-aligned midnight rollover and the existing week-start preference remain. Hijri remains the calculated Umm al-Qura calendar. No public holidays, country setting, external calendar feed, OS alarm or new integration credentials were added. The existing upcoming summary is a closed-by-default disclosure inside the month panel, with three chronological notes and no categories. Its links open the corresponding day and select that month when returning to the grid. Reminder dots inherit the day text color, including the selected day's theme contrast color.

## Exact files changed in this refinement

- `src/frontend/index.tsx`: own one header calendar; remove calendar use in the normal and Focus workspace bodies.
- `src/frontend/components/ProductivityHub.tsx`: remove the calendar-only utility prop and slot.
- `src/frontend/components/CheckInControl.tsx`: replace the horizontal streak sentence with fire/current/longest tile content; preserve action code.
- `src/frontend/components/CalendarWidget.tsx`: default date tile, on-demand bounded month view, selected date, and editor without reminder types.
- `src/frontend/components/header-utilities.css`: square tile sizing, header grouping, responsive positions, bounded month panel and theme-aware states; replace the full-width calendar body/upcoming rules with compact panel styles.
- `src/frontend/utils/calendar-notes.ts`: category-free note model, validated legacy projection and chronological ordering without type priority.
- `src/frontend/components/DevLayout.tsx`: minimum streak/calendar footprints become 100 × 100; region IDs and exclusions remain.
- `quals/calendar-widget.qual.tsx`: cover compact/expanded states, today selection, untyped CRUD, legacy backups, streak contents, header ownership and responsive CSS bounds.
- `quals/streak-behavior-ui.qual.tsx`: update two presentation expectations; retain all check-in behavioral assertions.
- `docs/mini-calendar-layout-progress.md`: this report.
- `docs/header-utility-progress.md`: link to this newer checkpoint.

No new `if` statements were added to application code. Existing comments, including stale TODO descriptions, were preserved exactly rather than rewritten.

## Validation

- Full JavaScript: **1,977 passed across 115 files**, `npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`, after the final source changes.
- Focused calendar run: **12 passed**. The two old streak sentence assertions were updated for the requested tile content, and the full suite then passed.
- Frontend typecheck: pass.
- Production Vite: **231 modules**, pass. Isolated Dev Vite: **254 modules**, pass.
- Locked Cargo debug and Windows MSVC release checks: pass. Cargo reports the existing nonfatal path-canonicalization warning for `C:\Users\jabib`.
- Rust source unchanged; Rust quals were not rerun for this frontend-only refinement. The preceding checkpoint recorded 28 passing Rust quals.
- Release-version validation: **0.1.10**.
- Emitted production CSS inspected: final header/tile overrides follow the older global, Salah and continuation layout rules in the common stylesheet.
- Final production output restored after the native Dev build: the compact calendar and normal-user Salah preview remain present, reminder type controls and Dev editor/simulation markers remain absent, and Aqsa audio bytes remain unchanged.
- Original comment tokens preserved across all 327 nongenerated frontend/qual files snapshotted at the start; AGENTS.md hash unchanged. Changed-file trailing whitespace and `git diff --check` pass.
- Rendered windowed/maximized/multiple-theme checks unavailable, as explained above; renderer/CSS quals do not establish physical overlap or visual quality.

## Fresh isolated Dev executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-compact-header.exe`

- Product: **J.E.Q.Q.I. Dev**; embedded identifier: **com.jeqqi.desktop.dev**; version: **0.1.10**.
- Size: **22,876,160 bytes**; modified UTC: **2026-10-15T21:02:11.4419240Z**.
- SHA-256: **053283db919d0305a31444bbaa102b91a60591f8bb0bad9d5c906f338e926623**.
- Signature: **NotSigned**. PE signature and embedded Dev identity verified without launching it.
- No installer/updater bundle, app launch or commit.

The first Tauri attempt compiled successfully but could not replace the previous `jeqqi-dev.exe`: Windows returned `Access is denied. (os error 5)`. The cause of that filesystem denial was not established. A temporary ignored config at `src-tauri/target/compact-header.dev.conf.json` differs from `tauri.dev.conf.json` only in `mainBinaryName: jeqqi-dev-compact-header`; all isolated identity/security settings remain identical. The final `cargo tauri build --no-bundle --config src-tauri/target/compact-header.dev.conf.json -- --locked` completed with exit code 0 after the final source changes, with `JEQQI_DEV_WALLET=1` and the existing isolated target directory. The old executable's hash remains `d7dfd9c7ad578013c474c607eeab505b929aacf70cca8210fb6a6d9188eabe80`.
