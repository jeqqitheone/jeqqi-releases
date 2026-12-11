# Cold Turkey Work Protection — consolidated owner activation guide

This guide describes the current uncommitted backend candidate. **Nothing is installed or activated. It is not activation-ready.** Development used synthetic credentials, disposable files, mock service operations and hidden qualification processes. The installed Windows J.E.Q.Q.I. v0.1.13 and production records were not changed. Do not execute this guide during productive Work.

## What the candidate implements

- A real Windows CLI environment for the documented Cold Turkey password Start/Stop commands, with an exact enrolled executable hash, literal block argument, no shell and no interactive-user impersonation.
- An SCM service host under `NT SERVICE\JEQQIWorkProtection`, separate normal-user and recovery-administrator identities, protected installation/data directories, pinned local pipe peers and Session 0 server verification.
- A private process/thread DACL established at child creation, no inherited handles, null standard handles, a restricted environment, a suspended identity check before execution, bounded waiting and zeroizing credential buffers. Timeout never causes automatic command replay or termination of an already executing Cold Turkey process.
- User-scoped service DPAPI plus independent RSA-3072/4096 OAEP-SHA256 escrow. The ordinary J.E.Q.Q.I. process receives status only, never the password or vault.
- Durable non-overwriting credential/recovery copies, a verified encrypted PFX backup, administrator-only disposable-block probes, delayed online recovery and independent offline recovery.
- Mock-only, stopped/disabled installation plans, reviewed plan hashes, explicit preparation/activation gates and rollback tools that retain recovery evidence.

The ordinary desktop application remains excluded from live enrollment. The new bridge is available only in the isolated Dev identity. A later production client release and installation would require separate authorization; this backend work does not update v0.1.13.

## Hard limits of the supported CLI

The [official Cold Turkey guide](https://getcoldturkey.com/support/user-guide/#part-commands) documents password-protected Start/Stop for Pro and requires the Windows interface and tray to be exited first. This backend never closes them. An open interface defers transitions and retries safely. Work may therefore wait for blocking, and Break may wait for release, until editing finishes and the interface is exited. Instant transitions while its interface remains open are not established by the official CLI.

The password necessarily appears in the vendor child's argument string. The controller keeps it out of application IPC, settings, source, ordinary logs, environment variables and script arguments, but cannot erase the vendor/OS copy. Different service identity and process access controls mitigate ordinary-account inspection. They do not defeat an administrator, debugger with sufficient privileges, kernel software, EDR or vendor logging. Known command-line auditing and standard Sysmon service names cause execution refusal. No audit policy or monitoring service is disabled. Detection is not a complete inventory of every possible logging product.

Cold Turkey's actual Session 0 behavior, configuration scope, license access and recovery-administrator access remain unverified. If the vendor CLI cannot reach the intended blocks from the service/recovery identities, **stop**. Do not switch password execution into the ordinary user's process, inject into its desktop or force-close the GUI. A vendor-supported API or a revised requirement is then needed.

## State and accounting rules

| State | Desired designated Work block |
| --- | --- |
| Working | ON |
| Authorized Break, including existing grace/debt continuation | OFF |
| Pause Tracking | ON |
| Away | ON |
| Properly ended Off Duty / Idle | OFF |
| Mandatory Salah pause | ON |

The controller never edits tasks, Focus records, timer accounting, debt, wallet resets, rewards, streaks or Salah history. Existing debt Breaks and early End Session remain permitted. Those legitimate choices can release restrictions; this implementation does not invent minimum Work requirements or new Break limits.

The native client renews intent independently of minimized WebView timers. Lost Work/Pause/Away retains a blocked request; a disconnected Break requests blocking after its existing 60-second connection lease. An unknown CLI outcome is latched for deliberate recovery. An exit-zero receipt is not proof of the external block state.

## Prerequisites for a later native qualification session

1. Use a disposable Windows VM first, then schedule an owner-supervised machine qualification outside productive Work. Do not use real productivity records. Keep production J.E.Q.Q.I. v0.1.13 and automatic cloud backup/synchronization untouched.
2. Use a standard normal Windows account and a **different** recovery administrator. An administrator who controls the normal account can ultimately bypass local protection. A trusted third party or separately controlled administrator is required for a stronger impulse barrier. No account or group membership is changed by these scripts.
3. Verify Cold Turkey Pro, the exact vendor executable/version, a reversible designated Work block and a separate harmless continuous qualification block named `JEQQI Qualification …`. Inspect their contents and affected users manually. Do not use Frozen Turkey, desktop-critical applications or unrelated blocks. The CLI provides no supported content query that could replace this inspection.
4. Confirm no other J.E.Q.Q.I. process or integration controls either target. Do not change or delete existing blocks automatically.
5. Review the current artifact hashes and every service-tool hash. Copy the reviewed tools/package into recovery-administrator-controlled staging before elevation or execution. Recheck hashes with trusted Windows `Get-FileHash` **before importing scripts**. Do not execute elevated scripts from a directory writable by the normal account.

The service installer is not signed. Hash review and protected staging are prerequisites, not a substitute for a production signing/deployment review. The build helper produces isolated unsigned artifacts and never launches them.

## Tools and invocation rules

All `.ps1` tools are in `controller/scripts/` and copied to the artifact directory's `service-tools/`. Use owner-local PowerShell with `-NoProfile -ExecutionPolicy Bypass -File` for one invocation; no persistent execution-policy change is needed.

Installation, key setup, client linking, activation preparation, kit export/restore and uninstallation default to a **plan**. Review its `PlanSha256`, then a separately authorized application uses `-Apply -ApprovedPlanSha256 '<exact hash>'`. A plan hash mismatch stops before execution. The recovery verification/decryption scripts require their own explicit flags. None of these steps has been executed against the live system.

### 1. Establish independent recovery first

Run `New-ProtectionRecoveryKey.ps1` as the separate recovery administrator with `-RecoverySid`, `-PfxPath` and `-PublicOutput`. Review its plan before `-Apply`.

The actual future operation creates an RSA recovery certificate, encrypts its exported PFX with a locally entered SecureString password, and restricts its private-key/PFX permissions to SYSTEM and the recovery administrator. It generates no Cold Turkey password and installs no service. Keep the encrypted PFX and its password independently recoverable. No private key, PFX password, certificate-store contents or downloaded credential file belongs in chat or Git.

The public output supplies only `RecoveryPublicKey` and `RecoveryThumbprint` to the package builder. The PFX export/import path was qualified with ephemeral synthetic certificates; actual certificate-store creation and private-key ACLs still require the VM qualification.

### 2. Prepare and install a disabled mock service

Obtain the virtual service SID with the read-only command:

```powershell
sc.exe showsid JEQQIWorkProtection
```

Use `New-ProtectionPackage.ps1` with the reviewed `-ArtifactDirectory`, isolated `-DevExecutable`, official `-ColdTurkeyExecutable`, `-ClientSid`, separate `-RecoverySid`, `-ServiceSid`, public recovery fields, `-OutputDirectory`, `-BlockName` and `-QualificationBlockName`.

This prepares a workspace package only, validates its typed enrollment/public RSA key through the native executable, copies the isolated Dev client and writes file hashes plus an install plan. It never creates a block, password or service. Only the isolated Dev executable is accepted as a client.

Review `Install-ProtectionService.ps1 -PackageDirectory …`. Its future approved application:

- refuses an existing installation/data directory or service;
- verifies every payload before and after copying;
- creates fixed protected Program Files/ProgramData directories;
- registers the virtual-account service **disabled and stopped**;
- restricts SCM modification/start/stop to SYSTEM and the recovery administrator, with query access for the normal account;
- configures bounded restart recovery, verifies the actual virtual SID and retains an installation manifest.

It does not start the service, provision a password or approve live execution. Partial failure leaves evidence for review and no automatic cleanup or enforcement. Existing enrollments require a separate migration procedure; do not overwrite them with this first-install tool.

### 3. Qualify SCM, IPC and the Dev client in mock mode

In the disposable environment, explicitly set the service to demand start and start it as the recovery administrator. Confirm its actual token SID, Session 0, directory ACLs, SCM ACL, crash-restart configuration and unauthorized stop/reconfiguration denial.

Use the reviewed `Set-ProtectionClientLink.ps1 -EnrollmentPath … -Enabled $true` plan to link the isolated client to the service. This changes only an administrator-owned public endpoint flag; it never activates the real backend.

Launch the **protected copied Dev client** manually with a new disposable profile:

```powershell
& 'C:\Program Files\JEQQI Work Protection\jeqqi-protected-dev-client.exe' --jeqqi-qual-profile cold-turkey-backend-native
```

The profile override is Dev-only and points under the build's qualification-profile directory. Do not launch the ordinary production executable or reuse existing Dev records. Enable only the Work Protection observer in that disposable profile. Test all state transitions, Salah freezing, minimized/background behavior, duplicate/reordered requests, native host loss and controller restarts. Confirm no accounting changes originate from controller receipts.

### 4. Prepare the real backend without activating it

Stop and disable only the qualification controller, then review `Prepare-ProtectionActivation.ps1 -EnrollmentPath …`. Its approved operation makes a verified byte-preserving enrollment backup and atomically changes `backend` from `mock` to `real`. It refuses existing credentials/activation approval. It starts nothing and generates no password. The fingerprint changes, so prior mock receipts cannot become real receipts.

Start the service deliberately in this inactive real-candidate mode. From the separate administrator, invoke:

```powershell
& 'C:\Program Files\JEQQI Work Protection\jeqqi-work-protection-recovery.exe' --service 'C:\Program Files\JEQQI Work Protection\enrollment.json' --provision
```

This future, explicitly approved command generates the service-owned password and seals it under service DPAPI plus RSA escrow. Recovery ciphertext is durable before the primary vault. Both are create-new files and cannot be overwritten. No block starts. Qualification builds categorically reject live provisioning, service startup and vendor execution.

### 5. Prove independent recovery and export a rollback kit

Run `Verify-ProtectionRecovery.ps1 -EnrollmentPath … -PfxPath … -OutputPath … -Verify`. Enter the PFX password only in its local secure prompt. The encrypted PFX must recover the exact credential and answer the vault challenge. The credential never appears in output. The result is a **candidate** approval with every live-approval boolean still false.

Keep an administrator-owned copy of that verified candidate as `ProgramData\JEQQI Work Protection\recovery-proof.json` for the disposable-block probes. This proof does not enable normal Work enforcement.

Review and apply `Export-ProtectionRecoveryKit.ps1` to a separate administrator-controlled location. It hash-verifies copies of final enrollment, sealed recovery vault, matching recovery executable and encrypted PFX, and emits `kit.json` plus its hash. Record that hash separately. Keep the PFX password independent of the kit. Nothing in the kit is a plaintext block password or productivity profile.

### 6. Qualify only the explicitly enrolled disposable block

The administrator-only `--probe-start <incident-id>` and `--probe-stop <same-id>` operations after `--service <enrollment-path>` target only `qualificationBlock`, never the Work block. Each writes a create-new pending marker before dispatch and a separate receipt afterward. Duplicate operations with the same incident/phase are rejected. They require verified PFX recovery, the actual service identity, pinned vendor binary, safe logging preflight and a closed interface.

Test actual Session 0 block selection, user scope, password behavior, zero/nonzero exits, interface-open deferral and manual editing of unrelated blocks. Verify effects independently through the vendor interface and harmless target. A process receipt alone does not pass the qualification.

Under the standard account, test process inspection and readable event/diagnostic channels for credential exposure. Inspect monitoring and vendor logs with the administrator. If the provisional credential is exposed, abort activation. Do not disable security monitoring to make a qualification pass, reuse an exposed password, or silently switch execution into the normal account.

Test emergency recovery before approving Work enforcement: deliberately stop/disable the controller in the disposable environment, corrupt only disposable journal/primary-vault copies, and test a missing controller executable and absent SCM entry. Then use the independent recovery tool on the **qualification block**. Restore only encrypted evidence and tools; never restore the entire J.E.Q.Q.I. profile.

### 7. Approve activation only after the native evidence passes

Write an administrator-owned `qualification-evidence.json` with the exact vendor build/hash, enrolled identities, block/user scope, SCM/process/file/IPC permission results, logging review, sleep/wake/reboot results and successful independent recovery. Hash it. Keep the test block harmless and released.

Only after demonstrated results and explicit owner approval may the candidate approval have `ownerApproved`, `sessionZeroQualified`, `argumentExposureQualified` and `offlineRecoveryQualified` set true, with the actual evidence SHA-256. Copy it as protected `activation.json`. Its enrollment hash, vault hash and recovery response must remain exact.

An explicit administrator `--service <enrollment-path> --activate` validates these bindings and evidence before accepting ordinary observations. The service can subsequently restore that approved mode across SCM restarts. After successful native lifecycle qualification, separately configure automatic delayed startup. No startup or activation setting is changed automatically by this development workflow.

This still enrolls the **Dev client only**. Activation for the regular production application needs a separately approved client release, pin update, backup and installation workflow. Do not point this prototype at production records.

## Emergency procedure and rollback

For ordinary controller availability, online recovery requires the pinned separate administrator, one matching incident ID and the implemented fifteen-minute delay. Completion stops only the designated Work block and latches recovery against automatic reenrollment.

For a broken/missing controller or corrupt journal, disable and stop its SCM entry first. If the entry is absent, offline recovery accepts that explicit state. `Invoke-ProtectionOfflineRecovery.ps1` defaults to a plan. Its explicit `-ExecuteDesignatedStop` uses the encrypted PFX, verifies the credential challenge and passes bytes over anonymous standard input to the restricted recovery executable. It never loads the controller journal or service DPAPI identity. Add `-QualificationBlock` only for the enrolled disposable target.

If controller/client/config/primary-vault files are missing or damaged, use the independently recorded kit manifest hash with `Restore-ProtectionRecoveryKit.ps1`. Review its plan. The approved restore creates hash-named offline enrollment/ciphertext copies and restores only a missing, matching recovery executable. It never overwrites a different existing file, starts a service or sends a vendor command. It returns `RecoveryEnrollment`, `RecoveryVault` and the PFX path. Supply the returned enrollment and `-VaultPath` to offline recovery. A damaged recovery executable at its fixed path must be preserved and resolved explicitly before restoration; it is not silently replaced.

Offline recovery requires the controller to be absent or disabled/stopped, checks the separate elevated identity and executable pin, refuses known command-line capture and an open Cold Turkey interface, and audits pending/receipt files. The actual target must still be checked after an exit-zero receipt. It does not require intact controller/client binaries or a decryptable service DPAPI blob.

After release is independently confirmed, `Uninstall-ProtectionService.ps1` offers a reviewed plan that disables/stops/removes only `JEQQIWorkProtection`. With a vault present, explicit `-ConfirmedDesignatedBlockReleased` is required. It never deletes binaries, vaults, PFX files, certificates, audit records, unrelated blocks or productivity data. Keep recovery evidence until rollback is fully verified. Resolve any partial installation through its reviewed manifest rather than recursive deletion or profile restoration.

No software can guarantee recovery after loss of every encrypted copy and recovery key/password, vendor failure or catastrophic OS/storage loss. The implemented independent escrow removes the controller/journal/service-account dependency; its actual machine permissions, vendor Stop behavior and complete emergency flow must pass native qualification before any claim of activation readiness.

## What can be resolved independently versus natively

The CLI backend, process creation restrictions, role/IPC enforcement, crypto/escrow format and .NET PFX interoperability, persistent transitions, inactive installation/preparation/rollback scripts, mock-service lifecycle, browser rendering and build qualifications are implemented and independently exercised where possible.

Actual SCM installation and service identity, private certificate-store ACLs, service-profile DPAPI, real Cold Turkey Session 0/user scope, standard-user inspection, monitoring behavior, real GUI coexistence, sleep/wake/reboot and the full offline recovery/rollback sequence still require an explicitly approved Windows VM/machine activation session. If those cannot satisfy the password/privacy and editing requirements, this candidate must stay inactive.

## Platform references

- [Cold Turkey supported command-line parameters](https://getcoldturkey.com/support/user-guide/#part-commands): password Start/Stop syntax and Windows interface/tray requirements.
- [Microsoft process security and access rights](https://learn.microsoft.com/en-us/windows/win32/procthread/process-security-and-access-rights): process DACL access checks and privileged inspection limits. This candidate uses a restricted DACL; it is not a Windows Protected Process.
- [Microsoft virtual service accounts](https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/understand-service-accounts#virtual-accounts): separate service identities without a manually managed service-account password.
- [Microsoft CryptProtectData](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata): user-scoped protection and why independent encrypted recovery is needed instead of relying on the service profile alone.
