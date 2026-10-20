# J.E.Q.Q.I. implementation checkpoint

The current [UI and Salah refinement checkpoint](./ui-salah-refinement-progress.md) supersedes the current-behavior and artifact details below; this report records the preceding batch.

The newer [continuation checkpoint](./continuation-progress.md) records subsequent refinements, timetable comparison, current validation totals and the latest approval executable. This earlier report is retained as the previous batch's checkpoint.

Version remains **0.1.10**. Production identity remains **com.jeqqi.desktop**. Changes are uncommitted. No production profile was opened or modified, and no app executable was launched, signed, published or pushed. Quals use synthetic storage and mocked native commands.

The owner clarified that Google, AI and Notion should receive provider interfaces, honest unconfigured production UI and synthetic Dev fixtures, with live adapters/configuration deferred. A checked implementation item below describes that agreed scope, not a working live account connection.

## Main-task checklist

- [x] 1. Native production window title is exactly J.E.Q.Q.I.; separate Dev identity/title retained.
- [x] 2. Getting Started uses the shared header typography.
- [x] 3. Active task uses a compact, accessible bullseye instead of an asterisk.
- [x] 4. Derived Windows/Tauri icons have tighter transparent padding; approved source artwork preserved.
- [x] 5. Primary header order is Log in, Settings gear, Focus; tutorial and streak are secondary.
- [ ] 6. Responsive consistency: existing natural-height Settings/page-scroll model retained and structurally qualified; rendered review remains blocked.
- [x] 7. Task period tabs use inclusive calendar horizons and the configured week boundary.
- [x] 8. All retains exclusive grouping without duplicate placement.
- [x] 9. Existing stable Wallet/Debt structure retained; auto-reset/carryover detail added to the help disclosure.
- [x] 10. Away reasons can be renamed, added, reordered, hidden and restored; historical text is preserved.
- [x] 11. Existing subtask Save/Cancel/rename path qualified and retained.
- [x] 12. Subtask drag and keyboard-button reordering persists explicit order and completion.
- [x] 13. Manual task sort and reordering persist; automatic sort disables ordering controls.
- [x] 14. Google public-identity provider boundary and connection UI; synthetic connect/disconnect qualified.
- [x] 15. Optional AI accepts an already-computed deterministic snapshot.
- [x] 16. Conversational analysis UI displays validated finding evidence.
- [x] 17. AI requires explicit opt-in and a question; production provider remains unconfigured.
- [x] 18. Notion schema/property-ID mapping and import/update architecture.
- [x] 19. Sync preview, apply, deduplication, status and conflict handling.
- [x] 20. Canvas-via-Notion architecture with synthetic assignment fixtures; no real workspace assumed.
- [x] 21. Stable Notion page and Canvas assignment identity; Canvas IDs are scoped to the configured database.
- [x] 22. External create/update preserves local accounting, subtasks, manual order and unmapped estimates.
- [x] 23. Conflicting local edits default to skipped; explicit local/external resolution is available.
- [x] 24. Optional automatic sync uses a 15-minute default and a minimum five-minute interval.
- [x] 25. Google and Notion connection/mapping sections sit beside the existing integrations.
- [x] 26. Memory-only Dev integration, Away, subtask and Salah scenarios.
- [x] 27. Inclusive task-period boundary and overlap quals.
- [x] 28. Editing, dragging, keyboard order, reload and automatic-sort restoration quals.
- [ ] 29. Rendered responsive/theme verification: no browser or native UI surface is enabled in this session.
- [x] 30. No live credentials or tokens in the provider interfaces/UI; live adapters are explicitly absent.
- [x] 31. JS/Rust quals, typecheck, build, locked checks, dependency audits and production Dev-exclusion run; visual checks remain separately pending.
- [x] 32. Fresh isolated Dev executable built successfully, unsigned and unlaunched.
- [x] 33. Main-task progress, limitations and setup handoff documented here.

## Salah system

- [x] Optional master toggle defaults off; sourced Leesburg location, ISNA and standard one-shadow Asr defaults.
- [x] Local five-prayer calculation, calculation-method selector, Asr setting, high-latitude choice and per-prayer offsets.
- [x] Explicit city search through Open-Meteo and manual coordinate/timezone override; no device-location permission.
- [x] Compact five-time header and next-prayer countdown, including tomorrow's Fajr after Isha.
- [x] Persistent full-window lock, captured 15–120 minute minimum, fade/reduced-motion support and explicit acknowledgement.
- [x] Main and Settings roots share the gate; ordinary app components are unmounted while locked.
- [x] Work, Break, Away, task elapsed, rewards, grace and debt exclude Salah; the original session resumes.
- [x] Behavior Score and continuous Work-bout statistics exclude the prayer interval without fragmentation penalties.
- [x] Restart/sleep recovery, future-only configuration transitions, missed-prayer recovery and handled occurrence identity.
- [x] Separate Salah timeline events, backup/restore validation and guards against clearing an active lock through restore/wipe.
- [x] Native notification plugin, permission action, advance reminders and OS attention request implemented.
- [x] Isolated Dev simulations and deterministic accounting, duration, method, Asr and theme initialization quals.
- [ ] Native Windows notification, focus trapping/animation and taskbar appearance smoke checks: UI surface unavailable and the executable must remain unlaunched.
- [ ] IslamicFinder timetable comparison: not performed; exact algorithm parity is not claimed.
- [ ] Rendered 1920×1080, normal and narrow layout checks, including actual no-scroll and contrast inspection: blocked by unavailable browser surfaces.

The in-app boundary is persistent ordinary UI exclusion. An administrator or someone deliberately modifying storage/program files can bypass it. There is no OS tampering.

Recovery rule: the latest unhandled prayer inside the configured intervention window (30 minutes by default) may start a lock at discovery. Its minimum runs from discovery. Earlier prayers are marked handled, avoiding a queue. Configuration changes establish a future-only cutoff. A local-date/prayer key prevents retriggering the same occurrence after method/location changes. Captured active settings cannot be changed through Settings.

## Prayer source and comparison

No supported IslamicFinder API was identified in the official [products](https://www.islamicfinder.org/products/) and [prayer-times](https://www.islamicfinder.org/prayer-times/) material reviewed. This implementation does not scrape IslamicFinder and does not claim an official integration.

Local calculations use **Adhan 4.4.3**. See its [parameter documentation](https://github.com/batoulapps/adhan-js/blob/develop/METHODS.md).

| UI method | Adhan method | Fajr / Isha convention |
| --- | --- | --- |
| ISNA | NorthAmerica | 15° / 15° |
| Muslim World League | MuslimWorldLeague | 18° / 17° |
| Umm Al-Qura | UmmAlQura | 18.5° / 90 minutes after Maghrib |
| Egyptian | Egyptian | 19.5° / 17.5° |
| Karachi | Karachi | 18° / 18° |
| Dubai | Dubai | 18.2° / 18.2° |
| Moonsighting Committee | MoonsightingCommittee | 18° / 18°, with seasonal rules |
| Kuwait | Kuwait | 18° / 17.5° |
| Qatar | Qatar | 18° / 90 minutes after Maghrib |
| Singapore | Singapore | 20° / 18° |
| Tehran | Tehran | 17.7° / 14°, with a Maghrib angle |
| Turkey | Turkey | 18° / 17°, regional approximation |

Standard Asr uses Shafi; Hanafi uses the later two-shadow calculation. The library's built-in method adjustments remain in effect, including a one-minute Dhuhr adjustment for ISNA/MWL/Egyptian/Karachi. User offsets are additional. Umm Al-Qura's Ramadan Isha adjustment is manual; no Ramadan adjustment is silently invented.

The [Leesburg fixture](./leesburg-prayer-fixture.json) records the actual geocoding response: **39.11566, -77.5636**, **America/New_York**, GeoNames **4769125**. [Open-Meteo's geocoding documentation](https://open-meteo.com/en/docs/geocoding-api) describes the source.

For reference verification, select the fixture's location/date, ISNA, standard Asr and matching manual adjustments on IslamicFinder. Compare all five local timestamps with J.E.Q.Q.I., recording both settings and differences. Repeat for each method and Hanafi Asr. A method-specific adjustment is not a rounding discrepancy; investigate any unexplained difference instead of asserting parity. The UI's wide layout uses a center header strip, normal width uses a compact center grid and countdown row, and below 960px the strip occupies a full header row. These are implemented CSS rules, not completed rendered checks.

The icon comparison [image](./screenshots/improvements/icon-sizes.png) was visually inspected at 16, 24, 32, 48, 64, 128 and 256 pixels on light/dark surfaces. The 1254×1254 source has visible bounds x=184..1070, y=180..1066. The derivative uses crop x=156, y=152, width=943, height=943, preserving a 28-pixel transparent border. Tauri regenerated the established assets. Embedded PNG frames were inspected directly after the .NET ICO preview API produced corrupt previews. Native taskbar rendering remains unverified.

## Live provider setup still required

1. **Google:** create a Google Cloud OAuth client for a desktop app and provide its public client ID. Complete the consent-screen/test-user setup as appropriate. A native host adapter must still implement the system-browser authorization flow with PKCE, validated state, loopback redirect and verified identity, storing tokens in the OS credential store. The implemented UI boundary returns only subject, email and name. See [Google's installed-app flow](https://developers.google.com/identity/protocols/oauth2/native-app). Supplying an ID alone does not activate a live adapter in this patch.
2. **AI:** choose the provider, model and endpoint and review its data handling. Configure its credential locally in a secure native adapter; do not paste it into chat, source or ordinary localStorage. Implement the AnalysisProvider interface and register it in place of the unconfigured boundary. It receives computed metrics/findings, period information and the submitted question, never the accounting authority. Returned evidence IDs must exist in the deterministic report. No live provider adapter or API request is implemented here.
3. **Notion:** provide the assignment database URL and actual data source/property schema, including IDs, names, types, date/time semantics, completed-status values, course representation and the Canvas-ID property if one exists. Grant the intended integration access yourself and store credentials locally in a native adapter. Implement the schema/read/disconnect provider using the official API/SDK, including pagination and date normalization. The frontend mapping chooses actual IDs; no production property names are guessed. See [Notion data-source schema retrieval](https://developers.notion.com/reference/retrieve-a-data-source). External completion is retained as provenance; sync does not manufacture local completions or rewards. Only deliberately mapped estimates can be imported, and conflicting local estimates are protected.

No real Google, AI, Notion or Canvas service was contacted by these integration features. The only new production network destination is the explicit, user-initiated public geocoder. The production CSP permits that exact host.

## Branch and preservation review

Six new application `if` guards: All-versus-inclusive periods; inactive/overlapping Notion sync; native-only notifications; active Salah countdown; disabled/loading Salah startup; and absence of a due occurrence. Remaining mode/configuration selections use typed data, expressions and assertions. The temporary icon-comparison utility also used one original-versus-derived selection. Existing comment text/whitespace was checked against HEAD; comments were not rewritten.

The existing Settings 3/2/1-column natural-height layout and Wallet/Debt geometry were retained. Subtask editing was already present and was qualified rather than duplicated. The full npm audit identified a development-only source-map-js issue; its lockfile entry was updated from 1.2.1 to 1.2.2. Both audits subsequently reported zero vulnerabilities.

Manual dragging is scoped to the displayed period group. Hidden tasks retain their slots. Drag types distinguish each list, so another period or parent does not advertise itself as a valid drop target. Prayer configuration validates today and tomorrow before saving, rejecting unresolvable locations without replacing previous settings.

## Validation and artifact

- JS: **1,818 / 1,818 quals**, **101 files**, using `npm.cmd run quals -- --maxWorkers=4 --testTimeout=20000`. The original unconstrained baseline hit worker-contention timeouts; final qualification uses bounded concurrency.
- Rust: **28 / 28 quals**, `cargo test --locked --manifest-path src-tauri/Cargo.toml`.
- Typecheck, production Vite build, locked Cargo check and Windows release-profile check: passed.
- Exact version validation: **0.1.10**.
- Production Dev-exclusion, original-comment preservation and `git diff --check`: passed.
- Production and full npm audits: **0 vulnerabilities**.
- Final executable-only isolated build: passed. Earlier NSIS installer bundling failed on a blocked network socket; no installer is claimed.
- Executable: `src-tauri/target/isolated-dev/release/jeqqi-dev.exe`, **18001920 bytes**, product/file description **J.E.Q.Q.I. Dev**, file version **0.1.10**.
- Authenticode status: **NotSigned**. The executable was not launched.
- SHA-256: `af55d4b6aa4915fe6592731fb9fe8850e9f2e95dfc4270f41be28a5fb5b8a800`.
- Production frontend output was rebuilt after the Dev executable was embedded, leaving `src/frontend/dist` in production mode.
- Actual browser/Windows render checks remain unperformed: IAB and Chrome both report unavailable; the surface inventory is empty.

Windows native notifications use the [official Tauri notification plugin](https://v2.tauri.app/plugin/notification/), whose documentation requires an installed app on Windows. The standalone unlaunched Dev binary is not notification-delivery verification.


## Exact changed files

- `docs/improvements-progress.md`
- `docs/leesburg-prayer-fixture.json`
- `docs/screenshots/improvements/icon-sizes.png`
- `package-lock.json`
- `package.json`
- `quals/away-customization.qual.tsx`
- `quals/combined-refinement.qual.tsx`
- `quals/current-integration.qual.tsx`
- `quals/inclusive-periods.qual.ts`
- `quals/integration-boundaries.qual.ts`
- `quals/logo-assets.qual.tsx`
- `quals/manual-order.qual.ts`
- `quals/order-controls.qual.tsx`
- `quals/palette-carryover-ui.qual.tsx`
- `quals/personal-ui.qual.tsx`
- `quals/provider-ui.qual.tsx`
- `quals/salah-ui.qual.tsx`
- `quals/salah.qual.ts`
- `quals/subtask-edit.qual.tsx`
- `quals/task-workflow-ui.qual.tsx`
- `quals/updater-release.qual.ts`
- `quals/usability-ui.qual.tsx`
- `src-tauri/Cargo.lock`
- `src-tauri/Cargo.toml`
- `src-tauri/capabilities/default.json`
- `src-tauri/icons/128x128.png`
- `src-tauri/icons/128x128@2x.png`
- `src-tauri/icons/32x32.png`
- `src-tauri/icons/Square107x107Logo.png`
- `src-tauri/icons/Square142x142Logo.png`
- `src-tauri/icons/Square150x150Logo.png`
- `src-tauri/icons/Square284x284Logo.png`
- `src-tauri/icons/Square30x30Logo.png`
- `src-tauri/icons/Square310x310Logo.png`
- `src-tauri/icons/Square44x44Logo.png`
- `src-tauri/icons/Square71x71Logo.png`
- `src-tauri/icons/Square89x89Logo.png`
- `src-tauri/icons/StoreLogo.png`
- `src-tauri/icons/icon.icns`
- `src-tauri/icons/icon.ico`
- `src-tauri/icons/icon.png`
- `src-tauri/src/lib.rs`
- `src-tauri/tauri.conf.json`
- `src-tauri/tauri.dev.conf.json`
- `src/frontend/components/ActionButtons.tsx`
- `src/frontend/components/AnalysisChat.tsx`
- `src/frontend/components/AwayReasonsSettings.tsx`
- `src/frontend/components/DataAnalysisReport.tsx`
- `src/frontend/components/DevFeatureTests.tsx`
- `src/frontend/components/DevIntegrations.tsx`
- `src/frontend/components/DevSalah.tsx`
- `src/frontend/components/GoogleConnection.tsx`
- `src/frontend/components/NotionConnection.tsx`
- `src/frontend/components/OrderControls.tsx`
- `src/frontend/components/PrayerSettings.tsx`
- `src/frontend/components/ProductivityHub.tsx`
- `src/frontend/components/SalahBar.tsx`
- `src/frontend/components/SalahGate.tsx`
- `src/frontend/components/SubtaskList.tsx`
- `src/frontend/components/SubtaskRow.tsx`
- `src/frontend/components/TaskBrowserControls.tsx`
- `src/frontend/components/WalletResetHelp.tsx`
- `src/frontend/components/away-reasons-settings.css`
- `src/frontend/components/dev-salah.css`
- `src/frontend/components/order-controls.css`
- `src/frontend/components/salah.css`
- `src/frontend/hooks/useNotionSync.ts`
- `src/frontend/index.tsx`
- `src/frontend/settings.tsx`
- `src/frontend/style.css`
- `src/frontend/utils/accounting-validation.ts`
- `src/frontend/utils/analytics-engine.ts`
- `src/frontend/utils/away-reasons.ts`
- `src/frontend/utils/behavior-days.ts`
- `src/frontend/utils/behavior-score.ts`
- `src/frontend/utils/break-analytics.ts`
- `src/frontend/utils/data-backup.ts`
- `src/frontend/utils/data-management.ts`
- `src/frontend/utils/integrations.ts`
- `src/frontend/utils/local-profile.ts`
- `src/frontend/utils/notion-sync.ts`
- `src/frontend/utils/prayer-times.ts`
- `src/frontend/utils/productivity.ts`
- `src/frontend/utils/salah-exclusion.ts`
- `src/frontend/utils/salah.ts`
- `src/frontend/utils/state-persistence.ts`
- `src/frontend/utils/task-browser.ts`
- `src/frontend/utils/task-elapsed.ts`
- `src/frontend/utils/task-order.ts`
- `src/frontend/utils/task-periods.ts`
- `src/shared/types.ts`
