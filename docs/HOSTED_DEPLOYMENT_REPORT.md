# Hosted deployment execution — 23 December 2026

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
