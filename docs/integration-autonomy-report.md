# Integration completion report â€” October 25, 2026

The owner authorized synthetic-only Firebase writes, disposable restoration, independent qualification and isolated Dev builds. All work available with current access is complete. Live Canvas and desktop Notion acceptance require external authorization/configuration; live Firestore isolation with a second authenticated account requires another owner-completed login. No production installation or real productivity upload occurred.

## Main-workflow checklist

- [x] Preserve the accumulated uncommitted implementation and installed production v0.1.12.
- [x] Verify genuine Google sign-in persistence, refresh and Firebase project/UID/account binding in the fresh Dev executable.
- [x] Retain the approved deployed Firestore rules and qualify authenticated/unauthenticated access and account-binding rejection.
- [x] Upload, download and hash-verify one immutable synthetic backup using the native Firebase transport.
- [x] Restore the exact snapshot into a demonstrably separate Windows profile, retain local rollback and verify records after reload.
- [x] Verify existing Dev storage, prior backups and the cloud synchronization pointer are preserved.
- [x] Run all JavaScript, native Rust, service, Firestore, typecheck, production-build, production-exclusion and security-audit checks.
- [x] Inspect available authorized Notion database schemas without changing pages, assignments or properties.
- [x] Build a uniquely named isolated Dev executable and complete its native authentication/download/Settings smoke check.
- [ ] Complete live Canvas API acceptance after institutional authorization and credentials are supplied.
- [ ] Complete native Notion discovery/import acceptance after a desktop credential and database selection are supplied.
- [ ] Complete live cross-account Firestore acceptance using a separately authorized second Google account.

## Synthetic cloud round-trip

Project/database: `jeqqi-c81e4/(default)`. The deployed rules remain the approved SHA-256 `B9D8416AFB7CF79CDCB1938BD48726E861617E43C52D57ACD481E34D4CE6E95F`. The prior deny-all source and deployment receipt remain in the [deployment backup](../src-tauri/target/firebase-rules-deployment-2026-10-25T19-11-05-711Z).

The single new snapshot is:

`506f7dd964a5e3149dc2534fc1f251b5f369ab1c52f3466ca9a503e286b4cf94`

| Item | Result |
|---|---|
| Snapshot bytes | 456,331 UTF-8 bytes |
| Chunk 0 | 350,000 bytes; SHA-256 `8c4a3af92ee2c2f1b0d328f1cffe770516dca9f836734a26d40f026f0994c0e9` |
| Chunk 1 | 106,331 bytes; SHA-256 `ca9b9ac6b46a083b9a0e2dcf8ece4d57559778352b325cd89a499793cf5872a0` |
| New cloud records | Two immutable chunks plus one manifest |
| Native upload/download | Passed; complete downloaded bytes exactly equal the inspected fixture |
| Restore | Application restore function executed in the isolated native WebView; restored snapshot bytes exactly match before reload |
| Reload | Fake tasks/subtasks, Focus segments, session history, reward grant, wallet state, streak dates, Salah history, calendar reminders and layouts preserved |
| Existing Dev | localStorage unchanged during upload/download; no fixture seeded or restored there |
| Existing backups | Preserved; collection changed from 0 to exactly 1 snapshot |
| Synchronization | `sync/main` remained absent; no pointer publication occurred |
| Consent/automation | Existing and disposable profile cloud-consent state remained OFF; automatic backup and synchronization OFF |

The fake fixture contains two tasks, one subtask, one 30-minute Focus segment, one 30-minute Work/5-minute Break historical session, a 4.4625-minute synthetic reward grant, a 42-minute saved wallet state, three check-in dates, one Salah history record, one reminder, calendar preferences and layout data. No running Work/Break/Salah session was started. The reward is synthetic ledger data calculated with the application function, not a grant to an existing profile.

The authenticated Dev profile was used only as a native transport for the explicitly approved synthetic bytes. Its protected credentials were neither extracted nor copied to the disposable profile. The normal application `uploadCloud` consent flow remains separately covered by JavaScript quals; this native transport qualification did not turn on a consent checkbox or exercise an actual Back Up Now click.

## Profile isolation, rollback and normalization

Disposable root:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\qualification-profiles\synthetic-cloud-1792957618608`

Windows process inspection verified that all six WebView child processes used exactly this root's `EBWebView` directory. Host executable, PID and qualification arguments were checked. The fixture gate asserts these paths before any seeding. It does not depend on widening production or Dev path permissions.

Evidence directory:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\synthetic-cloud-1792957618608`

It retains the original synthetic snapshot, downloaded bytes, exact restored bytes, native screenshot, Windows isolation proof and an independent [before-restore rollback file](../src-tauri/target/synthetic-cloud-1792957618608/local-before-restore-rollback.json). The rollback SHA-256 is `07275358f2498dc91c029da4fbc3b3c6a5cbaa4a7209e7ccaf56905c306446ec`; a matching timestamped rollback also remains in disposable localStorage. Its recovery was exercised by applying it in the disposable profile and then reapplying the original synthetic snapshot, with exact byte checks; the test instance was closed normally afterward. Fixture mutation was reversed by restoration, and rollback bytes were compared exactly. Previous backups were not overwritten or deleted.

Two supported startup effects were explicitly checked after byte-exact restoration:

1. `loadProductivity` calls `migrateTaskClocks`, which derives a missing completed-task clock from the legacy fixture's tracked segment and completion timestamp. The exact migration output matches the reloaded task, is idempotent and changes no other original productivity field. A new recovery qual exercises cloud restore followed by this load/migration without changing Focus or history.
2. `saveState` advances `jeqqi.timerStateVersion` by one when the reloaded timer is saved: exactly `1` to `2`. It is a local save counter. All other backed-up settings and the layout values compared equal; Work/Break totals and saved wallet state were checked separately.

No broad missing/null/property exceptions were added. Application runtime source logic was unchanged; the native dependency pin/lockfile received the minimal security patch described below. The new recovery qual adds no `if` statement.

## Validation and native build

| Check | Result |
|---|---|
| JavaScript | 2,176 quals across 143 files passed |
| Rust | 60 passed |
| Connection service | 7 passed |
| Firestore emulator | 12 passed, including cross-account read/list/create/update/delete denial |
| Recovery-focused run | 6 passed after the final type-only edit |
| Frontend/service typechecks | Passed |
| Production frontend build | Passed |
| Production Dev-feature exclusion | Main and Settings passed |
| npm audits, application and service | 0 vulnerabilities each |
| Cargo audit | 0 vulnerability findings; six existing informational warnings retained |
| Credential audit | Two protected Dev credentials present; 50 scoped logs and in-memory localStorage scanned; no exact credential/token-pattern findings |
| Fresh native Dev | Google persistence/refresh/Firebase binding, exact synthetic download, unchanged records and Settings version 0.1.12 passed; no alert messages |

Cargo warnings are unmaintained `proc-macro-error` 1.0.4, `zbus_names` 4.3.4, `zvariant` 5.15.0 and `zvariant_derive` 5.15.0; the existing `glib` 0.18.5 unsoundness advisory; and yanked `yoke-derive` 0.8.3. They are not described as a completely clean audit. The refreshed advisory database reports October 24, 2026.

The refreshed database initially added a seventh informational warning, [RUSTSEC-2026-0386](https://rustsec.org/advisories/RUSTSEC-2026-0386.html), for Tokio's Unix `AsyncFd` constructors. The exact Tokio pin and lockfile were patched from 1.53.1 to the advisory's minimal patched 1.53.3. No other dependency version was updated. The warning disappears on re-audit; the six pre-existing warnings above remain. Native quals and the isolated build were repeated for the patched dependency, followed by final native authentication/download verification. No additional application branches were introduced.

The first unconstrained JavaScript run had three 5-second timeout failures and one consequent UI-state failure. Constraining workers to two produced a complete pass, repeated with the added recovery qual. The first native vault qualification was blocked by sandbox Credential Manager access; its authorized rerun passed all 60 Rust quals. Native harness startup/path/async-version checks were corrected without changing application behavior. Automatic review rejected removal of the weak profile-path check; the stronger Windows process-path verification resolved that concern before seeding. There is no outstanding approval-review block.

Executable:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-integrations-20261025-1792959098173.exe`

SHA-256: `79CB0BB8694D597EDF177DDF2BD953D55467D7C5CB07A28B23921C5A72A24BD3`. Identity `com.jeqqi.desktop.dev`, version 0.1.12. Built without bundling, signing or installation. The fresh executable was exercised against the already authorized isolated profile, including real Google refresh, Firebase binding and exact download of the synthetic snapshot. Settings rendered version 0.1.12 after its asynchronous version request completed. No new Google login was needed.

Live unauthenticated reads of the existing synthetic manifest, existing chunk and sync document each returned HTTP 403. The fresh native build rejected a mismatched expected Google subject with `CloudAccountChanged`. This is a live account-binding negative check, not a substitute for testing Firestore with a second authenticated account; the latter remains emulator-qualified only.

## Canvas and Notion: completed work and external blockers

Canvas native transport, permitted-token boundary, OAuth service, pagination/override handling, course selection, import preview, identity deduplication and preservation of local accounting all passed the full suite. Actual desktop Canvas status remains disconnected, and no OAuth backend is configured. GMU permission for personal tokens remains unconfirmed and no developer-key client ID is supplied. A browser Canvas session does not supply an API credential. No submissions, grades or institutional assignments were modified.

The authorized Notion connector found and read schema metadata for two distinct Assignments databases. This proves connector access only; native desktop Notion status is still disconnected. No records or schemas were changed, and no assignment contents were copied into the cloud fixture.

| Candidate | Observed mapping candidates | Constraints |
|---|---|---|
| [Canvas-oriented Assignments](https://app.notion.com/p/8c2ef42554274d7ba83081afceb8b521) | Title `Assignment`; due `Due`; course `Course` select; `Canvas URL`; `Status` select | `Points` is academic points, not a time estimate. Status options include To Do, Submitted, Graded, Overdue and Excused; completion semantics need owner selection. |
| [Student Assistant Assignments](https://app.notion.com/p/17d00e2e632981dca657c5c370b104a6) | Title `Name`; due `Date`; course `Courses` relation; `Status` status | Relation requires access to the related course source. The complete group includes both Late and Done; do not assume their meaning or treat them as local task completion. |

The data-source IDs and proposed field-name mapping are recorded locally in `src-tauri/target/integration-notion-candidates.json`. Actual REST property IDs must still be discovered through the desktop's authenticated schema request; connector-normalized names/options were not substituted for native IDs. Neither candidate was silently selected or applied.

To finish the remaining live work:

1. **Notion:** select the intended candidate, create/use a read-content internal connection for isolated Dev and share that database and any course relation with it. Enter its private token only in Dev's local password control. Then the desktop can discover the actual schema, preview mapping and qualify a read-only import in a separate disposable profile. [Official authorization instructions](https://developers.notion.com/guides/get-started/authorization).
2. **Canvas:** obtain GMU-approved API access: either institution-permitted personal-token access entered locally, or an approved OAuth developer key and owner-controlled confidential callback service. A live OAuth flow needs its real client ID/secret and HTTPS redirect configuration. [Official Canvas OAuth endpoints](https://developerdocs.instructure.com/services/canvas/oauth2/file.oauth_endpoints).
3. **Two-account Firestore:** authorize a separate Google account/browser login for a second disposable client. No account was created or impersonated by this qualification.

The confidential Canvas/public-Notion OAuth service remains source-only. Its seven synthetic service quals do not establish deployed IAM, secret injection or live refresh behavior. No service, hosting, index, billing or payment configuration was deployed or changed during this pass.

## Preserved boundaries

Installed production executable SHA-256 remains `3D2C19A585ED779162D915AAB597C45A61CC3823701B7595B4B1B99F8BDFDFAA`; its profile was not opened. Application version, production identity and updater/signing configuration were not changed. HEAD remains `6d2eb0a8e79b96336213a5f840110cc1f55bbded`. No commit, production release, signing, installation, push, tag, real-data backup, synchronization publication, billing change or institutional write occurred.

Snapshots remain immutable and are retained; no cleanup/deletion was authorized or performed. Aggregate retention/quota, end-to-end encryption, deployed confidential-service acceptance and live second-account isolation remain limitations. Automatic real-data backups and synchronization require separate authorization and remain OFF.
