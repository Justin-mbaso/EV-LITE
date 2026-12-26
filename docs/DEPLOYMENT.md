# Vercel deployment preparation

For the subsequent owner-authorized publication and actual hosted Preview
execution, see [HOSTED_DEPLOYMENT_REPORT.md](HOSTED_DEPLOYMENT_REPORT.md).
Preparation statements below are historical, not the latest deployment status.

Status: configuration prepared, **not deployed**. Use two projects connected to
`Justin-mbaso/EV-LITE`, branch `main`. No Vercel projects were created, secrets
changed, repositories published or production records accessed in this task.

| Setting | Frontend | Backend |
|---|---|---|
| Root directory | `frontend` | `backend` |
| Framework | Vite | Express |
| Node | `24.x` | `24.x` |
| Install | `npm ci` | `npm ci --include=dev` |
| Build | `npm run build` | `npm run build` |
| Output | `dist` | Vercel Express function (`src/index.ts` default export) |
| Request duration | static hosting | at most 60 seconds configured |

`frontend/vercel.json` provides SPA rewrites for direct application URLs and
security headers. `backend/vercel.json` retains Express: application import does
not open a listener on Vercel. The existing local isolated launcher is unchanged.
There is no Next.js migration, API rewrite, paid storage provisioning or cron.

## Environment separation

Use `.env.template` in each project as a names-only template. Configure Vercel
Development, Preview and Production separately. Never upload dotenv files or copy
the development database/QA accounts into production. Production modules do not
load `.env`. Preview deployments also use production mode and must have their own
explicit database and secrets. There is no original-database fallback.

Backend requires `NODE_ENV=production`, `MONGODB_URI`, explicit `MONGODB_DB`, a
strong `JWT_SECRET` (at least 32 characters), and exact HTTPS `CORS_ORIGINS`.
Optional token settings: `JWT_ACCESS_TTL_SECS`, `JWT_REFRESH_TTL_SECS`.
Provider configuration: `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_ADVISOR_MODEL`.
Provider calls require the owner's account and usage authorization.

Frontend requires `VITE_API_BASE_URL=https://<backend-domain>/api`. Build validation
rejects localhost, HTTP, missing API paths and server-secret names in Vite's public
environment. Only a public `pk.` Mapbox token may be supplied in
`VITE_MAPBOX_ACCESS_TOKEN`; restrict it to the intended origins/scopes in Mapbox.
Use `VITE_MAP_PROVIDER=mapbox` and optional `VITE_MAPBOX_TRAFFIC_AWARE`.
Neither account settings nor token restrictions have been changed here.

CORS accepts only explicit frontend origins; add approved preview origins
individually. Do not use wildcard credentials/origin matching. Authentication
continues using the existing bearer access/refresh tokens and ownership checks.
Database/network failures return sanitized service-unavailable errors rather than
being disguised as an incorrect password or invalid refresh token.

## Database and runtime

Concurrent requests reuse one in-flight Mongoose connection and the existing
connection on a warm function. Serverless pools use minimum 0, maximum 5,
10-second connection/server-selection deadlines and a 60-second idle limit.
Automatic index creation is disabled there. `/health` is liveness;
Serverless socket inactivity is capped at 10 seconds. OpenAI SDK calls use a
20-second timeout, no automatic retries and SDK logging disabled in that runtime;
local provider configuration is preserved. These bounds limit stalls, not a claim
that every multi-step request is guaranteed to finish within the function limit.
`/ready` verifies actual connection readiness and a bounded database ping.
Production readiness responses do not disclose database identity or credentials.

Atlas Network Access must explicitly accommodate the selected deployment network
through an owner-approved secure configuration. The currently working development
IP allowlist does not prove Vercel egress is allowed. No unrestricted allowlist,
TLS bypass, static-egress paid plan or production network change has been made.

Review required indexes before enabling production writes. Existing vehicle and
charging-session services fail closed if their uniqueness safeguards are absent.
`backend/scripts/check-session-integrity.ts` documents the isolated integrity
review; do not run its apply mode or any migration against production as part of
deployment. Model declarations are not proof of deployed indexes. Image caches,
jobs and assets use deterministic `_id` keys; optional TTL indexes are not relied
upon for correctness because expiry is checked explicitly.

## Durable vehicle images

Reviewed static images ship with the frontend. Dynamic images use explicitly
selected MongoDB assets or Vercel Blob, never Vercel's temporary filesystem. They are optimized to WebP,
bounded to 3 MiB per asset and deduplicated by SHA-256, with source/licence/credit
and transformation metadata retained in the image-resolution record.

**Storage capacity has not been approved.** Do not set
`VEHICLE_IMAGE_STORAGE_MAX_BYTES` or run migration until the owner confirms an
appropriate byte budget in the selected database. Missing budget keeps dynamic
discovery unavailable; it never silently switches to ephemeral production files.
Existing local images require explicit `npm run images:migrate` against verified
`evliter_dev` before being considered deployment-persistent. That migration has
not been run and does not alter vehicle or user documents.

Normal serverless requests only await durable job reservation. A finite external
worker processes up to 25 jobs, outside ordinary HTTP requests:

```text
node backend/scripts/process-image-jobs.mjs --check
node backend/scripts/process-image-jobs.mjs --limit 10
```

The worker requires explicitly supplied `IMAGE_WORKER_ENABLED=true`,
`IMAGE_WORKER_DATABASE` matching `MONGODB_DB`, MongoDB/JWT/provider settings as
applicable and approved storage capacity. It does not load development files.
Schedule/run it on an owner-approved existing runner only; no runner or schedule
has been provisioned. Provider leases, response caches, daily limits, negative
cache and checkpoints prevent repeated requests and support resumption. Ambiguous
asset writes conservatively retain storage reservations; an authorized read-only
budget reconciliation is needed before releasing uncertain reservations.

## Required release acceptance

- Run clean Linux CI (workflow supplied; not executed locally because no Linux
  runtime is installed).
- Set separate preview secrets, inspect database/index readiness and run actual
  preview authentication, recognition, image, navigation and session checks.
- Confirm storage budget and complete/verify dynamic asset migration.
- Confirm no-charge Mapbox allowance before new live multi-state navigation QA;
  current owner instruction blocks all new Mapbox requests.
- Verify recovery email delivery separately; it is not an implemented production
  mail service. Physical driving/GPS acceptance also remains necessary.

Current Windows builds or fixture tests do not establish Vercel deployment,
production database safety, physical GPS performance or complete image coverage.

References: [Vercel Express](https://vercel.com/docs/frameworks/backend/express),
[Vite](https://vercel.com/docs/frameworks/frontend/vite),
[Node runtime](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions),
[Mongoose connection reuse](https://mongoosejs.com/docs/lambda.html).


The backend install explicitly includes development dependencies because Preview sets NODE_ENV=production. TypeScript is required during compilation; omitting it caused the hosted build to fail with tsc: command not found. The lockfile and production runtime mode remain unchanged.
