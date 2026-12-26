# Deployment and release workflow

The canonical source is [Justin-mbaso/EV-LITE](https://github.com/Justin-mbaso/EV-LITE), branch `main`. The application has one frontend and one backend. There is no separate production codebase, isolated application or required manual release script.

- Stable application: **https://ev-lite.vercel.app**
- Backend service: **https://ev-lite-backend.vercel.app** (`/api` for API requests)
- Local development: root `npm run dev`; see [README](../README.md#developer-setup).

## Automatic releases

The two existing Vercel projects connect to the same GitHub repository and production branch `main`. Both assign their stable domains automatically. Push/merge reviewed changes to `main`; Vercel builds and deploys each project. GitHub Actions runs application checks independently. Ordinary developers do not need a Vercel token or manual deploy command to run the app locally or publish through the approved Git workflow.

| Setting | `ev-lite` | `ev-lite-backend` |
|---|---|---|
| Root | `frontend` | `backend` |
| Framework | Vite | Express |
| Node | 24.x | 24.x |
| Install | `npm ci` | `npm ci --include=dev` |
| Build | `npm run build` | `npm run build` |
| Output | `dist` | Existing Express function export |

`frontend/vercel.json` preserves direct-route SPA handling and security headers. `backend/vercel.json` sets the function's maximum duration to 60 seconds. Application imports do not start a listener on Vercel. The frontend and backend can complete a release at different times; keep API changes backward compatible. Check both projects after a push; do not assume one READY result proves the complete release is healthy.

## Environment configuration

Configure values securely in Vercel, never in committed files, CLI arguments, reports or browser screenshots. `backend/.env.template` and `frontend/.env.template` document hosted variable names. Local development uses `backend/.env` and `frontend/.env.local`; deployed modules use platform-provided variables and do not load those files.

| Backend Production | Purpose |
|---|---|
| `NODE_ENV=production` | Enforces hosted configuration checks |
| `MONGODB_URI`, explicit `MONGODB_DB` | Restricted account and intended database; no fallback |
| `JWT_SECRET` | Strong backend-only signing secret, separate from Preview |
| `CORS_ORIGINS=https://ev-lite.vercel.app` | Exact stable frontend origin |
| `OPENAI_API_KEY` | Existing backend-only provider key; optional model overrides retain existing defaults |
| `VEHICLE_IMAGE_STORAGE=blob` | Existing durable licensed-image adapter |
| `BLOB_STORE_ID`, `BLOB_READ_WRITE_TOKEN` | Existing storage connection; token stays backend-only |
| `VEHICLE_IMAGE_STORAGE_MAX_BYTES=52428800` | Owner-approved 50 MiB application storage cap |

Frontend Production uses `VITE_API_BASE_URL=https://ev-lite-backend.vercel.app/api`, `VITE_MAP_PROVIDER=mapbox` and the existing restricted **public** `VITE_MAPBOX_ACCESS_TOKEN`. Only public `pk.` Mapbox tokens belong in the browser. Changing browser variables requires a new build. Never put OpenAI, MongoDB, JWT or Blob write credentials in `VITE_` variables.

The owner explicitly approved **`evliter_dev` for this public release**, including sharing its existing development records and capacity. The restricted database user remains in use; the original administrator URI and `evliter` database are not fallback targets. Local versus hosted database separation is solely configuration. A later move to a dedicated production database requires authorized data/index preparation and changed secrets, not a new repository, application or deployment process. Existing Preview records/configuration remain historical verification resources, not a required second workflow.

The owner configured Atlas Network Access. This workflow does not change network access, disable TLS, rotate credentials or add paid networking. A cluster being active does not prove access from Vercel; inspect actual readiness and sanitized connection diagnostics.

## Readiness and data safety

`/health` checks process liveness. `/ready` establishes a database connection and performs a bounded ping; hosted responses intentionally do not reveal database identity. Before any acceptance writes, independently inspect connection diagnostics and confirm the configured/actual database matches the authorized database.

Mongoose reuses warm/in-flight connections. Existing serverless pool sizes and deadlines, authentication, refresh-token persistence, ownership checks and server-revalidated session creation are preserved. Review required unique indexes before new deployments; model declarations alone do not prove the indexes exist. No migration is automatically run by startup or deployment.

## Images and optional providers

Reviewed static images ship with the frontend. Twelve licensed dynamic assets were migrated to the existing Blob store and verified at 3,830,066 bytes during hosted acceptance; metadata retains source, licence, attribution and vehicle identity. See the [dated hosted report](HOSTED_DEPLOYMENT_REPORT.md) for evidence. Current storage is capped; failed/ambiguous reservations are retained conservatively. No new paid storage service is introduced.

Normal serverless requests durably reserve image work; they do not depend on Vercel's temporary filesystem or an unbounded background task. The existing finite `backend/scripts/process-image-jobs.mjs` worker can process pending assets only on an authorized existing runner with an explicit matching database and approved storage budget. No paid worker or new schedule is created. Unresolved imagery remains an honest fallback; complete catalogue coverage is not claimed.

Mapbox/OpenAI calls consume provider allowances. Do not run unbounded live checks or paid inference without authorization. The hosted verification exhausted its two driving-route requests; further route requests are blocked unless the owner grants a new allowance. Live catalogue recognition is distinct from an OpenAI inference. Physical driving/GPS, recovery-email delivery and physical charger control remain unverified or unavailable as documented.

## Verification and recovery

Run the README checks before merging and inspect both Vercel deployment results afterward. Verify stable `/ready`, authentication and a protected route using dedicated authorized test records. Do not publish QA passwords, browser storage or traces. Passing mocked tests alone does not establish live database/provider behaviour.

If a release fails, inspect the failed project's build/runtime logs and preserve the previous healthy deployment. Use the existing Vercel rollback tools only with release authorization; account for both services and compatible API contracts. Do not create another app or redirect to an unverified backend as a workaround.

Full current evidence and remaining limitations: [HOSTED_DEPLOYMENT_REPORT.md](HOSTED_DEPLOYMENT_REPORT.md). Historical gate/session reports remain in `docs`.

References: [Vercel monorepos](https://vercel.com/docs/monorepos), [Git deployments](https://vercel.com/docs/git), [Express](https://vercel.com/docs/frameworks/backend/express), [Vite](https://vercel.com/docs/frameworks/frontend/vite).
