# J.E.Q.Q.I. Windows packaging report

Validated October 1, 2026, on the current worktree based on commit `ad830c2b557c2e209955c644cce2234a8b2ef2d0`.

The corrected production build and installation finished before the usage cutoff. The recovered command log records `npm.cmd run tauri:build` exiting with code 0 at 10:17 AM EDT and the silent installer exiting with code 0 at 10:19 AM EDT. No build or installer command needed to be rerun. This pass resumed with validation of the installed executable. Existing packaging changes were preserved; this report is the only repository file added during the resumed pass.

| Artifact | Location | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Release executable | `src-tauri/target/release/jeqqi.exe` | 8,649,728 | `0CBFA844688C89309124092B54CDACEBE98114F91A63E1811D171EFBEF6848E5` |
| Windows x64 NSIS installer | `src-tauri/target/release/bundle/nsis/J.E.Q.Q.I._0.1.0_x64-setup.exe` | 217,123,225 | `3ED6061D76532F62C5158EE5B3E4433DC67EFB67DC7AAFFE1EFC59F773AC0F6E` |
| Installed executable | `%LOCALAPPDATA%\J.E.Q.Q.I\jeqqi.exe` | 8,649,728 | `DE11085BDF47FEEFB483486A56A4B7CFBDC6A5396B28A922016B541D36E0859D` |

The installer is 207.06 MiB. Its configuration selects a current-user installation and the offline WebView2 installer. Installation produced the executable, uninstaller, and Start Menu shortcut. The installed executable matches the release executable byte for byte after normalizing Tauri's three-byte bundle marker from `NSS` to `UNK`; this expected packaging marker explains their different hashes. The installer is unsigned (`Get-AuthenticodeSignature`: `NotSigned`).

The frontend build includes both `index.html` and `settings.html`, with JavaScript and styles bundled locally. The installed app loaded `http://tauri.localhost/` without a Vite server. Its native title was verified as `J.E.Q.Q.I. — Jeqqi's Efficient Quiet Quality Intervals`, including U+2014. The production CSP and empty native-command capability list remain as configured. No application code, comments, conditions, or settings were added during resumed validation.

| Qualification | Result |
| --- | --- |
| Installed native launch and visual smoke check | Passed; embedded frontend rendered with the corrected title |
| Offline timer flow | Passed; Work 9m, Away 6m, Work 3m, Break 5m, then Off Duty retained a −1-minute balance |
| Resume/reset and archived history | Passed; archived Work 12m, Break 5m, Away 6m |
| Local settings | Passed; ratio 1/4, local profile, and YAML save/reload |
| Full process restart | Passed; tasks, timer state, settings, focus configuration, and archived records preserved |
| Active Work restart | Passed; start timestamp preserved and elapsed work recorded on Take Break |
| Active Break restart | Passed; start timestamp preserved and elapsed break consumed on Resume Work |
| Settings JSON export | Passed; native Save As produced a backup matching stored data |
| Offline exports | Passed; Settings JSON, app JSON, and focus CSV written and inspected |
| Restore into a clean native profile | Passed; both Settings and app restore paths, including the file-chooser action |
| Negative balance restore/restart | Passed; −5-minute Off Duty balance preserved through reload and full process restart |
| Malformed backup rejection | Passed in both restore interfaces; local storage unchanged |
| History, analytics, and Focus Mode | Passed after restore; repeated reloads preserved archived records |
| `npm.cmd run quals` | 181/181 quals passed across six files |
| `npm.cmd run typecheck` | Passed with the repository's strict frontend configuration |
| `npm.cmd audit --json` | Passed; zero vulnerabilities |
| `git diff --check` | Passed |

Native validation used isolated WebView2 profiles under `%TEMP%`, rather than the normal user profile. Offline checks disabled networking through the WebView2 debugging protocol. The clean-profile check also cleared the browser cache before reloading embedded assets. Later launches additionally used DNS-failure rules. Monitored workflows produced no external resource requests or page errors and no `/api/` requests; Settings' optional `/auth/status` request could fail without preventing local operation. The computer's network adapters were not disabled.

The full-backup comparisons covered timer state, productivity records, and backed-up settings. Save-version counters were checked as monotonic on restart rather than equal because the existing persistence code increments them when saving. The exported CSV contained the expected task, Work category, and 9-minute and 3-minute focus segments.

An initial automated download attempt used a path with forward slashes and was canceled by WebView2. Retesting with a Windows-normalized path succeeded while networking was disabled. Native Save As also succeeded. No app change was made in response to that automation failure.

The validation machine already had WebView2 installed. Installation on a clean machine without WebView2, OS-level disconnected installation, code signing, and optional online account/integration workflows were not qualified. The existing ineffective dynamic auth-import warning remains in the successful Vite build.

Build command:

```powershell
npm.cmd run tauri:build
```

Recorded tools: Tauri CLI 2.12.0, Cargo 1.98.1, Node 22.19.0, npm 10.9.3. The Tauri command runs the configured Vite production build before compiling and bundling.

Session validation scripts and result JSON files are in `%TEMP%`: `jeqqi-native-flow.mjs`, `jeqqi-native-exports.mjs`, `jeqqi-native-restore.mjs`, `jeqqi-native-restart.mjs`, `jeqqi-native-restored-restart.mjs`, `jeqqi-native-work-restart.mjs`, and `jeqqi-native-break-restart.mjs`. Their native launch/profile metadata is in `jeqqi-desktop-qa.json`. These are session evidence, not a portable repository qualification harness.
