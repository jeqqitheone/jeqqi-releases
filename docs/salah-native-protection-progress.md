# Navigation and native Salah protection

Latest visual follow-up and executable: [Salah theme and reminder report](salah-theme-reminders-report.md). This document retains the earlier native-protection qualification evidence.

Development starts at v0.1.11 commit `250d78a927d12e8b8eeeb446775c4fd73037a17f`. Production installation and production data must remain untouched. No commit, version bump, signing, installation or publication is authorized.

- [x] Lower the existing navigation row within its existing slot; preserve every other panel.
- [x] Persist and validate the authoritative native lock; intercept ordinary window/application exit.
- [x] Synchronize monitor overlays and acknowledgment; qualify topology changes with geometry fixtures.
- [x] Preserve the existing Salah accounting, reminder and one-time audio lifecycle.
- [x] Implement one-time native attention/unminimize and corrupt-record recovery; record physical-check limits below.
- [x] Extend isolated Dev simulation and reset controls without production leakage.
- [x] Run JavaScript/Rust/static/release/dependency/rendered/native qualifications.
- [x] Build a distinct Dev executable; run only against disposable qualification profiles.
- [x] Record measurements, changed files, totals, native hardware limitations and artifact path.

Design: native close protection uses a checksummed, atomically persisted occurrence record. Only the main application window can begin/commit an occurrence; companion windows can request acknowledgment after the native minimum deadline. All companions display the same snapshot and neither run accounting nor play audio. Corrupt bytes are archived with an explicit diagnostic before any unvalidated record can block closing. Settings/layout controls cannot clear a valid lock. Windows administrative termination and shutdown remain available.

Navigation interpretation: bottom-align the existing tabs immediately above the workspace border, in the horizontal space below their former position. Use the current responsive grid/flex slot and gap rather than absolute coordinates.

## Navigation evidence

Only two dashboard CSS declarations changed: `align-content: start` becomes `align-content: end` for the normal and Salah-hidden navigation slots. Five existing tabs retain their order, selected states and responsive wrapping. Other established panel boxes remain identical when the old/new navigation alignment is toggled in the rendered qualification.

| Viewport | Salah | Downward movement | Adjacent gap | Gap to workspace border |
| --- | --- | ---: | ---: | ---: |
| 1920 x 1030 | Visible | 9.75 px | 4 px | 10.390625 px |
| 1920 x 1030 | Hidden | 57.109375 px | 4 px | 10.390625 px |
| 1382 x 850 | Visible | 15.859375 px | 4 px | 7.1875 px |
| 1382 x 850 | Hidden | 32.015625 px | 4 px | 7.1875 px |
| 1000 x 760 | Either | 0 px; existing responsive row already fills slot | 4 px | 7.1875 px |

Both Dev source and production assets passed 12 viewport/Salah combinations each, including 1916 x 1006, 1920 x 1030, 1382 x 850, 1000 x 760, 960 x 700 and 640 x 560. There is no outer-page scrolling. The production 1920 x 1030 reference PNG was visually inspected.

## Native enforcement and recovery

`CloseRequested` covers ordinary title-bar X, Alt+F4, taskbar Close and system-menu Close requests. `ExitRequested` covers application-controlled Quit/Exit dispatch. No actual tray/menu existed in this baseline; the isolated Tray Exit probe dispatches `app.exit(0)` through the same native exit interception. This change does not add a tray menu.

Each attempted normal close reloads the native `salah-guard.v1.json`, checks its checksum/schema and applies the active-occurrence rule. Minimum elapsed alone never clears active state. Only a main-window commit containing the matching explicit acknowledgment, unchanged earlier history and exact exclusion duration releases it. Production cannot use the Dev reset/clock commands or the qualification profile flag.

Malformed JSON, unsupported record schema or a checksum mismatch archives the original native guard bytes under a unique `.invalid-<time>-<nanoseconds>.json` path and supplies a visible recovery diagnostic. The web-side full Salah validator still runs before accounting restoration. Tasks and unrelated profile files are not reset. Native startup restores the authoritative frozen snapshot before mounting application/accounting children, and neither restart nor a blocked close replays audio.

The monitor worker uses Tauri monitor APIs and one borderless, always-on-top full-screen companion per available screen. All companions receive the same occurrence, reminder, deadline and acknowledgment. They have narrow IPC capabilities and no accounting or audio lifecycle. Polling detects topology changes; obsolete companions are destroyed, survivors repositioned, and an offscreen main window is centered on a remaining monitor. Window creation runs outside synchronous IPC/event callbacks, as required by WebView2's threading model.

Main-window page-load lifecycle handling is now scoped to `main`; companion loads cannot change the Cold Turkey runtime identity. Exact JSON floating-point round-trip parsing is enabled so valid fractional minutes are not changed by one bit during native persistence. A previously failing 1,000-duration qualification now passes without weakening strict comparisons or changing accounting formulas.

Fresh native begin calls show, unminimize, request attention and focus once. Polling and blocked closes do not repeat focus calls. Existing Windows notifications and main-window audio remain in their existing fresh-occurrence lifecycle. Windows can restrict foreground activation. Administrative process termination and OS shutdown remain available; there are no keyboard hooks or security-policy changes.

## Native Windows evidence and limits

Final native run: `src-tauri/target/native-salah-qualification/native-salah-1792530572087/results.json`, 13 named checks, exit code 0, zero captured page errors. An earlier complete dual-monitor run is `native-salah-1792530496026`.

Actual Tauri topology: two 1920 x 1080 monitors at `(0,0)` and `(1920,-4)`, scale 1.0. The harness waited for both companion WebViews on every prayer. All five prayers passed early-ack rejection, native main/companion close rejection, application/tray-dispatch exit rejection, unchanged deadline/state, minimum-only protection, shared acknowledgment, one history event, one main audio-play request and zero companion audio-play requests. Strict whole-localStorage comparisons passed after each occurrence. Audio playback was intercepted in the disposable harness to count requests without playing physical adhan. Dev reset succeeded; ordinary exit then returned code 0.

Computer Use physically sent Alt+F4 to the main window and a companion during Fajr; both remained open with the active-lock explanation. Evidence is in `native-salah-1792530388380/physical-results.json`. A physical title-bar X attempt was occluded by the always-on-top companion and was not counted as a pass. The underlying native CloseRequested dispatch was qualified on main and companion windows. Taskbar/system-menu clicks and an actual tray menu were not physically exercised.

A native minimize click was sent before another synthetic begin, followed by observation of the main Fajr dialog and both monitor companions. Computer Use did not expose a reliable initial minimized-state flag, and WebView document visibility stayed `visible`; this is not claimed as conclusive minimized-start hardware verification. See `native-salah-1792530572087/minimize-observation.json`.

Physical single-monitor configuration, cable disconnect, resolution changes and primary-monitor switching were not performed. Pure native monitor geometry/recovery quals cover reordered monitors, negative coordinates, changed dimensions, disconnect and main-window recovery. These are fixtures, not a claim of live hardware reconfiguration.

WebView2 emitted `Failed to unregister class Chrome_WidgetWin_0. Error = 1412` during one successful process teardown; native exit was 0. No Salah startup crash or migration error was observed.

## Validation

- Full JavaScript: 2,124 passed, 134 files, reduced worker concurrency to avoid CPU contention with native compilation.
- Rust: 39 passed, including fractional JSON precision, native persistence, acknowledgment, restart, corrupt-byte archival, production restrictions and monitor recovery.
- Typecheck, Vite production build, locked offline Cargo dev/release checks and isolated Windows release build passed.
- Rendered checks: 20 Dev dashboard, 19 production dashboard, 48 freeform, 25 conditional-layout, 10 startup recovery, 2 production exclusion checks: 124 named checks, with zero recorded page errors. Additional navigation geometry assertions run in every dashboard combination.
- Production frontend assets contain no Dev chunks; production Main and Settings expose no editing metadata, editor shortcuts or Dev layout-storage accesses.
- npm audit: zero vulnerabilities. Rust audit: zero vulnerabilities; existing informational notices remain for unmaintained `proc-macro-error`, `zbus_names`, `zvariant`, `zvariant_derive`, unsound `glib` and yanked `yoke-derive`. The approved patches are Vite 8.3.3, rustls-webpki 0.103.16 and webpki-root-certs 1.0.10.
- `git diff --check` passed; Git reports expected LF/CRLF conversion warnings. Existing source comments were preserved.

## Artifact and production preservation

Fresh Dev executable: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-salah-close-protection.exe`.

SHA256: `28E42532D7317132E936D139C6E130B038A8DB6C60EFDFBA69936CED3E2D1518`.

All launches used `--jeqqi-qual-profile <unique label>` under the workspace's `src-tauri/target/qualification-profiles`. No launch used the owner's live Dev profile. Qualification processes exited; no simulated lock remains running.

Installed production executable SHA256 remains `CCB68AD566BB3204F895780126A455AEF3A7CD35FE276BEF5CA97DFC8AA41A7D`. Production profile data was not opened for writing or repaired. No live Work session, real Cold Turkey command, installation, version bump, signing, commit, push, tag, publication or public updater manifest was performed. Manual Dev review is required before preparing a production release.

## Conditional checks introduced

The new explicit application `if` statements are listed here per AGENTS.md:

- `lib.rs`: two event-type checks and two active-lock checks select native CloseRequested/ExitRequested interception. The existing page-start check gains `webview.label() == "main"` to prevent companion page loads from affecting the main runtime.
- `NativeSalahBootstrap.tsx`: Dev bypass of production accounting restoration; active native snapshot restoration; completed-history reconciliation when a web snapshot is stale.
- `SalahCompanion.tsx`: discard updates after unmount and discard older/equal snapshot revisions, preventing a stale async response from resurrecting an overlay.
- `salah-native.ts`: the listener is a no-op outside native Tauri. Browser-only operation keeps its existing path.
- `SalahGate.tsx`: native begin and complete dispatches; pending acknowledgment guard. Its existing active-lock poll guard includes an in-flight native begin to avoid duplicate persistence/audio.
- `DevSalah.tsx`: native simulation dispatch uses persisted synthetic state; browser simulation retains its existing in-memory path.

Native record/state transitions also use explicit Result/match validation for schema, checksums, active occurrence, minimum/ack, simulation permissions and topology; this is not described as branch-free behavior. Qualification scripts add only specific known-IPC replies, monitor-count waits, pauses and cleanup assertions. No generalized missing-field/null ignore rule or silent accounting repair was introduced.

The three Rust match guards distinguish a missing native file from an I/O error, preserve an already-active matching occurrence, and reject an already-acknowledged occurrence. Qualification-only `if` statements are: native bridge delegation in `current-integration.qual.tsx` and `salah-dev-startup.qual.tsx`; the exact `salah_guard_begin` response in each of the freeform/conditional rendered fixtures; and six native-harness checks (debugger ready, main page found, optional pre-simulation pause, all detected monitor pages present, optional first-prayer physical pause, and cleanup only while its spawned process is running).

## Files changed

- `docs/element-layout-source-inventory.json`
- `docs/salah-native-protection-progress.md`
- `package.json`
- `package-lock.json`
- `quals/additional-salah-reminders.qual.tsx`
- `quals/current-integration.qual.tsx`
- `quals/dev-wallet-app.qual.tsx`
- `quals/native-salah-fixture.ts`
- `quals/profile-isolation.qual.ts`
- `quals/resume-work.qual.tsx`
- `quals/salah-dev-startup.qual.tsx`
- `quals/salah-native.qual.tsx`
- `quals/updater-release.qual.ts`
- `scripts/qual-conditional-rendered.mts`
- `scripts/qual-dashboard-rendered.mts`
- `scripts/qual-freeform-rendered.mts`
- `scripts/qual-layout-production.mts`
- `scripts/qual-layout-startup.mts`
- `scripts/qual-production-preview.mts`
- `scripts/qual-salah-native.mts`
- `scripts/tauri-isolated.mts`
- `src/frontend/components/continuation-layout.css`
- `src/frontend/components/dev-salah.css`
- `src/frontend/components/DevSalah.tsx`
- `src/frontend/components/DevSalahGate.tsx`
- `src/frontend/components/DevSalahNativeControls.tsx`
- `src/frontend/components/NativeSalahBootstrap.tsx`
- `src/frontend/components/SalahCompanion.tsx`
- `src/frontend/components/SalahGate.tsx`
- `src/frontend/components/salah-native.css`
- `src/frontend/salah.html`
- `src/frontend/salah-window.tsx`
- `src/frontend/utils/salah-native.ts`
- `src-tauri/build.rs`
- `src-tauri/capabilities/default.json`
- `src-tauri/capabilities/salah.json`
- `src-tauri/Cargo.lock`
- `src-tauri/Cargo.toml`
- `src-tauri/permissions/autogenerated/salah_guard_begin.toml`
- `src-tauri/permissions/autogenerated/salah_guard_complete.toml`
- `src-tauri/permissions/autogenerated/salah_guard_dev.toml`
- `src-tauri/permissions/autogenerated/salah_guard_get.toml`
- `src-tauri/permissions/autogenerated/salah_guard_quit.toml`
- `src-tauri/permissions/autogenerated/salah_guard_request_ack.toml`
- `src-tauri/src/lib.rs`
- `src-tauri/src/qualification_profile.rs`
- `src-tauri/src/salah_guard.rs`
- `src-tauri/src/salah_windows.rs`
- `src-tauri/tauri.dev.conf.json`
- `vite.config.mts`
