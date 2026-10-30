# Integration setup ? separate owner phase

Prepared October 27, 2026. No action is requested during the independent development run. Installed production 0.1.12 remains outside this workflow. Google/Firebase authentication and the first synthetic cloud round-trip were genuinely verified on October 25; no primary Google/Firebase configuration needs to be supplied again merely to continue development.

## Required to qualify live Canvas

- [ ] Obtain GMU permission for a read-only third-party Canvas integration at https://canvas.gmu.edu. Only GMU can establish whether a personal token is permitted or issue/approve a scoped OAuth developer key. Use GMU ITS/institutional Canvas administration; do not create a token on the assumption it is permitted. After authorization, Codex can qualify actual course pagination, personalized dates, selected-course reconciliation and read-only assignment import in a disposable profile.
- [ ] If a personal token is institution-permitted, enter it only into isolated Dev Settings ? School Integrations ? Canvas personal access token, confirm the institution-permission checkbox and Connect Canvas. The native transport verifies the identity endpoint before storing the token in Windows Credential Manager. Do not paste it in chat, source files or a terminal command.
- [ ] If OAuth is required instead, the owner/institution must approve a developer key and an owner-controlled HTTPS callback service. Complete only this route rather than both token and OAuth setup. The existing confidential service requires its real public origin/client ID, server-only client secret, managed service identity and encryption key. The service must initially use one instance and concurrency one because distributed refresh-token leasing is not implemented. Codex can prepare and validate configuration, but account login, institutional consent, secret entry, IAM/deployment and any billing effects require the separate owner phase. Use [Canvas OAuth documentation](https://developerdocs.instructure.com/services/canvas/oauth2/file.oauth_endpoints.md) and [the prepared service instructions](calendar-integrations-setup.md#confidential-canvas--public-notion-oauth-service).

## Required to qualify native desktop Notion

- [ ] Choose the intended Assignments database. Two connector-visible candidates were previously inspected; neither is silently selected. The [candidate file](integrations-notion-candidates.json) preserves both observed schemas and name-based mapping proposals, explicitly without pretending their REST property IDs have been discovered.

| Candidate | Database / data-source IDs | Mapping proposal |
|---|---|---|
| [Canvas-oriented Assignments](https://app.notion.com/p/8c2ef42554274d7ba83081afceb8b521) | `8c2ef425-5427-4d7b-a830-81afceb8b521` / `de2eb682-bd8c-469e-9262-1fa41b14204a` | Assignment ? title; Due ? due; Course ? course; Canvas URL ? canonical Canvas identity. Points is not a Work estimate. |
| [Student Assistant Assignments](https://app.notion.com/p/17d00e2e632981dca657c5c370b104a6) | `17d00e2e-6329-81dc-a657-c5c370b104a6` / `17d00e2e-6329-8100-9ee0-000becf70a6a` | Name ? title; Date ? due; Courses ? relation. The related course source must also be shared if course names are needed. |

- [ ] In Notion, create/use a connection with read-content capability and share only the selected source and required course relation with it. Enter the private internal token only into isolated Dev's password field, or authorize the confidential OAuth service in the separate setup phase. Connector access does not give the desktop a credential. See [Notion's connection instructions](https://www.notion.com/help/create-integrations-with-the-notion-api).
- [ ] After native schema discovery, review the proposed mapping using actual returned property IDs. Completion mapping can remain unset; external completion never grants rewards or completes a local task. If mapping status, personally select the intended meaning; `Late`, `Submitted`, `Graded` or a status group must not be guessed to mean local completion. After this, Codex can perform a read-only preview/import in another disposable profile. No institutional assignment or actual Notion page needs to be modified for acceptance.

## Additional live security acceptance

- [ ] Complete a second independently owned/authorized Google account login in an isolated profile when ready. Emulator identities already qualify unauthenticated and cross-account denial; they cannot establish live acceptance with a second genuine Google account. Codex can then attempt reads of the existing synthetic records under that second identity without uploading real records or changing rules. No new Firebase rules deployment is needed for the existing approved paths.

## Optional actions requiring separate explicit authorization

- [ ] Authorize any first real-productivity upload only after reviewing the snapshot scope and preservation results. Synthetic acceptance does not grant real-data consent. Automatic backup and synchronization remain OFF. Keep them OFF unless separately approved; manual backup consent, automatic backups and publishing `sync/main` are distinct operations.
- [ ] If public OAuth service deployment, cloud permission changes, paid quotas or eventual production rollout are desired, authorize that specific change separately. None is required to run the independent synthetic quals or the unsigned isolated Dev build.

## Native Windows input acceptance

- [ ] In a later unattended verification session, permit Computer Use access to the final Dev executable if Windows/ChatGPT asks and leave its disposable window available. Codex will perform the wheel/thumb checks; the owner is not asked to test the software. The current run recovered an initial access timeout, then encountered invalid native geometry, minimization and physical input. Programmatic checks in the actual final WebView and all browser input quals passed, but those do not prove final native wheel/thumb input.

## Copy and security limits retained for the owner phase

AGENTS.md rule 13 requires new UI prose to begin in Latin and await human translation unless exact specification text is supplied. The two requested unintended Latin Salah diagnostics are now English. Existing marked integration credential/setup prose remains Latin; the wording audit reports its outstanding finding instead of suppressing it. Human copy review is a release requirement, not an instruction to perform software QA.

Snapshot transport is TLS plus Firebase account isolation and provider at-rest protection, not end-to-end encryption. The deployed rules enforce per-document/per-snapshot bounds, not an aggregate per-account storage budget. Immutable snapshots and orphaned interrupted-upload chunks are retained; no cleanup or deletion is enabled. A local pending snapshot/rollback may exceed available browser storage quota and then fails before upload/restore rather than dropping existing data. No billing or rule change was made to remove these limits.
