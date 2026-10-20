# J.E.Q.Q.I. UI and Salah refinement checkpoint

The latest [Salah Dev-start checkpoint](./salah-dev-startup-fix.md) supersedes startup behavior, qualification totals, and the executable details below.

This is the current checkpoint for the uncommitted batch. It supersedes the artifact and current-behavior entries in [the earlier continuation report](./continuation-progress.md), which remains a record of the preceding work. Version stays 0.1.10. No commit, installation, signing, publication, app launch, production-profile access, or real Cold Turkey command occurred.

## Main-task checklist

- [x] **English UI cleanup:** replace the stray Latin labels, notices, diagnostics, tooltips, accessibility labels, and synthetic Dev copy found across the frontend. The latest explicit request authorizes English. Existing comment text remains intact, including older TODO comments mentioning Latin.
- [x] **Main-page scrolling implementation:** bound the main document/shell; replace desktop content-minimum grid tracks with a shrinkable remaining track; give overflowing desktop panels their own scrolling. Constrained/narrow layouts retain the existing internal main workspace scroll. Settings keeps its natural-height page scroll.
- [x] **Compact header implementation:** retain Log in, gear, and Focus in order; keep streak/fire/Getting Started together; allow controls to wrap; remove rigid Salah/header column minimums; style the actual Getting Started button. The Dev entry shares the secondary header area.
- [x] **Per-prayer athan controls:** shared speaker/mute buttons beside each main-header prayer and in Settings; five independent persisted preferences with immediate synchronization and descriptive accessible labels.
- [x] **Aqsa audio integration:** bundle the supplied recording unchanged and use it for automatic playback, Test Adhan, and optional Dev preview playback.
- [x] **Prayer-time reminder selection:** retain “It is time for Salah” and display one randomly selected, durably recorded reminder from the exact supplied 30-item pool.
- [x] **Salah surface cleanup:** group the audio preferences, keep the existing prayer times and next-prayer countdown, reduce quote typography, and allow the lock surface to scroll safely in a short window.
- [x] **Prayer scheduling and enforced lock preservation:** calculation methods, location, Asr, countdown, captured minimum, fade, freeze/restore accounting, restart, acknowledgement, and backup protections retain qualification coverage.
- [x] **Existing productivity work preserved:** inclusive task periods, exclusive All grouping, task/subtask ordering, configurable Away/Break reasons, wallet/debt accounting, analysis, personalization, and profile metadata regression quals pass.
- [x] **Dev tools preserved:** synthetic Salah/integration scenarios, layout editing, breakpoint storage, reset, undo/redo, and production exclusion retain qualification coverage. Moving the entry into the header does not make it inert while editing.
- [x] **Optional integration boundaries preserved:** Google, conversational AI, and Notion remain honestly unconfigured in production, with synthetic Dev qualification and no embedded credentials.
- [x] **Automated validation and fresh isolated executable:** 1,936 JavaScript quals, 28 Rust quals, typecheck, builds, locked Cargo checks, source-comment checks, asset checks, and whitespace checks pass.
- [ ] **Rendered desktop/layout/theme observation:** unavailable. Computer-use inventory returns no apps or browsers; opening the in-app browser also reports it unavailable. Structural/React-renderer quals do not establish actual scrollbar visibility, overlap, pixel spacing, or native editor interaction.
- [ ] **Audible Windows playback/native observation:** unavailable and the requested executable remains unlaunched. Audio-path quals use a double; they do not prove WebView playback is audible.
- [ ] **Live external services:** intentionally deferred under the user's instructions. Configuration and native live adapters are still required; see the handoff below.

## Scrolling cause and correction

The source-level causes were the desktop `.main-layout` scroll container and its grid sizing. It had `overflow-y: auto` and `minmax(min-content, auto)` / `minmax(min-content, 1fr)` tracks, while the Work column contained nonshrinking children. Content minimums could exceed the viewport remainder and force the whole main workspace to scroll. The document and main shell also allowed descendant overflow to escape their viewport bounds. The Dev entry occupied a new full-width header grid row, consuming additional height; it was an aggravating factor rather than the only cause. Header column minimums of 10rem, 15rem, and 18rem also resisted shrinking.

At desktop sizes (at least 960px wide and 700px tall), the remaining grid track now uses `minmax(0,1fr)` and the main workspace stops being the scroll container. The Work column, task browser, and excessively long Active Task content own necessary overflow. The main document/shell uses `overflow: clip`. Below the desktop bounds the existing main-workspace scrolling is retained. These rules are scoped to `.main-screen`; Settings scrolling remains intact.

The Dev entry is portaled into `.header-extras` when present, with the existing header fallback. Ordinary header controls become inert during editing, while Dev controls are explicitly excluded. Existing layout override persistence and content-aware fitting remain in place. The scrolling diagnosis and correction are verified structurally, not by live pixel measurements.

## English copy audit

Latin was found in Prayer Settings (including Intervention window, advance reminders, permission, shadow lengths, high-latitude choices and method names), Salah/audio diagnostics, location search and coordinate validation, numeric input validation, Google/AI/Notion notices and mappings, reason editor labels/validation, drag/arrow ordering labels, the Manual-sort explanation, wallet reset tooltips, backup-navigation diagnostics, Break Reason analysis, and Dev integration/Salah/layout accessibility copy. Misplaced question-mark separators in task-turnaround analytics were also corrected.

The main header/tutorial and other existing English surfaces were retained. A qual scans all frontend TS/TSX/HTML files outside comments for the known stray Latin vocabulary and malformed replacement characters. This supplements the existing component behavior quals; it is not a general natural-language detector. Historical user data and human comments are not translated.

## Per-prayer audio behavior

`PrayerMute` is shared by `SalahBar` and `PrayerSettings`. Preferences live in `jeqqi.salah.settings.mutedPrayers`, with one boolean for Fajr, Dhuhr, Asr, Maghrib, and Isha. Older settings without that field retain all prayers unmuted. Malformed maps fail validation. Both surfaces observe the existing same-window save event and cross-window storage event.

Mute actions merge the latest saved state without changing `configuredAt`, handled/notified occurrences, or a captured active lock. Automatic playback requires both the existing global enable and an unmuted current prayer. Muting does not disable prayer scheduling or unlock Salah. Explicit Test Adhan and optional Dev audio remain previews. All five prayer mutes are qualified through both surfaces, remount persistence, and automatic lock/audio behavior.

## Exact Aqsa recording

The requested `aqsa atahan.wav` spelling did not exist. The same folder contains `aqsa athan.wav`, which was used directly.

| Property | Value |
| --- | --- |
| Original | `C:\Users\jabib\OneDrive - Habib\Desktop\aqsa athan.wav` |
| Bundled | `src/frontend/assets/salah/aqsa-athan.wav` |
| Bytes | 7,289,900 |
| SHA-256 | `133c6f7e80699c7c7120bb8f372d73925d0f83048ad37fd2862c70c1f9884016` |
| WAV | Stereo PCM, 44,100 Hz, 24-bit, 27.550476 seconds |

No conversion, normalization, trimming, mixing, or loudness processing occurred. The shared audio factory now resolves the bundled WAV with `new URL(..., import.meta.url)`. The emitted production WAV has the same hash. Runtime has no dependency on the Desktop path. The previous Makkah asset remains in source as an unused preserved asset and is absent from the built playback bundle.

## Random reminder behavior

`beginSalah` calls `selectSalahReminder` once and saves the selected text on the lock before automatic playback. Selection uses `floor(random * 30)` with a validated finite random value in [0,1). The overlay reads this saved text; ticking, remounting, sleep/recovery, and acknowledgement do not select again. Existing saved locks without a reminder display the first approved quote consistently. Stored unapproved quotes are rejected. The 30 supplied strings and citations are preserved exactly; source Unicode escapes decode to those same characters. The approved fixture and all selection buckets are qualified.

No new `if` statements were added to production or Dev source in this pass. New audio eligibility is one shared predicate; saved-lock compatibility uses the existing optional-field model.

## Changed files in this request

- Audio/reminder/mute implementation: `utils/prayer-times.ts`, `utils/salah.ts`, `utils/salah-reminders.ts` (new), `utils/adhan-audio.ts`, `components/PrayerMute.tsx` (new), `components/SalahBar.tsx`, `components/SalahGate.tsx`, `components/PrayerSettings.tsx`, and `assets/salah/aqsa-athan.wav` (new).
- Layout: `components/continuation-layout.css` and `components/DevLayout.tsx`.
- Additional English cleanup: `settings.tsx`; components `AdhanTest`, `AnalysisChat`, `BreakReasonMetrics`, `ConfigurableReasonEditor`, `DevIntegrations`, `DevSalah`, `GoogleConnection`, `LocationSearch`, `ManualLocation`, `NotionConnection`, `OrderControls`, `ProductivityHub`, `SettingMinutes`, `TaskBrowserControls`, `UnsavedNavigation`, `WalletResetHelp`; hook `useNotionSync.ts`; utility `data-analysis.ts`.
- Quals: new `salah-refinement.qual.tsx` and `fixtures-salah-reminders.json`; updated `adhan`, `away-customization`, `continuation-reasons`, `continuation-settings`, `order-controls`, `provider-ui`, `settings-persistence`, and `usability-ui` quals.
- Documentation: this report and links from the preceding checkpoint reports. The larger prior uncommitted batch is preserved. Total scope is 134 changed files: 69 modified and 65 new.

## Validation and executable

- **JavaScript:** 1,936 passed across 111 qual files (`npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`).
- **Rust:** 28 passed (`cargo test --locked --manifest-path src-tauri/Cargo.toml`). No native source changed in this request.
- **Typecheck / version validation:** pass; 0.1.10.
- **Vite:** Dev 248 modules; production 227 modules; both pass.
- **Cargo:** locked debug check and locked Windows x86_64 MSVC release check pass.
- **Source preservation:** all 221 non-generated source comment inventories captured before this pass are preserved; HEAD comments retained across 46 modified source/qual/style files. AGENTS.md untouched.
- **Whitespace:** `git diff --check` and new text-file trailing-whitespace checks pass.
- **Artifact:** PE header, Dev identifier, version and unsigned status checked. Production assets exclude Dev modules/fixture markers and include the unchanged Aqsa WAV. No dependency changes in this request.
- **Rendered/native:** unavailable as described above; no claim of visual or audible qualification.

Fresh executable, built with `cargo tauri build --no-bundle --config src-tauri/tauri.dev.conf.json -- --locked` and never launched:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev.exe`

| Property | Value |
| --- | --- |
| Product | J.E.Q.Q.I. Dev |
| Version | 0.1.10 |
| Bytes | 22,876,160 |
| Modified UTC | 2026-10-15T18:54:26.6118331Z |
| SHA-256 | `c82bb3bae05bf2b04bba34323c9a855be71669afda0bab8dc63424cebb56206a` |
| Authenticode | NotSigned |

The frontend dist was subsequently rebuilt with the Dev flag cleared to qualify production exclusion. This does not change the executable's embedded Dev assets. No installer/updater package was generated.

## Later integration configuration

1. **Google OAuth:** create a Google Cloud OAuth Desktop client, configure its consent screen and identity scopes, and provide the public desktop client ID. The native live adapter still needs browser/PKCE/state/loopback handling and OS-protected token storage. Do not provide secrets or refresh tokens in chat/source.
2. **AI provider:** provide the provider name, API endpoint, model, authentication method, and desired budget/rate limits. The live adapter must be implemented; configure its secret locally through protected storage afterward. Deterministic local Analyze My Data remains functional now.
3. **Notion assignments:** create/share the assignment database with the intended integration; provide the database/data-source URL and actual property IDs, names, types, and mappings for title, due date, course, completion status/value, estimated minutes, and stable Canvas assignment ID. Configure the integration token locally through protected storage. No property names are assumed. The live adapter still needs API-version handling, pagination, and normalization; establish the upstream Canvas-to-Notion feed separately.
