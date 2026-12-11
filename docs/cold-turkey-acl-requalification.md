# Cold Turkey ACL correction and activation requalification

November 7, 2026. This report supersedes the ACL blocker in [the November 6 read-only assessment](cold-turkey-real-world-readiness.md). That earlier assessment remains a historical checkpoint. Gate 2 has not been executed or approved by this engineering request. Protected activation remains blocked by the separate native gates.

## Main-task checklist

- [x] Identify the exact legitimate ACEs rejected by the original validator.
- [x] Correct effective-access and child-inheritance validation without changing vendor permissions.
- [x] Add descriptor and native filesystem security regression quals.
- [x] Repeat the read-only installed Cold Turkey validation with the final source.
- [x] Requalify controller authorization, IPC, persistence, recovery and application regressions.
- [x] Review the existing disposable unlocked-block plan and preserve its exact hash.
- [x] Build and hash fresh isolated Dev, controller and recovery artifacts without launching them.
- [ ] Execute Gate 2: intentionally unexecuted; separate owner approval is required.
- [ ] Install a protected service, provision credentials or activate restrictions: intentionally unexecuted and not authorized.

## Original failure and correction

The original `native::verify_acl` treated every allow ACE as effective on the current object and required its principal to be in the fixed writer/reader lists. It rejected the directory's inherited, inherit-only `CREATOR OWNER` generic-all template and the read/execute grants to `S-1-15-2-1` and `S-1-15-2-2`. The executable itself also contains those read-only application-package grants. This was a validator defect, not corruption of the vendor installation or productivity profile.

[Microsoft's inheritance rules](https://learn.microsoft.com/en-us/windows/win32/secauthz/ace-inheritance-rules) distinguish effective ACEs from inheritance templates and map Creator Owner to the actual child owner. The correction makes that distinction explicitly; it does not globally trust Creator Owner or application-package identities.

Implementation:

- [acl.rs](../controller/src/acl.rs): bounded, self-relative owner/DACL parser and separate private-object, vendor-object and ancestor policies. Offset, SID, ACL and ACE bounds are checked before accessing fields. Missing/null DACLs, malformed entries and unsupported ACE types fail closed.
- [native.rs](../controller/src/native.rs): Windows-owned descriptors are copied or converted to self-relative form before policy evaluation. Current Windows ACLs are read through handles; no installed ACL is changed.
- Explicit and inherited effective allows receive the same trust check. Inheritance provenance does not make an untrusted write safe.
- Public vendor files permit only the enumerated read/execute identities, including the two standard application-package SIDs. Masks must be a subset of defined read/execute/control/synchronize rights; generic write/all, delete, write-DACL, write-owner, file/directory mutation and unknown rights are rejected for readers.
- Creator Owner is accepted only as an inherit-only vendor-directory child template. Effective Creator Owner grants remain rejected. Private vault/configuration policy does not acquire this template exception or application-package readers.
- All 248 entries in the installed vendor tree were inspected for ownership, ACLs and path properties. Existing children cannot hide an unsafe effective grant behind the parent template. A vendor directory cannot grant untrusted child creation or mutation; trusted administrative creation and ownership remain the boundary for future children.
- Ancestors must have trusted owners and cannot grant an untrusted principal delete/replace, write-DACL, write-owner, generic-write/all or attribute/EA mutation rights. Creation of a sibling or a separately secured future child is not itself authority to replace the selected protected path. Each selected descendant is inspected independently.
- Every path component is opened with reparse-point handling and held without delete sharing during validation. Vendor child handles remain held through the image hash check. Reparse points, hard-link aliases, missing paths, traversal and alternate-stream/trailing-dot/space aliases are rejected. Enumeration is bounded to fewer than 4,096 entries and fails on unreadable children.

The native quals found that metadata-only access did not prevent rename on this Windows system. The handle now requests file-read access as well as metadata/security access; it does not read vendor child contents. Rename and parent substitution are then demonstrably denied until the handles are dropped. Drive traversal also uses complete ancestors (`C:\`), avoiding the drive-relative `C:` intermediate component and its dependence on the current directory. This handle behavior is consistent with Microsoft's [file-sharing documentation](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew).

This is a conservative protected-image policy, not a general-purpose Windows AccessCheck replacement. An unsafe allow is rejected even when a deny might mask it. Callback/object-specific or other unsupported ACEs fail rather than being ignored. Trusted administrators/SYSTEM remain trusted; the controller cannot protect against a hostile administrator, kernel component or compromised trusted installer.

## Security regression matrix

| Case | Verified result |
| --- | --- |
| Exact captured root, Program Files, vendor directory and executable SDDL | Accepted under their respective ancestor/vendor policies. |
| Inherited inherit-only Creator Owner | Accepted as a vendor child template; rejected as an effective writer or untrusted actual owner. Private-directory policy remains strict. |
| Application-package read/execute | Accepted for public vendor objects, including inherited templates; rejected by private policy. |
| Application-package or ordinary-user write/modify/delete/ownership/DACL rights | Rejected, including generic rights and unknown rights. |
| Explicit/inherited untrusted writes | Rejected, including inherit-only future-child grants and no-propagate combinations. |
| Read-only parent with writable child | Rejected by actual native tree inspection. |
| Writable executable directory | Rejected by actual native tree inspection with disposable fixture ACLs. |
| Unexpected ownership | Rejected using in-memory owner SID fixtures; no installed owner was changed. |
| Missing/null/truncated/malformed descriptor, SID, ACL and ACE | Rejected without reading outside supplied byte buffers. |
| Deny followed by unsafe allow | Rejected; deny ordering cannot launder an unsafe grant. |
| Junction/reparse substitution | Actual disposable junction rejected without following its target. A separate file-symbolic-link creation was not required or claimed. |
| File/parent replacement during validation | Actual rename attempts fail while guard handles are held, then succeed after release. |
| Hard-link substitution alias | Actual disposable hard link rejected. |
| Missing path, traversal and Windows path aliases | Rejected. |

Fifteen new Rust quals cover these cases: ten in-memory descriptor quals and five native filesystem quals. Actual fixture ACL changes were limited to temporary synthetic files/directories used by the quals. No vendor, production, account or service ACL was modified.

## Final qualification results

| Qualification | Result |
| --- | --- |
| Full JavaScript suite | 2,587 passed across 181 files, including wallet/accounting, history, backup/restore, schedules and production Dev exclusions. |
| Targeted controller UI/packaging JavaScript | 29 passed across four files; packaging fixtures sent no real service or vendor commands. |
| Application Rust | 68 passed with locked dependencies and synthetic credential fixtures. |
| Controller, qualification feature | 84 passed, plus both separate native cross-process harnesses. |
| Controller, default feature set | 81 passed, plus both separate native cross-process harnesses. |
| Extra cross-process repetitions | Both harnesses passed five additional serial repetitions, ten harness invocations total. |
| Typecheck | Passed. |
| Language | Passed during full quals and artifact build; final report gate recorded with build results below. |
| Dependency lockfiles | Controller, application and npm lockfiles match the preceding validated artifact's recorded hashes. No dependency was added or updated. |
| Controller RustSec | Zero vulnerabilities and zero warnings using the existing November 6 database, 1,422 advisories. |
| Application RustSec | Zero reportable vulnerabilities; five existing advisory warnings (four unmaintained, one unsound). No registry-yank refresh was performed; the prior two yanked-package warnings, including Windows-tree `yoke-derive`, are not declared resolved. |
| npm audit | Reused preceding zero-vulnerability result against the unchanged lockfile; no new metadata upload required. |
| Rendered layout | Reused prior Settings 60 scenarios, dashboard three Dev/three production sizes and three-page production exclusion checks; all 355 frontend inputs still match that artifact's hashes. No frontend/layout source changed in this correction. |

One interim run encountered `Controller response unavailable (Windows error 233)` in the existing synthetic selective IPC harness during concurrent validation. Earlier runs and the final serial full suites passed; both harnesses then passed five further serial repetitions. No IPC authentication, timeout or assertion was weakened. The isolated occurrence has not been proven to have a specific cause; retain it as an intermittent transport/timing observation for the later native service gate, rather than claiming it was fixed by this ACL change.

## Actual installed environment

The final read-only helper returned `accepted: true`, `error: null`, `vendor_executed: false`, `credentials_read: false`, and `permissions_modified: false`.

- Cold Turkey: `C:\Program Files\Cold Turkey\Cold Turkey Blocker.exe`, version **4.9.0.0**, valid Authenticode signature, SHA-256 `5BC434B593D219D3686A403296D02E3D163234504900CE94FA04A6B2E982D509`.
- All four previously recorded installed/ancestor owner+DACL strings remain byte-for-byte equal as SDDL. The additional read-only tree inventory contains 248 entries; all observed owners were already in the administrative policy.
- Production: v0.1.15, PID **47708**, executable SHA-256 `A7D54EFBC1BF3F8343E52932D928E407F7B4FA7C1ABD1076FF713A113CA5FF59`, unchanged and still running. No production profile was opened or changed by this work; normal application activity was left alone.
- `JEQQIWorkProtection` service remains absent.
- The separate existing Session 0 process-pin check still returns `Peer process inspection denied`. Its vendor identity, virtual-service access and runtime compatibility remain unverified. The passing ACL/image preflight is not a Session 0 or live CLI acceptance result.

Evidence is under `src-tauri/target/acl-*`: `acl-live-probe.json`, `acl-vendor-tree.json`, `acl-vendor-unchanged.json`, `acl-final-environment.json`, full/default controller logs, application Rust logs, JavaScript logs, repeated IPC logs, typecheck and audit results. The helper source remains in the prior evidence directory's `acl-probe` crate and calls only read-only vendor validation and the existing process-pin check.

## Next approval gate

**Recommendation: Gate 2's disposable, unlocked, password-free test plan is ready for separate review/approval; protected activation is not ready.** No live vendor command is authorized by this report.

The [unchanged declarative plan](cold-turkey-disposable-unlocked-plan.json) has SHA-256 `740B33D65BEBEF539007CE046867C20753478A1675BA2A7B8DA6ABA37A4DFE42`. It contains no executor. Its four as-yet-uncreated names are:

1. `JEQQI Qualification Probe 20261106`
2. `JEQQI Qualification General 20261106`
3. `JEQQI Qualification YouTube 20261106`
4. `JEQQI Qualification Recreation 20261106`

Each targets only its distinct harmless example.org/example.com path. No application, administrative tool, production website or existing block is targeted. There are exactly eight proposed operations, one explicit unlocked Start and Stop per name; password, lock, toggle and add arguments remain forbidden. Names must still be confirmed new before creation. Do not repurpose an existing block with the same name.

Use a disposable Windows VM/snapshot first, or a separately approved quiet host window. Owner participation is genuinely needed to create/review each new block, confirm licensing and extension readiness, observe the baseline response (an example-domain path may return a normal 404), save edits and voluntarily exit the management interface/tray. The [vendor guide](https://getcoldturkey.com/support/user-guide/#part-commands) still requires that closure; this correction does not change interface coordination. Leave vendor background helpers/services alone.

Before each command, reconfirm the image hash, target name and unlocked/no-schedule/no-allowance state. Observe actual restriction and release, with other sentinels unaffected; exit zero alone is insufficient. An ambiguous or timed-out outcome stops the sequence without retry or forced termination. Rollback is manual Stop and removal of only these verified-unlocked new blocks; never restore vendor databases or alter pre-existing blocks. Confirm all four end disabled/unlocked. Sentinel roles do not establish real YouTube/game coverage.

Gate 2 approval does not permit service installation, password provisioning, protected activation or production installation. Those later gates still require separate recovery administration, protected staging, actual Session 0/profile and two-account IPC qualification, logging/password-exposure review, recovery with the controller unavailable, and observed enforcement/release for every managed target. Privileged argument visibility and management-interface deferral cannot be eliminated by this ACL fix. The installed production bridge remains Dev-excluded.

## Branch review and changed files

No new `if` statement was added to production source. The previous raw-allow `if` was removed. New explicit decisions are the self-relative descriptor conversion, private/vendor/ancestor scope, directory enumeration versus file alias checks, and optional primary-group validation. Each is a distinct Windows data model or security assertion, not a fallback. Existing descriptor offsets and unknown access forms fail immediately; no input is silently repaired. The `matches!` guards classify path aliases, vendor-only Creator Owner templates and the original local-disk path prefix. These decisions are covered by the regression matrix above.

Changed by this correction only:

- `controller/src/acl.rs` (new bounded policy and ten quals)
- `controller/src/native.rs` (descriptor/path/tree integration and five new quals)
- `controller/src/lib.rs` (private Windows ACL module declaration)
- `controller/quals/fixtures/vendor-acls.json` (four captured public owner/DACL fixtures)
- this report

All pre-existing uncommitted feature changes and comments were retained. No version, accounting, authentication, schedule, frontend or Windows production file was edited. No live password, service, block, cloud operation, commit, signing, installation or publication occurred.

## Fresh isolated artifacts

Build helper exit code: **0**. Locked isolated Dev release and controller/recovery release builds passed. The helper verified its input inventory before/after compilation; final independent verification matched all **426 source/input hashes**, all **11 service-tool hashes**, the copied activation guide and policy template. All three executable copies match their recorded SHA-256 values. They remain unsigned and were not launched.

Directory: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\work-protection-artifacts-20261107T115448Z`.

| File | SHA-256 |
| --- | --- |
| `jeqqi-dev-work-protection-20261107T115448Z.exe` | `1136A7F759832F7F3A4DAF384C21C917167DA797805220C80F47B3F734AA0710` |
| `jeqqi-work-protection.exe` | `1F8C271F687A3ED9C4D68032B74C45BADA9ABC11E25A75ABBADC29AD30761768` |
| `jeqqi-work-protection-recovery.exe` | `6145805DDF05E755790938F14A2850656997D0B35912DEB60E6C44EDB1464930` |

The Dev image reports `J.E.Q.Q.I. Dev`, version `0.1.15`. Controller/recovery images have no embedded version resource; their hashes and source inventory identify the build. Do not treat the checkout or unsigned outputs as trusted elevated staging. Existing build warnings about Node module type, experimental type transformation and an ineffective dynamic import remain unchanged.

The final language gate passed with **934 files scanned, 276 changed-file coverage, zero violations**. Evidence: `src-tauri/target/acl-artifact-verification.json`, `acl-artifact-build.log` and `acl-artifact-build-errors.log`.

**Stop point: before Gate 2 or any real Cold Turkey command, service installation, password provisioning or production change.** No additional independent development blocker remains for preparing that narrow unlocked test. The later protected-activation limitations above are not resolved by this qualification.
