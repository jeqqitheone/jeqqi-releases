# Windows Salah notifications, task reordering and English-only development

Completed implementation and the recorded qualifications in the existing uncommitted batch on October 29, 2026. Production v0.1.12 and owner data were not modified. No commit, version bump, production signing/installation, publishing, push or tag was performed.

## Task ordering

The previous automatic-sort gate applied HTML disabled attributes to handles and arrows and withheld row drop handlers. Removing that gate made valid moves available. A shared transition captures the visible order, archives the previous manual order, selects Manual, then applies and persists the move. Explicit automatic sorting remains available. Saved-order recovery is in the Sort disclosure.

Native Windows tracing then found a second problem: an HTML5 drag started and ended without delivering dragover/drop events. Normal handle dragging now uses captured pointer events and the existing shared order transaction, independent of the Windows OLE loop. It has a six-CSS-pixel movement threshold, same-group targets, a named preview/insertion marker, and cancellation on Escape, lost capture, pointer cancellation or unmount. Existing HTML5 parsing remains compatible; ordinary pointer drags do not enter that loop. Arrows and Alt+Arrow keyboard ordering remain available. First/last group boundaries have explicit reasons.

Actual Windows results: Due soonest → Effort high displayed Alpha, Bravo, Charlie; dragging Charlie above Alpha produced Charlie, Alpha, Bravo and selected Manual while preserving the previous archive. Move down produced Alpha, Charlie, Bravo; a lower-half Manual drop produced Charlie, Bravo, Alpha. Today filtering and Dashboard → Tasks navigation retained that order. A subsequent normal process restart preserved all three task IDs, both archived orders, every task field except manualOrder, and all unrelated store/timer/Salah records exactly. Native keyboard and Up-arrow checks also passed earlier in this batch. Dashboard outer scrolling was absent at the measured 1382×726 CSS viewport.

Browser/component quals cover every due-period filter, cross-group rejection, hidden-task ordering, subtasks, reload, resize, archive restore, full backup/restore and supported cloud snapshots. The Dev editor remains separate; its 25 rendered checks and production exclusion checks pass.

## Windows notifications

A separate current-user installed test package uses product J.E.Q.Q.I. Toast Dev, AUMID com.jeqqi.desktop.dev and isolated workspace profiles. It does not impersonate production. The NSIS test installation exited 0; its shortcut/identity and executable were verified. Every subsequent test-binary update retained a byte-verified rollback and rechecked production executable/shortcut hashes. Tauri's exact three-byte UNK-to-NSS bundle-marker change is the only accepted payload transformation.

The prior standalone executable lacked the proper isolated installation arrangement. That alone does not conclusively explain the original invisible banner: five own-Dev history entries already existed. Current native calls return successfully and genuine prayer notifications are confirmed in Windows Notification Center. Windows reported enabled app permissions, global ToastEnabled=1 and shell eligibility 2 (busy) at delivery. The absent banner's precise OS presentation policy remains unconfirmed; no Windows setting, policy, registry permission or Do Not Disturb preference was changed.

Settings now records SDK permission, automatic-notification state, native invocation/acceptance/error, AUMID, executable, Windows eligibility and matching own-app history. Acceptance is never labelled visible display. Diagnostics remain device-local, bounded and excluded from portable backups. Native investigation caught and corrected the history probe: the locked notify-rust Windows backend puts the body in XML text id 3, after the subtitle in id 2. An exact-title/body Windows Rust qual covers that contract.

Actual native scenarios:

- Manual Dhuhr test with lock off and audio enabled: accepted; own-app history count 5 → 6.
- Scheduled Asr at 3:02 PM local time in a minimized disposable profile, lock off, toast/audio on: exactly one actual WebView media play resolved at volume 35%, exactly one matching Windows history entry, count 6 → 7. Synthetic Work start/session remained unchanged, no overlay or native lock appeared, and no Salah history was created. The app remained minimized.
- Final diagnostic build's Test without audio: one matching native notification, count 7 → 8; zero media play calls and exact task/timer/Salah preservation.
- Reload/restart did not replay the occurrence or add history entries. Independent audio, notification, header, lock and mute logic also passed 16 browser configurations and eight real browser media measurements.

A visible Windows banner and physical speaker audibility were **not** verified. Native media resolution and exact Notification Center matches are verified. A complete physical sleep/wake, every-theme, lock-on and dual-monitor matrix was not performed; do not read the automated/browser coverage as native hardware passes. The existing verified Qur'an excerpts, references and bundled Adhan source remain unchanged.

## Permanent English requirement

The requested mandatory language section is appended to root AGENTS.md and supersedes its old Latin-first instruction. The entire original AGENTS.md byte prefix is preserved. Both the full JavaScript qual command and production build run the language gate. The checker covers source strings, JSX, comments, Rust, PowerShell (including here-strings), scripts and documentation; it reports file/line failures and changed-file coverage. Known-signature detection is paired with contextual review, rather than a dictionary of Latin-derived English words.

40 corrected locations are listed with exact original/English text in [language-corrections.json](language-corrections.json). Arabic, Qur'an material, identifiers, paths and schemas are retained. Fifteen intentional historical quotations/negative examples are pinned by file and text hash. This lightweight checker is not a general foreign-language classifier. The latest scan is recorded in [toast-task-order-validation.json](toast-task-order-validation.json).

## Validation and artifacts

- JavaScript: 2286/2286, 153 files; Rust: 64/64; service: 7/7; Firestore emulator: 12/12.
- Rendered: Dev dashboard 20, production dashboard 19, conditional editor 25, Salah themes 17, prayer/media 16, production exclusions 2; 99 checks.
- Frontend typecheck, Vite production build, locked Cargo and Windows release checks passed.
- npm application/cloud audits: zero vulnerabilities; Cargo: zero vulnerabilities with six existing informational warnings (four unmaintained, one unsound, one yanked), recorded individually in the JSON report.

Fresh standalone Dev executable (not automatically launched):

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-toast-order-20261029T191749Z.exe`

SHA-256: `22A1E2BBD06B5FB1AEFA9DF538D8EDA2E211F63A94F7A5A90309EB99F1655A4C`

Separate unsigned installed-Dev test package:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\toast-english-20261029-095759\jeqqi-toast-dev-0.1.12-20261029T191749Z-setup.exe`

SHA-256: `F2083E047D926C3111283A2B8E8D1310B0A8AD42F9A1C1669A457F3AA22251E9`

Toast verification should use the separately registered Dev installation; a portable executable does not establish Windows notification registration. The final test installation payload SHA-256 is `1AA449E6D5A01A2DE7DC9B4E7C3D36ED14BD7A0CC54D850776187DA617925977`. Installed production binary/shortcut hashes, production/Dev configuration files, version, updater/signing identity and the 60-reminder source were verified unchanged.

The changed-file list is [toast-task-order-changed-files.json](toast-task-order-changed-files.json); full measurements/limits are in [toast-task-order-validation.json](toast-task-order-validation.json). Raw evidence and byte-verified rollback binaries are retained under `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\toast-english-20261029-095759`; the synthetic profile/evidence are recorded in the JSON. A qualification-only null/absence cleanup mistake was corrected narrowly in that synthetic profile and strict preservation then passed. No owner profile was restored or reset.

Remaining limits are OS banner presentation, physical audio capture and the unperformed native hardware matrix. No release approval or production installation is requested.
