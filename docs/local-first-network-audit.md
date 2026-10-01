# Local-first network audit

Audited the mounted frontend on 2026-10-01. The main timer and active History paths make no required backend requests. This is not a claim that the repository has no network code.

## Active workflow changes

- `logEvent` writes immediately to local storage. Work start/resume, Break start, Away start, session reset, ratio changes, and optional TagTime pings no longer POST or beacon during normal use. Off Duty and Away/Break boundaries continue to use the existing local productivity timeline.
- `archiveSession`, `fetchHistorySummary`, `fetchSessionTimeline`, and `fetchGlobalAggregate` use local records. Normal History no longer requests `/api/history`, `/api/history/summary`, `/api/history/timeline`, or `/api/history/aggregate`.
- Main startup and Timer settings use the existing local timer persistence. Legacy `/api/state/:id` adoption/rollover requests and Settings `/api/me/state` GET/POST requests were removed from these mounted paths.
- Main startup does not hydrate `/api/me/groups` or automatically link legacy owner tokens. The legacy sync hook and conflict component remain unmounted.
- Timer and Focus Mode settings can use local persistence without an online login. Existing settings storage is unchanged.
- The existing History Timeline presentation is unchanged. Away/Break intervals and metadata remain in local data; they are not rendered as new rows.

## Storage and compatibility

The existing `thirdtimer_productivity_v1` localStorage object retains tasks, categories, estimates, focus segments and canonical timeline events. New optional `timerEvents` and `sessionHistory` collections share that object. Reset archives retain totals plus available focus segments and timeline events. Completed focus records are projected into History when not already covered by an archive, avoiding duplicate totals. Completed Away/Break boundaries supply rest durations; open intervals are not invented as completed history.

Missing collections remain compatible, unknown stored fields and optional metadata are retained, and stale in-memory productivity saves merge the latest persisted event/archive collections. Existing numeric session IDs remain supported; new records use stable string IDs. New archives do not derive Intent behavior from legacy options. Existing legacy fields may remain as inert metadata. The JSON export includes the latest local collections.

Timer persistence still uses `jeqqi.timerState` and `jeqqi.timerStateVersion`; its timestamp-based calculations and existing save debounce were not changed. The 36 existing timer quals and their expectations were not edited. Analytics formulas, ETA, task accounting, and timer action math were not edited.

## Every occurrence from the requested search

Command: `rg -n 'fetch\(|sendBeacon|/api/|val\.run|val\.town' src/frontend`

35 matching lines. No `sendBeacon` or `val.run` occurrence remains in the frontend search. The `val.town` occurrence is the explicit attribution link below.

| Location | Classification | Occurrence | Reachability |
| --- | --- | --- | --- |
| `src/frontend/admin.tsx:26` | DORMANT / LEGACY / ADMIN / UNUSED | ``const res = await fetch(`/api/admin${path}`, { ...options, headers });`` | Dedicated admin entry point, outside normal timer/Settings startup. |
| `src/frontend/admin.tsx:59` | DORMANT / LEGACY / ADMIN / UNUSED | ``const res = await fetch("/api/admin/login", {`` | Dedicated admin entry point, outside normal timer/Settings startup. |
| `src/frontend/sw.js:39` | ACTIVE NORMAL APP PATH | ``if (url.pathname.startsWith("/api/") \|\| url.pathname.startsWith("/auth/")) return;`` | Static-resource/CDN cache handler; /api/ and /auth/ are excluded, not fetched by this handler. |
| `src/frontend/sw.js:50` | ACTIVE NORMAL APP PATH | ``return fetch(e.request).then((response) => {`` | Static-resource/CDN cache handler; /api/ and /auth/ are excluded, not fetched by this handler. |
| `src/frontend/sw.js:62` | ACTIVE NORMAL APP PATH | ``fetch(e.request).then((response) => {`` | Static-resource/CDN cache handler; /api/ and /auth/ are excluded, not fetched by this handler. |
| `src/frontend/components/Footer.tsx:107` | ACTIVE NORMAL APP PATH | ``<Link href="https://val.town/x/nbbaier/thirdTimer">nbbaier's work</Link>`` | External attribution hyperlink; navigation only after an explicit click. |
| `src/frontend/utils/auth.ts:15` | ACTIVE NORMAL APP PATH | ``const response = await fetch("/auth/status");`` | Optional account-status request mounted in Settings; backend failure does not block local controls. |
| `src/frontend/utils/auth.ts:27` | ACTIVE NORMAL APP PATH | ``const response = await fetch("/auth/magic-link", {`` | Explicit optional account action from Footer/LoginForm; not required for timers/history. |
| `src/frontend/utils/auth.ts:43` | ACTIVE NORMAL APP PATH | ``await fetch("/auth/logout", {`` | Explicit optional account action from Footer/LoginForm; not required for timers/history. |
| `src/frontend/utils/auth.ts:54` | ACTIVE NORMAL APP PATH | ``const response = await fetch("/auth/change-email", {`` | Explicit optional account action from Footer/LoginForm; not required for timers/history. |
| `src/frontend/utils/auth.ts:71` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch("/auth/link-account", {`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/event-log.ts:15` | DORMANT / LEGACY / ADMIN / UNUSED | ``return getAuthUser() ? "/api/me/events" : "/api/events";`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/event-log.ts:30` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(getFlushUrl(), {`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/event-log.ts:44` | DORMANT / LEGACY / ADMIN / UNUSED | ``const url = authUser ? `/api/me/events` : `/api/state/${getUserId()}/events`;`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/event-log.ts:45` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(url);`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/group-api.ts:8` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(`/api/group/${encodeURIComponent(passphrase)}?excludeUserId=${encodeURIComponent(id)}`);`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/group-api.ts:20` | DORMANT / LEGACY / ADMIN / UNUSED | ``? `/api/me/groups/${encodeURIComponent(passphrase)}/join``` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/group-api.ts:21` | DORMANT / LEGACY / ADMIN / UNUSED | ``: `/api/groups/${encodeURIComponent(passphrase)}/join`;`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/group-api.ts:24` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(url, {`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/group-api.ts:41` | DORMANT / LEGACY / ADMIN / UNUSED | ``? `/api/me/groups/${encodeURIComponent(passphrase)}/leave``` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/group-api.ts:42` | DORMANT / LEGACY / ADMIN / UNUSED | ``: `/api/groups/${encodeURIComponent(passphrase)}/leave`;`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/group-api.ts:45` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(url, {`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:29` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(`/api/nudges?${params}`);`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:40` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(`/api/intents?ownerToken=${encodeURIComponent(ownerToken)}`);`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:52` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(`/api/history/by-intent?ownerToken=${encodeURIComponent(ownerToken)}`);`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:78` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch("/api/integrations/beeminder/datapoint", {`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:103` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch("/api/integrations/toggl/time-entry", {`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:122` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(`/api/history/insights?ownerToken=${encodeURIComponent(ownerToken)}`);`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:134` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(`/api/history/insights/latest?ownerToken=${encodeURIComponent(ownerToken)}`);`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:146` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(`/api/history/merge-intents?ownerToken=${encodeURIComponent(ownerToken)}`, {`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:170` | DORMANT / LEGACY / ADMIN / UNUSED | ``const url = authUser ? `/api/me/intent-events` : `/api/state/${getUserId()}/intent-events`;`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/history-api.ts:171` | DORMANT / LEGACY / ADMIN / UNUSED | ``const response = await fetch(url);`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/passphrase.ts:78` | DORMANT / LEGACY / ADMIN / UNUSED | ``await fetch("/api/me/display-name", {`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/passphrase.ts:85` | DORMANT / LEGACY / ADMIN / UNUSED | ``await fetch("/api/display-name", {`` | Legacy export is not called by mounted normal timer/History/Settings workflows. |
| `src/frontend/utils/state-persistence.ts:16` | DORMANT / LEGACY / ADMIN / UNUSED | ``* This replaces the old Val Town /api/state and /api/me/state backend calls.`` | Documentation comment about removed endpoints; no executable request. |

## Other remaining active resource requests

- `index.html` and `settings.html` load Google Fonts, the Skypack Twind shim, and `https://esm.town/v/std/catch`. Those external resources were explicitly left for a later pass. Admin has equivalent resource tags in its separate entry point.
- The browser loads local HTML, compiled JavaScript, CSS, favicon/manifest/icon resources. The main HTML also registers `/sw.js`; the worker installation uses `caches.addAll` for its existing shell paths, and its handler may fetch same-origin assets or cached CDN resources. Service-worker cleanup was not performed.
- Footer links to Studio Kare and Val Town, and HelpText links to the Third Time article on LessWrong. They request external pages only when followed.
- Authenticated/anonymous account actions remain online features: `/auth/magic-link`, `/auth/logout`, `/auth/change-email`. Settings also attempts optional `/auth/status`. The now-unmounted legacy auto-link export still contains `/auth/link-account`.

## Validation

- Original timer quals: 36/36 pass, unchanged.
- New local-first quals: 20/20 pass; all quals: 56/56.
- Strict TypeScript validation of the local persistence/history/startup/event utilities, HistoryView, and new quals passes.
- Whole-frontend browser TypeScript check retains 80 existing diagnostics (79 Settings React JSX attribute errors; one NotificationTypes export error), down from 82. The Focus Mode textarea diagnostic now describes the removed disabled prop differently; its underlying class/spellcheck issue is unchanged. No unrelated JSX/type repair was attempted.
- Vite production build succeeds for both main and Settings HTML entry points. The existing ineffective dynamic auth import warning remains.
- Browser validation used the production build in headless Edge. Every `/api/` and `/auth/` request was aborted with connection refused. All five timer modes, both auth states, local History Summary/Timeline, analytics, local ratio/profile/Focus Mode settings, and reloads worked. A paused simulated clock verified Work 9m, Away 6m, Work 3m, Break 5m, Off Duty debt -1, resume, reset, archived totals and export/reload persistence. There were no page errors or `/api/` attempts. The only backend attempts were optional `/auth/status` on Settings loads.
- For that browser check, third-party font/CDN requests were stubbed, the initial hidden document was unhidden, and service workers were blocked to isolate backend reachability. This validates backend independence, not complete offline asset delivery or service-worker behavior.
- `git diff --check` passes.

The whole-frontend check used:

```powershell
node node_modules/typescript/bin/tsc --noEmit --strict false --allowImportingTsExtensions --module esnext --moduleResolution bundler --target es2022 --lib es2022,dom --jsx react-jsx --types react,react-dom --skipLibCheck src/frontend/index.tsx src/frontend/settings.tsx
```

The production build and backend-unavailable browser check can be reproduced with the session validation script at `C:/Users/jabib/AppData/Local/Temp/jeqqi-local-smoke.mts`. It writes build output only to a temporary directory and uses the cached Playwright package and installed Edge.

## Limits intentionally retained

Existing backend-only history is not automatically imported, and missing historical rest events are not reconstructed from guesses. Optional account/admin/group/integration utilities remain remote. External font/CDN and service-worker issues, existing JSX/type diagnostics, and legacy account copy remain outside this pass. No tested normal timer/task/local-settings/history/analytics workflow requires the old backend.
