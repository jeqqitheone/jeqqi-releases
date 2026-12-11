# Delayed Isha lock and Islamic midnight - validation

This extends the current uncommitted batch. The installed Windows production v0.1.13 and its records were not changed, launched, closed, restarted or restored. No Computer Use, foreground automation, real Salah lock, real toast, audible Adhan, Cold Turkey command, service installation, signing, commit, version change or publication was performed. All new behavioral checks use synthetic schedules, records, media objects and native transport replies.

## Shared calculation and schedule

`src/frontend/utils/islamic-night.ts` uses the existing `prayerDay` provider, which already applies the configured location, method, madhab, high-latitude rule and prayer adjustments. For the evening's nominal provider date it takes that date's adjusted Maghrib timestamp and the following provider date's adjusted Fajr timestamp:

```text
one third = Maghrib + (following Fajr - Maghrib) / 3
Islamic midnight = Maghrib + (following Fajr - Maghrib) / 2
```

The interval uses elapsed timestamp milliseconds, including DST. UTC date arithmetic selects the next calendar date only; it is not used to assume a 24-hour night. The calculation never uses Isha as its starting boundary and never substitutes civil midnight. Missing, non-finite, reversed or unresolvable night data returns an explicit unavailable result. The header displays `Unavailable`; an unavailable delayed target does not fabricate an alternative lock time.

Before Fajr, the header refers to the night that began the previous provider date. From Fajr onward it shows the upcoming evening's night. The existing prayer-boundary/date updates refresh it daily and across midnight; settings changes invalidate the memoized result.

## Setting and enforcement

Settings > Salah > Prayer pause and audio now includes **ʿIshāʾ Lock Timing**, outside Advanced:

- At ʿIshāʾ time (default).
- After one-third of the night has passed.

The optional schema field is `ishaLockTiming: "entry" | "first_third"`. Older profiles without it read as `entry`. Unsupported values are rejected. The setting persists through save/reload and the existing complete backup/restore format. Existing historical and active records are retained. Browser builds keep mandatory-pause controls disabled as before.

Only the lock trigger changes. The prayer occurrence keeps its original date, key and entry timestamp. The independent notification/Adhan planner is unchanged, so it announces the actual Isha entry once and creates no event at the later lock time. NEXT continues to use actual prayer entries. If unusual valid adjustments put Isha entry after the calculated one-third point, the trigger is at Isha entry, never before it.

The delayed occurrence remains eligible after restart or sleep until the following Fajr, provided its trigger is after the saved configuration boundary and it has not been handled/completed. Fajr is an exclusive end boundary. This intentionally allows delayed-lock recovery without replaying old announcements. Default immediate locking retains its existing crossed-boundary/intervention-window behavior, including nonblocking cold starts. Fajr, Dhuhr, Asr and Maghrib retain that existing behavior.

Changing Salah configuration applies its existing future-only boundary; it does not backdate a newly selected schedule. Disabling mandatory Salah pause still prevents all automatic locks. Earlier legitimate completion uses the same handled/history key and prevents a second lock. No new completion button or bypass was added.

At activation, the existing `beginSalah` transaction freezes the current timer/accounting snapshot. Genuine Work before activation remains included. Minimum duration is measured from lock activation, followed by the existing explicit acknowledgment. Themed overlays, native close protection, multi-monitor behavior and existing completion persistence are reused. An already active lock still requires acknowledgment even if Fajr passes; the Fajr cutoff prevents creating an old lock, not bypassing an active one.

## Header and saved layouts

The information row is inside the existing Salah grid beneath the five prayer columns. It contains Islamic Midnight, the calculated time and the standardized circular information button with the requested explanation. When delayed enforcement is selected and enabled, a smaller separate Isha-lock label shows its planned time. It adds no second countdown or floating card.

At wide bar sizes NEXT spans the two grid rows alongside the five columns and information row. Narrow bars retain all five columns and use additional rows inside the same bar. The label shortens at small container widths. Existing Salah CSS was restored unchanged; the new rules live in `islamic-night.css`. Existing element identifiers and saved overrides are retained. New elements receive stable Dev-only editing IDs; the inventory is now 2,025 sites / 2,008 identifiers. No saved-position migration or template revision was introduced.

The source render qualification passed 120 cases across ten themes, three desktop sizes (1920×1030, 1382×850, 1000×760), both header-visible/hidden variants and default/saved layouts. It checked the exact computed time, five prayer cells, pairwise bounds/overlaps, circular icons, absence of main-page scrolling and byte-for-byte preservation of working/saved/good layout records. Saved fixtures include a 460-pixel-wide Salah bar, with measured heights from 80 to 111.34375 pixels. Maximum page scrolling was zero; all 60 saved-layout cases preserved their original bytes. Compact row typography, line heights and circular-icon sizes were adjusted inside the unchanged saved frame after the resize qualification exposed overflow. The final production bundle passed 60 corresponding cases and both existing production-exclusion routes. Windowed and maximized behavior here means browser viewports at those sizes; no native desktop window was manipulated.

## Qualification results

| Qualification | Result | Evidence under `src-tauri/target/` |
| --- | --- | --- |
| Full JavaScript | 2,415 passed, 167 files. | `islamic-night-js-quals-final.log` |
| New night calculation/domain cases | 18 passed; strengthened summer adjustment case rerun after the full suite. | `islamic-night-domain-final.log` |
| New native-transport/React cases | 21 passed, including six timer modes, eight lock/audio/toast combinations, mute behavior, restart reconciliation and acknowledgment persistence. | Included in the full suite; `islamic-night-focused.log` also includes the earlier focused run. |
| Rust application | 65 passed. Includes a new durable delayed-Isha occurrence/activation/minimum/acknowledgment qualification. | `islamic-night-app-rust-final.log` |
| Accounting, wallet, history, notifications, audio, lock, backup and migration regressions | Passed in the full JavaScript suite and existing Rust qualifications. Media/native effects are mocked. | Full suite logs above. |
| Typecheck | Passed. | `islamic-night-typecheck.log` |
| Production frontend build | Passed. | `islamic-night-production-build-final.log` |
| Production rendering / Dev exclusion | 60 header cases and both main/Settings exclusion routes passed. | `islamic-night-rendered-production.log`, `islamic-night-production-exclusion.log` |
| Final source rendering | 120 cases passed, including resized saved frames; zero page scrolling and zero errors. | `islamic-night-rendered-source-final.log`, `islamic-night-rendered-dev-source/results.json` |
| Final bundled Dev rendering | 120 cases passed with the final compact stylesheet, including 460-pixel saved frames. | `islamic-night-rendered-dev-built.log`, `islamic-night-rendered-dev-built/results.json` |
| Locked Cargo check | Passed offline, one job. | `islamic-night-cargo-check.log` |
| English-language gate | Passed in full quals and builds; final documentation gate also required. | `islamic-night-language-final.log` |
| npm audit | Zero vulnerabilities. | `islamic-night-npm-audit.json` |
| RustSec audit | Zero reportable vulnerabilities; seven existing informational warnings. | `islamic-night-cargo-audit.json` |

The existing Rust informational warnings are the four unmaintained crates `proc-macro-error`, `zbus_names`, `zvariant`, `zvariant_derive`; the `glib` unsoundness notice; and yanked `async-executor` and `yoke-derive`. No dependency or existing lockfile version was changed for this feature. The existing ineffective dynamic-import build warning also remains.

After the full suite, presentation refinements were confined to the new stylesheet. The affected preservation/inventory quals passed again (eight cases); final source and production rendering were repeated. No existing preservation hash was weakened. Earlier unlaunched artifact candidates are explicitly marked superseded and are excluded from the final deliverable.

## Conditional-branch review

No new explicit `if` statement was added to production TypeScript or native runtime code. The shared calculation uses nullable results and the existing provider. Schedule selection has these necessary predicates: only selected Isha shifts; a valid Maghrib-to-Fajr interval is required; entry time is a lower bound; global enablement and existing active/handled state gate dispatch; delayed eligibility expires strictly at Fajr. Immediate prayers keep their existing observation and intervention-window cutoff. These distinctions are schedule metadata, not a second accounting or alert engine.

The new headless qualification script has four explicit conditional guards: reject unexpected synthetic IPC; measure visible header elements only in the visible variant; compare saved bytes only when a saved fixture exists; and close the source Vite server or built preview through the corresponding lifecycle API. The owner-local build invocation guards the Dev identity, build exit code and copied artifact hash/product identity. None activates runtime enforcement.

## Changed files

- `src/frontend/utils/islamic-night.ts`: shared timestamp calculation, display-night selection and lock-trigger plan.
- `src/frontend/utils/prayer-times.ts`: optional validated timing preference and compatible default.
- `src/frontend/utils/salah.ts`: default-on-read and delayed occurrence eligibility with existing handled/history protection.
- `src/frontend/components/SalahBar.tsx`: integrated midnight and planned-lock row; settings-sensitive boundary refresh.
- `src/frontend/components/PrayerSettings.tsx`: timing select and congregational-prayer explanation.
- `src/frontend/components/islamic-night.css`: scoped row/control presentation.
- `src-tauri/src/salah_guard.rs`: qualification only; no native runtime behavior changed.
- `quals/islamic-night.qual.ts`, `quals/isha-delayed.qual.tsx`: new deterministic and mocked-native cases.
- `quals/element-inventory.qual.ts`, `scripts/refresh-element-inventory.mts`, `docs/element-layout-source-inventory.json`: coverage updates preserving prior IDs.
- `scripts/qual-islamic-night-rendered.mts`: synthetic headless source/bundle checks.
- This report.

## Native limitations and preservation

Actual Windows sleep/wake, minimized/background delivery, monitor overlays, speaker output and native banners were not exercised because this task expressly forbids those effects and desktop control. Existing native clock events and the scheduler's poll are reused; modeled clock jumps, transport events, restarts and durable native records passed. The executable must remain unlaunched until the owner chooses a later inspection session.

The isolated Dev executable retains its existing safe Dev Salah gate, which suppresses real automatic enforcement. The production scheduling path was exercised through deterministic React/native-transport qualifications; this task does not enable real enforcement in Dev or install that path into production.

The production executable remains SHA-256 `1EC7D0FE6EF5ACC22666BE39A6FCABD62C0AEDF279A7201DC14AD62275026A6B`. Version remains 0.1.13, production identity remains `com.jeqqi.desktop`, and HEAD remains `ad9f3793181e946e659beeaecd83c65da09dc2d1`. No commands targeted production profiles or real restrictions. No real productivity data was uploaded and no cloud setting was enabled.

## Final isolated Dev artifact

Build exit code: **0**. The locked, offline, single-job Tauri build used `--no-bundle` and the existing isolated Dev configuration. The final embedded frontend is the bundle that passed the 120-case Dev rendering run; no frontend build overwrote it during the final native build.

Path: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\islamic-night-artifacts-20261104T001717Z\jeqqi-dev-isha-night-20261104T001717Z.exe`

SHA-256: `D917656B9668A66A27D1AE8709CE6682B97FCF49348E2E7536FB4A81E4A73659`

Product: `J.E.Q.Q.I. Dev`; version: `0.1.13`; identity: `com.jeqqi.desktop.dev`. The executable is unsigned and was not launched. `artifact.json` beside it records its path, hash and isolation metadata. Earlier candidates are retained with `SUPERSEDED.txt` markers and are not the deliverable. No installer, updater signature or release manifest was produced.
