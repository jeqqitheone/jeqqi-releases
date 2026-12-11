# Cold Turkey selective Work Protection validation

Date: November 6, 2026. This is an uncommitted development candidate based on installed/source version 0.1.15, not a production release.

## Overall result

Independent implementation and synthetic qualifications are complete within the existing architecture. **Real Cold Turkey enforcement is unverified; activation is blocked.** No service was installed, no live password was provisioned, no vendor Start/Stop command ran, no foreground application was controlled, and no finished executable was launched. Production v0.1.15 remains running separately.

The consolidated later-session procedure is [cold-turkey-selective-activation.md](cold-turkey-selective-activation.md). It includes qualification, protected staging, installation, activation, recovery and rollback. Do not run it during productive Work or treat this report as permission to activate.

## Main-task checklist

| Phase | Result |
| --- | --- |
| Existing implementation audit | Complete: reused the controller, IPC, journaling, service host, credential vault and independent recovery; did not replace wallet or timer logic. |
| Official CLI backend | Prepared and compiled; exact named password Start/Stop only. Real vendor execution remains unverified. |
| Separate restriction categories | Implemented General, YouTube and optional recreation targets with a strict allowlist. Unrelated blocks are never targets. Actual content overlap must be inspected natively. |
| State priority and authorization | Implemented and qualified using synthetic transitions, active builtin identities, protected policy, caps and persistent reservations. Renderer intent remains a documented trust boundary. |
| Password protection | Existing DPAPI/escrow and process restrictions retained and qualified where independently possible. Vendor command-argument exposure cannot be eliminated by this API. |
| Protected controller/service preparation | Updated, built and qualified with mocks. Installation remains stopped/disabled/mock-only by default. No service installed. |
| Emergency recovery | Extended to every designated target with individual offline receipts and independent escrow; actual vendor recovery and rollback remain mandatory native gates. |
| Adaptive Schedule integration | Connected resolved schedules and actual activity state through native IPC. Handles revisions, stable cross-day identities, expiry and separate YouTube/recreation requests. |
| Settings interface | Connection, managed targets, access rules, protection and expandable diagnostics implemented. Saving a proposal cannot change privileged policy or activate enforcement. |
| Automated validation | Passed final JavaScript, Rust, IPC, persistence, accounting, rendered, production-exclusion and audit checks described below. |
| Development isolation | Production binary/process retained; no production profile operations, live commands, account changes, synchronization enablement or uploads. |
| Fresh artifacts and activation guide | Built unsigned isolated Dev/controller outputs without launch; final hashes appear below. Live activation is not ready. |

## Before and after

| Area | Existing checkpoint | Completed changes |
| --- | --- | --- |
| Controller state | One named block, persistent intent, ordered observations and recovery | Reused per-target state engine; group intent journal coordinates the allowlisted targets, blocks before releases and latches interrupted fanout for owner recovery. |
| CLI outcomes | Nonzero vendor exit was treated as retryable rejection | Nonzero/timeout outcomes are unknown and cannot automatically replay. Only known pre-dispatch deferrals retry. Exit zero remains explicitly unverified external state. |
| Selective access | Adaptive output was a non-authoritative YouTube preview | Canonical resolved-window publication and active builtin claims now reach the independently authorized controller. Meals release YouTube only; Free Period recreation can be requested without YouTube. |
| Scheduling changes | Existing recurrence, reflow, fasting and DST planner | Reused its absolute resolved times and stable occurrence UID. Changed windows revoke grants; unchanged windows retain hard ends. Custom, missed, skipped, canceled and disabled activity requests do not grant access. |
| Grant persistence | No selective allowance journal | One-use occurrence IDs, rolling-24-hour reservations, hard ends, protected caps, checksums, write-before-fanout markers and explicit archival bounds. Cancellation cannot replenish allowance. No wallet transactions are created. |
| Renderer/native heartbeat | Native intent could continue renewing a cached Break without renderer liveness | Two-second renderer publication, native ten-second heartbeat, fifteen-second monotonic and wall-clock liveness limit, and existing sixty-second service lease. Sleep/clock rollback cannot renew stale intent. |
| Async client polling | Added plan hashing introduced repeated asynchronous work and a disposed-publisher race | One-entry canonical digest cache, cancellation before IPC after unmount, and observation capture from current state after hashing. Late hashing cannot publish an old Break. |
| Release deadline | Group plan decided before preceding CLI commands | Eligibility is checked again before each real release, including after a slow restrictive command. |
| Recovery | Single-target online/offline flow and harmless qualification probe | All-target online/offline recovery, per-target non-overwriting audits, and explicit administrator-only managed-target probes after verified escrow, allowing native qualification before activation. |
| Settings | Single block setup and technical diagnostics | Clear target/access proposal sections, separate Free permissions, caps, connection status and bounded sanitized logs. Existing schedule preview-only copy now describes controller requests accurately. |

Legacy single-target enrollments omit the optional policy field during serialization, preserving their fingerprint. Selective enrollments reject the old Observe endpoint. The legacy School YouTube runtime and backup safeguards remain nonprivileged; no direct CLI capability was restored. Protected policy changes still require owner-controlled enrollment, not ordinary Settings edits.

## Access matrix

| Actual state | General | YouTube | Recreation |
| --- | --- | --- | --- |
| Work / Away / Pause | ON | ON | ON |
| Pause Tracking without a valid active grant | ON | ON | ON |
| Authorized existing Break | Protected Break permission | Same | Same |
| Active builtin meal while tracking is paused | ON | OFF only if requested and protected meal policy permits | ON |
| Active builtin Free Period | Separately configured | Separately configured and requested | Separately configured |
| Idle / proper Off Duty | Explicit policy | Explicit policy plus valid activity permission | Explicit policy plus valid Free permission |
| Mandatory Salah | ON | ON | ON |

The optional absent recreation target is never operated on. A pre-existing Off Duty permission is independent of meal permission. Scheduling alone never ends Work or invents Break credit. Existing legitimate debt/grace Breaks and early session ending are preserved; this controller does not impose a new earnings policy.

## Qualification results

| Check | Verified result |
| --- | --- |
| Full JavaScript suite | 2,587 passed across 181 files, using four workers and unchanged qualification timeouts. Includes accounting, wallet resets/carryover/debt, history, backup/restore and schedule regression coverage. |
| App Rust | 68 passed, including synthetic Credential Manager and renderer liveness/sleep/clock checks. |
| Controller Rust, qualification features | 69 passed plus both separate Windows cross-process harnesses. |
| Controller Rust, default features | 66 passed plus both separate Windows cross-process harnesses. |
| Windows IPC harnesses | Pinned image accepted; alternate executable denied without mutation. Selective publication accepted and a synthetic meal released only YouTube. This is not a live two-account service qualification. |
| Settings rendering | 60 headless scenarios: ten presets, two desktop sizes and disconnected/mock/service responses. Actual clicks save only proposals, enrolled controls stay disabled, logs wrap, and no legacy command is sent. |
| Dashboard rendering | Three Dev and three production desktop interaction scenarios at 1920x1000, 1382x726 and 1000x700. Header/calendar/navigation and internal scrolling remain intact. |
| Production Dev exclusion | Main, Settings and Adaptive Schedule pages passed: no Dev metadata, editor, shortcuts or layout-storage access. Native bridge still rejects the production identifier. |
| Final UI copy checks | 16 affected UI, layout-inventory and packaging quals passed after the display-only log separator correction. |
| Typecheck and Vite | Passed; production and isolated Dev bundles built. |
| Locked Windows compilation | App Rust and both controller feature sets compiled; isolated release artifacts built with locked dependencies and one Cargo build job. |
| Package/rollback preparation | Mock executor and parser qualifications passed; no SCM control, installation, real key generation or vendor commands. |
| Language | Mandatory gate passed during full qualifications and builds; final documentation gate recorded below. |

The first sandboxed native runs could not access DPAPI/Credential Manager. The identical synthetic qualifications passed with authorized host access. A concurrent JavaScript run exposed polling/timing failures; the polling defects were corrected and the full suite passed without increasing timeouts. A new delayed-hash qualification proves fresh-state publication and unmount cancellation. Screenshot review caught question-mark log separators; ASCII separators were then rendered and asserted before refreshing the artifact.

Rendered checks used headless isolated Edge profiles, fake records, mocked Tauri operations and external-network blocking. No Computer Use, desktop input, native app launch, real Salah lock or Adhan was used. Modeled sleep/wake and synthetic private-process tests are not a real Windows suspension/reboot or Cold Turkey enforcement test.

## Security and compatibility assessment

The [official CLI](https://getcoldturkey.com/support/user-guide/#part-commands) requires the Windows interface and tray to be exited and supports Pro password Start/Stop. The installed signed vendor image inspected read-only is 4.9.0.0, SHA-256 `5BC434B593D219D3686A403296D02E3D163234504900CE94FA04A6B2E982D509`. License, block existence/content and real Session 0 scope were not verified. No supported list/status/content query or alternative secret transport was found in that documentation.

Keeping the management UI open can defer both blocking and release. The candidate never closes it or extends wallet credit to compensate. Simultaneous uninterrupted editing and guaranteed automatic CLI transitions cannot be promised.

A separate service identity, protected files, pinned local IPC and restricted child-process access reduce casual exposure. The password still exists in vendor arguments. [Windows process access controls](https://learn.microsoft.com/en-us/windows/win32/procthread/process-security-and-access-rights) do not defeat privileged administrators, kernel software, EDR or vendor logging. Known monitoring causes refusal; no monitoring is disabled, and detection is not exhaustive.

Pinned native publication is not an independent proof of genuine Work or untampered renderer intent. Same-account process/renderer injection may forge eligible builtin/timer claims within protected limits. Existing legitimate Off Duty/debt/grace transitions remain available by design. Stronger self-tamper guarantees require a separately trusted authority or an explicitly accepted narrower threat model. The extra activation evidence gates must not be checked true merely because mock tests passed.

Real activation remains blocked until a later approved VM session establishes actual service installation/identity, service-profile DPAPI, block scope, Pro access, argument inspection, management coexistence, sleep/wake/reboot, all-target release and independent recovery/rollback. If the vendor API cannot meet these constraints, use a vendor-supported alternative or revise the requirement; do not move password execution into the ordinary account or patch vendor data.

## Dependency audits

npm: zero vulnerabilities at every severity. Controller RustSec: zero vulnerabilities and zero warnings. Application RustSec: zero reportable vulnerabilities; seven existing warnings remain: unmaintained `proc-macro-error 1.0.4`, `zbus_names 4.3.4`, `zvariant 5.15.0`, `zvariant_derive 5.15.0`; `glib 0.18.5` unsoundness notice; yanked `async-executor 1.14.0` and `yoke-derive 0.8.3`. Only `yoke-derive` from this warning list is in the previously verified locked Windows dependency tree. No dependency versions changed in this batch.

RustSec database: `309392b18f6b17022f82c701f300433126901068`, updated November 6, 2026, 1,422 advisories. Evidence: `src-tauri/target/protection-{npm,app,controller}-audit.json`. Existing module-type, experimental-transform and ineffective-dynamic-import build warnings are retained rather than reported as clean output.

## Preservation and scope

Installed production remains v0.1.15 with SHA-256 `A7D54EFBC1BF3F8343E52932D928E407F7B4FA7C1ABD1076FF713A113CA5FF59` and the same PID 47708. No installed production profile was opened or modified by this batch. Its own natural ongoing accounting was not frozen or compared as immutable data. There was no production restart, wallet correction/reset, history rewrite, profile restore, cloud synchronization enablement or productivity upload.

The application identity remains `com.jeqqi.desktop`; Dev remains `com.jeqqi.desktop.dev`. Version remains 0.1.15. HEAD remains `ad9f3793181e946e659beeaecd83c65da09dc2d1`. Existing uncommitted work was retained. Nothing was committed, signed, installed, published, pushed or tagged. No live service/password/certificate/account permissions were provisioned.

Existing standalone source comments were preserved, including original line-ending style where a prior candidate supplied it. The explicit branch inventory is [cold-turkey-selective-branches.md](cold-turkey-selective-branches.md); it includes pre-existing branches in touched modules as a review superset.

## Files touched by this request

The wider Git worktree also contains earlier approved uncommitted work. This batch's source/tool/qualification files are:

- `controller/Cargo.toml`
- `controller/src/lib.rs`
- `controller/src/access.rs`
- `controller/src/group.rs`
- `controller/src/cold_turkey.rs`
- `controller/src/enrollment.rs`
- `controller/src/native.rs`
- `controller/src/pipe.rs`
- `controller/src/service.rs`
- `controller/src/main.rs`
- `controller/src/bin/jeqqi-work-protection-recovery.rs`
- `controller/tests/access.rs`
- `controller/tests/group.rs`
- `controller/tests/access_pipe.rs`
- `controller/tests/service_authorization.rs`
- `controller/scripts/New-ProtectionPackage.ps1`
- `controller/examples/access-policy.json`
- `src-tauri/src/work_protection.rs`
- `src/frontend/utils/protection-access.ts`
- `src/frontend/utils/work-protection.ts`
- `src/frontend/hooks/useWorkProtection.ts`
- `src/frontend/components/ProtectionAccess.tsx`
- `src/frontend/components/ColdTurkeySection.tsx`
- `src/frontend/components/settings-layout.css`
- `quals/protection-access.qual.ts`
- `quals/protection-heartbeat.qual.tsx`
- `quals/work-protection.qual.tsx`
- `quals/element-inventory.qual.ts`
- `scripts/refresh-element-inventory.mts`
- `scripts/qual-work-protection-rendered.mts`
- `scripts/build-work-protection-dev.ps1`
- `docs/element-layout-source-inventory.json`
- `src/frontend/components/AdaptiveSchedule.tsx`
- `src/frontend/components/ScheduleActivityEditor.tsx`
- `controller/scripts/Uninstall-ProtectionService.ps1`

New documentation: this report, `docs/cold-turkey-selective-activation.md` and `docs/cold-turkey-selective-branches.md`.

## Fresh artifact verification

Build exit code: **0**. Refreshed artifact directory:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\work-protection-artifacts-20261106T232157Z`

| Artifact | SHA-256 | Bytes |
| --- | --- | --- |
| `jeqqi-dev-work-protection-20261106T232157Z.exe` | `CF2E25D6A8480EC3349C9AE67250B9063E7B8F188977F8531C7C27F814BFF643` | 24,545,792 |
| `jeqqi-work-protection.exe` | `6F7C0287337600E5D8856C5F919C41D01074F454E78C3874DE7153B3548C2083` | 1,188,864 |
| `jeqqi-work-protection-recovery.exe` | `D240BB1F7791EF0E3AC7DB30D3109C72C9EB6DA89A0CBAE513A9C6A1F27BFD6F` | 542,720 |

The Dev executable reports `J.E.Q.Q.I. Dev`, version `0.1.15`. All three executables are unsigned (`NotSigned`) and were not launched. No installer, updater artifact or qualification-only vendor fixture is included. The two controller hashes match the preceding build; only the Dev artifact changed after the display correction and its unique binary name.

All 424 input-file hashes remained unchanged throughout the build and passed a final comparison. All 11 copied service tools, the activation guide and disabled policy template match their source hashes. `artifacts.json`, `source-hashes.json` and `service-tools.json` are retained in the directory. The earlier `20261106T231425Z` checkpoint remains preserved and is superseded by this refreshed candidate.

The final mandatory language gate checked 929 files and 271 changed files: zero violations, with 15 intentional quoted examples. The final artifacts and documentation are copied together for later owner review; this does not authorize activation.
