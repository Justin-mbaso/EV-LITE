# EV-LITE

EV-LITE helps drivers discover Nigerian charging-station listings, plan road routes, manage vehicles and record charging activity. The main destinations are **Home, Vehicle and Activity**. Vehicle onboarding is mandatory. App-managed sessions do not control physical chargers; unavailable specifications, availability and telemetry remain unknown.

- **Application:** [ev-lite.vercel.app](https://ev-lite.vercel.app)
- **Source:** [Justin-mbaso/EV-LITE](https://github.com/Justin-mbaso/EV-LITE), branch `main`
- **API:** [ev-lite-backend.vercel.app](https://ev-lite-backend.vercel.app)

## One codebase, two processes

```text
EV-LITE/
  frontend/   React + TypeScript + Vite application
  backend/    Express + TypeScript + MongoDB API
  scripts/    Unified local startup and maintenance commands
  docs/       Product specifications, design system and verification reports
```

This is the canonical repository. The older EVLiter-Workspace checkouts are archival copies, not additional development applications. Both local and hosted deployments run this same frontend and backend. Database selection is an environment setting, not a separate implementation.

## Developer setup

Prerequisites: Git, Node.js **24.x** with npm, and access to a MongoDB database with a user restricted to the intended database. Optional Mapbox and OpenAI credentials enable their respective integrations.

```sh
git clone https://github.com/Justin-mbaso/EV-LITE.git
cd EV-LITE
npm run setup
```

`setup` installs the frontend and backend from their committed lockfiles. There are no root application dependencies. In Windows PowerShell, use `npm.cmd` if your execution policy prevents `npm` from running.

Create these two ignored local files in your editor by copying the templates:

| Copy | To | Configure |
|---|---|---|
| `backend/.env.example` | `backend/.env` | `MONGODB_URI`, explicit `MONGODB_DB`, a strong `JWT_SECRET`, optional `OPENAI_API_KEY` |
| `frontend/.env.example` | `frontend/.env.local` | Optional public `VITE_MAPBOX_ACCESS_TOKEN`; retain the local API URL |

Use your authorized development database, normally `evliter_dev`, with least-privilege access. Do not use production credentials for local testing. Keep secrets in your editor/environment manager, never in commands, screenshots or Git. All `VITE_` values are public browser configuration; MongoDB, JWT, OpenAI and storage secrets belong exclusively on the backend.

From the repository root:

```sh
npm run dev:check
npm run dev
```

Open **[http://localhost:5175](http://localhost:5175)**. The API is **http://localhost:3001/api**. Ctrl+C stops both owned processes. `dev:check` validates files without making a database connection.

The single command loads the selected backend file before application modules initialize, forces development mode and the matching local API/ports, and starts the frontend only after the backend reports a real connected database matching `MONGODB_DB`. Missing configuration and occupied ports fail clearly; another service is never killed and Vite never silently changes ports. File MongoDB settings take precedence over inherited shell settings. There is no automatic database fallback or TLS bypass.

Existing private `.local/development.json` **path-only** overrides remain supported so this machine's already-configured files need not be moved or duplicated. They are optional compatibility settings, not a fresh-clone requirement. Historical `dev:isolated`/PowerShell launchers remain for compatibility; normal development uses only the root `npm run dev` command. See [local troubleshooting](docs/LOCAL_DEVELOPMENT.md).

## Deployment

Both existing Vercel projects are connected to **this GitHub repository**, production branch **`main`**:

| Project | Root | Install | Build | Output |
|---|---|---|---|---|
| `ev-lite` | `frontend` | `npm ci` | `npm run build` | `dist` |
| `ev-lite-backend` | `backend` | `npm ci --include=dev` | `npm run build` | Express function |

A push/merge to `main` automatically builds and deploys both projects. Share the stable application URL above, rather than individual build or branch-preview URLs. There is no separate manual deployment script or required Vercel CLI login for ordinary development. GitHub Actions runs checks; Vercel's existing Git integration handles releases.

Set secrets once in each Vercel project's **Production** environment, using the platform's secure environment-variable interface:

| Location | Required configuration |
|---|---|
| Backend | `NODE_ENV=production`, `MONGODB_URI`, explicit `MONGODB_DB`, strong `JWT_SECRET`, `CORS_ORIGINS=https://ev-lite.vercel.app` |
| Frontend | `VITE_API_BASE_URL=https://ev-lite-backend.vercel.app/api`, `VITE_MAP_PROVIDER=mapbox`, restricted public `VITE_MAPBOX_ACCESS_TOKEN` |
| Backend integrations | `OPENAI_API_KEY` when AI calls are enabled; durable-image storage variables as documented below |

The owner explicitly approved using the existing restricted **`evliter_dev`** database and capacity for the current public release. Public registrations and development records therefore share that database. Future separation requires changing environment configuration and authorized data handling, not another application or repository. The original `evliter` database is not used by this deployment. Production does not load local dotenv files.

Licensed dynamic vehicle images use the existing capped Vercel Blob store with backend-only credentials. Reviewed static images ship with the frontend. No paid plan is required or enabled by this workflow. Details and release verification: [deployment guide](docs/DEPLOYMENT.md), [hosted verification report](docs/HOSTED_DEPLOYMENT_REPORT.md).

## Checks

```sh
# Root: configuration/orchestration checks, no database required
npm run test:dev

# Backend
npm --prefix backend run typecheck
npm --prefix backend test
npm --prefix backend run build

# Frontend
npm --prefix frontend run lint
npm --prefix frontend run test:configuration
npm --prefix frontend run build
```

Browser tests reuse the running frontend rather than starting another server. From `frontend`, run `npm run test:e2e`; set `EVLITE_QA_BASE_URL` if needed. Evidence is saved outside production assets. Live tests requiring database writes must first verify actual database identity and use dedicated test accounts. Mocked checks do not prove live provider behaviour. Never commit browser authentication state or QA credentials.

## Functionality and honest limits

VIN and make/model/year identification, review and explicit confirmation preserve source attribution and variant uncertainty. Vehicle selection, reusable profile details, shared catalogue data, station compatibility, server-revalidated session handoff and Activity retain their existing ownership protections. Generic capacity is not silently classified as gross or usable, and user confirmation is not manufacturer verification.

Real Mapbox road routing stays in the application; external directions remain an explicit alternative. Demo stations cannot enter real navigation. Mapbox/OpenAI calls may consume the owner's usage allowance. Physical GPS/driving acceptance, recovery-email delivery, charger telemetry/control, payments and complete licensed vehicle-image coverage remain documented limitations. Do not substitute invented values or unrelated vehicle images.

Historical design/acceptance evidence remains in [docs](docs/README.md), including [Session 3](docs/SESSION_3_IMPLEMENTATION_REPORT.md) and [Gate 11](docs/SESSION_4_GATE_11_REPORT.md). The current hosted report distinguishes actual live results from fixtures and untested dependencies.
