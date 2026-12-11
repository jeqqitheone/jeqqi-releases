# Cold Turkey real-world compatibility and controlled-test readiness

Read-only assessment, November 6, 2026. **Preparation is complete; live tests are not authorized and protected activation is blocked.** No application/controller source, existing block, installed application, production record, service configuration or credential was changed. Only this report, a declarative test plan and workspace-local audit evidence were created. A small read-only inspection helper was compiled and executed; Cold Turkey, the completed Dev executable and the completed controller/recovery artifacts were not launched.

This report governs the next testing sequence. The earlier [selective activation guide](cold-turkey-selective-activation.md) remains the frozen implementation reference, not permission to skip these gates.

## Actual environment

Evidence directory: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\cold-turkey-readiness-20261106T234636Z`.

| Check | Observation | Meaning |
| --- | --- | --- |
| Windows | Windows 11 Pro, version 10.0.26300, build 26300, 64-bit | Windows and candidate PE architecture match. This does not establish vendor/runtime/service compatibility. |
| Cold Turkey image | `C:\Program Files\Cold Turkey\Cold Turkey Blocker.exe`, product Blocker, version 4.9.0.0, valid Authenticode signature, x64 GUI subsystem | Installed image was identified without executing it. Pro entitlement, existing block contents and license scope were not inspected. |
| Vendor SHA-256 | `5BC434B593D219D3686A403296D02E3D163234504900CE94FA04A6B2E982D509` | Matches the reviewed candidate's expected vendor image. Recheck before any later command. |
| Management process | No `Cold Turkey Blocker.exe` appeared in the sampled process list | This is a point-in-time observation, not proof that there are no unsaved edits and not permission to issue commands. Nothing was closed. |
| Verified vendor helper paths | `ServiceHub.Helper.exe`, PID 11540, and `CTMsgHostChrome.exe`, PID 17464, from the installed vendor directory, session 1 | Background integration remains running. Do not close these helpers to force CLI compatibility. Extension enforcement was not tested. |
| Session 0 process | `ServiceHub.Power.exe`, PID 3992, maps to service `Power_a17007`, Running/Auto/LocalSystem | Its image path and identity could not be independently authenticated with the audit token: the existing process pin check returned `Peer process inspection denied`. Do not assume its provenance from its filename alone, and do not stop or reconfigure it. |
| Audit execution identity | `JEQQI\jeqqi`, session 1; effective administrator false; Administrators SID absent from this token | This assessment cannot install a service or prove administrator-only behavior. Actual recovery-administrator identity and privileges remain to be established. |
| JEQQI controller service | `sc.exe query JEQQIWorkProtection` returned 1060: service does not exist | No controller service is installed. The expected Program Files/ProgramData installation directories are absent. |
| Future service SID | `S-1-5-80-2460974839-1301647831-905466902-3302429727-1292537364` from read-only `sc.exe showsid JEQQIWorkProtection` | Calculating this SID does not create the service or grant any permissions. |
| Logging indicators | Known command-line inclusion registry key exists, but the selected inclusion value was absent; no matching Sysmon service was returned | Not a comprehensive EDR/audit inventory and not proof that arguments cannot be logged. No audit policy or logs were altered or examined for passwords. |
| Workspace staging | Artifact/script directories are ordinary-account/tool-writable | They are development outputs, not trusted elevated staging. Reviewed copies and hashes must be moved into recovery-administrator-controlled staging before future elevated use. |
| Production | v0.1.15, PID 47708, executable hash unchanged | No restart, foreground action, profile inspection, accounting change or production installation occurred. An older native-acceptance executable was also observed running and left alone. |

All 23 files covered by the existing package manifest and all 424 build input hashes matched. The completed artifacts remain unsigned and unlaunched. Their hashes are unchanged:

| Artifact | SHA-256 |
| --- | --- |
| `jeqqi-dev-work-protection-20261106T232157Z.exe` | `CF2E25D6A8480EC3349C9AE67250B9063E7B8F188977F8531C7C27F814BFF643` |
| `jeqqi-work-protection.exe` | `6F7C0287337600E5D8856C5F919C41D01074F454E78C3874DE7153B3548C2083` |
| `jeqqi-work-protection-recovery.exe` | `D240BB1F7791EF0E3AC7DB30D3109C72C9EB6DA89A0CBAE513A9C6A1F27BFD6F` |

Directory: `src-tauri/target/work-protection-artifacts-20261106T232157Z`.

## Confirmed compatibility blocker: vendor ACL validation

The existing `native::verify_vendor` was called directly by a read-only helper against the actual installed image and directory. It returned:

```text
accepted: false
Protected path grants an unauthorized principal access
vendor_executed: false
credentials_read: false
permissions_modified: false
```

The relevant code is [verify_acl](../controller/src/native.rs:26) and [verify_vendor](../controller/src/native.rs:59). It currently treats every allowed ACE as applicable and accepts only its fixed writer/reader SID lists.

Observed conditions it does not handle correctly:

- The directory has a `CREATOR OWNER` (`S-1-3-0`) generic-all entry marked **InheritOnly**. That entry does not grant access to the directory itself; child-object inheritance must be considered separately.
- The directory and executable grant Windows application-package principals `S-1-15-2-1` and `S-1-15-2-2` read/execute access. Their effective observed entries have zero write bits under the candidate's write mask, but those SIDs are absent from the reader allowlist.

[Microsoft documents](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-ace_header) that an inherit-only ACE does not control access to the object bearing it. The actual error is an overly restrictive/incomplete validator, not evidence that the whole Cold Turkey installation or JEQQI profile is corrupted.

**Do not remove Windows ACEs, grant broader access, run password commands as the ordinary user, or disable validation to get past this.** The next implementation correction should model effective/inherit-only entries correctly, consider the two observed app-package SIDs only as read-only readers, and preserve rejection of effective untrusted writes, ownership changes, reparse points and image mismatches. Creator Owner must not simply be added as a trusted writer. Qualify standard ACL cases and unsafe counterexamples, rerun this read-only check, then build/hash new candidate artifacts before protected testing.

No validator or ACL was changed in this preparation-only assessment. The existing candidate remains intact but fails this real-environment preflight. Password-free direct vendor tests are a separate gate; they do not demonstrate that the protected controller can execute.

## Official CLI and interface coordination

The [vendor's supported parameter list](https://getcoldturkey.com/support/user-guide/#part-commands) distinguishes named unlocked Start/Stop from password locks. Password operations require Pro. No supported block-list/status/content query, secret-on-stdin transport or service/Session 0 guarantee is documented there. These are documentation findings; runtime support and license entitlement remain unverified.

Windows CLI use requires the owner to finish editing and exit both the management interface and tray. A supported way to guarantee automatic transitions while that interface stays open has not been established. Safest coordination:

1. Choose a maintenance/editing window; do not automatically end Work or fabricate Off Duty.
2. While the UI is open, report pending transitions and retain current intent. Never send close/kill input or assume edits are saved.
3. The owner saves and exits voluntarily. Leave vendor background helpers and services running.
4. Reconcile only the latest still-authorized state. Do not replay an expired meal/Free Period release, extend an allowance, or compensate by changing the wallet.
5. During approved tests, check external enforcement after the transition. A queued desired state or exit-zero receipt does not prove a block is active.

The existing controller implements UI deferral and bounded grants. A process check cannot eliminate an interface-open race or guarantee when the owner will finish editing. Delay can affect blocking as well as release. If uninterrupted management access and guaranteed instant transitions are both mandatory, this CLI cannot presently establish both; obtain a vendor-supported alternative or accept a different operational requirement. No undocumented databases, global app-password changes, UI automation or force-closing workaround is proposed.

## Security and service readiness

| Boundary | Supported assessment | Remaining condition |
| --- | --- | --- |
| Credential storage | The controller uses service-user DPAPI plus independent RSA/PFX escrow, not frontend storage or ordinary Settings passwords | No live vault exists; actual virtual-account profile/DPAPI and separate recovery access need native qualification. [DPAPI](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata) is not an administrator-proof boundary. |
| Password execution | No shell, pinned vendor image, restricted child process/thread DACL, null standard handles, zeroizing buffers, sanitized receipts | Vendor arguments still contain the password. Privileged administrators, EDR/kernel software and vendor logging remain risks. [Windows process security](https://learn.microsoft.com/en-us/windows/win32/procthread/process-security-and-access-rights) does not make the machine administrator powerless. |
| IPC/impersonation | Local pipe checks PID, SID, session, path and executable hash; ordinary client cannot provision, activate, recover or probe managed blocks | Live service-to-client and client-to-service checks under distinct Windows accounts are unverified. The failed Session 0 process inspection illustrates why metadata rights must be tested without granting memory/handle/control rights. Do not remove peer pinning merely to make it connect. |
| State authorization | Ordered session transitions, active builtin claims, bounded windows/caps, Salah precedence and persistent idempotency | Renderer/native-client intent is not cryptographic proof of genuine Work or an independently attested wallet. Same-account injection and intentionally authorized early Off Duty/debt/grace transitions remain limits. |
| Installation | Packaging and rollback were synthetically qualified; installer defaults to disabled/stopped/mock-only | Administrative authorization, distinct recovery identity, protected staging and the ACL-validator correction are missing prerequisites. Nothing was installed. |
| Service restart | SCM failure-restart policy and durable pending/unknown handling are implemented | Actual service crash/reboot, vendor state persistence and license/session scope must be observed in a VM. An unknown dispatch is not automatically replayed. |
| Recovery | Delayed online recovery and independent offline kit exist; per-target pending/receipt records are non-overwriting | Prove decryption and observed release for every test target with the service unavailable before any meaningful restriction. A receipt alone is insufficient. |

The intended identity is `NT SERVICE\JEQQIWorkProtection` in Session 0, with a different recovery administrator and an ordinary client. [Session 0 isolation](https://learn.microsoft.com/en-us/windows/win32/services/service-changes-for-windows-vista) does not establish that the vendor CLI can access the same license/configuration there. Never use LocalSystem or ordinary-user impersonation as an unreviewed workaround for a scope failure.

The strongest supportable approach is an ordinary non-administrator account, protected/pinned service and files, separately controlled recovery administration, recoverable encrypted credentials and verified non-overlapping block contents. It resists casual UI/password retrieval attempts; it cannot guarantee tamper resistance against the administrator or a compromised authorized publisher. If those limits are unacceptable, activation remains blocked even after functional tests pass.

## Explicit approval gates

Every gate is separate. Passing or approving one never authorizes the next. No gate below has been approved by this preparation request except the read-only Gate 1.

| Gate | Authorized scope when separately approved | Rollback prerequisite before action | Required exit evidence |
| --- | --- | --- | --- |
| 1. Read-only assessment | This report's metadata/hash/ACL/code/documentation inspection | No existing-state changes; retain evidence | Complete, including the confirmed vendor-validation failure and inaccessible Session 0 identity. |
| 2. Disposable unlocked tests | Owner creates four new harmless unlocked blocks; exact password-free vendor operations only | VM snapshot or separately approved quiet host window; manual unlocked Stop/removal available; original blocks/settings untouched | Each sentinel blocks and releases independently; actual child outcomes recorded; all four end disabled/unlocked. |
| 3. Protected controller/password tests | Correct/requalify candidate first. Then separately approved VM-only disabled mock service, account/IPC checks, and explicit escrow/password qualification | Protected staging and rollback plan; independent recovery administrator and encrypted PFX; snapshot before privileged changes | Real service SID/profile works; ordinary impersonation denied; harmless password target starts/stops; no argument/log exposure through the tested ordinary-user channels. |
| 4. Recovery verification | Explicit VM online/offline recovery and controller-failure exercises | Keep escrow, PFX, recovery executable and independent kit; never delete them while state is unknown | Recover each protected test target without the running client/controller or service profile; verify actual release and preserved unrelated blocks. |
| 5. Work/Break/meal/Free integration | Isolated Dev, fake productivity records and approved test targets only | Gates 3/4 accepted; scope, caps, mappings and overlapping-block review bound to exact candidate hashes | Full state matrix, expiry, restart/sleep/reflow and accounting preservation observed; no real history or sync. |
| 6. Production installation | Separate future release, signing, host deployment and owner-local installation approval | Fresh verified production backup, rollback package, session/Salah/reset preflight and time-aware accounting reconciliation | Approved production-capable client installed and reconciled. Installation does not itself authorize real-data uploads or unattended activation. |

Gate 3 should be staged internally: install mock/disabled first; independently authorize key/vault preparation second; approve one harmless password-lock probe only after encrypted recovery decryption succeeds. Do not use a new password lock merely to find out whether recovery exists. Gates 3-5 belong in a disposable VM first; VM success does not authorize host service deployment.

## Gate 2: prepared disposable unlocked procedure

Declarative plan: [cold-turkey-disposable-unlocked-plan.json](cold-turkey-disposable-unlocked-plan.json).

SHA-256: `740B33D65BEBEF539007CE046867C20753478A1675BA2A7B8DA6ABA37A4DFE42`.

It defines four proposed blocks and eight single operations. **No block was created, no executor is included and no operation was run.** The names must be confirmed unused in the vendor UI before creating them:

| Role | Exact new block name | Only proposed website rule |
| --- | --- | --- |
| Initial CLI probe | JEQQI Qualification Probe 20261106 | `example.org/jeqqi-probe-readiness` |
| General role | JEQQI Qualification General 20261106 | `example.com/jeqqi-general-readiness` |
| YouTube role | JEQQI Qualification YouTube 20261106 | `example.org/jeqqi-youtube-readiness` |
| Recreation role | JEQQI Qualification Recreation 20261106 | `example.com/jeqqi-recreation-readiness` |

These [IANA example domains](https://www.iana.org/help/example-domains) are documentation fixtures, not production service dependencies. Verify a usable baseline response first; they offer no availability guarantee. A network failure or ordinary 404 is not Cold Turkey enforcement. Require the vendor's actual block indication. URL-path matching must be verified, not assumed.

Before the first Start: owner reviews every new block as disabled, unlocked, continuous with no schedule, automatic lock, allowance, applications, broad host wildcard or global settings change. Inspect existing global extension/browser policies for side effects; stop rather than disable safeguards to make a test pass. Do not include Windows administration, terminals, editors, browsers as applications, recovery tools or existing productivity websites. Preserve before-state via the vendor's normal UI/export facilities or VM snapshot; do not open or copy live credential/database contents for this audit.

After explicit Gate 2 approval, run the plan one operation at a time: first the probe Start/observe/Stop/observe, then each role independently. Each command has only `-start` or `-stop` and its exact new block name. No `-password`, `-lock`, `-random-text`, `-toggle` or `-add` is permitted. In particular, **do not use controller `--probe-start` or `--managed-probe-start` here: those are password operations.**

The later execution wrapper must wait for the actual GUI-subsystem CLI child process, record its real exit code and elapsed time, and bound the wait at 15 seconds. Do not infer completion from PowerShell returning a prompt or a stale `$LASTEXITCODE`. Suppress raw vendor stdout/stderr and record sanitized metadata only. A timeout/nonzero/ambiguous outcome stops the sequence for inspection, without automatic retry or killing the vendor process. Exit-zero must be paired with browser/GUI enforcement and release observations.

Rollback: stop only newly created, confirmed-unlocked targets; owner verifies all are disabled/unlocked, then removes only those temporary blocks. Keep the before/after record. Do not restore a whole vendor database, delete existing blocks, change global settings or stop vendor services. A VM snapshot rollback is confined to the disposable guest. No test or reboot occurs on the active production desktop by default.

These sentinels prove distinct category routing, not actual YouTube coverage or game prevention. That distinction remains explicit at Gate 5.

## Gates 3-5: protected and state-based live qualifications

Use the existing preparation/recovery tools only after their separate gate approvals and after the vendor ACL correction. Do not run elevated scripts from this writable checkout. Keep default mock/disabled installation and record its plan hash before any apply operation. The real backend must remain inactive while account, staging, escrow and peer authorization are evaluated.

Before any live password command, first use a **synthetic non-secret canary process** under the intended identities to check ordinary-account process inspection. Never dump a real password-bearing command line, token or vendor output. A passing canary is a bounded check, not proof against every EDR/administrator. Do not disable auditing/monitoring or silently weaken process security. Actual password/PFX prompts are secure local prompts only, never chat, script arguments, environment variables or command history.

Gate 4 recovery must exercise: delayed online authorization; service stopped/disabled; client/controller absent; primary vault/service profile unavailable; independent kit reconstruction on disposable paths; individual target release and interrupted/unknown receipts. Stop only `JEQQIWorkProtection` when explicitly authorized. Do not touch `Power_a17007`, vendor helpers or any unrelated service. Preserve all recovery keys, ciphertext, journals and non-overwriting receipts. The existing uninstall flag `-ConfirmedDesignatedBlockReleased` must mean every designated managed target has been externally verified released; uninstalling the controller does not release a vendor block.

Gate 5 live matrix, using a fake JEQQI profile and the three test-category sentinels:

| Case | Expected external General / YouTube-role / Recreation-role |
| --- | --- |
| Work; Away; Pause; Pause Tracking without a grant | ON / ON / ON |
| Existing authorized Break | Configured Break policy across all three, followed by ON on return to Work |
| Explicitly active permitted meal while tracking is paused | ON / OFF / ON |
| Free Period with recreation only | ON / ON / OFF |
| Free Period with YouTube only | ON / OFF / ON |
| Free Period with YouTube and recreation | ON / OFF / OFF unless General permission is explicitly approved |
| Off Duty | Exact reviewed policy, not an assumed blanket release |
| Salah precedence | ON / ON / ON regardless of other grants |
| Merely planned/custom/missed/skipped/canceled activity; meal/Free overlapping Work | No new release |
| Expired grant, renderer crash, sleep/wake, restart, clock rollback, reflow or moved occurrence | No duplicate/extended grant; latest valid intent only; inspect pending/unknown outcomes |
| Management UI opened during transitions | Deferral is visible; no forced closure or wallet compensation; latest valid state reconciles after voluntary exit |

Repeat each category independently and verify untouched sentinels and unrelated blocks. Record process receipt, external state, occurrence ID, policy/plan revision, journal sequence, cap usage and time. Compare synthetic tasks, wallet/debt/reset records, rewards and history before/after; permitted fake Work earnings must follow the unchanged timer policy, with no controller-generated accounting entries.

Actual YouTube-domain or application coverage requires an additional explicit mapping approval inside Gate 5, in the VM only. A harmless executable fixture can check application blocking; do not substitute a real important game/app or claim a website sentinel proves executable blocking. A real YouTube check must distinguish target and unrelated-block overlap. Do not broaden host blocks or upload actual productivity data for convenience.

Guest service restart/reboot and guest sleep/wake require approval in the gate's scope. Never reboot/suspend the host or restart production for these tests. Functional success cannot waive publisher-trust, password-exposure or recovery requirements.

## Production integration prerequisite

The current [native bridge](../src-tauri/src/work_protection.rs:37) explicitly permits only `com.jeqqi.desktop.dev`. Installing a service alone will not make installed production v0.1.15 a supported controller client. Gate 6 requires a separately reviewed production-capable release and updated executable pins; do not spoof the identifier, copy a Dev binary over production, or turn on hidden settings in the current installation.

Before any later production closure, check actual Work/Break/Away state, mandatory Salah and the next wallet reset boundary. Make and verify a fresh complete backup and rollback package. Defer an unsafe boundary crossing and never reverse legitimate scheduled expiration merely to match balances. No such installation/preflight mutation was performed now.

## Required owner participation and outstanding blockers

Owner actions, at a later chosen safe time:

1. Approve one gate's exact targets, candidate/plan hashes, machine and permitted operations. Approval is not inferred from this report or from passing simulations.
2. Create/review the temporary blocks and verify Pro licensing/extension/global-policy readiness in the vendor interface; no supported create/list query replaces this and Computer Use is prohibited.
3. Save and exit management voluntarily when required, and observe actual blocked/released sentinel pages in the test browser. No takeover of the active desktop is requested.
4. Select a separate elevated recovery administrator and secure staging/VM; supply public identity information only. Handle future private PFX/password prompts locally and keep the recovery copy independently usable.
5. Decide whether deferred UI transitions, privileged argument exposure and the trusted-renderer boundary are acceptable. Do not attest missing qualifications true.
6. Approve any later host deployment or production release separately, after recovery and state integration evidence exists.

Engineering prerequisite, not a missing owner password: correct and requalify the confirmed vendor-ACL validator defect, then issue new hashed candidate artifacts before protected testing. Other unverified blockers are real Pro/license/profile scope, Session 0 execution, ordinary-client server authentication permissions, management/CLI races, actual recovery across all targets and the accepted publisher/administrator threat boundary.

**Current stop point: before Gate 2, every live vendor command, service installation/activation, password provisioning and production deployment.** The prepared plan can be reviewed now; nothing proceeds automatically.

## Evidence and validation scope

Read-only evidence includes `environment.json`, `supplement.json`, `candidate-integrity.json`, `vendor-validator.json`, `vendor-acl-analysis.json`, `vendor-inheritance.json`, `session-zero-service.json` and `jeqqi-service-query.json` in the evidence directory. The failed raw-ACE formatting attempt produced no reliable rows and is not used as evidence; the successful inheritance inspection and direct native-validator result are the basis of the ACL finding. Sandbox-denied metadata access was retried with authorized host read access.

The earlier complete JavaScript/Rust qualifications are reused because no application source changed. Hash checks preserve that checkpoint, but its simulations did not establish this real-environment ACL compatibility. The mandatory English-language gate is rerun for the new report and plan. No app rebuild, signing, installation, commit, push, tag, cloud operation or real enforcement test was performed.
