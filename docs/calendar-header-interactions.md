# Calendar foreground and dashboard utility interactions

November 6, 2026. Continued from the validated Adaptive Schedule checkout. Installed production v0.1.14 and its profile were not modified or restarted. No Computer Use, foreground interaction, real Salah lock, Adhan, Cold Turkey command, authentication, cloud upload, installation, signing, commit or version change was performed.

## Root causes reproduced

A clean layout did not reproduce the reported failures. A synthetic saved freeform override did: the editor promotes both the customized panel and unchanged companion panels into the browser's top layer. That layer paints above normal document z-index values, including a body portal. Raising CSS z-index would not resolve the ownership/order problem.

**Header controls:** the promoted Tasks container includes the otherwise empty right-hand part of the navigation row. Its later top-layer insertion placed this transparent hit area above Getting Started, Log in and Settings. `document.elementFromPoint` returned `.task-browser` at all nine sampled utility points in each of three desktop sizes, despite the correct visible geometry and normal `pointer-events`. Their handlers were not defective.

**Calendar:** the shared `IslamicCalendarSettings` component always declared `.settings-integrations` as its source parent. That parent exists in Settings but not in the dashboard Calendar portal. The editor's strict `sourceIdentity` assertion therefore threw `Invalid local data` from its MutationObserver scan, preventing normal Calendar promotion. This was invalid view metadata, not corrupted user records. At 1920×1000 all nine sampled Calendar-panel points hit dashboard content instead of the Calendar.

A second lifecycle issue appeared after month navigation: the painter preserved an open overlay while removing and re-inserting its background panels. Those panels consequently moved above the preserved overlay again. Stable overlay lifetime and stable background ordering must be handled together.

## Corrections

- The reusable Islamic settings view now accepts its source parent explicitly. Settings supplies the same historical parent selector, preserving its saved element identities; the Calendar instance uses its actual portal ancestry. The strict identity assertion remains in place.
- The painter orders floating header utilities above ordinary dashboard panels and transient interfaces above both. Existing layer/depth ordering still applies within those roles. It does not assign large z-index values. The scope does not force the streak/calendar widgets above ordinary panels, so their numeric layer and forward/backward editor controls remain functional.
- While a normal transient interface is open, the painter promotes only newly opened surfaces and leaves the existing surfaces and background untouched during content updates and scrolling. Its Dev toolbar is raised once when a new interface opens, keeping layout editing reachable without repeatedly reopening popovers.
- A full repaint remains necessary when leaving a transformed editing canvas. The existing applied-transform record identifies that transition. The obsolete `preserveSurfaces` restoration flag and branch were removed, so the complete repaint restores and orders all surfaces consistently. One normal-overlay lifecycle guard replaces that branch; no accounting or authentication conditions were added.
- Viewport overlay roots use `100dvw`/`100dvh`, so an open interface follows window resizing without repeated inline-style writes during scrollbar dragging.
- The Calendar still uses the existing body portal and `WorkspaceOverlay`. Its panel is anchored to the Calendar card's right/bottom edges and clamped inside the viewport, with its existing internal scroll region. Browsers without CSS anchor support retain the existing centered overlay. The header, month navigation and Close button remain outside the scroll body.
- Calendar-only backdrop pointer handling closes the popup when the actual backdrop is pressed. Close and Escape continue using the existing overlay behavior. No shared financial-dialog close policy changed.

The position, font, styling and handlers of Getting Started, Log in and Settings were not changed. The approved second-row alignment remains at 0px centerline spread. There is no new layout schema, migration, profile reset or saved-override rewrite.

## Interaction qualifications

`scripts/qual-dashboard-interactions.mts` uses headless Edge, local synthetic records and an isolated mocked native boundary. External requests are blocked. It uses real `page.mouse` clicks and native scrollbar dragging, not forced clicks or synthetic DOM dispatches.

The window sizes are 1920×1000, 1382×726 and 1000×700 content pixels. Each workflow checks:

1. Nine hit-test points per header control and nine Calendar-panel points, plus intersections with overlapping dashboard regions.
2. Real Getting Started and Log in clicks with captured click targets and their normal tutorial/account interfaces appearing.
3. Real Settings-link clicking, navigation to Settings, and return to the dashboard.
4. Keyboard Tab/Enter, visible focus styling, Escape, Calendar focus return and modal focus containment.
5. Calendar month navigation, day selection, reminder creation and editing without duplicate reminders.
6. Expanded Calendar sections, wheel scrolling, native thumb dragging to within one pixel of the bottom, and keyboard return to the top.
7. No popover close/reopen events during dragging.
8. Close, Escape and outside-backdrop dismissal.
9. Resizing an already open Calendar without viewport clipping.
10. In custom Dev mode, reaching the editor, zooming and finishing an edit while Calendar remains open, then continuing normal Calendar interaction.
11. All workspace navigation tabs and internal Tasks scrolling.
12. Exact timer/productivity bytes, unchanged saved-layout bytes and unchanged main-region rectangles after the workflow.
13. Document dimensions equal the viewport, zero page/main/left scroll offsets, and the eight navigation/utility controls sharing the exact centerline.

The harness explicitly renders native scrollbars using `ignoreDefaultArgs: ['--hide-scrollbars']`. An initial drag attempt with Chromium's default hidden scrollbars was a harness limitation and is not counted as an application failure or a passing drag result.

## Approved UI and behavior preserved

The existing thirteen-case dashboard baseline checks cover Salah-visible/hidden layouts, window sizes, Work/Away/tracking-paused modes, scale and timer-size preferences. They compare the Salah bar, streak/card, Calendar card, Active Task, timer, wallet, ratio, statistics, header and workspace rectangles against the approved baseline, with less than 0.02px tolerance. Only designated task/overlay regions scroll.

The forty-eight freeform checks cover real pointer movement/resizing, grouping, layer ordering, saved checkpoints, restart recovery, Settings/dialog/tutorial editing and a mocked Salah-priority guard. Five existing Settings/Focus workflows also remain covered. Mocked enforcement does not constitute a real Salah lock or Cold Turkey activation.

Adaptive Schedule, timer/accounting, calendar persistence and authentication implementation files were not changed. Reminder changes made by these quals exist only in disposable synthetic browser contexts.

## Files changed in this pass

- `src/frontend/utils/freeform-dom.ts`: top-layer ordering and overlay/editing lifecycle.
- `src/frontend/components/IslamicCalendar.tsx`: explicit optional source-parent metadata.
- `src/frontend/settings.tsx`: passes the existing Settings source parent to that shared view.
- `src/frontend/components/CalendarWidget.tsx`: Calendar-only backdrop dismissal.
- `src/frontend/components/islamic-calendar.css`: card anchor and viewport-bounded popup placement.
- `docs/element-layout-source-inventory.json`: refreshed source locations; still 2,058 sites / 2,041 identifiers.
- `scripts/qual-dashboard-interactions.mts`: reproduction, hit-testing, actual interaction and preservation checks.
- This report.

Other accumulated uncommitted changes remain in place. No existing human-written comments or AGENTS.md rules were rewritten.

## Verification and artifact

The final measured results and isolated executable receipt follow below. Headless browser results are not a claim that the native executable was interactively launched or inspected.

| Check | Final result |
| --- | --- |
| Full JavaScript qualifications | 2,484 passed across 175 files |
| Typecheck | Passed |
| Production frontend build | Passed |
| Browser build | Passed; no deployment |
| Production Dev exclusions | Dashboard, Settings and Adaptive Schedule passed |
| New interaction workflows | Nine passed: three production-mode source, three built Dev default, three built Dev with saved overrides |
| Header hit-testing | 243 / 243 sampled points reached the visible controls |
| Calendar hit-testing | 81 / 81 panel points passed, plus actual dashboard-overlap intersection checks |
| Pointer/keyboard behavior | Tutorial, account panel and Settings opened normally; Tab/Enter, focus styling and Escape checks passed |
| Calendar actions | Month navigation, date selection, reminder editing, wheel/keyboard/thumb scrolling, resize and all three close paths passed |
| Saved layouts/accounting | Exact stored layout and timer/productivity bytes preserved in every new workflow |
| Approved header/layout baseline | Thirteen source and thirteen built cases passed; 0px utility/navigation centerline spread |
| Freeform editor | Forty-eight checks passed, including cross-panel layer ordering and popup editing |
| Existing Settings/Focus | Five built workflows passed |
| Source/artifact integrity | All 367 build-source hashes match; zero mismatches; executable copy hash matches |

Built custom-layout scroll measurements:

| Content viewport | Maximum vertical scroll | Thumb reached | Distance from bottom |
| --- | --- | --- | --- |
| 1920×1000 | 1,776px | 1,775px | 1px |
| 1382×726 | 2,018px | 2,017px | 1px |
| 1000×700 | 2,044px | 2,043px | 1px |

No popover was closed/reopened during those drags. The full body is also keyboard-reachable, and keyboard Home returned its scroll position to zero. All dashboard/document scroll offsets remained zero.

The native Dev build completed with locked/offline Cargo dependencies and isolated identity `com.jeqqi.desktop.dev`. It remains unsigned and unlaunched, with no updater artifacts or installer:

```text
C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\ui-overhaul-artifacts-20261106T110302Z\jeqqi-dev-ui-overhaul-20261106T110302Z.exe
SHA-256: 3AE61A6296305C8FE512CDF68141A335F7ECA5250EC7B68D12AAB3A0457864AB
Bytes: 24455168
```

Receipts `artifact.json` and `source-hashes.json` are beside the executable. Consolidated evidence is in `src-tauri/target/header-calendar-validation-summary.json`; individual DOM stacks, measurements and screenshots are in `src-tauri/target/dashboard-interactions/`.

Comparison with the previous Adaptive Schedule artifact confirms that only the five application source files listed above changed; the other 362 recorded source/configuration/build-helper files match. Installed production still reports v0.1.14 and retains executable SHA-256 `91C40892245D405C58AA224B87E0E729F7D92D6B0A961D151619108FCB1B4661`. Its profile was not opened or written. HEAD remains `ad9f3793181e946e659beeaecd83c65da09dc2d1`.

There was no need to change accounting, authentication, prayer calculations, reminder persistence, Adaptive Schedule, the Settings categories or Focus Mode. Existing non-fatal Vite dynamic-import/chunk-size notices remain; no dependencies changed and no additional live integration qualification was performed.
