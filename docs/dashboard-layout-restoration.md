# Main dashboard layout restoration

Completed November 5, 2026, on the current uncommitted development checkout. Screenshot B supplied by the owner is the workspace baseline; the approved aligned Salah, streak and calendar header is retained. This is a correction to the previous UI overhaul, not a new page composition.

## Cause and correction

The previous change portaled Tasks / Dashboard / History / Task history / Timeline into the header's center column. That column starts at the Salah bar, not the right-hand task workspace. The tabs therefore became detached from their panel. The portal, its host and its conditional routing were removed. The existing navigation is again a direct child of the existing task browser, immediately before its workspace frame. Its handlers, button order, selected view and stable layout identity remain.

The main grid also inherited scrolling from earlier responsive rules. The left timer was allowed to keep its content minimum height while the header, active task, ratio and statistics consumed fixed space. The result was either a scrolling main workspace or statistics below the viewport. Earlier rendering assertions checked the document dimensions but did not establish that the inner main grid and clock content actually fitted.

The desktop correction retains the existing 9:11 left/right grid and active-task/working/browser areas. The normal main grid cannot scroll. The timer flexes into its available height, with a bounded readout and clock sizing based on that readout's width and height. Its mode label and existing actions have separate non-overlapping space. Short desktop windows use compact active-task spacing and typography; no fields or controls are removed. Wallet, ratio and both statistics cards remain in the left column. The existing task-list scrollbar and pagination remain inside the task workspace.

No runtime `if` statement was added to the application. Removing the portal also removed its host-selection condition. The remaining adaptation is CSS sizing within the existing layout. No setting, storage migration, layout template revision or accounting exception was introduced.

## Preserved behavior

- Approved Salah/streak/calendar top alignment, their card grouping and header utilities.
- Prayer calculations, delayed Isha, notifications, Adhan and Salah enforcement.
- Tasks, task controls, filtering, sorting, pagination and workspace views.
- Timer state, Focus, wallet, debt, ratios, rewards, history and streak calculations.
- The seven-category Settings overhaul and its save behavior.
- Existing freeform editing, original navigation source ancestry and saved layout compatibility; no saved profile was reset.
- Desktop versus browser behavior and production Dev-feature exclusion.

## Built frontend measurements

These are headless Edge measurements using synthetic records, default application typography and the ordinary dashboard. CSS pixels are used. The 1536×800 case has device pixel ratio 1.25, producing a 1920×1000 screenshot; this simulates display density, not a native Windows DPI certification.

| Content viewport | Document overflow X/Y | Main/left vertical overflow | Tabs-to-panel gap | Tabs/panel left-edge difference | Salah/streak/calendar top difference | Statistics bottom |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1920×1000 | 0 / 0 | 0 / 0 | 8 | 0 | 0 | 992 |
| 1382×726 | 0 / 0 | 0 / 0 | 4.796875 | 0 | 0 | 718 |
| 1000×700 | 0 / 0 | 0 / 0 | 4.796875 | 0 | 0 | 692 |
| 1536×800, density 1.25 | 0 / 0 | 0 / 0 | 4.796875 | 0 | 0 | 792 |

The task list reached its exact bottom in every scenario. Example Work ranges were 4190, 3901, 3964 and 3838 pixels respectively. Wheel input over the left timer did not scroll the workspace. List scrolling left the header, tabs and left column at their original positions. The clock content fitted its allocated readout rather than being hidden by clipping.

Screenshots of the built Dev frontend:

- [Maximized Work](../src-tauri/target/dashboard-restoration/built/1920-working-1-Standard-visible.png)
- [Normal desktop Work](../src-tauri/target/dashboard-restoration/built/1382-working-1-Standard-visible.png)
- [Smaller desktop Work](../src-tauri/target/dashboard-restoration/built/1000-working-1-Standard-visible.png)
- [Display density 1.25](../src-tauri/target/dashboard-restoration/built/1536-working-1.25-Standard-visible.png)
- [Salah header hidden](../src-tauri/target/dashboard-restoration/built/1920-paused-1-Standard-hidden.png)

The sample task names, balances and history are disposable fixtures. They are not the owner's production records.

## Qualification results

| Qualification | Result | Evidence under `src-tauri/target/` |
| --- | --- | --- |
| Regression reproduction | Failed before repair because navigation was attached to the header | `dashboard-restoration-before.log` |
| Desktop restoration against built Dev frontend | 13 scenarios passed | `dashboard-restoration-built.log`, `dashboard-restoration/built/results.json` |
| Broader built UI regression, including all seven Settings categories and Focus entry/exit | Five viewports passed | `dashboard-restoration-ui-regression.log` |
| Full JavaScript suite | 2434 passed in 171 files | `dashboard-restoration-js.log` |
| TypeScript | Passed | `dashboard-restoration-types.log` |
| Production frontend build | Passed | `dashboard-restoration-production-build.log` |
| Production exclusion, main and Settings routes | Both passed | `dashboard-restoration-production-exclusion.log` |
| Freeform pointer, persistence, recovery and synthetic Salah priority | 48 passed | `dashboard-restoration-freeform.log`, `freeform-rendered/results.json` |
| Focus states/themes/sizes, production feature flags | 38 passed | `dashboard-restoration-focus-production.log` |
| English-language gate | Passed with zero violations; repeated after documentation | `dashboard-restoration-language.log` |
| Isolated native compilation | Passed; copied executable and stable source hashes verified | `dashboard-restoration-dev-build.log` |

The 13 restoration cases cover Work, Away (`paused`) and tracking-paused states at the three primary desktop sizes; display density 1.25; Compact and Large timer choices; and Salah header hidden. Each uses 40 synthetic tasks. Assertions cover inner grid dimensions, statistics visibility, clock/actions separation, left-control bounds, header alignment, list wheel scrolling and bottom access, pagination, all five workspace tabs, date-period controls, an actual effort-filter change, an actual reverse-alphabetical sort, and byte-for-byte unchanged timer/productivity storage after those UI interactions.

The Focus matrix was run with production feature flags. A separate attempt with the Dev toolbar enabled encountered toolbar interception at a mobile-sized viewport; that is not counted as a pass. Native Dev windows have a configured minimum outer size of 1000×760. The desktop restoration cases and freeform checks use Dev-enabled rendering. No claim is made that the Dev toolbar is safe at unsupported mobile window sizes.

No Rust, controller, dependency, timer or accounting source changed in this correction. Their previous backend/security qualifications were not unnecessarily repeated. Existing build warnings about module type and chunk imports remain. No native J.E.Q.Q.I. window, notification, Adhan, Cold Turkey command or real lock was launched by the quals.

## Files changed in this correction

```text
src/frontend/index.tsx
src/frontend/components/ProductivityHub.tsx
src/frontend/components/workspace-ui.css
docs/element-layout-source-inventory.json
quals/element-inventory.qual.ts
scripts/qual-dashboard-restoration.mts
scripts/qual-ui-overhaul-rendered.mts
docs/dashboard-layout-restoration.md
```

The source inventory now has 2057 sites and 2040 unique identities: the unused header navigation placeholder was removed. Original human-written comments were not rewritten. Earlier uncommitted feature work is retained.

## Fresh isolated Dev executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\ui-overhaul-artifacts-20261105T174842Z\jeqqi-dev-ui-overhaul-20261105T174842Z.exe`

SHA-256: `FE4281DB821972C2BBA27F05BC6E556E841C4181A1B36A987FD686E65312198A`

Size: 24,430,080 bytes. Identity: `com.jeqqi.desktop.dev`. The helper verified the copied bytes and source stability. It created no installer or updater artifacts and did not launch or sign the executable. No application version was bumped.

Installed production v0.1.14 and its data were not modified or restarted. There were no cloud writes, real-data uploads, synchronization changes, commits or publication. Visual checks were headless; native Windows interaction was intentionally not performed. Arbitrary custom CSS and saved freeform transforms can override the default geometry and are not treated as a reason to erase saved layouts.
