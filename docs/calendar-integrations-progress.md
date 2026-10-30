# Calendar, school connections and account/cloud development batch

Latest October 25 checkpoint: genuine Google/Firebase authentication, the separately approved Firestore rules deployment and the subsequently authorized synthetic cloud round-trip have now passed. A fresh isolated Dev executable is built and smoke-qualified. The original implementation-stage checklist below is historical; [the consolidated integration report](integration-autonomy-report.md) records current live status, validations and the remaining external Canvas/Notion/second-account requirements.

Production boundary: installed J.E.Q.Q.I. 0.1.12 and production profile were not opened, repaired, migrated, installed over, or used for qualification. Application version remains 0.1.12 and identity remains com.jeqqi.desktop. Changes are uncommitted. No signing, deployment, publication, push, tag, real Cold Turkey command, or live provider authentication was performed.

## Main-phase checklist

- [x] Phase 1 - Shared circular information icons, including the two Break Wallet Settings controls; tooltip behavior retained.
- [x] Phase 2 - Local calculated Islamic events, expanded calendar/details, opt-in informational reminders, adjustments, selectable Shawwal days and calendar backup coverage.
- [x] Phase 3 - Canvas native read-only transport, institution configuration, protected permitted-token route, confidential OAuth service, assignment preview/apply and optional polling.
- [x] Phase 4 - Notion native current data-source transport, protected Dev internal-token route, confidential public OAuth service, actual-schema mapping, incremental queries and conflict-preserving import.
- [x] Phase 5 - System-browser Google Desktop OAuth with loopback, state, PKCE, token renewal, protected refresh credential, public account profile and sign-out.
- [x] Phase 6 - Account-scoped immutable cloud snapshots, full validation/restore safeguards, explicit initial consent, offline retry, opt-in queued backup, and reviewed shared snapshots with revision/update-time conflict checks.
- [x] Phase 7 - Accounts, School Integrations and Islamic Calendar controls grouped separately from existing Prayer settings.
- [x] Phase 8/11 - Isolated functional qualifications, rendering, typechecks, locked/release checks, audits and Dev build completed; language-review findings are explicitly retained below.
- [x] Phase 9 - Missing configuration identified; setup instructions provided separately. No invented credentials or successful connections.
- [x] Phase 10 - Production preservation, unchanged version/identity/updater, no commits/signing/installation/publication.
- [ ] Live-service acceptance - awaits actual authorized configuration. Synthetic/emulator evidence does not establish live Google, Canvas, Notion or Firestore connectivity.

## Calendar behavior

The existing compact Gregorian/Hijri card remains the entry point. Expanded calendar cells show numeric Gregorian/Hijri dates and separate understated Islamic/personal markers. Selected-day details retain the personal reminder editor. Upcoming Islamic Dates is a disclosure inside the expanded view. No public/national/world holidays were added.

Twenty maintained definitions cover both Eids; Ramadan beginning/end, last-ten and odd nights; Dhul Hijjah first ten, Tarwiyah, Arafah, Hajj and Tashreeq; sacred months and beginnings; Muharram beginning/ninth/Ashura; White Days; selectable Shawwal days; optional Monday/Thursday observance. All calculated records carry stable identifiers, English/Arabic names, category, Hijri/Gregorian dates, references and **projected** status. No official announcement feed is configured, and none is fabricated. The status is never presented as officially confirmed. No fixed guaranteed Laylat al-Qadr date or disputed prescribed celebration is added.

Calculation uses Intl/ICU Umm al-Qura, civil or tabular astronomical calendars, with explicit local adjustment from -2 to +2 days. Events recalculate across years rather than containing one-year Gregorian constants. Sunset-night labels and reminders refer to the preceding civil day. Hajj-related details show the unadjusted Umm al-Qura projection separately when the local adjusted calculation differs; this projection is not an authoritative Hajj announcement. Official Saudi/Hajj or local moon-sighting confirmation remains external information to verify for the actual year.

Ordinary voluntary fasting is not recommended on either Eid or 10?13 Dhul Hijjah. 13 Dhul Hijjah can still be identified as a White Day, with its Tashreeq restriction displayed. White Days during Ramadan are classified as Ramadan fasting/important periods. Restricted White Days use the significant-date category rather than a voluntary-fasting recommendation. Arafah guidance distinguishes non-pilgrims. Reminders are disabled by default, require explicit permission, run while the application is open, deduplicate deliveries and never invoke Salah Mode or accounting commands.

References/comparison: [IslamicFinder calendar](https://www.islamicfinder.org/islamic-calendar/), [published special days](https://www.islamicfinder.org/specialislamicdays/), [White Days reference](https://sunnah.com/tirmidhi:761), [Tashreeq fasting reference](https://sunnah.com/muslim:1141a). The 1447 published Ramadan/Eid/Tarwiyah projections were qualified against these published comparison dates. No scraping or assumed public IslamicFinder API was introduced.

## School imports and field ownership

Canvas identities include institution origin, course ID and assignment ID. Full pagination is bounded and cycle-checked; next-page origins and paths are constrained. Assignment requests ask Canvas to apply the authenticated student's deadline overrides and include authorized submission metadata. Source descriptions are rendered as text, never HTML. Imported task details expose course, official deadline, availability, submission and points. Canvas is read-only: no submission, grade, course-content or institutional completion writes exist.

Preview signatures reject concurrent local edits. Existing Focus, segments, subtasks, estimates, effort, rewards, wallet and history remain local-owned. Missing assignments become unavailable source metadata, with no deletion. Institutional submission does not complete the local task.

Notion uses API version 2026-03-11 and actual property IDs/types/options. Mapping supports title, date, checkbox/status/select, course select/text/relation, explicit numeric estimate, category select with explicit value mapping, priority, notes, legacy Canvas ID and reliable full Canvas assignment URL. Related-page titles and property pagination are resolved through authorized read operations. Unmapped category values fail explicitly. Due timestamps convert to the device's local timezone; date-only values remain civil dates.

First imports have preview/apply controls. Automatic sync is opt-in, and errors retain usable local records. Incremental queries overlap the server last-edited watermark; unresolved/skipped conflicts do not advance it. Manual preview performs a full read, including relation-label changes not reflected in an assignment page's last-edited timestamp. Canvas direct and Notion imports deduplicate in either order when the full institutional Canvas identity is available. Bare legacy Canvas IDs stay scoped to their mapped Notion database; titles alone never link records. Official Canvas dates take precedence and differences from a mapped Notion date are shown. Notion completion/submission metadata remains source information rather than synthesizing local completion/reward/accounting events.

## Accounts, secrets and backend

Google uses the default system browser and loopback 127.0.0.1 redirect, random state, S256 PKCE and only openid/email/profile scopes. Callback host/path/state/duplicate parameters are validated and reads are bounded. The verified identity comes from Google's HTTPS userinfo endpoint. Refresh tokens and permitted owner tokens use Windows Credential Manager targets bound to application identity and profile path (Canvas additionally binds institution; Google binds client ID). Access tokens do not cross into frontend provider models. Profile images are fetched natively from the Google image domain with a bounded PNG/JPEG response and returned as data images; CSP was not widened.

Public configuration is in a separate native JSON file. It contains identifiers/URLs only, never provider secrets. Temporary password inputs clear after the connection attempt. The Dev-only Notion internal-token UI is eliminated from production output, and the native route independently requires the Dev application identity.

Canvas and public Notion OAuth require confidential exchanges; cloud/core.mts and server.mts implement a separate deployable service with Firebase Admin token verification, one-use expiring OAuth sessions, server-held client secrets, AES-256-GCM credential encryption with owner/provider/origin binding, renewal and read-only constrained proxies. Private service collections are denied to all client SDK access. This service is **source only, not deployed**. Its tokens are not returned to the desktop. The initial deployment must use one instance and concurrency 1 so rotated refresh credentials cannot race across service instances; scaling requires a distributed refresh lease first.

## Cloud backup versus shared state

Backups are immutable content-addressed snapshots, split into bounded chunks with SHA-256 per chunk and whole snapshot. The complete manifest is written last. Interrupted retries accept existing objects only after exact field verification; permission failures are not treated as success unless an authenticated read proves the exact immutable object already exists. Downloads verify count, sizes, indices and hashes before full application-schema validation.

Snapshots cover tasks/subtasks, Focus/session/event/correction/reward/wallet/debt records, streaks, Salah settings/history, calendar reminders, appearance and ordinary preferences. Portable active/saved/good Dev layouts and conditional checkpoints for the active local profile are retained when exporting from Dev; other local-profile namespaces and raw recovery archives/diagnostics are omitted. Explicit restoration maps those portable records into the destination profile namespace without claiming or overwriting another local layout owner. Native connection configuration, OAuth/OS credentials and cloud consent are not exported. Google account binding is not transferred by restore; the destination's existing local account/profile binding is retained. No end-to-end encryption is claimed: TLS, authenticated access and the cloud provider's at-rest protection apply to productivity snapshots; provider tokens have additional server-side encryption.

Initial upload requires explicit consent bound to Google subject and local profile ID. Automatic backup is OFF by default, attempts at most every 30 minutes after the last successful backup, deduplicates identical snapshots, and retries from durable local data after outages. It defers while Work, Break or an active Salah lock is running. It never pauses or acknowledges those states itself. Restores reject active local Work/Break/Salah, validate the remote data and existing reward/School protections, retain a timestamped local rollback snapshot and use the existing transactional local restore path. Backup review rejects local changes made after its preview.

Cloud Sync is a separate reviewed whole-snapshot handoff, not automatic event merging. Each account has one shared pointer with a monotonically increasing revision. Publishing requires explicit review and a matching revision plus Firestore update-time precondition. Concurrent publications fail with a conflict and leave both immutable backup histories intact. Pulling rechecks the shared revision and local snapshot before explicit restoration. No Work totals, event IDs or wallet/reward records are merged with last-write-wins, and divergent ledgers are never silently unioned. Live cross-device acceptance still requires two authorized isolated installations after configuration.

## Isolated build helper correction

Built-output qualification found that the existing isolated helper changed identity/output directory but inherited the frontend Dev flag. Without an explicit caller environment, an isolated executable could therefore contain production UI. A qualification failed before the correction and passed afterward. The helper now removes inherited flag variants and forces JEQQI_DEV_WALLET=1 for isolated dev/build only. Ordinary production commands remain unchanged. The delivered artifact is rebuilt after this correction; browser-only Dev rendering is not used as proof of the packaged feature flag.

## Copy and validation limits

New prose is Latin with TODO review markers as required by AGENTS.md; exact specification labels remain English. Existing comments and established English copy were preserved. Human translation/review is required before a public release. This is not a request for the owner to perform software QA.

Application if-statements and Rust match guards are inventoried in calendar-integrations-branches.md. Most new conditions are validation, authorization, pagination bounds or explicit opt-in gates; no timer/accounting transition was added.

## Validation

- JavaScript: **2,154 passed / 140 files**. Full accounting/UI/migration/backup suite plus calendar, import, source-display, cloud race/isolation and connection-control qualifications.
- Rust: **50 passed**, including an actual synthetic Windows Credential Manager write/read/delete. The initial sandbox-denied write was rerun outside that filesystem sandbox using only a unique synthetic target. No owner credential was read.
- Confidential service: **7 passed** under portable Node 24.22.1; includes one-use OAuth state, owner-bound encryption, read-only proxy restrictions, token renewal/rotation, offline and institutional permission errors.
- Firestore rules: **3 emulator quals passed** using checksum-verified official emulator 1.22.0 and portable Temurin Java 21.0.12.1. They exercise owner reads/immutable writes, cross-account/anonymous denial, malformed/oversized records, private OAuth collection denial and stale shared revisions.
- Rendered feature coverage: **36 production + 36 Dev combinations** (all built-in presets plus light/dark, three desktop sizes); circle geometry, keyboard tooltips, expanded Islamic dates/details, personal reminders, account dialog ownership under transformed headers and unconfigured-provider/Dev exclusion.
- Packaged Dev frontend: freeform editor, conditional-layout and startup-recovery rendered suites passed; the startup suite covers ten damaged/legacy/profile/storage cases. These checks run headless browser fixtures and do not launch the executable.
- Frontend and confidential-service TypeScript checks: passed. Vite production build, locked Cargo check, Windows release-profile check and release-version validation: passed. Production rendered checks passed for Main and Settings without Dev metadata/editor/shortcuts/layout-key access.
- Main npm and isolated cloud npm audits: **0 vulnerabilities**. Cargo audit: **0 vulnerability findings**, with six pre-existing warnings: unmaintained proc-macro-error 1.0.4, zbus_names 4.3.4, zvariant 5.15.0, zvariant_derive 5.15.0; unsound glib 0.18.5 (GTK/Linux dependency); yanked yoke-derive 0.8.3. These warnings are recorded rather than described as a completely clean audit.
- Wording scan: **3 findings**, intentionally not suppressed: new `Eligere` plus baseline Salah error strings `Status Salah legi non potuit.` and `Tutela Salah servari non potuit. Status pristinus retinetur.` AGENTS.md rule 13 requires new prose to remain Latin with TODO review until human translation. Other newly drafted Latin prose is also marked for review. This scan is not claimed passed.
- Diff/whitespace checks passed. Pre-existing comment sequences were checked against HEAD: none removed or modified. Head remains 6d2eb0a8e79b96336213a5f840110cc1f55bbded; no commit/version bump.

Logs and rendered screenshots are isolated under src-tauri/target. All live authentication, real provider token expiry, institution policy, actual Notion schema access, deployed-backend authorization, actual cloud round-trip and two-device acceptance remain unverified until configuration and authorization are supplied.

## Deliverables

- Fresh isolated executable: `src-tauri/target/isolated-dev/release/jeqqi-dev.exe`; native file/product version 0.1.12. Built with com.jeqqi.desktop.dev and Dev frontend enabled; not launched or installed.
- Optional isolated Dev installer: `src-tauri/target/isolated-dev/release/bundle/nsis/J.E.Q.Q.I. Dev_0.1.12_x64-setup.exe`; not run.
- Exact final artifact hashes and preservation evidence: [validation JSON](calendar-integrations-validation.json).
- [Changed-file manifest](calendar-integrations-changed-files.json), [branch inventory](calendar-integrations-branches.md), [step-by-step later setup](calendar-integrations-setup.md).
- Installed production executable SHA-256 still matches the pre-task baseline: `3D2C19A585ED779162D915AAB597C45A61CC3823701B7595B4B1B99F8BDFDFAA`. Production data was neither opened for qualification nor modified by this batch; active installed-app activity was not interrupted.
