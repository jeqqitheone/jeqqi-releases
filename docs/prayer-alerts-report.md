# Independent Adhan and Salah notifications

Implemented on the existing uncommitted batch. Application version remains **0.1.12**. HEAD remains `6d2eb0a8e79b96336213a5f840110cc1f55bbded`. Nothing was committed, signed, installed, published, pushed or tagged. Installed production and its profile were not opened, changed, backed up, restored or restarted by this work. No real productivity records were uploaded.

## Main-task checklist

- [x] Separate calculations, header display, Windows notifications, Adhan and mandatory enforcement.
- [x] Independent persisted settings, existing volume and all five prayer mute preferences.
- [x] Verified randomized Quran excerpts, stable for each prayer occurrence.
- [x] Durable device-local duplicate prevention and one automatic audio owner per occurrence.
- [x] Native clock events for background scheduling, alongside browser timers.
- [x] Preserve Work/accounting in informational mode and the existing enforcement contract.
- [x] Production-safe manual notification test with prayer selection and optional audio.
- [x] Read Windows notification blocking and report suppression hints without changing OS preferences.
- [x] Automated qualifications, production exclusions, data-preservation fixtures and dependency audits.
- [x] Fresh isolated Dev executable; copied and SHA-256 verified, **not launched**.
- [ ] Native end-to-end toast display, audible speaker output, physical monitor/minimization and actual sleep/wake verification. No suitable Dev app was running, and launching was explicitly prohibited.
- [ ] Human review/translation of new Latin help and status copy, as required by AGENTS.md. Exact specification-provided English labels are used, with TODO comments.

## Behavior and implementation

`PrayerAlertProvider` owns announcement scheduling and audio independently of `ScheduledSalahGate`. Only the latter enters mandatory enforcement or writes frozen accounting. Informational delivery never invokes native lock creation, requests window attention, blocks input, pauses Work, starts Break/Away or changes wallet/Focus history.

Settings → Prayer / Salah exposes **Prayer-time notifications**, **Play Adhan**, **Enforce Salah pause**, and **Show Salah times in header** separately. Mutes suppress audio only. Existing volume, location, timezone, method, madhhab, high-latitude rule, adjustments and advanced reminders remain in use. Missing legacy notification preferences inherit the previous enforcement preference on read, without rewriting the original record; explicit choices remain independent. Existing Adhan/header defaults are retained.

The new optional `alertsConfiguredAt` cutoff changes for calculation parameters, while the existing `configuredAt` retains enforcement behavior. Changing the header, lock, volume or other unrelated controls cannot invalidate an unrelated pending announcement. Malformed settings/ledger values fail validation and retain their original bytes; no silent input repair was introduced.

Five existing approved Quran excerpts are reused: 20:14, 4:103, 2:238, 20:132 and 2:153. Their wording was checked against fetched **Sahih International** text, allowing sentence-initial capitalization and existing excerpt punctuation. Every toast identifies the text as an **excerpt**, puts the reference/translation attribution on a separate line and adds no outer quotation marks. Custom reminders are excluded. Bodies are bounded to 280 UTF-16 code units by qualification/assertion, without truncating scripture. The 60-message Salah collection remains byte-identical.

Selection happens under a Web Lock and is persisted once per dated prayer in `jeqqi.prayer-alerts.v1`, including reuse between advance/current notifications. Separate notification/audio attempt IDs are durably claimed before side effects. This is **at-most-once attempt delivery**: a crash after claiming and before dispatch can omit an announcement; replaying after a crash is deliberately avoided. The ledger belongs to this device/profile and is excluded from portable productivity backups.

One provider owns automatic audio in the main frontend. Companion overlays do not start another automatic player. Rerenders and duplicate clock events do not restart audio. Playback respects mute/global audio changes and live volume. The toast does not receive the Adhan WAV as its notification sound; Windows' own notification sound remains an OS setting.

The existing Rust lifecycle thread emits a one-second `jeqqi-prayer-clock` event targeted only at `main`, independently of active enforcement. Both announcement and mandatory-lock polls listen to it. No extra application instance, service, autostart entry or system task is created. Browser timers remain available for the web/qualification environment. The app must remain running; closing its process ends scheduling.

Calculations cover adjacent civil dates and use the existing prayer calculation model. Observation begins at startup, preventing old-prayer replay. A 60-second freshness bound skips stale announcements after a long sleep/stall; clock rollback is protected by persistent IDs. Configured DST/midnight cases are qualified. Physical Windows sleep/wake and minimized WebView delivery remain unverified.

**Test Salah Notification** sends an explicitly requested toast even when automatic notifications are OFF. It respects global Adhan/mute/volume preferences and **Test without audio**. It shares the provider's player, creates no genuine occurrence/claim/history, and does not change accounting or portable backup records. Existing audio previews and Dev lock simulations remain separate. New test controls retain Dev element-editing identities, stripped in production.

## Windows notification status and limits

The installed Tauri notification plugin's desktop permission API always reports Granted. Its notification dispatch is asynchronous; successful IPC does not prove a visible toast. The new main-window-only `prayer_notification_status` command therefore queries Windows **ToastNotifier.Setting** for app/user/policy/manifest blocks and **SHQueryUserNotificationState** for suppression hints. Blocked toasts report a failure while Adhan continues. Quiet-time/fullscreen/user-absence hints are reported without claiming visible delivery or changing Windows settings.

The existing locked `windows 0.62.2` dependency is now referenced directly with its notifications API feature; no dependency version was changed for this addition. Only the specific read-only command permission was added to the existing main-window capability; identities, updater/signing configuration and unrelated permissions remain intact.

These APIs cannot guarantee Focus Assist/Do Not Disturb banner behavior or distinguish every Windows suppression policy. The plugin also discards some asynchronous display failures internally. The UI and this report therefore distinguish submission from display. Portable Dev executables may lack a registered Windows notification identity; no registration or installation was attempted to bypass that limitation.

Primary API references: [Tauri notification support/permissions](https://v2.tauri.app/plugin/notification/), [ToastNotifier.Setting](https://learn.microsoft.com/en-us/uwp/api/windows.ui.notifications.toastnotifier.setting), [SHQueryUserNotificationState](https://learn.microsoft.com/en-us/windows/win32/api/shellapi/nf-shellapi-shqueryusernotificationstate).

## Validation results

| Qualification | Result |
|---|---|
| JavaScript | **2,250 passed**, 149 files, zero failures |
| Rust | **63 passed**, including an actual read-only Windows shell eligibility query |
| Service | **7 passed** |
| Firestore emulator | **12 passed**, demo project/localhost only |
| Frontend typecheck | Passed |
| Production Vite build | Passed |
| Locked Windows release Cargo check | Passed |
| Isolated Dev build | Passed |
| Rendered independent-control matrix | **16 passed**, real browser media engine / mocked native IPC |
| Bundled WAV browser playback | **8 audio-enabled cases**, duration 27.550476 seconds, expected volume and no loop |
| Salah presentation/themes | **17 passed**, main and two companion rendering fixtures |
| Built Dev conditional/editor regression | **25 passed** in matching Chromium, including persistence/restart and lock shortcut protection |
| Production exclusion | **2 passed**, main and Settings |
| Production dashboard geometry | **19 passed**, 12 viewport/header measurements; no outer-dashboard regression |
| npm application + service audits | **0 vulnerabilities** in both |
| Cargo audit | **0 vulnerability findings**, six existing informational warnings |
| Diff whitespace check | Passed |
| Actual native toast/audible audio | **Not performed** |

Focused coverage includes lock/audio/toast/header independence; each prayer's mute; Work, Break, Away and Off Duty; repeated boundaries; two providers; remount/reload; clock rollback; stale sleep gaps; DST/midnight; permission denial; each Windows blocking category; quiet-time hints; failed audio/toast dispatch; canceled pending delivery; ledger validation; and unchanged complete synthetic backup records. These do not establish native minimized, physical dual-monitor or real sleep/wake delivery.

Installed Edge intermittently closed during the extra persistent-profile Dev regression harness. Those incomplete runs are retained in the logs and are not counted as passes. The suite subsequently completed in Playwright's matching Chromium, downloaded only into the workspace's qualification-browser directory. No application behavior was patched based on those interrupted runs.

Existing Rust warnings: proc-macro-error 1.0.4; zbus_names 4.3.4; zvariant/zvariant_derive 5.15.0 (unmaintained); glib 0.18.5 (informational unsoundness advisory); yoke-derive 0.8.3 (yanked). Exact advisory IDs are in the validation JSON. No new package versions were selected.

## Build and changed files

Executable: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-prayer-alerts-20261029-085441.exe`

SHA-256: `AA284B985B378CC33D52CDA90ED09481AA6F5EB886F5E9490A089F0351EC9EED`

Version: **0.1.12**. Identity: **com.jeqqi.desktop.dev**. **Not launched.** No installer or updater artifact was produced.

The exact phase file list/hashes are in [prayer-alerts-changed-files.json](prayer-alerts-changed-files.json). It groups the new alert scheduler/provider/test UI, prayer settings/enforcement integration, read-only native Windows status command and permission, qualifications, rendered harnesses, element inventory and reports. The earlier integration/calendar work remains uncommitted and preserved.

Structured results: [prayer-alerts-validation.json](prayer-alerts-validation.json). Quran evidence: [prayer-alerts-quran-evidence.json](prayer-alerts-quran-evidence.json). Raw logs and copied rendered receipts: `src-tauri/target/prayer-alerts-20261028-193610`.

The production implementation adds only native availability/cancellation guards and the audio cancellation guard; duplicate/freshness/setting decisions are centralized in the planner, claims and action predicates. Native status uses explicit enum validation/matching. The permission whitelist remains exact.

_Grounded with quran.ai: fetch_translation(20:14, 4:103, 2:238, 20:132, 2:153; en-sahih-international)._
