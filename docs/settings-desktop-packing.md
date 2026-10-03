# Settings desktop packing

Review date: October 3, 2026. Branch: `feature/session-task-polish`.

The three column wrappers are removed. Seven cards are direct children of one CSS Grid, with named areas and row spans. Timer & Session and Updates occupy the left; Notifications and Appearance occupy the center; Data Management, Local Profile, and collapsed Advanced occupy the right. Appearance fills space below Notifications. Cards remain sized to content.

Notifications uses two columns of enclosing checkbox labels from 800px. Its existing enable/test controls and Threshold use one wrapping flex row. Daily Goal stays beside its input when space permits, checkpoints/custom input stay compact, and the two export controls share a row. Text size and copy are preserved. Grid gaps are 0.6rem and card padding is 0.65rem. No `overflow: hidden` or column-scroller model is used.

The grid has three columns from 1100px, two from 800px, and one below that. Smaller windows use ordinary document scrolling. A sticky header on those scrolling layouts retains the existing fixed toast lane. Advanced remains collapsed by default and retains its bounded internal scroll area when expanded.

## Automated qual result

- JavaScript: **720 passed across 31 files**, zero failed.
- Rust: **11 passed**, zero failed.
- Frontend typecheck, Vite build, `cargo check --locked`, isolated Dev compile, and `git diff --check`: passed.
- npm audit: **zero vulnerabilities**.
- New/updated structural quals first failed on the previous three-wrapper layout, then passed with direct cards, explicit grid areas, and six associated checkbox labels. Existing updater, backup/restore, lifecycle, accounting, gradient, and toast quals also passed.

These automated results are distinct from the actual runtime measurements below.

## Actual runtime viewport measurement

The compiled J.E.Q.Q.I. Dev 0.1.5 ran at `http://tauri.localhost/settings.html`. Native updater info was asserted to be `{ version: "0.1.5", availability: "dev" }`. Advanced was closed. The full Notifications controls were rendered using a permission getter fixture; no OS permission was requested and no system notification was sent.

The review asserted exact `window.innerWidth` and `window.innerHeight`, document/workspace scroll dimensions, direct card bounds, visible control bounds, and all visible internal scrollers. It did not infer fit from a unit qual or a hidden scrollbar.

| Client viewport | Document scrollHeight / clientHeight | Workspace scrollHeight / clientHeight | Page vertical overflow | Horizontal overflow | Normal card/column scrollbar | Card/control clipped |
| --- | --- | --- | --- | --- | --- | --- |
| 1600×900 | 900 / 900 | 824 / 824 | No | No | No | No |
| 1536×864 | 864 / 864 | 788 / 788 | No | No | No | No |
| 1366×768 | 768 / 768 | 692 / 692 | No | No | No | No |
| 1151×647, additional scaled-workspace check | 647 / 647 | 571 / 571 | No | No | No | No |

At each requested desktop size, the lowest normal card ends at y=596.4375px. At 1151×647 it ends at y=632.03125px. Card backgrounds, controls, and explanatory text were visually inspected in the screenshots. No card was stretched to fill an otherwise empty column.

The original review WebView reported a native scale of 1.39 and rounded a requested 1536px client width to 1537px. The final temporary review process used `--force-device-scale-factor=1` so all three client sizes and PNG dimensions were exact. This is a review-process flag, not an app/configuration change. The additional 1151×647 check approximates the CSS workspace of a 1600×900 physical surface divided by 1.39; it is an additional client-size check, not a claim that an OS window was resized to those physical dimensions. Client viewport dimensions were set through the [DevTools viewport API](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setDeviceMetricsOverride).

At 1000×760, document height is 958px; at 640×560 it is 1576px; at 390×844 it is 1664px. These smaller layouts scroll the document, with no normal internal scrollers or horizontal overflow. The review also opened Advanced, checked the YAML editor remained available, inspected dark theme, and verified a narrow profile-save toast stayed within the sticky header.

Fresh screenshots: [1600×900](screenshots/settings-packing/1600x900.png), [1536×864](screenshots/settings-packing/1536x864.png), [1366×768](screenshots/settings-packing/1366x768.png), [1151×647](screenshots/settings-packing/1151x647.png). [Full runtime measurements](screenshots/settings-packing/measurements.json) include every card and scrollbar result. Further narrow/dark/Advanced captures and the review script are in ignored `src-tauri/target/settings-packing/`.

## Scope and files changed in this follow-up

- `src/frontend/settings.tsx`: direct grid cards, notification presentation wrappers, card IDs.
- `src/frontend/style.css`: explicit areas, compaction, responsive page scrolling.
- `src/frontend/components/ProductivitySettings.tsx`: Appearance card placement class.
- `quals/personal-ui.qual.tsx`: direct-card and checkbox-label assertions.
- `quals/ui-polish.qual.tsx`: named-area and notification-grid assertions.
- `docs/ui-polish-follow-up.md`: marks the older Settings report as superseded.
- `docs/settings-desktop-packing.md`: this report.
- `docs/screenshots/settings-packing/1600x900.png`
- `docs/screenshots/settings-packing/1536x864.png`
- `docs/screenshots/settings-packing/1366x768.png`
- `docs/screenshots/settings-packing/1151x647.png`
- `docs/screenshots/settings-packing/measurements.json`

No handlers, persistence, updater code, backup/restore safety behavior, accounting, Analytics, timer/session logic, task gradient, or fixed-toast placement changed. No new production `if` statements were introduced. Original comment lines were preserved exactly against the starting working tree. Cleanup uses a process-path guard so only this task's own temporary process can be stopped.

The pre-existing Dev process was left running. Review used a temporary WebView profile, restored that profile's original local storage exactly, and closed only the temporary review process. The two generated updater permission files retain their exact initial bytes. Prior uncommitted work was preserved. No production Tauri build, installer, installation, publication, commit, or push was performed.
