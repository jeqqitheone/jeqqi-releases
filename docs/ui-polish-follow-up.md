# J.E.Q.Q.I. UI polish follow-up

The Settings organization and viewport acceptance below describe the earlier review instance. They are superseded by the [desktop packing follow-up and fresh runtime measurements](settings-desktop-packing.md).

Implemented on `feature/session-task-polish`. Review date: October 3, 2026.

1. **Files changed by this pass (12):**
   - `src/frontend/components/Notification.tsx`
   - `src/frontend/components/ProductivityHub.tsx`
   - `src/frontend/components/ProductivitySettings.tsx`
   - `src/frontend/index.tsx`
   - `src/frontend/settings.tsx`
   - `src/frontend/style.css`
   - `quals/personal-ui.qual.tsx`
   - `quals/ui-polish.qual.tsx`
   - `docs/ui-polish-follow-up.md`
   - `docs/screenshots/ui-polish/settings-desktop.png`
   - `docs/screenshots/ui-polish/main-toast.png`
   - `docs/screenshots/ui-polish/settings-narrow.png`
2. **Task gradient:** Both active-task and task-list bars use the existing `taskSchedule` margin: `(deadline - projected finish) / 60000`. The hue is `clamp(margin / 2, 0, 120)` degrees: red at zero/negative margin, orange at 60 minutes, yellow at 120 minutes, and green at 240 minutes or more. Interpolation is continuous. Width remains actual Focus / estimated Focus, visually capped at 100%. No margin, including no due date or unavailable projection, retains the normal blue bar. Existing schedule badges and deadline calculations remain unchanged. Scheduled bars use 40% lightness in light theme and 60% in dark theme.
3. **Toast placement:** Shared fixed notification lane at `top: 10px`, `left: 50vw`, translated horizontally by -50%, with z-index 40. Maximum width is 28rem, constrained by header brand/control sizes. Toast height is bounded at 2.5rem with internal overflow for longer content. Main's header stays sticky while the page scrolls; permanent controls keep their existing arrangement. Settings reserves a constant 2.5rem header height. Appearance does not shift the layout. Keyboard/click dismissal and the 3-second timeout plus 300ms closing animation remain. Replacing a message resets its lifecycle and cancels the outgoing dismissal timer. Profile-save feedback uses the same lane.
4. **Settings organization:** Left: Timer & Session, then Notifications. Middle: Appearance, then Updates. Right: Data Management, Local Profile, then Advanced. Timer & Session combines Auto Off Duty, daily goal, and Focus checkpoints.
5. **Primary settings:** Auto Off Duty, daily Focus goal, Focus checkpoints, and Notifications. Appearance and maintenance follow; data and technical controls remain secondary.
6. **Desktop scrolling:** Removed all column overflow/scroller rules. Compact padding, gaps, inputs, and headings reduce vertical overhead. Auto Off Duty shares one card with the goal/checkpoint controls; raw YAML is collapsed. At 1600×900, page height equals viewport height, workspace scroll/client heights both equal 824px, and columns have visible overflow without scrollbars. With the full Notifications controls rendered, content occupies approximately 802px and still fits. Text remains readable.
7. **Advanced:** Native `details`, collapsed by default, containing Profile ID and the existing Focus Mode YAML editor and save/validation controls. Expanded content has a bounded internal scroller. Functionality is retained.
8. **Local Profile:** Display name and Save local profile stay accessible. Profile ID moves to Advanced; identity is neither regenerated nor removed by this change.
9. **New settings:** None. No cosmetic persistence or backup schema changes were needed.
10. **Responsive behavior:** Three columns from 1250px, two from 800px, one below 800px. Smaller windows scroll the combined workspace rather than independent columns. No horizontal overflow was observed at 1000×760, 640×560, or the narrow 390px request (WebView rounded its CSS viewport to 391px). Header toast bounds were also checked on scrolled narrow Main and narrow Settings. Expanded Advanced may scroll internally.
11. **JavaScript quals:** 718 passed across 31 files, zero failed. Added nine schedule/style cases and two Advanced/toast replacement cases; updated grouping and toast-lane assertions. The new quals were first run against the prior implementation and failed as expected, then passed with the changes.
12. **Rust quals:** 11 passed, zero failed.
13. **Validation:** Frontend typecheck, Vite build, `cargo check --locked`, isolated Dev compile, and `git diff --check` passed. npm audit reported zero vulnerabilities after a network-authorized retry. The final isolated compile used `cargo tauri build --debug --no-bundle --config src-tauri/tauri.dev.conf.json -- --locked` with `CARGO_TARGET_DIR=src-tauri/target/ui-polish-dev`. Version remains 0.1.5. No production Tauri build, installer, installation, publication, commit, or push was performed. No updater implementation, accounting, analytics, lifecycle, persistence, or task math was changed. Original comment lines were checked and preserved.
14. **Screenshots:** [Desktop Settings](screenshots/ui-polish/settings-desktop.png), [Main toast](screenshots/ui-polish/main-toast.png), [Narrow Settings](screenshots/ui-polish/settings-narrow.png). Screenshots use synthetic review data. The desktop Settings screenshot renders the full Notifications controls using a permission getter fixture; no OS permission was requested and no system notification was sent. Additional light/dark, Advanced, and responsive captures and measured bounds are in ignored `src-tauri/target/ui-polish/`.

The initial working tree had two modified generated updater permission TOMLs. Their exact initial bytes were saved and restored; they are not changes from this pass. A pre-existing Dev process locked the original isolated build output, so compilation and review used a separate target directory without stopping that process. Only this task's temporary review process was closed.

The Windows computer-use helper returned native-pipe error 2. Review instead connected to the separately built Dev WebView2, verified native updater availability `dev` and version 0.1.5, and exercised the compiled frontend at `http://tauri.localhost/`. A temporary WebView profile prevented interference with the pre-existing Dev profile, following [Microsoft Playwright's WebView2 isolation guidance](https://github.com/microsoft/playwright/blob/main/docs/src/webview2.md). The temporary profile's original local storage was restored exactly after the review. No production profile was accessed.

No new production `if` statements were introduced. The existing browser Notification availability guard now uses `globalThis.Notification` to distinguish it from the imported in-app Notification component. The process cleanup commands use one path-check guard to ensure only this task's own review process is stopped.
