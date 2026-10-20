# Header, calendar and Salah settings checkpoint

The newer [compact header tiles checkpoint](./mini-calendar-layout-progress.md) supersedes this report's header/calendar layout and artifact details.

This is the current checkpoint for the uncommitted batch. The previous [Dev-start checkpoint](./salah-dev-startup-fix.md) remains applicable to scheduling and native isolation. This report supersedes its qualification totals and artifact details. Version remains 0.1.10. No commit, installation, app launch, signing, publication, production-profile access, or real Cold Turkey command occurred.

## Main-task checklist

- [x] **Header utility arrangement:** account/Log in followed by the Settings gear in the top row, Getting Started in the second row, and the existing check-in streak/fire in the third row. Focus remains separately accessible on the left, including when the rest of the header is hidden.
- [x] **Compact icon sizing:** explicit square gear/fire dimensions, fixed SVG aspect, centered alignment and nonstretching flex sizing; content-width Getting Started and bounded/wrapping account text.
- [x] **Calendar/date widget:** current Gregorian and calculated Umm al-Qura Hijri dates, navigable month, existing Monday/Sunday preference, Today control and automatic local date/month rollover.
- [x] **Personal/Islamic reminders:** select a day to add, edit or delete local notes; visible day dots and a three-item upcoming summary. Islamic is the default note category and sorts before Personal on the same date.
- [x] **Persistent reminder data:** a separately validated local store, same-window/cross-window synchronization, full-backup inclusion and existing data-wipe inclusion. Malformed backup notes are rejected before any writes.
- [x] **Optional holidays decision:** public/world/national holiday feeds were not added. The widget contains only the user's notes and calculated dates; no holiday toggle, country setting, external calendar feed or API key is needed.
- [x] **Simplified Salah settings:** common controls remain visible; technical coordinates, timezone, recovery timing, advance notices, calculation detail and offsets move into a closed Advanced disclosure.
- [x] **Normal-user Salah block preview:** Test Salah block uses the same panel/reminder/countdown content as an enforced lock, within a closable preview that leaves persistent session/accounting untouched. Test Adhan stays separate. Guarded Dev simulation/reset controls remain Dev-only.
- [x] **Existing enforcement preserved:** the current minimum-plus-acknowledgement lock, random reminder pool, production observed-boundary behavior, persisted-lock restoration and disabled real Dev triggers retain qualification coverage. A real prayer boundary takes over an open preview and removes its Close control.
- [x] **Task, streak, theme and Dev editing preserved:** the utility occupies the right workspace without adding a calendar-height header; existing task navigation/workflow and theme behavior pass the full suite. The calendar is an editable Dev panel, and prayer editor selectors now use stable semantic classes.
- [x] **Automated validation:** 1,972 JavaScript quals across 115 files, 28 Rust quals, typecheck and builds pass. Existing comment bytes and whitespace checks pass.
- [x] **Fresh isolated Dev executable:** built after the final modal correction, unsigned and never launched; exact artifact below.
- [ ] **Rendered pixel/layout verification:** unavailable. The UI inventory contains no apps/browsers, and attempting to create an in-app browser returns “Browser is not available: iab.” React-renderer and CSS checks do not establish actual pixel spacing, clipping, contrast or scrollbars.

## Exact layout approach

The main header keeps its existing responsive Grid. Its utility controls now occupy three rows, with Log in/account and gear in the first row, a two-row Grid for Getting Started/streak below, and Focus in a separate left-side cell. The Salah bar spans the center header rows on desktop and uses a full row below the controls in a narrower window. The Dev editor entry remains an additional small subordinate control in the utility area.

The calendar is passed through a `utility` slot at the top of the existing right-hand task browser, directly beneath the right-side header controls. It is not part of the height of the global header and does not introduce a new sidebar that would reduce both workspace widths. When Focus mode keeps the header visible, the widget appears above the Focus status instead. Hiding the header also hides its calendar utility.

The note editor is portaled to document.body, outside the widget's compact sizing/scroll context, with the existing modal focus/Close behavior and normal-sized editor controls. Portal placement is qualified.

The widget uses an inline-size container query. At 430px of available widget width, the month grid and upcoming list sit side by side; below that they stack. The grid always reserves six calendar weeks so month changes and reminder dots do not shift its height. The existing viewport bounds and constrained-layout scrolling remain in place. Emitted production CSS order was inspected to confirm these header rules follow the earlier layout rules.

## Dates and reminders

The current day follows the configured prayer-location timezone. The minute-aligned clock refresh and focus refresh update Gregorian/Hijri dates at local midnight without waiting a full minute after mounting. Today mode follows a new month automatically; manually browsed months remain selected until Today is chosen.

Hijri dates use the built-in `Intl.DateTimeFormat` `islamic-umalqura` calendar, explicitly checked through `resolvedOptions`. Both the widget and selected-day editor identify the calculation method in a tooltip. The known Gregorian 14 October 2017 / Hijri 24 Muharram 1439 example is qualified against [the documented Intl example](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl). Civil date keys are handled in UTC for month arithmetic, avoiding DST shifts in the grid; today's key is derived in the configured timezone.

Notes live under `jeqqi.calendar.v1` with a versioned list of stable IDs, Gregorian civil date, text and Islamic/Personal category. Multiple notes per day are supported. The same-day order prioritizes Islamic notes; upcoming items are chronological. Markers reserve their own line so a dot does not resize a day cell. Reminders are shown through these markers, the selected-day editor and the upcoming list. No public holidays or external calendar network calls are introduced.

## Salah settings simplification

Visible controls are Show Salah timer, Enable Salah lock, current location/search, calculation method, Madhab/Asr method, minimum pause, a plain lock-duration explanation, audio enable/volume, all five mute buttons, Test Salah block and Test Adhan. The lock-duration explanation reflects the existing rule: at least the configured minimum, then until the user confirms prayer. A separate automatic end time was not introduced.

Advanced contains manual coordinates/timezone, today's detailed timetable, intervention/recovery window, existing advance reminders and notification permission, high-latitude calculation details and manual offsets. These are reorganized controls over the same persisted fields and validation bounds. The two visibility/lock toggles remain independent.

Test Salah block builds an in-memory fixture with captured settings and one approved reminder. `SalahPanel` is shared with the enforced overlay; production Escape handling, full-screen modal ownership and acknowledgement logic stay in the enforced gate. The preview instead uses the existing WorkspaceOverlay focus/Close behavior. It does not save an active lock, send a notification, start audio, change rewards or write accounting. A running production prayer takes precedence by unmounting ordinary Settings/preview content and displaying the enforced overlay.

## Files changed in this request

- New: `src/frontend/utils/calendar-notes.ts`, `src/frontend/components/CalendarWidget.tsx`, `src/frontend/components/header-utilities.css`, `src/frontend/components/SalahPreview.tsx`.
- Header/workspace: `src/frontend/index.tsx`, `src/frontend/components/ProductivityHub.tsx`.
- Salah presentation: `src/frontend/components/PrayerSettings.tsx`, `src/frontend/components/SalahGate.tsx`.
- Persistence: `src/frontend/utils/data-backup.ts`; the existing wipe flow already consumes the backup-key inventory.
- Dev editor: `src/frontend/components/DevLayout.tsx`; add the calendar region, preserve prior region IDs, replace prayer positional selectors with semantic classes, and translate four remaining Dev region labels.
- New quals: `quals/calendar-widget.qual.tsx`, `quals/salah-settings-preview.qual.tsx`.
- Updated quals: `quals/continuation-settings.qual.tsx`, `quals/settings-persistence.qual.tsx`, `quals/personal-ui.qual.tsx`.
- Documentation: this checkpoint and a link from the preceding checkpoint.

No new `if` statements were required. Existing human comments retain their exact bytes, including older TODO wording.

## Validation

- Full JS: **1,972 passed across 115 files**, `npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`.
- Final focused calendar/settings preview recheck: **11 passed** after accessibility/copy refinements; the full suite was rerun after the final modal-placement change.
- Rust: **28 passed**; native source was unchanged by this request.
- Frontend typecheck, production Vite build, Dev Vite build and exact release-version validation: pass.
- Locked Cargo debug check: pass. Final release check/artifact record follows below.
- Comment preservation, AGENTS.md preservation, new text trailing whitespace and `git diff --check`: pass.
- Rendered checks: blocked as described above; no app executable launch occurred.

## Final artifact and build checks

Production Vite contains **231 modules** and Dev Vite contains **254 modules**. Both builds pass. The locked Windows x86_64 MSVC release check passes. Production assets include the normal-user calendar and Salah block preview while excluding Dev startup/reset/simulation/editor modules and their unique controls. The bundled Aqsa audio hash remains unchanged.

Fresh executable:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev.exe`

| Property | Value |
| --- | --- |
| Product | J.E.Q.Q.I. Dev |
| Version | 0.1.10 |
| Size | 22,876,160 bytes |
| Modified UTC | 2026-10-15T20:03:44.8260588Z |
| SHA-256 | `d7dfd9c7ad578013c474c607eeab505b929aacf70cca8210fb6a6d9188eabe80` |
| Authenticode | NotSigned |

Built with the Dev flag, explicit Dev config, isolated target directory and `--locked --no-bundle`. The frontend dist was then rebuilt with the Dev flag cleared for production exclusion checks; the executable retains its embedded Dev assets. It was not launched, and no installer/updater package was produced.
