# Dev startup recovery — 2026-10-17

## Main-task checklist

- [x] Trace the exact stored record and failing validator.
- [x] Compare the running executable with the named element-layout executable.
- [x] Preserve a timestamped first profile capture and its per-file manifest.
- [x] Finish a complete, offline, byte-verified profile backup after Dev releases its locks.
- [x] Archive raw layout/session records before validation or repair.
- [x] Recover valid legacy layouts and isolate invalid regions/breakpoints.
- [x] Restore affected regions from a valid good checkpoint or coded defaults.
- [x] Preserve unrelated application data and valid layout checkpoints.
- [x] Qualify startup in real rendered source and packaged frontend builds.
- [x] Run the full quals and build a fresh isolated recovery executable without launching it.

## Exact diagnosis

The observed running process was PID **14796**, executable:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev.exe`

Its SHA-256 is `d7dfd9c7ad578013c474c607eeab505b929aacf70cca8210fb6a6d9188eabe80`.

This executable is older than the named `jeqqi-dev-element-layout.exe`. Its actual embedded DevLayout JavaScript was identified by finding the exact generated asset bytes inside the executable, then decompressing that asset. It contains a strict `load()` initializer that calls the validator before any recovery:

```text
DevLayout useState → layoutStorage.load → JSON.parse → validateLayout → assertLocal
```

The validator requires each override's sorted keys to equal **`dx,dy,height,width`**, with no optional keys. The Dev profile's `http://tauri.localhost` record **`jeqqi.dev.layout.v1`** contains the nine historical desktop overrides. Its first region is **`desktop.main-tasks--branding`**, with sorted keys **`anchor,dx,dy,height,width`** and **`anchor: "flow"`**. That extra field fails the compiled validator's sixth assertion and produces **`Error: Invalid local data.`** The timer region also contains `scale: 1.3`, another unsupported optional field in that older validator. The first assertion failure is already the branding record; no whole-profile corruption is needed to explain it.

`quals/fixtures-legacy-layout-validator.json` records the exact compiled validator and binary hash. The regression qual executes that validator against the captured layout geometry and reproduces assertion 6. The same layout is valid under the current schema.

The named `jeqqi-dev-element-layout.exe`, SHA-256 `1863932e7ad0d85fc8c12690eb3a8a0c7b7d832bd5e918ab928d213159ae17de`, contains the newer archive/recovery code. Its embedded asset was also verified. The historical layout starts successfully in the current rendered source and packaged frontend qualification. Consequently, the observed running process and the reported executable name differ. This evidence does not establish what may have happened in another process that had already exited. The exact observed exception matches the older executable's validator.

The header-utilities and cold-turkey-adapter stack entries are bundle/import locations, not evidence of invalid tasks, wallet data, Salah data, or a failing external integration.

## Profile backup status

First immutable capture:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\dev-startup-profile-20261017T153709570Z`

It contains `profile/`, `manifest.json`, and separately extracted `layout-records.json`. The capture enumerated **2,287 files**. Successful copies were SHA-256 verified against their source bytes. Seven empty LOCK files could not be read through their locks; the Cookies database was exclusively locked; and some browser files changed while the Dev process remained active. The manifest records these conditions. This first capture is preserved and will not be overwritten or presented as a complete offline backup.

The user quit Dev normally. Its exit was verified; production remained running. The subsequent complete offline backup is:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\dev-startup-profile-20261017T160121344Z`

All **2,285 files**, totaling **219,896,493 bytes**, were copied and verified against their source SHA-256 hashes. All source/backup file paths match. All **94 directories** were preserved. There were **zero copy errors, hash mismatches, or files changing during the copy**. A second full hash pass confirmed every source and backup file; `verification.json` records the result. The first capture's manifest hash was checked and remains unchanged.

No live profile layout repair has been performed. The new recovery executable will archive and repair only its layout state automatically on its next launch. It remains unlaunched; no manual data reset is required.

## Startup changes

`DevLayout` now uses one recovery initializer for layout and editor-session state. It reads the exact raw working layout, saved checkpoint, good checkpoint, revision marker, and session record, then writes an immutable archive **before parsing or normalizing any of them**. The archive keys use `jeqqi.dev.layout.startup-archive.v2.<timestamp>-<UUID>`. An index points at the latest archive; identical raw snapshots reuse their existing archive. Existing archive bytes are never overwritten by a repair attempt. The original pre-element-repair archive is retained.

Recovery runs on every startup. The previous `element-1` early return was removed. The revision still prevents repeating the deliberately authorized nine-region pre-polish restoration; it no longer bypasses validation, archival, or recovery. Already repaired layouts and newly saved valid overrides are not pruned again.

The recovery parser accepts the existing v1 layouts, supported v1 export wrappers, partial breakpoint maps, and known legacy region aliases. Strict manual import validation remains strict. Unknown root versions are not guessed: their original raw bytes are archived and a valid good checkpoint/default layout supplies the readable result. Invalid dimensions, scales, records, and breakpoint maps are isolated. Valid sibling overrides remain intact. A rejected region uses its canonical good-checkpoint override when available; otherwise its coded default applies. Canonical region values survive collisions with obsolete aliases. Valid but currently unrendered identifiers remain inactive records, rather than being confused with application data.

Saved/good checkpoints are recovered independently. Existing valid checkpoint bytes are retained. Invalid checkpoint records are archived and repaired without replacing valid working regions. Invalid session state is archived before session validation and restored to a usable editor state.

If raw archival cannot be completed, startup uses readable defaults in memory, leaves original layout bytes unchanged, and disables layout editing with a visible diagnostic. Normal application features remain available. This is a local resolution of a storage failure, not a reset of application data. New diagnostic copy is Latin with TODO comments, following AGENTS.md.

No new application `if` statements were added. The old revision shortcut was removed; recovery is a consistent read/archive/validate/migrate/persist sequence.

## Data boundaries

Recovery reads/writes only layout records and the layout editor's session record. A qual checks byte preservation for unrelated productivity, timer, accounting, Salah, calendar, streak, personalization, integration, other Dev, and unknown future records. Tasks/subtasks, Work history, wallet/rewards, Salah history, reminders, preferences, integration configuration, and native/backend/shared models are not reset. No production profile was opened for repair.

Files changed for this fix:

- `src/frontend/utils/dev-layout.ts` — supported legacy recovery and per-region good-checkpoint restoration.
- `src/frontend/utils/layout-recovery.ts` — immutable startup archives, recovery ordering, checkpoint preservation, and read-only resolution when archival fails.
- `src/frontend/components/DevLayout.tsx` — single startup initializer and disabled editor controls when archival is unavailable.
- `quals/layout-startup-recovery.qual.ts`, `quals/fixtures-legacy-layout-validator.json` — exact observed-validator reproduction and recovery/data-boundary quals.
- `scripts/qual-layout-startup.mts`, `package.json` — rendered source/packaged startup scenarios.
- This report and `docs/dev-startup-recovery-evidence.json`.

## Validation and fresh executable

- **2,063 / 2,063 quals passed across 124 files.**
- **33 existing Dev rendered interaction checks passed.**
- **7 source startup scenarios and 7 packaged-frontend startup scenarios passed**, with no page errors: historical nine-override layout, truncated working/saved JSON and invalid session, invalid region with a valid sibling, unsupported version, legacy export wrapper, invalid breakpoint, and unavailable backup storage.
- **2 production exclusion checks passed** after returning the generated frontend output to a production build.
- TypeScript, locked Rust debug/release checks, release validation at **0.1.10**, isolated Dev packaging, and production frontend build passed.
- The fresh executable contains the exact generated DevLayout asset with the v2 startup archive code. This was checked against its embedded bytes, not inferred from the source checkout.

Fresh executable:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-startup-recovery.exe`

Product **J.E.Q.Q.I. Dev**, version **0.1.10**, identifier **com.jeqqi.desktop.dev**, **22,908,928 bytes**, **NotSigned**.

SHA-256: `54079cd5e382f7cf0bc4617e92ab34f8f85dc2fa3ddb79248cc4df61ccf8c0ad`.

The native executable was **not launched**. Rendered checks used installed Edge, isolated synthetic storage, blocked external network, and mocked native IPC. Packaged checks exercised the compiled frontend used by this executable, not a native process or real Cold Turkey commands. The old executables remain unchanged. No commit, installation, signing, publication, or production-data change was performed.
