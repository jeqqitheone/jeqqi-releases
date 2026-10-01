# Personal-tool UI cleanup

The main header owns the working account/login controls and manual check-in. Dashboard no longer duplicates check-in. The main page has one live timer; Settings contains configuration, not a second timer. Archived session history now appears in Analytics. Task history and Timeline remain available because they describe different records.

Settings owns appearance, the daily focus goal, checkpoints, the Work:Break ratio, system idle, notifications, Focus Mode, and local profile configuration. Settings → Data Management is the only maintenance home for focus CSV, full JSON backup, restore, and data wipe. The backup shortcut inside its wipe confirmation remains intentional. Useful timer instructions moved from Main to Settings; the external promotional/article link moved to NOTICE.md. The break-fraction help now correctly describes multiplication; accounting code did not change.

The bottom footer/login and its duplicate Settings link are removed. Its working email-change, logout, and login controls were moved into the header. The redundant Settings Account and Online Account / Cloud Sync sections, public Third Time tagline, and TagTime settings/ping scheduling were removed from the active application. The underlying account APIs, inactive admin/backend code, legacy Focus Mode YAML keys, and TagTime preference/backup keys remain available for compatibility. No production profile was inspected or changed.

## English copy

Existing comments and intentional legacy qual fixtures remain unchanged. Error Boundary recovery copy and technical error/stack rendering remain unchanged.

| Location | Previous Latin | English |
| --- | --- | --- |
| Main and Settings diagnostics | Computatio diei vel inertiae defecit: | Behavior Day or system idle update failed: |
| Local-data diagnostic, visible through recovery UI | Data localia invalida sunt. | Invalid local data. |
| Data Management | Copia integra exportari non potest; data localia inspice. | Could not export the backup. Check your local data. |
| Data Management | Copia restitui non potest; data localia inspice. | Could not restore the backup. Check the backup file. |
| Data Management | Exporta copiam integram | Export full backup |
| Data Management label and accessible name | Restitue copiam integram | Restore full backup |
| Data Management | Restitutio data praesentia substituit. Prius copiam integram exporta. | Restoring replaces current data. Export a full backup first. |
| System idle | Limen inertiae | Idle threshold |
| System idle | Windows actiones claviaturae et muris in omnibus applicationibus huius sessionis observat. Work ad ultimam actionem clauditur; Break et Away non mutantur. | Windows checks keyboard and mouse activity across all applications in this session. Idle Work ends at the last input; Break and Away are unchanged. |
| System idle | In applicatione Windows tantum praesto est. | Available only in the Windows app. |
| System idle | Praeferentia servari non potest: | Could not load or save the setting: |
| Behavior Score | Aestimatio morum post Work nativum diei apparebit. | Behavior Score will appear after your first Work period in the desktop app. |
| Behavior Score trend | puncta contra decem dies anteriores | points vs. the previous 10 days |
| Behavior Score explanation | Scala heuristica propria J.E.Q.Q.I.; mensura scientifica productivitatis humanae non est. Decem dies recentes pari pondere aestimantur. | J.E.Q.Q.I. uses a personal heuristic, not a scientific measure of productivity. The most recent 10 scoreable days have equal weight. |
| Behavior Score details | Dies aestimati | Scored days |
| Behavior Score day status | dies historicus | Historical day |
| Behavior Score day status | dies hodiernus provisorius | Today (provisional) |
| Behavior Score debt | Sine debito | No debt |
| Behavior Score debt | debiti reliqui | debt remaining |
| Behavior Score metrics | segmenta Focus breviora quam 5m | Focus segments under 5m |
| Behavior Score metrics | Work continuum maximum | longest continuous Work |

## Attribution and licensing

Package metadata declares ISC, but no repository-level LICENSE or NOTICE existed before this pass. The existing Studio Kare / nbbaier attribution and original project links were retained in NOTICE.md rather than asserting that they were optional. The Nico Baier author metadata, package license, and dependency notices remain unchanged. No legal conclusion about missing upstream license terms is made.

## Quals and validation

`quals/personal-ui.qual.tsx` adds 12 deterministic quals for header login/account functionality, one check-in, one live timer, configuration/maintenance placement, full backup round trips, malformed restore rejection, CSV quoting/precision, disabled legacy TagTime scheduling, English/nonpromotional rendering, preservation of newer behavior/history during configuration edits, immediate appearance updates, and retained attribution.

`quals/streak-behavior-ui.qual.tsx` updates presentation expectations for the explicitly requested check-in placement and English score/trend text. `quals/focus-yaml.qual.tsx` supplies the document root in its DOM mock for the moved Appearance controls; all YAML assertions remain intact. Accounting quals were not changed.

Validation: 425 JavaScript quals and 3 Rust quals pass (428 total). Typecheck, Vite production build, `cargo check --locked`, npm audit (zero vulnerabilities), and whitespace checks pass. Production and Dev identities/configuration, core timer/Behavior/task accounting, backup schemas/functions, and persistence implementations remain unchanged; the local-data assertion's error string is the sole change in that persistence utility.

## Dev review limitation

`npm.cmd run tauri:dev:isolated` was attempted, but port 1421 was already occupied by this repository's existing Dev server. The existing isolated native Dev process was verified through its executable path and direct WebView2 child profile argument: `%LOCALAPPDATA%\com.jeqqi.desktop.dev\EBWebView`. That instance was left intact.

Native visual/button review could not be completed: the Computer Use native pipe was unavailable, and the browser tool reported no available browser surfaces. The React quals exercise the actual rendered application and navigation, but do not substitute for a visual smoke check. Production was never launched; no release installer was built or installed.
