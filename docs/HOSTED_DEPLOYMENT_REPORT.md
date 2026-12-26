# Hosted deployment status — 26 December 2026

## Current result

Stable Production is now **READY**:

- Application: **https://ev-lite.vercel.app**
- Backend: **https://ev-lite-backend.vercel.app** (API prefix `/api`).
- Canonical source: `Justin-mbaso/EV-LITE`, `main`.

The first Production release uses the previously published application commit
`2a9f3f34c25ce50ed857304478d0ce6b0cb273c8`, with newly configured Production
variables. Frontend deployment `dpl_DoDqMAGCeiWYVoD8XRQe4SfEPmpN` and backend
`dpl_8nmeMR2477Tn6tFgibpLwUmZPxqj` reached READY with their stable domains.
The owner explicitly approved sharing `evliter_dev` records/capacity with the
public release. No original-database access or migration was performed.

Actual Production connection logs independently confirmed `evliter_dev`; `/ready`
returned 200. Stable-origin API/browser tests passed login, returned tokens,
refresh and revocation, protected routes, returning-user onboarding bypass,
refresh restoration, logout and account isolation using the existing dedicated
synthetic accounts. Persisted catalogue candidates, the 22-station registry,
selected vehicle and completed session were retrieved. User-reported zero
remained distinct from unavailable measured telemetry.

The Production Vehicle, shared modal and Activity passed actual desktop/tablet/
mobile capture and overflow checks, including model-correct licensed image
loading. The initial image assertion's five-second polling deadline expired;
a focused rerun with a 60-second image deadline passed without an app change.
The initial local Edge public-route test exceeded its 30-second cold-load
budget; the Chrome rerun with a 180-second deadline passed in 26.8 seconds.
Those interrupted/failed harness artifacts remain preserved.

Use the stable application URL above. Earlier Preview/unique build URLs below
are historical evidence; they are not the supported public sign-in entry point.
Production CORS is deliberately limited to the stable frontend origin.

Official Vercel CLI authentication is confirmed as `justin-mbaso`. Deployment
SSO is disabled on both projects with explicit owner authorization. Application
JWT validation and ownership controls remain enabled and were tested live.

## Connectivity and actual database identity

After the owner activated the Atlas access-list entry, the same backend Preview
returned HTTP 200 from `/ready`. Actual hosted connection logs independently
reported `MongoDB connected successfully` and `Database: evliter_dev` before any
test writes. No TLS verification, connection URI, original environment file,
application source or Atlas settings were changed by this continuation. No
connection to the original `evliter` database was made.

This computer still times out connecting to Vercel's assigned DNS addresses.
The documented Vercel edge address `76.76.21.21` works with the original hostname
and valid TLS certificate. Browser/API acceptance used a process-only resolver
override. The Blob SDK's official `vercel.com/api/blob` endpoint required the same
local workaround. [Vercel documents this hostname-preserving TLS check](https://vercel.com/docs/domains/pre-generating-ssl-certs). No operating-system DNS/hosts file or deployed DNS setting was
changed. Ordinary reachability on this local network remains an external issue;
it is not evidence of a frontend/authentication failure.

## Actual hosted acceptance

| Area | Actual result |
|---|---|
| Readiness and API protection | Backend ping/readiness 200; anonymous protected vehicle request 401. |
| Registration and authentication | Two reserved synthetic accounts registered with 201. Login, email normalization, duplicate rejection, incorrect-password rejection and persisted refresh succeeded. |
| Logout | UI logout passed; a separate actual server logout revoked its refresh token and subsequent refresh returned 401. The existing API reuses refresh tokens; no rotation behaviour was invented or added. |
| Onboarding | New/incomplete account entered mandatory onboarding and could not bypass it through direct Activity URLs. Returning users with confirmed profiles reached Home. |
| Recognition and confirmation | Actual Tesla Model 3 2023 UI lookup returned catalogue data with one recognition request. Review and owner confirmation preceded one profile POST returning 201. Source is the free built-in AFDC catalogue, not a paid AI inference. |
| Catalogue and profile persistence | Candidate lookup, explicit grouping selection, idempotent creation and subsequent retrieval passed. Generic capacity remained unspecified; gross/usable were not invented. |
| Vehicles and images | Additional BYD Dolphin, switching, correct licensed image loading, reusable modal and refresh persistence passed. Unknown specifications remained unavailable. |
| Station discovery | Actual registry returned 22 listings; selected station/vehicle options were revalidated by the backend. |
| Manual sessions and Activity | Idempotent creation, genuine user-reported zero energy/expenditure with currency, ending, history and Activity statistics passed. Measured telemetry remained null. |
| Ownership and restoration | Cross-user session access returned 404. Account switching, browser refresh restoration and invalid-session return to sign-in passed. |
| Error recovery | A deliberately injected profile 503 produced the correct error state and recovered against the real API. The injected outage is a test fixture, not a real backend outage. |
| In-app navigation | Get directions remained in EV-LITE. Real Mapbox road data, map tiles and rendered route layer passed. No automatic Google Maps redirect was used. |
| Journey restoration and arrival | Reload/resume retrieved a fresh real road route. Simulated GPS arrival preserved the actual station and selected vehicle into manual session creation. Physical driving was not tested. |
| Responsive visuals | Actual desktop 1536x1024, tablet 768x1024 and mobile 390x844 captures were inspected. Settled images were decoded before capture; no horizontal overflow was detected in those checks. |

Mapbox evidence: Qoray Ilupeju, using a synthetic Lagos origin, profile
`driving-traffic`, distance 1,346.916 metres, duration 205.587 seconds, 32 geometry
points and 9 maneuvers. Initial and restored requests both returned HTTP 200 and
`code: Ok`. The route is road geometry, not a straight-line substitute.

Provider use: **1 of 2 map loads, 2 of 2 driving-route requests, 0 of 2 geocodes**.
Further route requests remain blocked. Additional map loads during active-guidance
and restore-state checks were deliberately blocked; no complete physical GPS or
continuous live-map driving test is claimed. No paid OpenAI request was made.

## Durable licensed images

The existing capped Blob adapter migrated 12 approved licensed assets into the
connected Preview store. Actual Blob asset metadata totals **3,830,066 bytes**.
The official Blob metadata API independently verified a stored WebP object of
284,990 bytes. No migration-eligible filesystem image records remain. Existing
static packaged images were preserved; incomplete overall catalogue coverage is
still represented honestly.

The migration checked actual `evliter_dev` identity and ping before writes. It
updated shared image URLs/storage metadata and created deduplication/budget
metadata, not owner-confirmed vehicle specifications. Failed upload reservations
were retained conservatively. The legacy CLI's `assets: 0` field counts Mongo
binary assets; it does not count Blob assets. The separate verified Blob count is
12. No paid tier or additional service was provisioned.

Test data created in `evliter_dev`: two synthetic QA accounts, three vehicle
profiles, one recognition snapshot and one completed manual session. Existing
owner accounts/profiles and original database records were not modified.

## Evidence and preservation

Local evidence: `.local/publication-deployment/hosted-acceptance/START.html` and
its relative PNGs/verification summaries. Private DPAPI-encrypted QA credentials
are excluded from that gallery and from publishable reports. Screenshots showing
an intentionally blocked provider are labelled accordingly; real map evidence
is in `live-road-preview-*`.

The original application code, source environments, package versions, startup
configuration and all pre-existing work were preserved. Only this tracked report
and ignored local verification helpers/evidence changed in this continuation.
The previously passed source CI/typecheck/build and mocked regression results
remain dated evidence below; they are not relabelled as new hosted tests.

## Stable workflow and owner-approved database configuration

On 26 December 2026 the owner explicitly approved using the existing restricted
`evliter_dev` database for the stable public release, including sharing its
records and capacity. The earlier automatic-review block was respected until
that specific authorization arrived. Production configuration was then applied
through the authenticated official CLI with credentials passed only through
stdin/in-memory child environments. No credential values were printed or stored
in source. Existing values and original environment files were preserved.

Backend Production now has the restricted URI, `MONGODB_DB=evliter_dev`,
production mode, a newly generated distinct JWT secret, exact stable-frontend
CORS, the existing OpenAI key and existing capped Blob storage connection.
Frontend Production has the stable backend API address, Mapbox provider and the
existing public browser token. No original administrator URI was used.

Both existing Vercel projects are linked to `Justin-mbaso/EV-LITE`, production
branch `main`, with automatic stable-domain assignment enabled. The
`gitProviderOptions.createDeployments=disabled` field concerns GitHub deployment
status objects; it is not evidence that Vercel builds are disabled. No unrelated
notification setting was changed. Actual push/build verification determines
whether automatic deployment is functioning.

The local command is now root `npm run dev`. A fresh clone uses `backend/.env`
and `frontend/.env.local`, with root `npm run setup` installing both lockfiles.
The same ordinary backend launcher reads the selected database from configuration
rather than hardcoding `evliter` or requiring a separate isolated application.
Existing explicit private file paths and old compatibility launchers remain
preserved. Frontend ports, environment precedence, credential isolation, actual
readiness validation and process cleanup retain their safeguards.

README, LOCAL_DEVELOPMENT and DEPLOYMENT describe the single workflow. No
application screen, authentication service, database helper or business logic was
rewritten. No migration or owner-record modification is part of this workflow
change. The stable release uses https://ev-lite.vercel.app and backend
https://ev-lite-backend.vercel.app; release state must be checked against actual
Vercel build/readiness results, not inferred from configured domain names.

## Stable-origin Mapbox acceptance

The final authorized map load succeeded on **https://ev-lite.vercel.app**:
real Mapbox tiles/canvas rendered and supplied station coordinates were present.
Desktop/tablet/mobile Home screenshots were captured while resizing the same
map instance. No new directions or geocoding request was sent. Combined hosted
allowance consumption is now **2/2 map loads, 2/2 driving-route requests, 0/2
geocodes**. Additional live route/map requests are blocked unless authorized.
The earlier real-road preview/restoration and simulated-arrival evidence is
retained above; no physical driving is claimed.

The Production evidence directory contains 15 settled responsive screenshots
(Authentication, Home, Vehicle, shared modal, Activity), plus clearly separate
diagnostic captures. The original failed five-second image assertion remains
recorded; the successful focused run supplies the verified final image evidence.

## Simplified-workflow verification

- Root synthetic orchestration tests: 5 passed. They cover file precedence,
  private/public environment separation, optional existing paths, actual
  readiness identity, occupied ports and owned descendant cleanup.
- Normal backend launcher self-tests passed. The shell-free process probe
  observed Node exit code 23 exactly; no DEP0190 warning appeared.
- `npm run dev:check` passed without a database connection. Actual root
  `npm run dev` then connected to `evliter_dev` (readyState 1), listened on
  backend 3001 and started only the canonical Vite application on 5175.
- Backend typecheck/build passed; 122 regression tests passed, zero skipped.
  Fixture connection/provider failures in test output are intentionally mocked,
  not claims of live provider/database access.
- Frontend lint: zero errors; existing unused eslint-disable warning in
  `public/mockServiceWorker.js` preserved. Configuration test: 1 passed.
  Production build passed with its existing >500 kB chunk warning.
- Local public-route Playwright check passed on all three configured viewports.
  Hosted Production checks are separate from this public-route fixture.
- `git diff --check` passed. Git may print LF-to-CRLF conversion advisories;
  no unrelated formatting correction was performed.
- `npm run setup` was not rerun over this machine's existing frontend dependency
  junction, to preserve its original target. CI performs fresh locked installs.

Changed source/configuration inventory: root `package.json`, root startup script
and test; normal backend development launcher; frontend/backend environment
**templates only**; existing GitHub check workflow. Documentation: README,
LOCAL_DEVELOPMENT, DEPLOYMENT and this preserved hosted report. No screen,
provider, authentication, session, catalogue or MongoDB helper was changed.
No dependency or package version was added/upgraded. Private original environment
files, existing configuration paths, prior evidence and original repositories
were preserved.

Private evidence: `.local/publication-deployment/production-acceptance/` and the
previous `.local/publication-deployment/hosted-acceptance/` gallery. They exclude
QA credentials from publishable reports; encrypted private test identities remain
ignored. Physical driving, recovery email, complete image coverage and new paid
AI inference remain unverified/unavailable as previously documented.

## Historical execution record

The chronological entries below are preserved. The current verification above
supersedes their earlier pending-login, pending-credentials and SSO-blocked states.

## Hosted deployment execution — 23 December 2026

The owner authorized publication and deployment after the staged release review.
This records actual execution, not production acceptance.

## Publication

Authenticated GitHub account: `Justin-mbaso`. Public repository:
https://github.com/Justin-mbaso/EV-LITE, branch `main`.

The 177-file approved release was published as
`19fdc0a470da3bc75e327030831364a063719838`, preserving history without force.
The fresh review scanned 431 public working-tree text files and 662 historical
text blobs. No credential/private-email findings remained after review of a
deliberate anti-SSRF dummy-input fixture. Original repositories, source
environment files and existing account records were not modified.

## Hosted resources

Vercel account `justin-mbaso`, Hobby team `me-a53a`. No paid upgrade, trial,
subscription, custom domain or static-egress product was enabled.

| Project | Configuration | Verified status |
|---|---|---|
| `ev-lite` | Root `frontend`, Node 24, Vite; `npm ci`, `npm run build`, output `dist` | Explicit Preview **READY**. Authenticated HTTP fetch returned 200 with EV-LITE HTML and compiled assets. |
| `ev-lite-backend` | Root `backend`, Node 24, Express; `npm ci`, `npm run build` | Initial build error corrected locally; cloud rebuild pending. Hosted database acceptance not established. |

Frontend Preview: https://ev-lite-4ssdhzbff-me-a53a.vercel.app

Stable Preview aliases, not production-acceptance claims:

- Frontend: https://ev-lite-git-main-me-a53a.vercel.app
- Backend: https://ev-lite-backend-git-main-me-a53a.vercel.app

Both projects retain Vercel SSO on deployment URLs. They are protected previews,
not a publicly accepted application.

The Git-link helper described its first builds as Preview, but returned records
showed Production. The frontend correctly rejected the build because its API
setting was Preview-only. Explicit API target `staging` produced the READY
Preview without weakening validation. This is Vercel target syntax, not a new
product gate.

## Corrections and checks

The backend cloud build reported `TS7006` on an implicitly typed tool-call
callback in `src/services/advisorService.ts`. Explicitly typing the completion
with the existing SDK's `ChatCompletion` response retains strict types and tool
behaviour without an `any` cast. Local typecheck and build pass.

After the deployment corrections, **122 backend tests passed**, zero failures or
skips. These include mocked provider/storage boundaries, not 122 live hosted
scenarios. The focused storage/provider run also passed 11 tests. No paid OpenAI
request or production database operation was used for these checks.

The initial cloud `npm ci` reported nine dependency advisories, including three
critical. That is dated install output, not a completed security analysis or the
verified count for the subsequently updated tree. No dependency-wide audit fix
was performed.

## Persistent licensed images

Public licensed-image-only store `evlite-vehicle-images-preview` was created on
the existing Hobby plan and connected to the backend. Its credential is scoped
to **Preview only**; no credential value is in this report or source.

[Vercel's Hobby Blob terms](https://vercel.com/docs/vercel-blob/usage-and-pricing)
provide capped free usage without overage charges. The application has a
conservative **50 MiB Blob budget**. This does not authorize Atlas image-binary
uploads or paid capacity.

The explicit `blob` adapter uses pinned `@vercel/blob` 3.0.1. Existing optimization,
metadata removal, content hashes, licence and attribution behaviour are retained.
MongoDB stores small deduplication/budget metadata; photo bytes use Blob.
Ambiguous uploads or metadata writes retain reservations. Same-hash retries write
identical bytes; there is no destructive cleanup of another request's asset.
Temporary serverless disk never becomes a persistence fallback.

The existing isolated CLI accepts `--storage blob --migrate-assets` and still
verifies actual `evliter_dev` plus ping before writes. No migration or live upload
was performed here. Mocked storage tests prove code behaviour, not durable hosted
persistence. Static licensed assets remain packaged with the frontend.

## Environment and access blockers

Preview public configuration is set for the hosted backend, exact CORS origin,
`NODE_ENV=production`, `MONGODB_DB=evliter_dev`, Mapbox provider, Blob mode/store
identity and byte budget. Private database/JWT/provider values are never placed
in Vite or silently sourced from the original administrator connection.

The Vercel connector is authenticated, but the separate local CLI is logged out.
Its official browser authorization did not complete. Therefore the local
MongoDB, JWT, OpenAI and Mapbox values have not been transferred through chat,
logs or a plaintext export. The ignored helper checks the CLI account and can
configure Preview through stdin after secure sign-in, preserving existing remote
values and all source environment files.

Automatic approval review rejected setting `ssoProtection:null`: publication
approval did not explicitly authorize removing this access boundary. Both
projects remain protected; no workaround bypassed the rejection. The owner must
explicitly decide deployment access before public/browser acceptance proceeds.

Atlas connectivity from Vercel has not been tested with valid credentials. No
Atlas TLS/IP failure is claimed. Network access and TLS were not weakened.
Production still requires its own least-privilege database and secure settings;
local/Preview credentials are not silently promoted to production.

## Live acceptance status

- GitHub publication, frontend Preview build and authenticated HTML retrieval:
  **verified live**.
- Backend fixes, storage safeguards and provider regressions: **local/mocked
  verification passed**.
- Hosted registration/login, vehicle onboarding/recognition/switching, images,
  session/Activity persistence and authenticated desktop/mobile screenshots:
  **blocked by hosted credentials/access**, not claimed passed.
- The owner confirmed at most **two map loads, two geocodes and two driving-route
  requests** within existing free allowance. None was used before credentials and
  access prerequisites. No free OpenAI allowance is assumed.
- Prior local screenshots/tests remain historical evidence, not hosted results.

## Minimum owner action

Complete official Vercel CLI sign-in locally as `justin-mbaso`, without sharing
tokens or credentials in chat. Explicitly authorize the deployment-access change
for the two new projects, or retain SSO and provide an approved access arrangement.
Supply a separate least-privilege production database configuration through a
secure local/platform channel before stable public release. Do not substitute the
unknown original administrator connection or broaden Atlas access speculatively.

Incomplete image coverage and ongoing station research do not themselves block
this preview. Credential and platform-access prerequisites do. No stable public
deployment or successful hosted authentication/navigation is claimed yet.

## Continuation verification — 26 December 2026

This section supersedes the earlier backend-build-pending status above.

The canonical working tree was clean at resumption. Two narrowly scoped hosted
build corrections were published, preserving history and all prior features:

- `795df68`: use `npm ci --include=dev` for the backend build. Preview's production
  runtime setting had omitted TypeScript and caused `tsc: command not found`.
- `2a9f3f3`: import the SDK's named `OpenAI` class. This resolved Vercel's
  namespace/constructor type errors while retaining strict typing and behaviour.

The latest application source is
`2a9f3f34c25ce50ed857304478d0ce6b0cb273c8`. GitHub Actions passed frontend and backend
checks for that commit: https://github.com/Justin-mbaso/EV-LITE/actions/runs/51895810643.
Local typecheck and three focused SDK/provider tests also passed. These tests made
no paid provider calls. No unnecessary full local regression rerun was performed.

| Check | Actual result |
|---|---|
| Frontend Preview | READY; authenticated HTML request returns 200 with the EV-LITE title. |
| Backend Preview | READY from the corrected application source. |
| Backend `/health` | HTTP 200, `status: ok`. |
| Backend `/ready` | HTTP 503, `DATABASE_CONFIGURATION_REQUIRED`; no database connection was attempted. |
| Hosted MongoDB/JWT/OpenAI/Mapbox credentials | Still absent in fresh Preview key-name metadata; values were not decrypted or printed. |
| Hosted authentication, app persistence and navigation acceptance | Blocked by credentials and deployment-access prerequisites; not claimed passed. |

Verified deployment URLs:

- Frontend: https://ev-lite-4ssdhzbff-me-a53a.vercel.app
- Backend: https://ev-lite-backend-5b9mog8ey-me-a53a.vercel.app

The frontend tree is identical between the accepted Preview source and the latest
application commit. It was not rebuilt solely for backend/documentation changes.
Both deployments retain platform SSO. No stable public release was promoted.

The earlier approval-service usage block no longer prevented a normally reviewed
deployment retry. The separate rejection of disabling deployment SSO remains
unresolved; that protection was not modified.

CLI sign-in is not yet confirmed in the execution process. The owner cannot
currently access a terminal, so the assistant started the official CLI browser
authorization flow. It returned an official device-approval link, but the in-app
browser could not open the authorization tab. The owner can complete approval in
a normal browser without a terminal. No authorization code or credential is
included in this report. The importer continues to stop before reading secrets
until the intended CLI account is verified. It uses Preview-only stdin transfers,
fresh key-name-only metadata and no overwrite flag.

No production records or configuration were accessed, no new account/profile or
session records were created, and no image migration was run in this continuation.
The approved Mapbox request allowance remains unused.
