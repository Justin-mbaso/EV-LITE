# EV-LITE

EV-LITE is an EV mobility MVP for finding station listings, planning road routes, identifying and selecting vehicles, recording app-managed charging sessions, and reviewing activity. The three consumer destinations are **Home, Vehicle and Activity**. Vehicle onboarding is mandatory; Account is secondary and administrative routes remain role-protected and separate.

## Capabilities and limits

- VIN and make/model/year recognition, editable review and explicit owner confirmation; reusable OpenEV/AFDC catalogue candidates retain attribution and uncertainty.
- Multiple owned saved vehicles with one server-selected vehicle, user-scoped idempotency and safe selection conflicts. Existing session snapshots retain their original vehicle.
- Mapbox maps, station filtering, genuine road-route preview and browser GPS guidance/restoration. Demo stations cannot enter live navigation; Demo journeys and records remain labeled and separate.
- Server-revalidated, user-owned app session creation, restoration, ending and Activity history. These actions **do not control a charger**. Live energy, power and cost remain unavailable unless supported by trusted provenance.
- Unknown vehicle specifications are not invented. A generic battery capacity is not silently labeled gross or usable. Owner confirmation is not manufacturer verification.

Physical driving/GPS acceptance, physical charger telemetry/control, recovery-email delivery, payments and production deployment are outside the verified MVP. See the dated [Session 3 report](docs/SESSION_3_IMPLEMENTATION_REPORT.md) and [Gate 11 report](docs/SESSION_4_GATE_11_REPORT.md) for live versus mocked evidence.

## Structure and architecture

```text
EV-LITE/
  frontend/    React application, assets and Playwright tests
  backend/     Express API, Mongoose models, services and tests
  docs/        Product decisions, flows, design system and session reports
    backend/   Original backend technical documentation
    prototypes/ Approved historical design references
  README.md
  .gitignore
```

Frontend: React 19, TypeScript, Vite, React Router, TanStack Query, Tailwind, Radix UI and Mapbox GL JS. Backend: Node.js, TypeScript/tsx, Express, Mongoose/MongoDB, Zod, bcryptjs, JWT and the existing OpenAI SDK. Authentication, API modules, catalogue services and server-authoritative session integrity retain the original architecture. The root package provides a dependency-free development launcher; each application retains its package-lock.json.

## Requirements and installation

Use a supported Node.js release compatible with the lockfiles; this workspace was verified with Node 24.17.0. Use npm from that installation. From a fresh clone:

```powershell
cd frontend
npm.cmd ci
cd ../backend
npm.cmd ci
```

The integration checks in this migration reused existing installed dependencies through ignored local junctions; that is not required after cloning. Do not copy node_modules into Git. Native screenshots and QA evidence are outside the repository.

## Isolated local environment

**Normal startup:** from this consolidated repository run `npm.cmd run dev`, then open **http://localhost:5175** (backend **http://localhost:3001**). See [LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) for configuration and conflict handling. Do not start the preserved original repositories. The separate commands below are for diagnosis, not parallel application instances.

1. Create a MongoDB database user restricted to **readWrite on evliter_dev**, and allow only the necessary development IP in Atlas. Do not use an administrator/production database user.
2. Copy `backend/.env.example` to `backend/.env.development.local` locally. Enter the restricted URI, a strong development JWT secret and the existing OpenAI configuration in your editor. Never paste secrets into chat or shell history.
3. Copy `frontend/.env.example` to `frontend/.env.local`. Set the loopback API base URL and, if required, a restricted **public** Mapbox browser token. Browser VITE_ values are public after compilation; never place private provider or database credentials there.
4. Keep all actual environment files ignored. Templates contain no usable credentials. No database or environment migration is performed by this repository.

```powershell
# From the consolidated EV-LITE root
npm.cmd run dev:check
npm.cmd run dev
```

The launcher must confirm `Database: evliter_dev` from the actual Mongoose connection. `/health` alone does not prove database identity. The launcher fails closed on missing configuration, wrong database or wrong mode, and does not inherit another MongoDB URI. Its only standard-file fallback is an explicit allowlist of OpenAI settings. It does not disable TLS. A bounded process-local DNS fallback is available when the system SRV resolver fails; machine DNS and Atlas access rules are unchanged.

The legacy `backend npm run dev` reads the original-style .env and is **not** the isolated command. Use `dev:isolated` for local acceptance. The copied standard launcher is retained for compatibility and is never used to select an unknown database during testing.

The historical Gate 11 review used separate processes and left original instances running. That procedure is superseded by the unified root command above, which fixes frontend port 5175 and backend port 3001 and waits for real database readiness. Do not rely on Vite automatically picking a free port.

For local verification only, `EVLITE_DEV_ENV_FILE` may explicitly reference an existing private isolated file outside this repository, `EVLITE_OPENAI_ENV_FILE` may reference the existing provider settings file, and `EVLITE_DEV_PORT` may choose an unused unprivileged port. The same database/mode checks still apply; provider-file MongoDB settings are never copied into the child. Paths and overrides are process-only. Normal clones can use the default ignored files above. No secrets need to be duplicated for verification.

## Database integrity

Use the existing backend integrity review after independently confirming isolation:

```powershell
cd backend
npx.cmd --no-install tsx scripts/check-session-integrity.ts
```

This script defaults to the local `.env.development.local`. It verifies the actual database and ping, inspects the partial unique indexes and reports conflict counts. Only its explicit `--apply` mode provisions missing indexes after a clean review; it does not resolve conflicts by deleting records. Existing deployments require their own authorized index review. Model declarations alone do not prove deployed indexes exist. No automatic migration is run.

## Provider configuration

Mapbox requires a public `pk.` browser token with only necessary scopes and allowed development/production origins. Never use an `sk.` token in Vite configuration. Production origins/restrictions require owner configuration; this migration did not rotate keys or change account restrictions. Mapbox requests can incur provider usage; live checks must be bounded and authorized.

OpenAI configuration belongs only on the backend. The isolated launcher initializes the SDK without a test request during `--check`. Recognition calls may incur existing provider usage. Unavailable recognition must remain an honest error/manual-review path, not fabricated specifications.

Production uses externally managed secrets and explicit database selection. Do not copy development files or test accounts into production. Configure NODE_ENV, MONGODB_URI, MONGODB_DB and a strong JWT_SECRET before starting; `npm.cmd start` now rejects missing/weak JWT configuration, non-production mode, missing MongoDB settings and disabled TLS before importing the server. Development authentication behavior remains unchanged. Recovery email delivery is not implemented. Build output and a passing local test suite are not a production-readiness guarantee.

## Checks and tests

```powershell
# Frontend
cd frontend
npm.cmd run lint
node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit --pretty false
npm.cmd run build -- --configLoader native
$env:EVLITE_QA_BASE_URL = 'http://localhost:5175'
npm.cmd run test:e2e

# Backend
cd ../backend
npm.cmd run typecheck -- --pretty false
npm.cmd run build -- --pretty false
npm.cmd test
npm.cmd run test:sessions
npm.cmd run test:sessions:integration
```

Browser tests reuse an already-running frontend; they do not start duplicate servers. Installed Edge is the default. An explicitly supplied `EVLITE_QA_CDP_URL` may reuse a dedicated QA Chrome/Edge profile, never a personal browser session. Evidence is written to the sibling EVLiter-QA-Evidence directory, not public assets. Live database/browser acceptance is opt-in and requires fresh isolation proof; skipped opt-in tests are not evidence of live success. Never save authenticated storage state or credentials into source. See tests and the session reports for exact opt-in flags.

Production frontend builds require an explicit HTTPS `VITE_API_BASE_URL` ending in `/api`; the loopback development value is deliberately rejected. Supply the intended deployment value through the build environment, following [DEPLOYMENT.md](docs/DEPLOYMENT.md). Compilation with a synthetic HTTPS address verifies the build only, not a deployed API connection.

## History and publication

The original frontend's 20 commits and backend's 11 commits were scanned before local import and preserved as ancestors with original commit IDs/authorship. Two import merge commits place their trees under frontend/ and backend/; subsequent commits transfer the approved uncommitted application and Gate 11 refinements. No original repository branch, remote or working file was changed.

Original upstream attribution is retained in [history provenance](docs/HISTORY_PROVENANCE.md). The canonical remote is `https://github.com/Justin-mbaso/EV-LITE`, branch `main`. The owner subsequently authorized publication and deployment; release commit `19fdc0a` preserves the existing history. See [hosted deployment status](docs/HOSTED_DEPLOYMENT_REPORT.md) for actual preview/runtime verification and remaining access requirements. Retained upstream history and third-party assets keep their documented attribution and licences; no new licence grant is assumed.


## Consolidated deployment preparation

The canonical development application remains `npm.cmd run dev` from this root: frontend `http://localhost:5175`, isolated backend `http://localhost:3001`, database `evliter_dev`. Private environment files and the existing launcher remain local and unchanged.

Two Vercel projects are prepared, with roots `frontend` (Vite) and `backend` (Express), Node 24 and independent `npm ci` / `npm run build` commands. See [deployment settings and environment names](docs/DEPLOYMENT.md). No deployment or production connection has been performed. Production builds require an explicit HTTPS backend API; production never loads local dotenv files.

The 22 source-labelled Nigerian listings remain. The Awolowo address is retained as a research lead pending the existing Jara duplicate-or-relocation check. Locations, charging-facility claims, public access and live availability remain separate; see [station source review](docs/STATION_COVERAGE.md). Get directions opens the in-app navigation page. External maps require an explicit secondary choice; failed road routes never become straight lines.

The original 853-target image inventory has 28 covered configurations. The combined inventory now has 854 identities and 29 covered configurations because QA added one untrimmed identity that reuses an existing static photo. Exact, representative-year and compatible-generation coverage are reported separately in [image operations](docs/VEHICLE_IMAGE_OPERATIONS.md) and [the configuration inventory](docs/VEHICLE_IMAGE_COVERAGE.csv). Complete coverage is not claimed. Dynamic production storage/migration remains blocked until capacity is confirmed; temporary serverless disk is never treated as durable storage.

New Mapbox requests are blocked for this acceptance session under the owner's latest usage instruction. Simulated/intercepted navigation tests are not live-road or physical-GPS verification. Readiness limitations and current checks are documented in [the consolidated report](docs/RELEASE_READINESS_REPORT.md).

`node scripts/check-import-case.mjs` checks relative/aliased source-import casing without installing a Linux runtime. `.github/workflows/checks.yml` prepares real Ubuntu clean-install checks; that workflow has not been executed or published here. Saved recognition history now requires authentication and owner-scoped reads; provider-backed identification POSTs also require authentication; active UI callers already provide it. Anonymous external clients must sign in.
