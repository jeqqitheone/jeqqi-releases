# Header polish — 2026-10-16

- [x] Put Log in, Getting Started, and Settings gear in that order in the existing account row. Getting Started uses the same button classes as Log in; the tutorial and login remain separate actions.
- [x] Scale prayer names, times, NEXT, and countdown together from 12.8px to 19.2px according to the Salah bar's own width above its existing 500px container breakpoint. Keep the existing five prayer slots, mute controls, and compact-width arrangement.
- [x] Scale the logo from 40px to 48px with a square aspect ratio and contained image. Give the wordmark a flexible 168px basis; its title scales with that actual width (24px–35.2px) and its subtitle scales from 9.6px to 11.2px. Narrow saved regions can shrink the wordmark without stretching the image.
- [x] Keep the utility columns 112px wide; increase their default height to 120px. Use 20px upper inset in the utility region to balance the space released by moving Getting Started up. Enlarge the fire from 26.4px to 30.4px, its square target from 36px to 40px, and the date number from 30.4px to 34.4px. Increase streak counts, month, weekday, and Hijri text proportionately.
- [x] Preserve the workspace composition, timer scrolling rules, task behavior, Salah scheduling/acknowledgement, reminders, theme implementation, and Dev layout storage. No layout schema, saved offsets, saved sizes, or local profile data were changed. No new explicit if-statements or settings were added.
- [x] Build a fresh isolated Dev executable without launching, signing, installing, or committing it.
- [ ] Verify the changed UI in a renderer at multiple desktop sizes. The existing Dev window was inspected read-only as a baseline. Browser input timed out; the next observation ended Computer Use because its policy enforcement could not determine the browser URL. No further app input was issued. Source/component quals do not establish pixel fit, wrapping, clipping, or scroll behavior in the changed WebView.

The supplied layout attachment records a 1382×726 viewport, including a 922×196px Salah region, a 197×75px branding region, and two 112px utility cards. It ends mid-region and is not valid JSON. It was used as a sizing reference, not imported, repaired, or substituted for the existing saved Dev profile. Explicit saved dimensions continue to override the new CSS defaults.

## Files changed in this pass

- `src/frontend/index.tsx`
- `src/frontend/components/HelpText.tsx`
- `src/frontend/components/branding.css`
- `src/frontend/components/salah.css`
- `src/frontend/components/header-utilities.css`
- `quals/header-polish.qual.tsx` (new)
- `quals/combined-refinement.qual.tsx`
- `quals/header-theme.qual.tsx`
- `docs/header-polish-progress.md` (new)

## Qualification and build evidence

Five new quals first failed against the previous implementation, then passed after the changes. The focused run passed 88 quals across five files, including both independent header actions, calendar reminders, branding assets, and the Dev editor.

Typecheck, locked Cargo check, and exact release version validation (0.1.10) passed. Both frontend builds passed: Dev 259 modules; production 234 modules. Production assets were restored after the isolated executable build and checked to exclude Dev entry points and layout import UI.

All pre-existing comment tokens and baseline trailing whitespace were preserved in changed files. Other baseline source/configuration/dependency files and AGENTS.md retain their original hashes. The adhan remains SHA256 `133c6f7e80699c7c7120bb8f372d73925d0f83048ad37fd2862c70c1f9884016`.

The final full JS run passed all 2,043 quals across 121 files in 65.44 seconds: `npm.cmd run quals -- --maxWorkers=2 --testTimeout=30000`. Earlier runs hit the default five-second deadline in the existing 12-cycle Resume Work qualification, with an ensuing next-case failure after the timed-out asynchronous work. The final run gives each qualification up to 30 seconds through the CLI; repository timeout configuration and assertions are unchanged.

Rendered-check limitation: the [computer-use skill](C:/Users/jabib/.codex/plugins/cache/openai-bundled/computer-use/26.1007.71326/skills/computer-use/SKILL.md) directs the workflow through its [guidance](C:/Users/jabib/.codex/plugins/cache/openai-bundled/computer-use/26.1007.71326/docs/guidance.md), which states: “If Computer Use reports that the turn ended or that the user stopped Computer Use, stop issuing app input.” The tool itself ended the browser session because it could not determine the current URL with enough confidence to enforce policy. The restriction applies to further UI automation; code qualification and building were completed independently.

## Fresh executable

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-header-polish.exe`

- Product: J.E.Q.Q.I. Dev
- Identifier: com.jeqqi.desktop.dev
- Version: 0.1.10
- Size: 22,888,448 bytes
- Modified UTC: 2026-10-16T14:33:48.9303592Z
- SHA256: `77a1d1566d70dd39bd1d6ff20f20dcca405728b539abfddecd4de67681273201`
- Unsigned; PE header and Dev identity verified; not launched.
