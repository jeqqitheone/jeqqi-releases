# J.E.Q.Q.I. temporary Hosting preview verification

Historical preview checkpoint. The owner subsequently approved permanent publication; see [the permanent publication report](browser-permanent-publication.md) for the live release and current verification results.

Preview: **https://jeqqi-c81e4--browser-review-20261031-iiz0nwb1.web.app**

Project/site: `jeqqi-c81e4`. Channel: `browser-review-20261031`. Current release version: `6fe4e8d13a0b730f`. Expiration: **2026-11-07 12:32:13 UTC** (07:32:13 EST).

The owner approved temporary publication only. The permanent live channel is unchanged. No Windows release was committed, signed, installed, version-bumped or published.

## Deployment and preservation

- `firebase.web.json` contains only Hosting configuration and serves `web-dist`. All 24 deployed files matched their locally reviewed SHA-256 values when downloaded over HTTPS.
- Files consist of HTML, JavaScript, CSS and bundled WAV/PNG/GIF media. No profile databases, owner records, private credentials, environment files, source maps, signing keys, Desktop OAuth secrets or administrator tokens were uploaded. The public Firebase Web API key is expected public SDK configuration.
- Existing native bridge, Cold Turkey request, native Salah lock and Dev editor strings are absent from the web JavaScript. All nine rendered scenarios had no native bridge or Dev controls and no Firestore requests.
- The preview deployment used `--no-authorized-domains`; it did not implicitly synchronize or clean the Firebase Auth allowlist.
- The owner then separately approved adding the exact preview hostname. A single-field `authorizedDomains` update preserved every existing domain; both administrator and public configuration reads verified the addition. No provider, rules or backup setting changed.
- The active deployed Firestore rules were read back and match the existing approved rules file, SHA-256 `b9d8416afb7cf79cdcb1938bd48726e861617e43c52d57acd481e34d4ce6e95f`.
- Before/after live Hosting channel metadata is identical. All ten protected file hashes still match, including installed `jeqqi.exe`, desktop identity/configuration, Rust dependencies and accounting/reset/debt code. No production profile writes occurred.
- Automatic backups, synchronization and normal real-data uploads remain OFF. `sync/main` was not written.

## Completed qualifications

| Check | Result |
| --- | --- |
| JavaScript | 2,378 passed across 163 files, including four new synthetic-fixture quals |
| Firestore emulator | All 18 passed again: owner access, unauthenticated and cross-account denial, provider/email restrictions, immutable retries, corruption, size limits and stale-device conflicts |
| Hosted browser workflows | 60 checks, Chromium/Firefox/WebKit at 390×844, 768×1024 and 1440×900; zero uncaught page errors |
| Hosted tasks and navigation | Task/subtask creation, reorder controls, dashboard navigation and real reload persistence passed in all three engines |
| Hosted calendar | Gregorian/Hijri information, existing synthetic reminders, note creation and viewport fit passed |
| Hosted Salah information | Shared configured prayer times and header rendered; no Windows enforcement or foreground lock |
| Synthetic accounting | Six minutes of fake Work at 1/3 reduced fake debt from 30 to 28 minutes in each engine; tracking then paused |
| Security headers | Actual Hosting CSP, framing, MIME, referrer, permissions and popup isolation headers matched; Firebase deliberately overrides preview `X-Robots-Tag` to `noindex` |
| Anonymous live Firestore | Four requests denied with HTTP 403 `PERMISSION_DENIED`: manifest read, chunk read, manifest write and unauthorized collection read; zero writes succeeded |
| Disposable restore worker | Local and hosted runs passed in all three engines: 300 tasks, 605,975 bytes, fake wallet restored to -30, rollback retained +42, reminder preserved, normal storage unchanged, zero cloud requests |
| Live Google and cloud | Google sign-in completed in Opera; verified Google/Firebase identity used for one authenticated synthetic backup/download/restore. Three authenticated unauthorized operations returned `permission-denied`. |
| Synthetic hash replay | All three engines regenerated the observed fake source locally and reproduced its exact live backup SHA-256, without cloud access. |
| Typecheck/build/language | Passed; no new dependency changes. The previously clean dependency audit remains applicable. Vite retains its large-chunk advisory. |

The initial hosted header qualification expected the configured `noindex, nofollow` value. Firebase preview channels enforce `noindex` themselves. The harness now expects that exact platform value for this single header on previews and continues strict comparisons for all other headers; no security configuration was weakened.

These checks use isolated fake records and new browser contexts. They do not claim physical-phone, iOS Safari, audible Adhan, OS toast-delivery or closed-tab scheduling qualification.

## Live authentication and synthetic cloud checkpoint

The preview hostname is authorized. The owner completed interactive Google sign-in on `/qualification`; Computer Use then observed the authenticated page, ran one synthetic cloud qualification and inspected its complete successful result. The operations require matching Firebase UID, verified email and Google provider before using the user's account-scoped paths. No token or credential was extracted by Computer Use.

Observed result:

- Run: `58659d84-f327-4153-b959-9c5f2f4c5392`.
- Completed: `2026-10-31T12:44:44.061Z`.
- Snapshot SHA-256: `9d46c4c5a18b2a9c114d2b2b42dc352edd00f1a5eb0c30fe05df9f847c7539de`.
- Payload: 605,975 bytes in two chunks; 300 generated tasks uploaded and 300 restored.
- Synthetic wallet restored to -30 minutes, reminder preserved, local rollback retained its separate +42-minute destination balance.
- Cross-account read, cross-account write and unauthorized collection write each returned `permission-denied`.
- Identical immutable retry passed. `realDataUploaded`, `normalWorkspaceWritten` and `syncPointerWritten` were all `false`.

The live hash was independently reproduced by generating that run identifier again locally in Chromium, Firefox and WebKit. Each produced the exact SHA-256 above using only the synthetic factory. That replay performed no cloud requests and confirms the observed snapshot contains the generated fake records. One immutable synthetic backup remains in the signed-in account; it is not automatically removed when Hosting expires. Existing backups were not deleted or overwritten.

The standalone qualification page never starts the dashboard or reads a normal productivity workspace. It generates 300 clearly marked synthetic tasks, an Off Duty timer and a fake reminder inside a Web Worker with memory-only Storage. It uploads one immutable multi-chunk snapshot under the signed-in Firebase UID, checks hashes and identical retry behavior, requests cross-account/unauthorized operations and requires `permission-denied`, then restores the downloaded content only in that worker. A synthetic source, report and rollback copy are retained in this tab's session storage. Existing backups are never deleted or overwritten. No synchronization pointer is changed.

This synthetic path is separate from the normal workspace upload gate, which stays OFF. It accepts no productivity file or existing workspace payload; its upload content must come from the worker's generated source. The worker refuses to start in a document or environment with existing persistent localStorage. The existing backup schema and restore implementation perform the actual data validation and restoration.

New explicit application `if` statements were not added in this follow-up. The qualification harness adds a request-observation condition solely to detect Firestore traffic. Fixture setup, account verification, worker isolation, exact-source matching and result checks use fail-loud assertions. The one reviewed Auth change uses an idempotency check so an already-present domain is not added twice.

## Remaining gate

The approved temporary preview and synthetic cloud workflow are verified. Stop for owner review. Permanent Hosting publication, real history transfer and automatic synchronization require separate approval. Actual phone hardware, long-running token-refresh behavior, closed-tab scheduling and automatic cross-device accounting merges are not claimed as verified. The preview Auth domain can be removed separately when this preview is retired; no automatic Auth cleanup was performed.

Machine evidence is retained under ignored `src-tauri/target/browser-preparation/`: deployment receipt, channel before/after records, public asset/network results, hosted render screenshots/results, worker results, independent synthetic replay, Auth domain audit and live preservation results. The live account result was transcribed from the Computer Use observation, rather than obtained through a credential-exposing debug endpoint. These local receipts are not part of the hosted assets.
