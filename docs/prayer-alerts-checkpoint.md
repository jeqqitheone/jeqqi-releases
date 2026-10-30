# Independent prayer alerts checkpoint

This work continues the uncommitted integration/calendar batch; production v0.1.12 has not been opened or modified. No J.E.Q.Q.I. executable has been launched for this work. Do not commit, bump, sign, install, publish, push or tag. The final isolated Dev executable must not launch automatically.

- [x] Independent toast, audio, header and enforcement settings and legacy defaults.
- [x] Independent provider with device-local, Web-Lock serialized occurrence claims.
- [x] Random per-occurrence Quran excerpt persisted across advance/current deliveries.
- [x] Production-safe manual notification test with optional audio, without real occurrence/history/accounting writes.
- [x] Native one-second main-window clock event, independent of the active-lock condition.
- [x] Informational notifications never request window attention or accounting changes.
- [x] Read-only Windows app/user/policy/manifest blocking checks and shell suppression hints.
- [x] Full quals: 2,250 JavaScript, 63 Rust, 7 service, 12 Firestore; 79 rendered checks.
- [x] Typecheck, production build/exclusions, locked Windows Cargo check and audits.
- [x] Fresh uniquely named isolated Dev build, hashes and consolidated report (`docs/prayer-alerts-report.md`).
- [ ] Actual Windows toast/audio/minimized/physical multi-monitor checks: unavailable unless an already-running suitable Dev instance can be inspected; do not report simulated checks as native passes.

Evidence/log directory: `src-tauri/target/prayer-alerts-20261028-193610` (pointer: `src-tauri/target/current-prayer-alerts.txt`). Sources changed in this phase are listed in the final phase report; earlier accumulated changes must be preserved.

Quran source: quran.ai `fetch_translation`, edition `en-sahih-international`, references 20:14, 4:103, 2:238, 20:132, 2:153 (also fetched 23:9 and 29:45, not selected). Reuses existing approved messages 01, 02, 04, 05, 11; all marked excerpts. Notification body bound: 280 UTF-16 code units; no truncation. The existing 60-message collection is unchanged.

Scheduling uses configured local calculations for previous/current/next dates, with a 60-second delivery freshness bound. Startup begins observation at startup time; older prayers are not replayed. The native clock also drives the existing enforcement poll. Windows blocks are queried through ToastNotifier.Setting; SHQueryUserNotificationState supplies suppression hints. Focus Assist and visible delivery cannot be reliably confirmed through the notification plugin; a successful IPC acknowledges submission, not human-visible delivery. No scheduling survives process termination.
