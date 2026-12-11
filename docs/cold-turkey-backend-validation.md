# Cold Turkey backend validation - November 3, 2026

This continues the existing uncommitted Work Protection implementation. The candidate is **not activation-ready**. No Computer Use, foreground control, actual Cold Turkey Start/Stop, service installation, live block-password generation, production launch/restart, commit, signing or release was performed. Existing unrelated uncommitted browser work was retained.

The [consolidated activation and rollback guide](cold-turkey-backend-activation.md) is the owner procedure for a later separately authorized qualification session. The [conditional-branch inventory](cold-turkey-backend-branches.md) records every explicit guard in the controller, native bridge and packaging tools.

## Implemented backend and limits

| Area | Implementation | Evidence and limit |
| --- | --- | --- |
| Supported commands | Literal enrolled block with official password Start/Stop; exact executable SHA-256; no shell or arbitrary target supplied by IPC. | Argument planning and hidden synthetic process execution qualified. No vendor command was executed. [Official CLI documentation](https://getcoldturkey.com/support/user-guide/#part-commands) requires Pro and a closed Windows interface/tray. |
| State policy | Work, Pause, Away and Salah require blocking; authorized Break and genuinely ended Off Duty request release. | Existing React/timer and controller domain qualifications passed. No accounting implementation was replaced. Existing debt Break and early End Session remain legitimate release paths. |
| Service identity | SCM host under a separate virtual service SID in Session 0; ordinary client and separate elevated recovery administrator are distinct. | Typed enrollment, role, image/hash, session and local-pipe checks qualified. Actual service installation/token behavior is deferred. |
| Credential storage | Service-user DPAPI plus independent RSA-OAEP-SHA256 escrow; create-new durable recovery copy before primary; no frontend credential operation. | Synthetic Windows DPAPI, RSA and independent .NET encrypted-PFX decryption passed. No real password or persistent certificate-store key was created. Actual service-profile DPAPI and certificate-store ACLs remain native qualifications. |
| Process privacy | Private child process/thread DACL at creation, suspended identity check, no inherited handles, null standard handles, restricted environment and zeroizing buffers. | The Windows primitive ran only the qualification fixture. A completion receipt proved the fixture still finished after the controller reported timeout. Timeout neither kills nor automatically repeats an already executing process. Cross-user access denial remains unverified. |
| Logging | Sanitized receipts/status, no argument or vendor-output capture; refusal when known command-line auditing or Sysmon service names are present or inspection fails. | Synthetic privacy refusal happens before credential access. No logging policy was disabled. Unknown EDR, OS/vendor capture and privileged inspection cannot be ruled out independently. |
| IPC | Protected local pipe, OS peer PID/SID/session/image/hash pins, separate roles and elevated recovery checks. | Actual cross-process hidden Windows qualification accepted the enrolled path and denied another path without state changes. Distinct Windows accounts and hostile same-account process injection were not tested. A trusted native client is not tamper-proof against its own account owner. |
| GUI coexistence | Detect the Cold Turkey interface and defer both directions; never close/kill it or discard edits. | Mock deferral passed. Real GUI and CLI races remain native qualifications. Instant transitions while editing are not guaranteed. |
| Persistence | Ordered/idempotent observations, checksummed atomic journal, write-ahead dispatch, unknown-outcome latch, native heartbeat and disconnected-Break lease. | Domain restart, interruption, failures, duplicate messages, backup/restore and separate mock/real journal fingerprints passed. Native Windows reboot/sleep remains deferred. |
| Recovery | Delayed online administrator recovery plus independent offline tool, encrypted kit, explicit sealed-copy selection and auditable non-overwriting receipts. | Escrow interoperability, role gates, disabled/absent-SCM logic and recovery-only filesystem validation are implemented. Recovery validation passed without controller/client binaries. Full real vendor release under recovery identity is not proven. |
| Installation and rollback | Reviewed plan hashes; fixed protected paths; disabled/stopped mock service; separate activation preparation; no automatic provisioning/start; kit export/restore and uninstall retain evidence. | Plan/fake-executor, malformed/duplicate payload, no-overwrite, default gates and PowerShell parser qualifications passed. Actual privileged application was not performed. |

The official CLI necessarily places the password in the vendor process arguments. Different identity and access controls are mitigations, not a guarantee against administrators, kernel software, monitoring or vendor logs. Session 0 support and block/user scope are unknown. If unsupported, this candidate must remain inactive; it must not fall back to ordinary-user execution or force-closing the interface.

Independent escrow removes dependence on the controller journal, intact controller/client binaries and the service DPAPI profile. It cannot guarantee recovery after loss of all keys/copies/passwords, vendor failure or OS/storage loss. Actual machine installation, process privacy and offline release must be demonstrated before activation readiness can be claimed.

## Qualifications and audits

| Check | Result | Evidence under `src-tauri/target/` |
| --- | --- | --- |
| Full JavaScript suite | 2,376 passed across 165 files, including accounting, wallet, history, persistence, backup/restore, frontend and existing integrations. | `work-protection-backend-js-quals.log` |
| Native application Rust | 64 passed; one thread. | `work-protection-backend-app-rust.log` |
| Controller with qualification feature | 44 passed plus the cross-process executable qualification; synthetic vendor fixture only. | `work-protection-backend-quals-final.log` |
| Controller default features | 41 passed plus the cross-process executable qualification. | `work-protection-backend-default-rust.log` |
| Packaging after final refinements | Passed again, including unique required payload names and parser/default-operation gates; zero real SCM/vendor commands and zero live credentials. | `work-protection-backend-package.log` |
| Typecheck | Passed. | `work-protection-backend-typecheck.log` |
| Production frontend build | Passed; existing ineffective dynamic-import warning remains. | `work-protection-backend-production-build.log` |
| Production Dev exclusion | Both main and Settings routes passed: no Dev editor, metadata, shortcuts or layout-storage access. Native Work Protection remains Dev-identity gated. | `work-protection-backend-production-render.log` |
| Final Dev Settings rendering | 60 passed: ten themes, two desktop sizes, disconnected/mock/simulated-service states. No overflow, stretched icons, obsolete School controls, native command dispatch or state-observation writes from Settings. Service receipt screenshot inspected. | `work-protection-backend-rendered.log`, `work-protection-rendered/results.json` |
| Locked builds | Production frontend and isolated Dev/controller/recovery builds completed successfully with locked Cargo dependencies and one build job. No executables launched. | `work-protection-backend-dev-build.log` |
| English-language gate | Passed with no violations, including PowerShell modules. | `work-protection-backend-language.log` |
| Whitespace check | Passed; existing line-ending notices only. | `work-protection-backend-diff-check.log` |
| npm security audit | Zero vulnerabilities. | `work-protection-backend-npm-audit.json` |
| Application RustSec audit | Zero reportable vulnerabilities; seven existing informational warnings below. | `work-protection-backend-cargo-audit.json` |
| Controller RustSec audit | Zero vulnerabilities and zero warnings. | `work-protection-backend-controller-audit.json` |

The full JavaScript run preceded the last packaging refinements; the affected packaging qualification was rerun afterward. Controller qualifications were rerun after strengthening the timeout completion evidence. All qualifications used synthetic records, credentials or disposable paths. No mock result establishes actual Cold Turkey enforcement.

Known synthetic credential values were absent from captured controller/application qualification logs. This does not establish the privacy of vendor, OS or monitoring logs during a real CLI invocation, which was prohibited in this task. The key-export tool uses AES256-SHA256 encrypted PFX, refuses an existing pending receipt and requests the official `Export-PfxCertificate -NoClobber` behavior; its real certificate-store operation remains deferred.

Existing application RustSec warnings: unmaintained `proc-macro-error` 1.0.4 (`RUSTSEC-2024-0370`), `zbus_names` 4.3.4 (`RUSTSEC-2026-0371`), `zvariant` 5.15.0 (`RUSTSEC-2026-0370`) and `zvariant_derive` 5.15.0 (`RUSTSEC-2026-0372`); `glib` 0.18.5 unsoundness notice (`RUSTSEC-2024-0429`); yanked `async-executor` 1.14.0 and `yoke-derive` 0.8.3. No unrelated dependency update was made. The controller reuses the application's existing base64 version.

## Files and preservation

The backend additions are `controller/src/{enrollment,native,vault,service,client}.rs`, the updated existing controller policy/CLI/IPC/secret modules and recovery executable, qualification-only fixture, controller qualification files and `controller/scripts/`. The scripts cover package creation, reviewed installation, recovery-key creation, encrypted recovery verification, activation preparation, client linking, offline recovery, independent kit export/restore and evidence-preserving uninstall.

Integration changes are confined to the existing Dev bridge at `src-tauri/src/work_protection.rs`, Work Protection Settings, its rendered qualification, the isolated build helper and `.psm1` coverage in the mandatory English-language gate. App/controller Cargo manifests and lockfiles record the local controller dependency and required Windows features. The existing layout inventory was refreshed after Settings copy changes.

Application identity remains `com.jeqqi.desktop`, version `0.1.13`; the separate Dev identity remains `com.jeqqi.desktop.dev`. HEAD remains `ad9f3793181e946e659beeaecd83c65da09dc2d1`. Work is uncommitted. The installed executable SHA-256 remains `1EC7D0FE6EF5ACC22666BE39A6FCABD62C0AEDF279A7201DC14AD62275026A6B`. No operation targeted installed production records or actual Cold Turkey configuration. No profile restore, reset or accounting mutation was performed; natural activity in the running production application was not frozen or compared as immutable data.

## Fresh isolated artifacts - not launched

Directory: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\work-protection-artifacts-20261103T163957Z`.

| Artifact | SHA-256 |
| --- | --- |
| `jeqqi-dev-work-protection-20261103T163957Z.exe` | `EAA6E5996177DC287525E2E1A4FBEEBDC889F2C88949E5E95ABB4DA9BA9838CB` |
| `jeqqi-work-protection.exe` | `1657E917657E7655D8B1C72E6F3E99E4F723F20C6EE47E48217DF04DA640841E` |
| `jeqqi-work-protection-recovery.exe` | `3619AD4BC6FD78E8169C5038CFC56EFC5946AB5B31563F6D2DFFE846E610C8FC` |

The Dev executable reports product `J.E.Q.Q.I. Dev`, version `0.1.13`, and is unsigned. The directory also contains `artifacts.json`, `service-tools/`, its `service-tools.json` hash manifest, and `OWNER-ACTIVATION.md`. All executable hashes, service-tool hashes and the guide were verified against final source/build output. The qualification-only vendor fixture is absent. No installer, signature, updater manifest or production package was generated.

The remaining work requires a later authorized disposable Windows activation session: protected service installation, distinct account access checks, actual virtual-account DPAPI, Session 0/vendor block scope, GUI coexistence, monitoring exposure, sleep/wake/reboot and an independently observed recovery/release/rollback. These are not recorded as passing. Do not enable real Work protection before they pass.
