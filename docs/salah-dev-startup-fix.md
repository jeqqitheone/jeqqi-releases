# Salah Dev-start checkpoint

The latest [header/calendar checkpoint](./header-utility-progress.md) supersedes qualification totals and executable details below. The Dev/production startup rules remain in force.

This is the latest checkpoint for the current uncommitted batch. It supersedes the startup behavior, qualification totals, and executable details in [the previous UI/Salah checkpoint](./ui-salah-refinement-progress.md). Version remains 0.1.10. No app executable was launched, no installed profile was inspected or modified, and no commit, signing, installation, publication, or real Cold Turkey command occurred.

## Main-task checklist

- [x] **Reproduce immediate Isha locking:** a qual reproduced a new hard lock when starting one minute after Isha with no saved active occurrence.
- [x] **Disable real scheduled locks in isolated Dev:** the Dev build selects a separate startup gate with no real-timetable scheduler.
- [x] **Keep Dev prayer features:** prayer calculations, header, next-prayer countdown, location/method settings, Test Adhan, Test Salah Mode, and all five manual simulations remain available and qualified.
- [x] **Neutralize stale Dev locks on startup:** the existing build/native-identity capability must succeed before clearing a saved Dev lock and restoring its captured session. Children mount after cleanup.
- [x] **Provide Reset Dev Salah State:** available beside Test Salah Mode and on the simulation escape controls; cancels pending preview playback, clears the synthetic lock/ticker, and restores the simulation's captured prior state.
- [x] **Preserve production enforcement:** an observed running/backgrounded prayer boundary still locks; persisted active locks still restore with the captured minimum and acknowledgement requirement.
- [x] **Apply the requested production cold-start rule:** starting after prayer time without a persisted active occurrence no longer creates a retroactive hard lock from the intervention window.
- [x] **Preserve occurrence deduplication:** startup/reload, settings/location/method changes, ticks, focus, rerender, and acknowledgement cannot recreate a handled occurrence in the qualified scenarios.
- [x] **Validate the entire preserved batch:** 1,961 JavaScript quals across 113 files and 28 Rust quals pass, together with typecheck, builds, locked Cargo checks, comment checks, whitespace checks, and production Dev exclusion.
- [x] **Build the fresh isolated Dev executable:** unsigned, version 0.1.10, never launched; exact artifact below.
- [ ] **Observe actual Windows cold start/audio:** deliberately not performed because the executable must remain unlaunched. Component/clock/audio-double quals do not establish live Windows behavior.

## Exact cause and evidence limits

`SalahGate` previously mounted the same scheduler in both Dev and production. Its effect immediately called `poll()`, which called `dueSalah(config, at)` with no lower bound for when this app instance began observing the timetable. `dueSalah` selected the latest unhandled prayer with `prayer.at <= at`, newer than `configuredAt`, and within `interventionMinutes`. Starting shortly after Isha therefore manufactured a fresh Isha lock even if the app had been closed at prayer time. The old gate also loaded and restored any saved `active` lock without a Dev distinction.

The new red qual reproduced the intervention-window path with no saved lock, then passed after the change. The installed Dev profile was not read, so this report cannot establish whether the user's specific launch followed that path, restored a previously persisted lock, or did both across successive launches. Both code paths are addressed for isolated Dev.

## Dev and production behavior

| Situation | Isolated Dev | Production |
| --- | --- | --- |
| Real prayer boundary while running | No automatic lock/audio; timetable/countdown remain active | Lock starts once when the scheduler observes the boundary |
| Cold start after prayer, no active lock | Normal startup | Normal startup; no retroactive hard lock |
| Saved active lock at startup | Cleared only after native Dev capability verification; captured Dev session restored | Restored with its captured minimum and acknowledgement requirement |
| Manual Simulate Isha / other prayer | Memory-only lock fixture | Dev controls absent |
| Reset Dev Salah State | Available before testing and around the simulated overlay | Control and reset module absent |

The production scheduler now passes its previous observation time to `dueSalah`. A fresh candidate must fall after both that observation and the last configuration change, remain within the existing intervention window, and have an unhandled occurrence identity. Initial polling has no observed interval before startup. A resumed/backgrounded poll can still observe a boundary crossed while this gate was running. Already-persisted locks follow the unchanged restoration path and do not depend on that lower bound.

The occurrence identity remains `date:prayer`. No schema version, prayer calculation, minimum, audio preference, handled-history identity, reward formula, or production profile location changed.

## Safe Dev recovery and reset

The Dev startup component obtains `getDevFeatureAccess`, which checks the compile flag, Tauri runtime, and existing native Dev identity capability. A Dev-flagged frontend paired with a non-Dev native identity fails before clearing a saved lock or mounting the ordinary app. The reset helper independently asserts the Dev build and invokes that capability before reading/writing state.

For a legacy persisted Dev lock, the shared resumption arithmetic restores the captured mode, settled wallet/totals, timing anchors, and open Work state without calling the completion-history writer. It adds no Salah completion history, reward grant, or new focus segment. It removes only that unfinished Dev `salah_started` timeline artifact: leaving an unpaired start after clearing `active` would exclude subsequent analytics indefinitely. Other timeline records, existing history, prayer settings, and settled accounting are retained. Necessary recovery writes remain inside the native-isolated Dev profile.

Manual simulations retain an exact in-memory snapshot before entering the lock. Emergency reset restores that snapshot, stops the interval through effect cleanup, pauses owned audio immediately, and invalidates pending playback promises so late failures cannot affect a later simulation. The Settings reset broadcasts the same Dev event to open simulations and Test Adhan. Those operations leave persistent accounting and full-backup content unchanged. Production preview audio ignores this event.

There are exactly two new `if` statements: the stale-lock recovery guard in `utils/dev-salah.ts`, and error propagation in `DevSalahGate.tsx`. No additional `if` statements were added to the previously existing source files.

## Files changed in this request

| Files | Change |
| --- | --- |
| `src/frontend/components/SalahGate.tsx` | Build-selected gate; production observation lower bound |
| `src/frontend/components/DevSalahGate.tsx` (new) | Native-guarded Dev startup cleanup; no timetable scheduler |
| `src/frontend/utils/salah.ts` | Explicit observed interval; extract existing resumption arithmetic while retaining production completion guards/history |
| `src/frontend/utils/dev-salah.ts` (new) | Guarded stale Dev recovery and reset broadcast |
| `src/frontend/components/DevSalah.tsx` | Captured fixture restoration, emergency reset, reset-event listener |
| `src/frontend/components/DevSalahSettings.tsx` | Reset control available before opening tests |
| `src/frontend/components/AdhanTest.tsx` | Cancel owned preview playback on the Dev reset event |
| `quals/salah-startup.qual.tsx` (new) | Production startup, observed boundary, restore, deduplication |
| `quals/salah-dev-startup.qual.tsx` (new) | Dev startup, all real prayer boundaries, stale recovery in six modes, native denial, reset/audio/isolation |
| `quals/salah.qual.ts`, `quals/adhan.qual.tsx` | Use explicit observed intervals and running-boundary audio fixtures |
| `quals/provider-ui.qual.tsx` | Exact new reset label |
| `quals/dev-features.qual.tsx`, `quals/dev-wallet-app.qual.tsx` | Event-target and lazy-startup qualification harness updates |
| This report and preceding checkpoint link | Current behavior, evidence, and artifact handoff |

## Validation

- Full JS: **1,961 passed / 113 files**, `npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`.
- Rust: **28 passed**, `cargo test --locked --manifest-path src-tauri/Cargo.toml`. Native source was unchanged by this request.
- Frontend typecheck and exact release-version validation: pass, **0.1.10**.
- Vite: Dev **250 modules**, production **227 modules**, both pass.
- Locked Cargo debug check and Windows x86_64 MSVC release check: pass.
- Original comment bytes preserved in this request's existing source files; new text trailing-whitespace checks and `git diff --check` pass. Human comments and AGENTS.md were not edited.
- Production build contains no Dev gate/reset/simulation/editor modules or reset-control labels. The shared audio preview's reset receiver is Dev-flag guarded; a production qual proves the Dev event cannot stop it.
- Aqsa emitted WAV SHA-256 remains `133c6f7e80699c7c7120bb8f372d73925d0f83048ad37fd2862c70c1f9884016`.
- Executable PE header, embedded `com.jeqqi.desktop.dev`, product/version metadata, hash, and unsigned status checked. No executable launch occurred.

## Fresh executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev.exe`

| Property | Value |
| --- | --- |
| Product | J.E.Q.Q.I. Dev |
| Version | 0.1.10 |
| Size | 22,872,064 bytes |
| Modified UTC | 2026-10-15T19:13:38.6984815Z |
| SHA-256 | `107472ebde65266a0e005feeaa869766e7a6a6d42d0af79fdbf35164cdbf8f85` |
| Authenticode | NotSigned |

Built with the Dev flag, isolated target directory, explicit Dev config, and `--locked --no-bundle`. The frontend dist was then rebuilt with the Dev flag cleared to verify production exclusion; the executable retains its embedded Dev assets. No installer/updater package was generated. Earlier external-integration configuration remains intentionally deferred as documented in the preceding checkpoint.
