# Application branch inventory for this batch

New literal if-statements and Rust if-pattern guards are listed below. UI ternaries/checkbox gates select explicitly requested states; native boolean matches enforce provider/configuration/schema/authorization checks. No accounting transition gained a branch. Existing unchanged assertions/branches are not repeated.

- [cloud/core.mts:23](../cloud/core.mts#L23) - if statement:

  `!response.ok`

- [cloud/core.mts:26](../cloud/core.mts#L26) - if statement:

  `chunk.done`

- [cloud/core.mts:26](../cloud/core.mts#L26) - if statement:

  `size>8_000_000`

- [cloud/core.mts:47](../cloud/core.mts#L47) - if statement:

  `force||tokens.expiresAt!==undefined&&tokens.expiresAt-Date.now()<60000`

- [cloud/core.mts:53](../cloud/core.mts#L53) - if statement:

  `e instanceof HttpError&&e.status===401&&token.refresh_token`

- [cloud/qual-rules.mts:18](../cloud/qual-rules.mts#L18) - if statement:

  `ready`

- [cloud/server.mts:28](../cloud/server.mts#L28) - if statement:

  `callback`

- [cloud/server.mts:33](../cloud/server.mts#L33) - if statement:

  `req.method==="POST"&&url.pathname==="/v1/oauth/start"`

- [cloud/server.mts:34](../cloud/server.mts#L34) - if statement:

  `req.method==="GET"&&session`

- [cloud/server.mts:35](../cloud/server.mts#L35) - if statement:

  `req.method==="POST"&&proxy`

- [cloud/server.mts:36](../cloud/server.mts#L36) - if statement:

  `req.method==="POST"&&url.pathname==="/v1/oauth/disconnect"`

- [src-tauri/src/cloud_backups.rs:31](../src-tauri/src/cloud_backups.rs#L31) - Rust match guard / if:

  `e=="ConnectionHttp404"`

- [src-tauri/src/cloud_backups.rs:56](../src-tauri/src/cloud_backups.rs#L56) - Rust match guard / if:

  `e=="ConnectionHttp409"||e=="ConnectionHttp403"`

- [src-tauri/src/cloud_backups.rs:60](../src-tauri/src/cloud_backups.rs#L60) - Rust match guard / if:

  `e=="ConnectionHttp409"||e=="ConnectionHttp403"`

- [src-tauri/src/connections.rs:31](../src-tauri/src/connections.rs#L31) - Rust match guard / if:

  `e.kind()==std::io::ErrorKind::NotFound`

- [src-tauri/src/connections.rs:75](../src-tauri/src/connections.rs#L75) - Rust match guard / if:

  `e=="CanvasOriginRequired"||e=="GoogleDesktopClientRequired"`

- [src-tauri/src/connections.rs:86](../src-tauri/src/connections.rs#L86) - Rust match guard / if:

  `institution_permits`

- [src-tauri/src/connections.rs:86](../src-tauri/src/connections.rs#L86) - Rust match guard / if:

  `app.config().identifier=="com.jeqqi.desktop.dev"`

- [src-tauri/src/google_account.rs:30](../src-tauri/src/google_account.rs#L30) - Rust match guard / if:

  `n>32`

- [src/frontend/hooks/useCanvasSync.ts:10](../src/frontend/hooks/useCanvasSync.ts#L10) - if statement:

  `!isTauri()||!p.auto||p.lastSyncAt===null||busy||cancelled||Date.now()-p.lastSyncAt<p.intervalMinutes*60000`

- [src/frontend/hooks/useCanvasSync.ts:12](../src/frontend/hooks/useCanvasSync.ts#L12) - if statement:

  `cancelled`

- [src/frontend/hooks/useCloudBackup.ts:8](../src/frontend/hooks/useCloudBackup.ts#L8) - if statement:

  `!isTauri()||p===null||!p.auto||!p.consent||!cloudReady()||busy||cancelled||Date.now()-(p.lastBackupAt??0)<30*60000`

- [src/frontend/hooks/useCloudBackup.ts:10](../src/frontend/hooks/useCloudBackup.ts#L10) - if statement:

  `profile.google?.subject!==p.subject||profile.id!==p.profileId`

- [src/frontend/hooks/useIslamicCalendar.ts:16](../src/frontend/hooks/useIslamicCalendar.ts#L16) - if statement:

  `!isTauri()||!preferences.notifications`

- [src/frontend/hooks/useIslamicCalendar.ts:18](../src/frontend/hooks/useIslamicCalendar.ts#L18) - if statement:

  `due.length===0||!await isPermissionGranted()||cancelled`

- [src/frontend/utils/canvas-sync.ts:11](../src/frontend/utils/canvas-sync.ts#L11) - if statement:

  `value===null`

- [src/frontend/utils/canvas-sync.ts:46](../src/frontend/utils/canvas-sync.ts#L46) - if statement:

  `choice==="skip"`

- [src/frontend/utils/canvas-sync.ts:47](../src/frontend/utils/canvas-sync.ts#L47) - if statement:

  `task===undefined`

- [src/frontend/utils/cloud-sync.ts:39](../src/frontend/utils/cloud-sync.ts#L39) - if statement:

  `state.lastHash===hash`

- [src/frontend/utils/native-connections.ts:27](../src/frontend/utils/native-connections.ts#L27) - if statement:

  `p.has_more===true`

- [src/frontend/utils/native-connections.ts:35](../src/frontend/utils/native-connections.ts#L35) - if statement:

  `!related.has(relationId)`

The conditions implement explicit opt-in/first-consent and running-session gates, cancellation/overlap protection, immutable backup deduplication, bounded callback/network reads, schema/property pagination, OAuth token refresh/read-only proxy authorization, and exact immutable-object retry verification. Rust match branches also reject invalid public configuration, provider identity, callback state, pagination origin/cycles, storage formats, hashes, stale shared revisions and backend credential binding. None silently repairs owner input.
