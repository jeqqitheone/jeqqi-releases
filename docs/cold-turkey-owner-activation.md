# Work Protection: owner activation guide

This document records the earlier mock-only checkpoint. The current consolidated guide is [Cold Turkey backend activation](cold-turkey-backend-activation.md); use that guide for the new backend candidate.

Status: development implementation with mock-only executables. Live activation is not authorized and is not available through these artifacts. No production profile, installed Cold Turkey block, service, registry value, password lock, or account permission was changed.

## Supported Cold Turkey behavior

The [official Cold Turkey user guide](https://getcoldturkey.com/support/user-guide/#part-commands) documents `-start "Block Name" -password X` and `-stop "Block Name" -password X` for Pro password locks. The password cannot contain spaces or quotes. Windows CLI use requires closing the interface and exiting the tray. There is no documented concurrent-GUI exception or query that proves a zero-exit command actually changed the external block.

The controller targets one literal block. It never adds websites, edits schedules, stops another block, closes a GUI, or kills a Cold Turkey process. Its password adapter checks the interface prerequisite before retrieving a credential. An open interface defers a request and retries at most once per five seconds. Later session state replaces stale pending intent. A timeout is an unknown outcome and requires owner recovery, rather than automatic repeated unlocking.

Normal Cold Turkey management remains possible. Finish editing and exit its tray when transition commands are pending. Blocking or unblocking cannot be promised while that interface remains open. No changes are discarded automatically. The installed Cold Turkey edition, version and actual block behavior still require an owner-scheduled native qualification.

## Implementation and state policy

`controller/` is an independent Rust controller with no network listener. Its Windows pipe rejects remote clients, restricts its DACL to SYSTEM and the enrolled local account, checks the OS-reported peer PID, SID, session, canonical executable path and SHA-256, and enforces bounded frames and deadlines. The client also pins the controller image and verifies the OS-reported server PID. Status messages contain no credential or productivity records. Recovery uses a separately pinned executable and an elevated token.

The native Tauri bridge is restricted to `com.jeqqi.desktop.dev`. The main dashboard observes the actual timer state; Settings only reads status. There is no arbitrary Start, Stop, target-block or password command in the new protocol. The old raw Cold Turkey request permission has been removed from the active frontend capability. Existing adapter and legacy School code are retained only for compatibility and isolated regression qualifications; the active main page and Settings do not import their command workflows.

| Actual session state | Requested protection |
| --- | --- |
| Work | Blocked |
| Break, including the application's existing grace/debt continuation | Unblocked |
| Pause Tracking | Blocked |
| Away | Blocked |
| Idle or properly ended Off Duty | Unblocked |
| Mandatory Salah pause | Blocked; accounting remains managed by the existing Salah engine |

Existing Break accounting permits continued borrowing and existing End Session has no minimum Work requirement. These behaviors are preserved. Repeatedly using a legitimate Break or End Session can therefore still provide access. This feature does not claim to prevent those policy-authorized choices. Changing that would require a separate owner-approved policy.

A new journal cannot enroll directly into an unaudited Break. Resume Work before first enrollment. Ongoing transitions require the same session, ordered fresh messages, valid boundaries, and an end timestamp before releasing an active session to Off Duty. Pause and Away alone never release restrictions. A separately authenticated transition to Break remains subject to the application's existing timer rules, including Break from another active mode; no credit threshold was added.

## Persistence and background operation

The controller persists a checksummed, schema-validated journal atomically before dispatch. Receipts and recovery actions are audited. Duplicate sequence IDs must have identical content. Heartbeats do not add another transition or command. Corrupted or unsupported journals fail loudly without reset. Checksums detect accidental corruption; they are not authentication against someone who can rewrite the journal.

The Tauri host caches the latest intent and renews it every ten seconds on a native thread, independently of minimized WebView timers. It never launches the controller. Pending observations and heartbeats are serialized so an older Break cannot overwrite a newer Work or Salah transition. Disconnected requests retain the latest intent for retry. A controller process restart loads its last journal. Work/Pause/Away remain blocked after loss of the host. A disconnected Break requests blocking after its 60-second connection lease; a resumed authenticated host can renew the legitimate Break. Off Duty stays released. These are protection-state changes only; the controller has no accounting write path.

An intent interrupted between CLI dispatch and durable receipt has an unknowable external outcome. Exactly-once external execution across that crash window is not supported by Cold Turkey's documented CLI. The controller latches uncertainty and does not replay the action. It never claims that the external block is verified from an exit code alone.

Automatic Windows startup and service crash restart are not installed. A future separately authorized deployment must choose a service identity, configure Service Control Manager recovery and startup, protect its files, and qualify cold boot, sleep/wake, native app closing and external CLI outcomes. Mock qualification of these state transitions is not verification of actual Windows service recovery or real Cold Turkey enforcement.

## Password and administrator threat model

The library includes a 256-bit cryptographically random password generator and zeroizing credential ownership. The generator is not exposed by any command and was not used to create a live password. All credential qualifications use named synthetic values. User-scoped DPAPI protection is implemented and qualified in memory; it does not use machine-wide DPAPI. No live credential file exists.

[Microsoft DPAPI documentation](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata) explains the account scope. Storing a password under the same interactive account does not hide it from other processes acting as that account. A real protected deployment needs a separate service identity and a restrictive directory/file DACL for its journal, encrypted secret, binaries and enrollment manifest. Do not use an interactive user's Credential Manager as a claimed boundary against that same user.

Cold Turkey requires the plaintext password in process arguments. [Win32_Process](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-process) exposes a CommandLine property, subject to Windows access checks. Encryption at rest and zeroizing memory do not conceal the child's argument string from sufficiently privileged inspection. A same-account process may have inspection rights; an administrator can ultimately inspect or replace processes and files. Different-identity process inspection and privilege boundaries must be qualified in a disposable Windows account before enabling a live backend. This development does not claim administrator-proof or injection-proof protection.

The mock pins assume the current user/session and owner-writable development artifacts. They are not production service enrollment. Stronger protection needs administrator-owned immutable pins and service files, explicit client/service identity enrollment across Windows sessions, and a separately controlled administrator or trusted third party. The controller's validated session mirror is not a new tamper-resistant Work accounting engine; malicious modification of the trusted application's state is outside the casual-override boundary. Real activation must audit native authority and signed-code/injection assumptions rather than trusting arbitrary frontend mode strings.

## Emergency recovery

The separate recovery executable offers request and completion operations, never password display. The controller requires a pinned recovery image, a real elevated administrator token, a matching incident ID and a 15-minute delay. Both accepted actions enter its audit. Completion targets only the designated block, then latches owner recovery so normal observations cannot silently reactivate it. Reenrollment is a separate owner procedure.

The supplied tool is mock-only. No real recovery password, privileged service or irreversible lock exists. A future live activation must establish and verify administrator-controlled recovery before provisioning a protected block, including recovery when the controller is unavailable. A forgotten password or failed service must not be handled by deleting unrelated blocks. A separately secured rollback copy of the controller journal and owner enrollment is required; restoring productivity accounting is neither necessary nor authorized for protection recovery.

## Isolated development artifacts

Build without launching anything:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-work-protection-dev.ps1
```

The helper uses one Cargo job, the existing isolated identity, locked offline dependencies and unsigned/no-bundle output. It copies a uniquely named Dev application plus the mock controller and recovery client into a timestamped directory under `src-tauri/target/`, verifies SHA-256 copies and writes `artifacts.json`. It never launches them.

For a future separately scheduled mock-only inspection, place all three files together. The controller's explicit invocation is:

```powershell
.\jeqqi-work-protection.exe --mock-pipe C:\path\jeqqi-synthetic-controller-inspection C:\path\jeqqi-dev-work-protection-TIMESTAMP.exe "J.E.Q.Q.I. Work Restrictions"
```

The root must be disposable and contain the synthetic-only marker before reuse. An existing unmarked directory is rejected. This invocation is documentation only; no long-running controller is started by the build helper. The first setup switch is OFF by default and cannot activate real enforcement. Do not run recovery elevated on the working desktop during development.

## Future owner activation checklist — do not execute automatically

1. Schedule a native inspection outside productive Work. Verify the installed Cold Turkey Pro version and documented password CLI behavior against a disposable designated block, including interface-open deferral and actual lock state.
2. Complete a real service deployment/backend and explicit signed native-client authority review. The shipped mock host has no real process runner and cannot enforce a live block. Do not replace it with an unrestricted shell command.
3. Use an administrator-controlled service account, service-only user-scoped DPAPI, protected filesystem ACLs and protected executable hashes. Qualify unauthorized local callers, service-session identity, process-argument visibility, reparse points and binary replacement. Administrator control remains an explicit limitation.
4. Establish independent administrator recovery and rollback first. Verify it synthetically and then on a disposable block. Confirm the 15-minute delay and audit trail without revealing the normal password.
5. Take a verified profile backup. Preserve all deployed settings. Explicitly enroll only the designated Work Restrictions block; never rename, delete, or modify existing unrelated blocks automatically.
6. Generate and seal the live password only inside the service during an approved provisioning ceremony. Never return it through IPC, Settings, logs, crash reports or chat. Verify a reversible Start/Stop round-trip before leaving any real block locked.
7. Qualify real Work/Break/Pause/Away/Off Duty and Salah, normal closing, host/controller crashes, Windows restart, sleep/wake and interface editing. Check accounting invariance independently. Recheck command-line password exposure under an ordinary user and administrator.
8. Approve activation separately. Keep real-data cloud backup and synchronization OFF. Rollback changes only the designated protection enrollment and software; it must not restore or alter productivity accounting.

## Qualification evidence

See `docs/cold-turkey-work-protection-validation.md` and `docs/cold-turkey-branch-audit.md`. Native GUI and real enforcement qualifications are deferred by owner instruction. Successful mock receipts must never be reported as real blocking verification.
