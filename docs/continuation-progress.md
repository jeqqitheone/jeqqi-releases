# J.E.Q.Q.I. continuation approval checkpoint

The current [UI and Salah refinement checkpoint](./ui-salah-refinement-progress.md) supersedes the current-behavior and artifact details below; this report records the preceding batch.

This report covers the 105-phase continuation of the existing uncommitted batch. The earlier implementation remains in place. Version is **0.1.10**; production identity is **com.jeqqi.desktop** and Dev identity is **com.jeqqi.desktop.dev**. No production profile was opened or modified. No app executable was launched, installed, signed or published. No real Cold Turkey command was issued. No commit, tag, push, version bump or updater manifest was created.

## Main-task checklist

- [x] **Header and layout refinements** (1–5, 8, 58, 83–84): retain one Salah bar, put it in the center header area on desktop, keep Log in / gear / Focus primary and streak / fire / Getting Started secondary. The Dev editor entry occupies its own flow region. Use Grid/Flex, content minimums, wrapping and shared theme surfaces. Settings retains natural-height cards and page scrolling.
- [x] **Salah bar implementation** (4–8, 92): one theme-aware rounded outer container, compact prayer cells, highlighted Next, seconds at every countdown scale, and tomorrow's Fajr overnight. Only the countdown owns the second ticker; the memoized bar updates its timetable at prayer/day boundaries or persisted setting changes.
- [x] **Prayer Settings redesign** (9–15, 19–24, 78–80, 93–95): Location, Calculation, Today's Times, Salah Mode, Reminders, Testing and descriptive calculation/adjustment disclosures. Preserve manual coordinates/timezone entry and all 12 calculation methods. Minimum is numeric 15–120; intervention is numeric 1–120, preserving its existing bound and recovery semantics. Inputs commit valid Enter/blur edits, retain saved values on invalid edits, and blur on wheel scrolling.
- [x] **Settings persistence and save model** (16–18, 24–26, 88–89): retain real persistence in the isolated Dev profile; immediate preferences, validated number commits, confirmed locations and explicit compound-editor saves. Add transient feedback and a shared Save/Discard/Cancel navigation prompt for dirty editors. Correct the Focus YAML preferences overwrite and silent malformed-preferences fallback.
- [x] **Away and Break Reasons** (27–39, 91): one reusable editor, separate ordered lists, add/rename/hide/reorder, confirmed custom deletion, restore defaults, trimmed case-insensitive duplicate validation, optional Break chooser and Skip. Historical labels remain captured on their events. Break reason counts and average durations are exposed in Analytics and local analysis only with at least five completed intervals per reason. Metadata does not alter accounting.
- [x] **Task and subtask ordering** (40–46, 90): dedicated drag handles, explicit native move effect, before/after insertion hints, shared persisted ordering for drag and arrow controls, and remount restoration. Automatic sorts visibly explain Manual and disable handles. Subtask editing, completion and provenance are retained.
- [x] **Dev layout editor expansion** (47–57, 98): meaningful major/panel/nested regions across header, workspaces, all views and Settings. Preserve drag/resize, keyboard nudges, snap/edge/gap guides, undo/redo, selected reset and separate narrow/desktop/wide overrides. Reject new sibling overlap and use content-aware minimums. Keep editor imports compiled out of production.
- [x] **Salah simulation and real-lock preservation** (59–63, 96): Settings has a guarded Dev Test Salah Mode launcher; all five prayers, previous simulated modes, ticking countdown, optional real audio path and immediate captured-minimum simulation. Fixtures never persist accounting. Real locks still freeze accounting, retain their captured minimum and require acknowledgement; restart never bypasses the lock.
- [x] **Exact Makkah adhan** (64–77, 97): bundle the supplied bytes; persisted enable/volume, Test/Stop, optional Dev simulation playback, and at most one automatic playback start from a fresh durable occurrence. Restoring an active lock has no playback effect. Playback failure leaves the lock active and shows a diagnostic. No loop or dependency between audio length and lock duration.
- [x] **Existing task horizons and integration work preserved** (81–82, 85–87): inclusive filters, exclusive All grouping, deterministic local analysis, Google/AI/Notion boundaries, consent, mapping, preview, deduplication, conflicts, ownership and Canvas identity retain qualification coverage. Live integrations remain intentionally non-blocking and unconfigured.
- [x] **Timetable comparison recorded** (100): three primary-source dates compared for Leesburg / ISNA / standard Asr, with exact observed differences and no assertion of official API integration or exact parity.
- [ ] **Rendered layout/theme audit** (1, 83, 92–93, 98, 101): not performed. The enabled UI inventory returned `apps: []` and `browsers: []`. Code/React-renderer quals cannot establish actual clipping, scrollbars, native drag cursors, contrast or pixel layout at narrow, normal or 1920×1080 sizes.
- [ ] **Native Windows observation** (99): actual taskbar appearance, toast delivery, attention behavior and audible WebView playback remain unobserved. The requested executable remains unlaunched. PE identity/version, unsigned status, icon resource structure and source transparency are checked separately.
- [x] **Validation and fresh Dev artifact** (102–105): see the exact validation and artifact record below.

## Layout and ordering evidence

The primary header is a compact right cluster. Its secondary row contains the existing check-in control and Getting Started. Salah uses the center columns from 960px and a full header row below that breakpoint. Container queries choose one horizontal prayer row when sufficient width exists and a prayer row plus countdown row otherwise. The existing main workspace and Settings scroll models are retained; no page-wide absolute coordinate layout was introduced.

The prior reorder implementation already had namespace-scoped drag handlers and a persisted order model. This pass explicitly sets `dropEffect = move`, adds insertion indicators and supports insertion after the final row. Automatic-sort handles are disabled with a visible explanation, rather than appearing enabled without an available drop. Cross-list/period namespaces remain deliberately invalid; grouped All does not move a task into another due-period group. DOM-level acceptance, hints, ordering and persistence are qualified; actual Windows cursor rendering is not observed.

The Dev editor's `catalog` in `DevLayout.tsx` is the region inventory. It now includes the header, branding, Salah, account controls, streak, Getting Started, left/right workspaces, Active Task, Timer, Wallet, ratio, both statistics panels, navigation, task controls, periods, task workspace, School panel, Dashboard, analysis/analytics sections, History, Task History, Timeline, all primary Settings cards, Prayer subsections, both reason editors, Google and Notion. Selection detail does not alter the persisted override model. Legacy Advanced-region overrides migrate to the Focus Mode region.

## Settings persistence audit

`P` = productivity store; `S` = `jeqqi.salah`; `J` = `jeqqi.preferences`; `A` = `jeqqi.personalization.v1`; `Y` = School YouTube store. Reload/restart in this table means serialized storage reconstruction and component remount, not a launched Windows process. Native application restart remains unobserved.

| Setting / controls | Commit behavior | Store | Reload / restart model | Backup |
| --- | --- | --- | --- | --- |
| Prayer canonical name, latitude, longitude, timezone | Select resolved result, or validated manual Save | S | qualified | configuration preserved |
| Prayer calculation method, all 12 choices | immediate select | S | qualified | preserved |
| Asr / Madhab | immediate select; affects Asr | S | qualified | preserved |
| High-latitude rule | immediate select | S | qualified | preserved |
| Minimum Salah pause | valid Enter/blur, whole 15–120 | S | qualified | preserved |
| Prayer detection window | valid Enter/blur, whole 1–120 | S | qualified | preserved |
| Show prayer times in header | immediate toggle, independent of lock | S | qualified | preserved |
| Salah Mode lock | immediate toggle; active lock immutable through Settings | S | qualified | preserved with lock journal |
| Adhan enabled | immediate toggle; default ON through legacy/default resolution | S | qualified | preserved |
| Adhan volume | immediate slider, 0–100; only this MP3 | S | qualified | preserved |
| Fajr / Dhuhr / Asr / Maghrib / Isha offsets | valid Enter/blur, whole ±120 | S | each qualified | preserved |
| 15 / 10 / 5-minute reminders | immediate toggles | S | each qualified | preserved |
| Windows notification permission | explicit OS permission action | OS | OS-owned; not exercised | OS permission is not exported |
| Auto Off Duty enabled and threshold | immediate validated preference save | J | qualified | preserved |
| Break Debt Grace Period | validated numeric input | J | qualified | preserved |
| Week starts on | immediate select | P | qualified | preserved |
| Daily focus goal | valid numeric input | P | qualified | preserved |
| Focus checkpoint presets | immediate toggles | P | qualified | preserved |
| Custom focus checkpoint | explicit Add | P | existing qualification coverage | preserved |
| Wallet auto-reset preset | compound editor Save | P | existing reset/UI/backup coverage | preserved |
| Reset amount, unit, weekday, time | compound editor Save; explicit dirty state | P | existing reset/UI/backup coverage | preserved |
| Carryover preset, custom percentage and maximum | compound editor Save; phase retained for carryover-only edits | P | existing carryover/UI/backup coverage | preserved |
| Away reasons: text, enabled, order, add/delete/default restore | valid rename Enter/blur; action commits immediately | P | qualified | preserved; historical labels unchanged |
| Break reasons: text, enabled, order, add/delete/default restore | same shared editor; independent list | P | qualified | preserved; historical labels unchanged |
| General notifications enabled and threshold hours | immediate valid input/toggle | dedicated localStorage keys | qualified | preserved |
| Focus checkpoints / goal reached / break threshold notifications | immediate toggles | notification preferences | each qualified | preserved |
| Break debt / approaching deadline / crossed deadline notifications | immediate toggles | notification preferences | each qualified | preserved |
| Cold Turkey enabled and exact block name | validated setup Finish; Start/Stop receipts retained | J | qualified with mocks | configuration preserved |
| Allow positive Break / block Away / block Pause | setup Finish | J | each UI/backup/remount qualified | preserved |
| Allow Off Duty / unrestricted weekends | setup Finish | J | each UI/backup/remount qualified | preserved |
| Dev real Cold Turkey opt-in | explicit session action | native runtime | intentionally reset on restart | deliberately excluded |
| School YouTube enabled, exact block name, strict mode | explicit Save; protected pending changes retained | Y | each UI/backup/remount qualified | preserved; live access not replayed |
| School daily cap, cooldown, eligibility delay | explicit Save with existing guardrails | Y | each UI/backup/remount qualified | preserved |
| School 15 / 30 / 45-minute allowed durations | explicit Save | Y | each UI/backup/remount qualified | preserved |
| Show School YouTube panel | immediate toggle | A | existing visibility/remount coverage | preserved |
| Appearance: light / dark / system | immediate action | P | qualified | preserved |
| Theme preset and six custom colors | immediate select/color input | A | each UI/backup/remount qualified | preserved |
| Daily Random Palette, chosen date and palette | immediate toggle; daily refresh persists chosen palette | A | qualified | preserved |
| Panel style, timer size, motion | immediate selects | A | each UI/backup/remount qualified | preserved |
| Eight event sounds: session start, resume, Break start, Wallet empty, task complete, all tasks complete, streak, warning | immediate Default/None choice or confirmed file import | A + asset repository | each configuration choice qualified | references/configuration only; custom files not exported |
| Five toast visuals: task complete, all tasks complete, streak, session start, Wallet empty | immediate Default/None choice or confirmed import | A + asset repository | each configuration choice qualified | references/configuration only; custom files not exported |
| Five toast text modes and custom text | immediate mode/text changes | A | each UI/backup/remount qualified | preserved |
| Analytics disclosure state | immediate toggle | A | existing personalization coverage | preserved |
| Local profile display name | explicit Save; dirty navigation protected | local profile | UI/backup/remount qualified | preserved |
| Profile ID | read-only, moved to Local Profile | local profile | preserved | preserved |
| Focus Mode YAML | explicit validated Save; dirty navigation protected | J + existing focus configuration key | UI remount qualified; unrelated preferences retained | preserved |
| Main Focus toggle | immediate action | existing focus enabled key | existing coverage | preserved |
| Main Work:Break ratio | immediate existing timer setting | timer snapshot | existing timer/persistence coverage | preserved |
| Task browser filters, sort and Manual ordering | immediate existing preference/order save | P | existing browser plus reorder remount coverage | preserved |
| Google public identity binding | configured-provider connection boundary | local profile | synthetic UI coverage | public metadata only |
| Notion title/due/course/completion/estimate/Canvas property IDs, completion value, category | validated mapping Save; dirty navigation protected | P | synthetic provider/UI/store coverage | preserved |
| Notion auto-sync and interval | immediate preference save; live provider remains absent | P | synthetic provider/UI/store coverage | preserved |
| Dev layout overrides | explicit Save Dev Layout, per breakpoint | isolated Dev layout key | existing serialization/undo/redo coverage | deliberately excluded from domain backup |

Search text, open dropdowns, highlighted results, simulations, preview playback, permission receipts and transient save feedback are intentionally temporary UI state. They are not persisted preferences. Existing legacy backup keys remain supported without reintroducing their removed UI.

### Corrected persistence paths

1. **Focus YAML overwrote other preferences.** `setPreferences({focus_mode_config: ...})` replaced the entire JSON object. It now merges the latest preferences before saving. A real Settings qual verifies grace and idle preferences survive the YAML commit and remount.
2. **Malformed preferences became an empty object.** The previous read catch logged a warning and returned `{}`. Reads now assert the stored shape and propagate parse failures; Settings load errors are visible.
3. **Salah header settings were captured only once.** The bar now observes same-window save events and cross-window storage events. Prayer/day boundaries update the timetable separately from the second ticker.
4. **Location saves lacked completion behavior.** Canonical selection saves all four location fields, closes results, replaces search text, refreshes the preview and future schedule, and reports completion immediately. Outside pointer, focus exit, Escape and stale-response invalidation are qualified. Typing alone never changes the confirmed location.
5. **Deferred editors lacked a common navigation model.** Profile, YAML, schedule/carryover, manual location, reason drafts, School, Notion mapping and Cold Turkey setup register with one navigation host. Save runs all dirty editors before navigation; a failure retains the page. Discard/Cancel are explicit. Browser/WebView `beforeunload` delivery itself remains a native observation limitation.
6. **A display-name draft could restore an obsolete Google binding.** The profile editor held and saved an entire profile snapshot. It now holds only the editable display name and merges that name into the latest stored profile at commit. Quals reproduce both a newer connection and a disconnect made after the editor opened, then verify the binding, stable ID and creation timestamp survive the name save.

### Follow-up audio cancellation audit

Dev Salah previously awaited the playback promise before storing its audio element. A reset during that wait could not immediately pause the pending element, and a late rejection could show an error in the next simulation. The Dev preview now owns the audio element before awaiting playback and shares one cancellation operation across reset, acknowledgement and unmount. Cancelled failures are ignored by the existing playback identity check. Reset and acknowledgement cases are qualified with a deliberately pending/rejected playback promise; the real accounting backup remains unchanged. No new `if` statement or real-lock accounting path was introduced by this follow-up.

## Makkah adhan verification

| Item | Original | Bundled |
| --- | --- | --- |
| Path | `C:\Users\jabib\OneDrive - Habib\Desktop\makkah athan.mp3` | `src/frontend/assets/salah/makkah-athan.mp3` |
| Bytes | 409,088 | 409,088 |
| SHA-256 | `d2aad7b357c0b83c968ceb450c02624febb6c1a7272ce681aa22d88de497d3f4` | `d2aad7b357c0b83c968ceb450c02624febb6c1a7272ce681aa22d88de497d3f4` |

**Identical: YES.** No conversion, normalization, trimming, mixing or loudness editing occurred. Volume is playback gain on this audio element only. Vite emits the MP3 into application assets; installed runtime does not use the original Desktop path. Playback requests, stopping, volume, no loop, failure behavior and restored-lock suppression are qualified with an audio double. Audible Windows playback is unobserved.

## Timetable comparison

The [IslamicFinder Leesburg page](https://www.islamicfinder.org/world/united-states/4769125/leesburg-prayer-times/) retrieved for this check exposes a September 2026 monthly timetable and explicitly identifies ISNA 15°/15° and Hanbali/Maliki/Shafi. The fixture records the page's date rather than treating its cached September values as today's values.

| September 2026 date | Prayer order | IslamicFinder | Local calculation |
| --- | --- | --- | --- |
| 1 | Fajr, Dhuhr, Asr, Maghrib, Isha | 05:22, 13:12, 16:51, 19:44, 20:59 | 05:22, 13:11, 16:49, 19:41, 20:57 |
| 15 | same | 05:37, 13:07, 16:38, 19:22, 20:35 | 05:37, 13:06, 16:36, 19:18, 20:33 |
| 24 | same | 05:46, 13:04, 16:28, 19:07, 20:19 | 05:46, 13:03, 16:26, 19:04, 20:17 |

All values are America/New_York local time. Local coordinates are 39.11566, -77.5636. Fajr matches; local Dhuhr is one minute earlier, Asr/Isha two minutes earlier, and Maghrib three or four minutes earlier. Rounding can explain minute-scale differences but does not explain all of this comparison. Reference safety adjustments, exact internal coordinates or algorithm differences have not been independently established. No offsets were invented to force a match. This is a local-calculation compatibility comparison, not exact IslamicFinder parity or an official API integration. Machine-readable evidence is in `islamicfinder-comparison.json` and `timetable-comparison.qual.ts`.

## Deferred live integrations — intentionally non-blocking

The implemented provider/UI/Dev architecture remains usable for qualification; no live connection is faked. Later setup requires:

1. **Google:** create a Google Cloud OAuth Desktop application, configure the consent screen/scopes, and provide its public desktop client ID. A native adapter still needs system-browser PKCE/state/loopback verification and OS-protected credential storage. Do not send refresh tokens or client secrets in chat or put them in source control.
2. **AI:** choose provider, API endpoint, model, authentication method and budget/rate limits. Configure credentials locally in an OS-protected secret mechanism after the native adapter exists. Deterministic Analyze My Data remains functional without this.
3. **Notion:** create/share the assignment database with the integration; provide its URL and actual database/data-source schema: property IDs/types and intended title, due, course, completion status/value, estimate and Canvas-ID mappings. Configure the token locally, outside chat/source control. No property names are assumed. The live adapter must handle API version, pagination and read normalization.
4. **Canvas via Notion:** establish the upstream assignment feed into that database, with a stable Canvas assignment ID. J.E.Q.Q.I.'s existing Notion identity/ownership boundaries remain in place; direct live Canvas sync is deferred.

## Added branch inventory

The continuation adds these explicit `if` guards; the previous batch's existing guard inventory remains in its earlier report:

- `SettingMinutes`: commit only a valid changed number.
- `ConfigurableReasonEditor`: skip invalid or unchanged renames.
- `LocationSearch`: close on outside pointer; ignore stale search response; close on focus exit; handle Escape; stop result-key handling with no results; handle Up/Down; handle Enter selection.
- `UnsavedNavigationHost`: protect unload only with dirty editors; intercept only relevant in-app links with dirty editors.
- `DevSalahSettings`: propagate failed native Dev access checks.
- `DevSalah`: stop audio whose asynchronous start belongs to a cancelled preview.

No new conditional path was added to Salah timer accounting. Invalid stored data continues to assert instead of being repaired silently.

## Validation and artifact

- Current uncommitted scope: **128 changed files: 69 modified, 59 new** (includes the preserved earlier batch).
- Full JavaScript qualification: **1,920 passed across 110 files**, using `npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`.
- Rust qualification: **28 passed**, `cargo test --locked --manifest-path src-tauri/Cargo.toml`.
- Frontend typecheck: passed.
- Production Vite build: passed, 225 modules; Dev build: passed, 246 modules. Production assets contain no Dev editor/simulation modules or unique fixture markers.
- Locked Cargo check: passed. Windows x86_64 MSVC release-profile check: passed.
- Exact version validation: passed, **0.1.10**.
- Production npm audit: **0 vulnerabilities**. Full npm audit: **0 vulnerabilities**. Both audits were rerun successfully for the follow-up. Dependencies were not changed by this continuation.
- `git diff --check`: passed. New text-file trailing-whitespace check: passed. Original comment tokens retained in all **46 modified source/qual/style files** checked against HEAD; AGENTS.md unchanged.
- Source branding PNG hash unchanged. Existing Windows icon frame/alpha quals pass. Actual taskbar rendering remains unobserved.
- PE header and embedded Dev identifier verified; Authenticode status **NotSigned**. Vite's emitted MP3 has the same hash as the bundled source.
- Rendered browser/native checks: **not run**, because enabled UI inventory is empty. Audio quals use a double; they do not prove audible Windows playback.

Fresh executable (built after the final source corrections; never launched):

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev.exe`

- Product name: **J.E.Q.Q.I. Dev**
- File version: **0.1.10**
- Size: **18,386,944 bytes**
- Build modification time: **2026-10-15T17:33:20.5655443Z**
- SHA-256: `bc18ac1090ef8383d41c4fed551bb17e37d6ce6262d0261ba26f158ace7e1654`
- Signing: **NotSigned**

The final workspace frontend dist was then rebuilt with the Dev flag cleared to qualify production exclusion. This does not alter the already-built executable's embedded Dev assets. The executable-only build used `--no-bundle`; no installer or updater package was generated.


READY FOR MANUAL DEV REVIEW: **YES**

Rendered/native observations remain explicitly pending because no enabled UI surface exists and the executable must remain unlaunched. These limitations are not replaced by structural qual claims.
