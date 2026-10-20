# Additional Salah reminders checkpoint

Newer checkpoint: [manual time corrections](./manual-time-corrections-progress.md).

This checkpoint extends the current uncommitted batch and [compact header checkpoint](./mini-calendar-layout-progress.md). Header/calendar behavior and previous Salah enforcement remain unchanged. Version remains 0.1.10. No commit, installation, app launch, signing, publication, production-profile access or real Cold Turkey command occurred.

## Main-task checklist

- [x] **Additional reminder content:** all 30 supplied strings added exactly, including curly quotation marks, brackets, ellipses, em dashes and Qur'an references. Source Unicode escapes preserve those characters; no typography normalization was necessary.
- [x] **Existing reminders preserved:** the original 30 entries retain their exact text and order. The combined approved pool contains 60 unique entries: 23 Qur'an excerpts and 37 custom reminders.
- [x] **Randomization variety:** each new occurrence draws uniformly from entries outside the eight most recently shown reminders. The selection uses one random value with validation, without reroll loops. Immediate repeats and recent repeats are excluded.
- [x] **One occurrence, one reminder:** selection occurs in `beginSalah`, then stays in the captured active lock. Countdown ticks, rerenders, overlay remounts and restoring persisted locks do not select again. The existing Salah heading and one ordinary secondary blockquote remain.
- [x] **Persistence and backup support:** recent exclusions are recorded at occurrence start in Salah state; acknowledgement copies the displayed quote to the completed occurrence. Existing full backups preserve active/historical quotes and exclusions through the existing Salah key. Malformed quotes fail validation before restoration writes.
- [x] **Legacy state compatibility:** older states without quote history or recent exclusions remain valid. An older active lock without a quote keeps displaying the first existing approved reminder; acknowledgement records that actual display and prevents it immediately repeating. Older historical entries without quotes are not assigned invented quotes.
- [x] **Dev verification:** fresh simulations use the combined pool and separate memory-only recent exclusions. Resetting a simulation and closing/reopening it within the same Settings mount retain that variety history. Production prayer data and full-backup contents remain unchanged during the qualified Dev sequence.
- [x] **Normal-user preview:** repeated Test Salah block previews also keep an independent memory-only exclusion window. They do not write the real Salah state or accounting.
- [x] **Ordinary reminder presentation:** death-focused/custom text uses the same blockquote as every other reminder. No warning/error classification, new alert role, extra settings or new notification was introduced.
- [x] **Qualification and integrity:** seven requested-behavior failures reproduced before implementation, plus a separate legacy-no-quote red qual. The full suite then passes with 1,984 JS quals across 116 files. Typecheck, production build, version validation, locked Cargo check, exact attachment comparison, existing-comment preservation and whitespace checks pass.
- [x] **Fresh isolated Dev artifact:** built successfully with the isolated Dev identity and reminder changes, verified without launching, and recorded below. Production frontend output was restored afterward.

## Behavior and compatibility

`recentReminders` is an optional newest-first list of at most eight distinct approved strings inside the existing version-1 Salah record. It is updated when a lock begins, alongside the selected `active.reminder`, so the exclusion window survives reloads before acknowledgement. The shared selector filters the pool before drawing once. New completed history entries retain their displayed `reminder`; existing entries may omit it. Recent history can be recovered from stored completed quotes if an older record lacks the exclusion list.

Active locks retain their original reminder even when it appears in the recent exclusion list. That list affects only the next occurrence. A legacy lock without a stored quote uses the existing first-reminder display without a random draw; acknowledgement captures it in history and recent exclusions. Validation rejects unapproved active, historical or recent strings, duplicate/oversized exclusion lists, invalid RNG values and existing malformed accounting fields.

Dev simulation history belongs to the Settings component's in-memory ref, separate from the synthetic timer/accounting fixture that Reset restores. Closing/reopening the simulator within that Settings mount does not discard its recent list. Leaving/reloading Settings resets this Dev-only memory; it is intentionally not saved into production prayer history or backups. Standalone Dev simulations and ordinary Salah previews keep their own independent memory refs.

No prayer timing, minimum pause, acknowledgement rule, audio playback, reward calculation, header layout or calendar behavior was changed. No new `if` statements were added to application code. Existing human comments retain their exact bytes.

## Exact files changed

- `src/frontend/utils/salah-reminders.ts`: append exact strings, bounded recent exclusion, shared approval check and stable legacy display helper.
- `src/frontend/utils/salah.ts`: optional recent/historical reminder fields, validation, one selection at start and quote capture on completion.
- `src/frontend/components/SalahGate.tsx`: use the shared stable legacy display helper; rendering and enforcement are unchanged.
- `src/frontend/components/DevSalah.tsx`: memory-only selection history independent of Reset fixture state.
- `src/frontend/components/DevSalahSettings.tsx`: retain Dev recent history while toggling the simulator open/closed.
- `src/frontend/components/SalahPreview.tsx`: independent memory-only preview variety.
- `quals/salah-refinement.qual.tsx`: verify the original and additional exact fixtures and all 60 random buckets; update deterministic bucket expectations.
- `quals/additional-salah-reminders.qual.tsx`: seven quals covering recent exclusions, active/completed backups, legacy locks, validation, countdown stability, ordinary blockquote presentation and Dev isolation/reset/reopening.
- `quals/fixtures-additional-salah-reminders.json`: the 30 exact supplied strings, independently compared with the attachment.
- `docs/additional-salah-reminders-progress.md`: this checkpoint.
- `docs/mini-calendar-layout-progress.md`: link to this newer checkpoint.

## Validation

- Full JS: **1,984 passed across 116 files**, `npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`.
- Focused Salah reminder/Dev/preview group: **37 passed** before the additional legacy-no-quote qual; that qual and its correction are included in the passing full suite.
- Typecheck, production Vite build (**231 modules**), Dev Vite build (**254 modules**) and release version (**0.1.10**): pass.
- `cargo check --locked --manifest-path src-tauri/Cargo.toml`: pass, with the existing nonfatal path-canonicalization warning. Rust source was unchanged; Rust quals were not rerun.
- Existing source/qual comment tokens, AGENTS.md hash, fixture-versus-attachment comparison, changed-file trailing whitespace and `git diff --check`: pass.
- Final production output includes the new reminder text and retains Dev editor/simulation exclusions. Aqsa audio bytes remain unchanged.
- No rendered/native/audio checks or actual executable launch were performed. Interaction/state assertions use React renderer and synthetic storage/audio fixtures.

## Fresh isolated Dev executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-salah-reminders.exe`

- Product: **J.E.Q.Q.I. Dev**; identifier: **com.jeqqi.desktop.dev**; version: **0.1.10**.
- Size: **22,876,160 bytes**; modified UTC: **2026-10-15T21:09:42.2299534Z**.
- SHA-256: **7e84ecaf960c99fa855843040a6021557a024c1b58ef3298434cd20838e04567**.
- Signature: **NotSigned**. PE header, embedded Dev identity and product metadata verified without launching.
- Build: `cargo tauri build --no-bundle --config src-tauri/target/salah-reminders.dev.conf.json -- --locked`, with `JEQQI_DEV_WALLET=1` and `CARGO_TARGET_DIR=src-tauri/target/isolated-dev`; exit code 0.
- The temporary ignored config differs from the existing Dev config only in output binary name. Existing Dev executables were preserved. No installer/updater bundle or signing was performed.
