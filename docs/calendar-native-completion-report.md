# Islamic Calendar native verification — 22 October 2026

Continued the existing uncommitted calendar batch. Installed production v0.1.12 and its profile were not modified. No commit, version change, signing, installation, publication, push or tag was performed.

- [x] Resume actual Windows verification in a disposable isolated Dev profile.
- [x] Verify mouse wheel, scrollbar track, full-range thumb dragging and month navigation.
- [x] Reach the very top and bottom with collapsed and expanded calendar content.
- [x] Verify six upcoming Islamic event cards, calendar settings, 12 synthetic reminders and reminder editing/saving.
- [x] Verify windowed and maximized rendering, full-cell colors and period boundaries.
- [x] Verify no outer document scrollbar is introduced.
- [x] Preserve the freeform editor, conditional layouts and production Dev exclusions.
- [x] Complete JavaScript, Rust, service, Firestore, typecheck, build and dependency validations.
- [x] Build and natively inspect a fresh uniquely named Dev executable.

## Delivered executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-calendar-20261022-scroll-verified.exe`

SHA-256: `8288C565EC29DD59CC105C13DB494831A81EB940009E427C403674E39341DF4E`

Version remains 0.1.12; isolated identity is `com.jeqqi.desktop.dev`. The Tauri build exited 0. `--no-bundle` was intentional: this is an unsigned Dev executable, not a production installer. The executable embeds the final frontend, including the native-discovered repaint correction. Older intermediate executables are not the delivered artifact.

## Native Windows results

Input was performed through Windows Computer Use against the executable's real WebView2 window. Read-only CDP observations measured its actual DOM; they did not substitute browser input for native input. The final disposable profile is `src-tauri/target/qualification-profiles/calendar-native-1792671137092`. No Work session or real Cold Turkey action was started. The final disposable application was closed normally after verification.

| Native state | Physical window | CSS viewport | Body client/scroll height | Observed scrollTop | Integer range |
|---|---|---|---|---|---|
| Collapsed, top | 1002 × 793 | 720 × 547 | 402 / 1104 | 0 | 702 |
| Collapsed, wheel | 1002 × 793 | 720 × 547 | 402 / 1104 | 374.82 | 702 |
| Collapsed, full drag | 1002 × 793 | 720 × 547 | 402 / 1104 | 702.16 | 702 |
| Expanded, top | 1002 × 793 | 720 × 547 | 402 / 3460 | 0 | 3058 |
| Expanded, full drag | 1002 × 793 | 720 × 547 | 402 / 3460 | 3058.27 | 3058 |
| Maximized expanded, top | 1920 × 1032 | 1382 × 726 | 581 / 3460 | 0 | 2879 |
| Maximized expanded, full drag | 1920 × 1032 | 1382 × 726 | 581 / 3460 | 2879.14 | 2879 |

Fractional scrollTop can slightly exceed the range computed from integer clientHeight/scrollHeight. Each endpoint is within one CSS pixel of the bottom. The final reminder, dated October 30, was fully visible. The heading and month navigation remained fixed while the body scrolled. Full-range drag observations recorded zero promoted popup/toolbar toggle events. Some initial partial-range injected drag attempts did not move the thumb; their cause was not established. They were not counted as successful interactions. Refreshed observations and complete endpoint traversals were required for the results above.

Native Next moved October → November → December → January → February. Previous returned to January; Today restored October. Both Gregorian and Hijri headings updated. A synthetic existing reminder was selected, edited by native keyboard input and saved; its updated text appeared in the saved reminder list, with the 12-note count retained.

Purple Night was inspected natively. October 24–26 White Days have full-cell fasting fills. December 10 (1 Rajab) and January 8 (30 Rajab) have boundary fills; intervening ordinary Rajab dates retain their normal background, apart from individually marked events such as White Days. February 2027 shows the projected Ramadan start, last-ten boundary, individual informational dates, Ramadan end and Eid distinctly. Dates remain projections under the selected calendar method, not assertions of observed moon sighting. The browser matrix checks all 14 theme choices and text contrast of at least 4.5:1.

All measured final native states had `document.documentElement.scrollHeight <= innerHeight + 1`. The maximized dashboard fits without an outer scrollbar. At the smaller window's effective 720px CSS width, the existing responsive internal workspace scrollbar remains; this calendar change does not remove that separate narrow-window behavior. The Dev toolbar remains draggable and accessible. It was moved away from calendar controls during native inspection; the editor's original ability to edit real dialogs and tutorial elements is preserved.

## Corrections

The editor's repaint restored promoted surfaces by hiding and reopening them during scroll. The stronger browser reproduction reached only 377/1647px (22.89%) before correction, with repeated close/open events. Retaining connected popup surfaces during repaint reached 1646/1647px (99.94%) with zero popup reopen events. Native verification then exposed the same lifecycle problem in the compact Dev toolbar. The final implementation retains that toolbar while a popup is open and raises it when a popup first opens; active editing retains the existing stacking behavior. Explicit cleanup still restores the original DOM styles and popover attributes.

There is one added runtime `if` in `CanvasPainter.restore`: it skips restoring an existing connected surface during an ordinary repaint. Toolbar raising uses the existing editing state, popup presence and first-open state; no new preference or persisted layout schema is introduced. Fixture tooling separately refuses to seed a profile containing tasks.

Native rendering also exposed global interactive-theme CSS overriding the semantic cell fill. The calendar selector now has sufficient specificity, and the rendered qual compares actual computed backgrounds with the intended fill tokens. Calendar popup sizing is consolidated in `islamic-calendar.css`; duplicate old popup rules were removed from `header-utilities.css`. The old 22rem rule was not the reproduced drag failure: inspection showed the competing larger rule already won in that build.

The model keeps all period detail records while coloring generic sacred-month/Ramadan periods only at their boundaries. Individual White Days, Eid and other significant markers remain. Selected Shawwal fasting dates retain their individual role. Selected/today styling preserves semantic fills, personal reminder dots stay separate, and the legend is compact. Existing date conversion, notes and integrations remain in place.

## Validation

| Validation | Final result |
|---|---|
| JavaScript | 2169 passed across 142 files |
| Rust | 50 passed; 0 failed; 0 ignored |
| Service | 7 passed |
| Firestore emulator rules | 3 passed; rejection cases intentionally emit permission-denied logs |
| Frontend / service TypeScript | Passed |
| Rust debug / release checks | Passed, locked and offline |
| Production frontend build | Passed |
| Release identity/version validation | Passed, 0.1.12 unchanged |
| Built freeform editor | 48 passed |
| Built conditional layouts | 25 passed |
| Built layout startup recovery | 10 passed |
| Production exclusion | 2 routes passed: main and Settings |
| Calendar rendered matrix | 42 Dev + 56 production combinations passed |
| Root / service npm audit | 0 vulnerabilities in each |
| Cargo audit | 0 vulnerabilities; six existing informational warnings |
| Diff whitespace check | Passed |
| Additional global wording audit | Failed on two pre-existing Latin Salah error messages; no calendar finding |

The Rust credential-vault qual first failed in the restricted shell; the full 50-qual rerun with access to its temporary synthetic Windows credential record passed. Earlier concurrent runs hit timeouts and were not counted as passing; the final complete reruns passed. The header theme qual now checks the latest write for that specific header token rather than assuming it is the final write among every theme token. The restoration stylesheet fingerprint was updated only after reviewing the intentional removal of duplicate calendar popup rules. Existing human-written comments were preserved.

Cargo's informational warnings concern unmaintained `proc-macro-error`, `zbus_names`, `zvariant` and `zvariant_derive`, a `glib` unsoundness advisory in the non-Windows dependency graph, and yanked `yoke-derive`. The wording findings are `SalahCompanion.tsx:28` and `SalahGate.tsx:47`. These unrelated files/dependencies were not changed for this calendar pass. Physical touchpad/hardware scrolling was not separately exercised; the native verification used injected Windows mouse input.

## Preservation and evidence

HEAD remains `6d2eb0a8e79b96336213a5f840110cc1f55bbded`; all accumulated changes remain uncommitted. The installed production executable still hashes to `3D2C19A585ED779162D915AAB597C45A61CC3823701B7595B4B1B99F8BDFDFAA`. Its profile was not opened or modified by this work. No live integration configuration was invented or connected.

Final machine-readable results and changed-file hashes are in `calendar-native-completion-validation.json` and `calendar-native-completion-changed-files.json`. The changed-file comparison uses the preceding calendar-refinement snapshot over the earlier integration snapshot, excludes the manifests' intentionally omitted self-hashes, and preserves those older reports as historical evidence. Native measurements live under `src-tauri/target/calendar-native/calendar-native-1792671137092`; final logs use the `calendar-final-` and `calendar-verified-` prefixes. Build evidence is `src-tauri/target/calendar-scroll-verified-build.log`.
