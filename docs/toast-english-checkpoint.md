# Toast and English-only work checkpoint — 2026-10-29

Computer Use was stopped by the physical Escape key immediately after launching the separately installed Toast Dev application. Do not call more Computer Use tools in that interrupted turn. Resume from this uncommitted state when the owner continues; no application failure has been established by that interruption.

## Completed work

- Preserved the accumulated integration/calendar/prayer changes; no commit, version bump, production signing, production installation, publishing, push or tag.
- Appended the owner-authorized mandatory English section to root AGENTS.md, explicitly superseding its old Latin-first rule while retaining the original instructions. Restored the original instruction prefix's CRLF line endings after the title edit.
- Translated 37 active prose/control/diagnostic occurrences in 11 files. Exact before/after evidence is in `docs/language-corrections.json`. Also translated the historical field label in `docs/continuation-progress.md`; add that location to the final correction manifest.
- Added `scripts/language-quality.ts`, `scripts/qual-language.mts` and ten focused language qualifications. The full source/prose audit includes comments and scripts, and reports changed-file coverage. It is a known-pattern check plus contextual review, not a general language classifier.
- Last whole-repository language scan: 689 files, zero violations, 15 precisely hash-pinned intentional historical quotations/negative examples. It must be rerun after the newest helper/documentation changes. Original Arabic, Quran text, identifiers, schemas and recorded original quotations are retained.
- Integrated the language gate into both `npm run quals` and `npm run build`. One old build-command expectation in `quals/profile-isolation.qual.ts` was subsequently updated; its focused rerun passed. The full JavaScript suite still needs a final rerun.
- Added per-attempt notification diagnostics: SDK permission, automatic setting, native invocation/acceptance/error, AUMID, executable, native blocking/suppression state and an asynchronous matching Notification Center history probe. No acceptance result is called a visible banner. Device-local diagnostics contain no productivity records or credentials and remain excluded from portable backups.
- Extended the existing native read-only status command to inspect history only for its own configured identity. Added the diagnostic Settings disclosure; existing independent settings, audio, Quran selection and scheduler remain in place.
- Focused notification/language/native quals passed: 68. Rust: 63 passed. Frontend typecheck passed. The first full JS rerun had incomplete-window-mock failures, resolved by following the existing optional event-hook convention. The next run had 2,261 passed and one stale build-script expectation; that expectation's focused rerun passed. Do not claim the final full suite passed yet.
- Built an unsigned NSIS test package using `com.jeqqi.desktop.dev`, product name `J.E.Q.Q.I. Toast Dev`, binary `jeqqi-toast-dev`, current-user scope and a fixed fresh workspace data root. Existing Dev defaults and production are not used by the test package.
- Installed that isolated package. NSIS itself returned 0. The wrapper's initial post-install byte check stopped because Tauri changes the canonical bundle marker from UNK to NSS when embedding NSIS. Exact comparison proved precisely those three bytes differ; every other byte matches. The helper comparator now accepts only that specific marker transformation. No reinstall was performed to satisfy the comparison.
- The new Start-menu shortcut contains AUMID `com.jeqqi.desktop.dev`; Windows Start Apps now returns that Dev identity. Current-user uninstall registration reports Toast Dev v0.1.12. Production executable and shortcut hashes were verified unchanged after installation.

## Native state at interruption

- Existing owner production process: PID 14480, untouched.
- Existing owner standalone Dev: PID 6596, `jeqqi-dev-prayer-alerts-20261029-085441.exe`; do not alter its saved data.
- New installed Dev: `C:\Users\jabib\AppData\Local\J.E.Q.Q.I. Toast Dev\jeqqi-toast-dev.exe`, PID 7904 at launch.
- Disposable native session receipt: `src-tauri/target/current-toast-native.json`.
- Session label: `toast-native-1793284455120`.
- Data root: `src-tauri/target/qualification-profiles/toast-native-1793284455120`.
- Native observer exec session: 94161. Temporary loopback WebView diagnostic port: 62568. Its CLI observer remains running until the disposable app exits. Close the disposable app normally and verify port shutdown when native work finishes; do not terminate production or the owner's existing Dev.
- Read-only startup verification passed: Dev=true, real Cold Turkey=false, no active native lock, no tasks. Native status: enabled, shell eligibility 5, correct Dev AUMID and installed executable, historyCount=5, no history error.
- No native Test Salah Notification click has been performed in the installed app by the agent yet. No Work session was started in this new profile.
- The five pre-existing own-Dev history entries mean the missing-banner root cause is still **not conclusively determined**. Missing standalone registration was observed, but distinguish prior accepted/history-only notifications from rejected or suppressed delivery. Do not call the banner issue fixed until actual native observations establish it.
- The final Computer Use call returned: stopped by physical Escape. Do not infer an application crash.

## Important paths

- Current phase evidence/logs: `src-tauri/target/toast-english-20261029-095759`; pointer `src-tauri/target/current-toast-english.txt`.
- Before-source copies: evidence directory `before/`; SHA manifest `before-hashes.json`. Original uncommitted work is preserved there.
- Package receipt: `src-tauri/target/current-toast-package.json`.
- Package preparation/installation proof: `src-tauri/target/toast-installed-1793283629613/{preparation,installation,post-install-verification}.json`.
- Installed executable SHA-256: `38BEDD55292D649002851C48873CAA4CB3DFEF2CD60C69FAEC17A2F48F2C94BE`.
- Canonical executable SHA-256: `258CD1CC76FDD6D2622823DEB9B199E98CAC0D693AF35C34015A905FF95ADAD1`.
- Installer: `src-tauri/target/isolated-dev/release/bundle/nsis/J.E.Q.Q.I. Toast Dev_0.1.12_x64-setup.exe`.
- Canonical payload: `src-tauri/target/isolated-dev/release/jeqqi-toast-dev.exe`.
- Helpers: `scripts/prepare-toast-dev.mts`, `scripts/install-toast-dev.ps1`, `scripts/start-toast-native.mts`.

## Remaining main-task checklist

- [ ] Observe actual installed Dev toast and Notification Center behavior through the approved computer-use tools. Refresh the window selection; never reuse old UI indexes or coordinates.
- [ ] Native foreground, minimized/background, audio on/off and per-prayer mute cases, with repeat/duplicate checks and preserved accounting. Use only disposable fixtures; no real Work/accounting changes.
- [ ] Verify the lock-enabled case without falsely claiming the normal Dev build schedules genuine mandatory locks: Dev intentionally uses DevSalahGate. Existing qualified synthetic native lock controls can be used only inside the disposable profile, and any limits must be reported.
- [ ] Read Windows banner/Do Not Disturb/Focus settings if needed; never silently change them. Skill prohibits Windows-key shortcuts and security/privacy changes.
- [ ] Resolve the exact missing-banner cause based on observations, not only API acceptance or installation status.
- [ ] Rerun full JS, Rust/locked release checks, service/Firestore, rendered/media/background/data-preservation, production exclusion and dependency audits. Refresh element inventory/counts if JSX changes again; currently 1,930 source sites / 1,913 identifiers.
- [ ] Rerun language audit and contextual review; review historical quotation allowances rather than deleting original evidence. Check the full repository for additional confirmed prose outside the known signatures.
- [ ] Build/copy a final uniquely named standalone Dev executable and archive the test package in its timestamped receipt directory, with hashes.
- [ ] Update consolidated reports, correction manifest and changed-file list; verify production executable/shortcut/configuration boundaries again.
- [ ] Close only the disposable native app normally and confirm observer/loopback shutdown when permitted.

Read the current computer-use skill/guidance before resuming Windows interaction. Node REPL already holds old `devWindow/devState` bindings for the owner's earlier portable Dev; select the newly installed Toast Dev separately. When forwarding deferred node tool output, forward image blocks with `image(...)`; never stringify the full result, which contains screenshot base64.

## Final resumed checkpoint — October 29, 2026

This section supersedes the pending-status checklist and process/port details above. Read `docs/toast-task-order-report.md`, `docs/toast-task-order-validation.json` and `docs/toast-task-order-changed-files.json` for the completed uncommitted batch.

- [x] Repair automatic-sort handle/arrow restrictions and archive previous manual orders.
- [x] Repair actual Windows task dragging with captured pointers; verify before/after insertion, arrows, keyboard ordering, Today filtering, navigation and exact process-restart persistence.
- [x] Verify genuine native Windows Notification Center delivery, independent Adhan scheduling with lock off, uninterrupted synthetic Work while minimized, and silent notification testing.
- [x] Add English notification diagnostics and correct the exact backend XML body-slot lookup.
- [x] Install the mandatory English-only repository rule, record 40 corrections and integrate the language gate.
- [x] Complete 2,286 JavaScript, 64 Rust, 7 service, 12 Firestore and 99 rendered checks; typecheck, build, locked release and audit results are in the report.
- [x] Produce the fresh uniquely named Dev executable and separate test installer, with hashes and rollback binaries.
- [x] Close the disposable test app normally, confirm exit 0 and the diagnostic loopback port is closed. The unique standalone artifact was not automatically launched.
- [ ] Confirm a visible Windows toast banner and physical speaker audibility. Notification Center and native media resolution passed; Windows reported busy during delivery.
- [ ] Perform a complete native lock-on/theme, physical sleep/wake and dual-monitor hardware matrix. Automated/browser logic coverage is not a hardware pass.

The final native profile is synthetic-only. The current session receipt is historical after shutdown; do not reuse its window IDs or port. Production v0.1.12, its configuration and owner data were not modified. No commit, version bump, production signing/installation or publication occurred. Do not rerun old fixture preparation against the populated synthetic profile.

Final standalone artifact: `src-tauri/target/isolated-dev/release/jeqqi-dev-toast-order-20261029T191749Z.exe`. Use the separately registered Toast Dev installation for Windows notification qualification. Final artifacts and all evidence paths are recorded in the report.