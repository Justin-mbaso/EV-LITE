# Consolidated release-readiness report

Review date: 22 December 2026. Canonical repository: `EV-LITE`, branch `main`,
base commit `fc7ee1178101a415d7fb8572d7ed437f9d6326d4`. Destination remains
`https://github.com/Justin-mbaso/EV-LITE`. No commit, push, deployment, production
database access, credential rotation or paid service provisioning was performed.

## Verdict

**Local development acceptance is substantially verified; production release is
not yet accepted.** Deployment configuration and fail-closed storage/runtime
support are implemented. Complete licensed image coverage, approved durable-image
capacity/migration, live multi-state navigation acceptance, Linux CI and a real
Vercel preview remain incomplete. Passing Windows builds or intercepted routes
does not establish those external requirements.

Run the existing canonical application with `npm.cmd run dev` from the repository
root. The frontend is `http://localhost:5175`, the backend is
`http://localhost:3001`, and the isolated database is `evliter_dev`. Working
services and their private configuration were preserved.

## Existing work preserved

Before this continuation, the working tree already contained the Electric Road
brand, mandatory onboarding, vehicle switching/autocomplete, shared image
resolution, 22 curated stations, compact selected-station actions, contextual
manual sessions and the Home/Vehicle/Activity design. Those features were reused.
The initial preservation inventory hashed 420 public files and found no staged
changes. The release inventory distinguishes unchanged inherited work from files
refined or introduced during this session; it does not attribute the whole
uncommitted release to this continuation.

## Implemented in this session

- Broader licensed discovery through Commons/Wikidata and Openverse-indexed
  Flickr originals; identity/year/trim validation, independent source/licence
  checks, attribution, provider leases/backoff, deterministic jobs and resumable
  full-catalogue inventory.
- Aspect-preserving WebP optimization, metadata stripping, content-hash
  deduplication and a quota-gated MongoDB image store for serverless deployment.
  Ambiguous asset writes retain conservative reservations. Normal serverless
  requests reserve jobs; a separately authorized finite worker performs discovery.
- Vite frontend and Express backend deployment settings for two Vercel projects,
  Node 24, production environment templates/validation, exact HTTPS CORS,
  shared in-flight database connections and bounded serverless operations.
- Actual database readiness plus ping, sanitized authentication/service failures,
  owner-scoped recognition history and authentication on provider-backed
  recognition POSTs. Anonymous recognition clients now receive HTTP 401; the
  active UI already supplies authentication. This is an intentional API security
  tightening, not an unchanged anonymous-client contract.
- Removal of an unused paid image-generation function with an invalid model
  identifier. No paid replacement was introduced and existing recognition assets
  or records were not deleted.
- Source-backed Siltech QMB connector/power correction; preservation of the
  existing Awolowo/Jara duplicate-or-relocation hold.
- Focused security/storage/runtime tests, responsive regression evidence, live
  isolated application acceptance and clean-install build checks.

## Vehicle-image coverage and persistence

| Inventory | Exact configuration | Representative exact year | Compatible generation | Unresolved |
|---|---:|---:|---:|---:|
| Original 853 requested configurations | 3 | 23 | 2 | 825 |
| Combined 854 identities after QA | 3 | 24 | 2 | 825 |

The original target improved from 27 to 28 covered configurations. QA added one
untrimmed identity reusing an existing BYD photo; the resulting 29 covered
identities are **not** 29 different photographs or improved original-target
coverage. The final read-only audit found 260 supported catalogue models, 262
combined make/model identities, 11 models with approved imagery and 32 saved
profiles. The configuration CSV marks original targets explicitly.

The checkpointed batch evaluated 45 eligible identities and one on resumption.
It did not successfully search all 853. Commons returned
`cirrussearch-too-busy-error` inside HTTP 200 responses. Openverse returned HTTP
429 with backoff until 23 December 2026 at 18:23 UTC; it was not bypassed. Original
Flickr licence pages were independently checked. Manufacturer galleries were not
ingested without a suitable redistribution grant. No unrelated vehicle images
were accepted merely to improve counts.

Five reviewed static photographs remain packaged application assets with credits.
Existing local dynamic images were read through the actual backend. No image
binary was uploaded to MongoDB and no asset migration was executed because the
owner has **not confirmed capacity**. Production cannot silently use temporary
disk. New dynamic production discovery remains blocked until the storage budget,
migration and external worker runner are approved and verified. There is no
claim of deployment-persistent dynamic imagery yet.

See [image operations](VEHICLE_IMAGE_OPERATIONS.md) and
[per-configuration inventory](VEHICLE_IMAGE_COVERAGE.csv).

## Nigerian station coverage

The registry remains **22 listings**, with one stored site coordinate, zero
verified charger entrances, zero demonstration entries and no duplicate IDs.
These are not 22 field-verified operating/public facilities. All inherited
listings were reviewed against available primary and independent sources; weaker
or inaccessible evidence remains explicitly unresolved.

Siltech QMB now records the operator-published 60 kW DC, CCS2 and GB/T DC, with
reported 08:00–00:00 hours and days unspecified. No tariff, AC rating or coordinate
was invented. Qoray 78 Obafemi Awolowo remains a research hold because its
relationship to Jara Mall is unresolved. A provisional addition was rejected
during review; the accepted registry was not inflated to 23.

No map-provider coordinate database, review corpus or directory photo collection
was imported. See [all 22 source assessments](STATION_COVERAGE.md).

## Navigation and actual application acceptance

The owner explicitly instructed that **Get directions opens EV-LITE's in-app
navigation page**. It does not automatically redirect to Google Maps. External
navigation is an explicit separate action. Failed driving routes do not become
straight-line routes.

The actual isolated backend was independently checked for connected
`evliter_dev`, readyState 1, a successful ping and existing uniqueness indexes
before acceptance writes. The complete browser journey used two dedicated
synthetic accounts, two vehicles and one ended manual session. Existing owner
accounts/profiles were not edited. Credentials are encrypted locally with Windows
DPAPI and are excluded from the release.

Live backend verification covered registration, duplicate/wrong-password errors,
logout/login, session restoration, mandatory onboarding/direct-route protection,
free catalogue Tesla identification, explicit configuration confirmation, saved
vehicles and switching, real image retrieval, station discovery, server session
options/validation, manual session creation/end, Activity and account isolation.
Zero user-reported energy/expenditure remains distinct from unavailable measured
telemetry. Failed-profile recovery used an explicitly intercepted HTTP 503.

**No new live Mapbox requests were authorized or sent in this session.** Route
preview, restoration and arrival used a test-only Directions response and
simulated GPS while the real application/backend handled the remaining journey.
This is not live road-route, map-rendering, physical driving or multi-state GPS
acceptance. Earlier dated routing evidence remains historical and was not
relabelled as current verification.

## Verification results

Final command results and evidence paths are recorded below after the last
verification pass. Earlier failures are retained in private evidence: stale test
assertions were updated to the accepted compact panel; a query-string interceptor
was corrected; Edge cleanup timeouts were resolved by using installed Chrome for
this run; a canonical frontend build required filesystem permission for the
existing dependency junction. No browser download or broad dependency upgrade was
used to resolve these tooling issues.

| Check | Actual result / scope |
|---|---|
| Backend `npm test` | **118 passed**, zero failures/skips; unit and mocked boundaries, not 118 live database scenarios. |
| Backend typecheck and production build | Passed after the final recognition-authentication change. |
| Production launcher self-test | Passed; 10 unsafe configuration cases rejected without starting the backend. |
| Frontend lint | Passed, zero errors; one pre-existing generated `mockServiceWorker.js` unused-disable warning. |
| Frontend configuration test | Passed. |
| Frontend TypeScript and production build | Canonical `npm run build` passed, including TypeScript. A synthetic HTTPS API was used for compilation only; this was not a deployed-backend connection test. |
| Lockfile clean installs/builds | Backend clean install/native WebP and build passed; frontend isolated clean-install copy lint/configuration/build passed. The original dependency junction target was preserved. |
| Focused responsive Playwright fixtures | **33 unique cases passed**, one intentional live-Mapbox skip, across the final aggregate run and targeted correction rerun. Not one uninterrupted all-green command. |
| Live isolated browser journey | Full functional journey passed earlier; final read-only resumed run passed with exit 0, including returning authentication, ownership checks and all **29** ready image identities loading real packaged/cached bytes. |
| Responsive evidence | Desktop 1536×1024, tablet 768×1024 and mobile 390×844 captured; settled vehicle/modal compositions inspected. |
| Import-case check | Passed for **311 source files / 821 local imports** on Windows. This is not an actual Linux build. |
| Current runtime | Frontend HTTP 200; backend `/ready` HTTP 200, connected `evliter_dev`, readyState 1, ping successful. |
| Database indexes | Read-only inspection confirmed unique email, partial vehicle creation-idempotency, one-active-session and session-idempotency indexes in `evliter_dev`; no index provisioning or migration. |
| New paid/live map requests | **Zero**; blocked under the owner's instruction. |

The last read-only browser recheck first encountered a page-fixture timeout and
then a sign-in interaction timeout. Applying the timeout before fixture setup and
waiting for DOM readiness rather than unrelated resource completion allowed the
same real sign-in and persisted-read flow to pass. No authentication logic was
changed to bypass those timeouts. The earlier failure evidence remains local.

The local screenshot gallery is `.local/deployment-readiness/qa/index.html`, with
state/viewport/source labels in `manifest.json`. The final live evidence is under
`shared-shell-2026-12-22T20-49-45-982Z-8995a33e`. The gallery contains 204 PNGs across repeated runs; prefer the latest `vehicle-settled` states over historical transition captures.
Screenshots and QA identities/results are intentionally not staged as public
application files. Live API reads, test-only HTTP injections and simulated GPS
are labelled separately; original-resolution PNGs are retained.

The only new runtime dependency is Sharp 0.35.6. Its required semver dependency
changed from 7.7.3 to 7.8.6; no npm audit fix or unrelated dependency upgrade was
performed. Existing large-bundle and generated-MSW warnings remain documented.

## Deployment settings and owner actions

| Project | Root | Runtime | Install | Build | Output |
|---|---|---|---|---|---|
| Frontend | `frontend` | Node `24.x` build | `npm ci` | `npm run build` | `dist` |
| Backend | `backend` | Node `24.x` Express | `npm ci` | `npm run build` | exported Express function |

Backend secret/configuration names: `NODE_ENV`, `MONGODB_URI`, `MONGODB_DB`,
`JWT_SECRET`, `CORS_ORIGINS`, optional `JWT_ACCESS_TTL_SECS`,
`JWT_REFRESH_TTL_SECS`, `OPENAI_API_KEY`, `OPENAI_MODEL`,
`OPENAI_ADVISOR_MODEL`, and explicitly approved
`VEHICLE_IMAGE_STORAGE_MAX_BYTES`. Worker-only settings include
`IMAGE_WORKER_ENABLED` and `IMAGE_WORKER_DATABASE`.

Frontend public names: `VITE_API_BASE_URL`, `VITE_MAP_PROVIDER`,
`VITE_MAPBOX_ACCESS_TOKEN`, optional `VITE_MAPBOX_TRAFFIC_AWARE`. Production
builds reject localhost/HTTP API destinations, secret Vite variable names and
private Mapbox tokens. Development, preview and production credentials remain
separate. No actual secrets are supplied by the templates.

Before deployment, the owner must approve storage capacity/runner, configure
separate preview/production secrets and secure Atlas network access, run Linux CI
and a real Vercel preview, authorize any further provider usage, and complete live
navigation and physical-device acceptance. Recovery-email delivery is not an
implemented production mail service. Do not broaden Atlas access or weaken TLS.

See [exact deployment procedure](DEPLOYMENT.md). No Vercel project was linked,
created or deployed in this session.

## Git review and proposed commit plan

The release is staged only after preservation, secret-pattern/history and
whitespace checks. Local environments, QA identities/results/screenshots,
dependency trees, dynamic image caches and build outputs remain excluded. This
review is not a guarantee against every possible secret or licensing issue.

The intended release contains **177 files**: Added during this session (39), Inherited file, refined during this session (31), Inherited work, unchanged since baseline (107). The initial index was empty. The final working-tree/history scan reviewed 431 text files and 662 historical text blobs, with no credential/private-email findings after reviewing one deliberate anti-SSRF dummy-input fixture. No baseline file is missing. Required image licences and attribution remain included.

The final index contains **177 staged files**, with **zero unstaged tracked files
and zero untracked public files**. `git diff --cached --check` passed. Branch,
remote and HEAD remain unchanged. No private environment, dependency, build,
browser identity or QA-evidence path is included. No commit, push or deployment
was performed.

Suggested commit message after owner review:
`Prepare canonical EV-LITE readiness, licensed images and serverless deployment`.
The intended release includes inherited branding/navigation/session corrections
plus the documented additions here; [the file inventory](RELEASE_FILE_INVENTORY.md)
identifies their provenance. Review staged changes, approve publication, then
authorize an actual commit/push and separate preview deployment. None has been
performed automatically.
