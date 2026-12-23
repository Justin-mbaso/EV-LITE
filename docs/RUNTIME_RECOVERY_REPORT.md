# EV-LITE runtime recovery — 22 December 2026

The canonical development source is `C:\Users\Admin\Desktop\Work\EV-LITE`, branch `main`, HEAD `fc7ee1178101a415d7fb8572d7ed437f9d6326d4`, with the owner's existing uncommitted implementation preserved.

## Current application

| Component | Address | Listener PID | Actual working directory |
| --- | --- | --- | --- |
| Frontend | http://localhost:5175 | 13648 | EV-LITE/frontend |
| Backend | http://localhost:3001 | 9184 | EV-LITE/backend |
| Backend database | evliter_dev | actual Mongoose connection, readyState 1 | restricted isolated configuration |

Listener PIDs are a dated observation, not permanent identifiers. Ports 5173, 5174 and 3000 were closed at final inspection. Only the consolidated application is serving development traffic. The original IDE Playwright test-server and terminal processes were preserved; they are not frontend or API listeners.

Start the application next time from any PowerShell directory:

```powershell
npm.cmd --prefix "C:\Users\Admin\Desktop\Work\EV-LITE" run dev
```

It is already running at the time of this report. Starting a second copy fails with a clear occupied-port error and does not terminate the existing owner. See [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md).

## Confirmed causes

1. Three Vite instances had been launched from two different source trees. Port 5173 was PID 10036 from the original frontend; port 5174 was PID 23560 from the same original frontend. Port 5175 was PID 24240 from the consolidated frontend. The original frontend used API port 3000; the consolidated frontend used API port 3001.
2. Port 3000 was served by original-backend PID 16448. Its process environment selected the isolated development configuration and `evliter_dev`. A second original isolated watcher and a failed consolidated watcher also existed. There was no listener on port 3001 during the initial inspection.
3. The consolidated frontend therefore attempted session validation against an unavailable API. AuthContext correctly preserved credentials for a transient transport error, but both protected routes and the sign-in page offered only retry. There was no deliberate way out of that state.
4. The historical review wrapper deliberately kept original and consolidated instances running side by side. The original frontend's ordinary Vite command could also select another port automatically. Restarting in the original terminal directory started the original source again.
5. A further startup failure was reproduced during recovery: the forced Vite `runner` configuration loader failed with `transport invoke timed out after 60000ms`. The coordinated launcher now uses Vite's `native` loader with the installed Node 24 runtime. Its successful production build and running development server verify that this loader works here. [Vite configuration-loading documentation](https://vite.dev/config/#config-loading).

The earlier Atlas TLS alert is **not assigned a speculative historical cause**. Fresh SRV/TXT resolution, node hostname resolution, TCP and certificate-validated TLS 1.3 succeeded on all three Atlas nodes. Fresh Mongoose connection/ping checks and the running backend subsequently connected to `evliter_dev`. No TLS settings, database credentials, environment files or Atlas access rules were changed during this task.

An isolated Mongoose import took approximately 246 seconds on this host before any connection attempt. The root launcher's overall cold-start budget now accounts for slow module initialization and prints progress every thirty seconds. The existing backend MongoDB connection/server-selection deadlines remain unchanged.

## Repository and preservation inventory

| Repository | Branch | Commit | Preserved baseline files |
| --- | --- | --- | --- |
| EV-LITE | main | fc7ee11 | 390 unchanged; five intentionally edited; none missing |
| EVLiter-Workspace/EVLiter | main | 81412a1 | all 262 unchanged |
| EVLiter-Workspace/EvLiter-Server | main | a35f4ee | all 126 unchanged |

All three contained substantial pre-existing modifications and untracked work. These were recorded before editing; they are not attributed to this recovery. No branch, history, remote, commit or push operation was performed. Existing local dependency junctions may cause dependency stack traces to mention the original node_modules directory; actual process working directories and application source are consolidated.

The original repositories and all environment files remain in place. Ignored `.local/development.json` contains paths only to the existing restricted development file and approved browser/provider configuration. No secret values were copied into source or documentation. The standard backend file's `evliter` setting is not used by the canonical isolated launcher, and that database was not connected to or queried.

## Changes made for recovery

Existing files edited:

- `README.md`: replace the obsolete parallel-instance procedure with the canonical root command.
- `backend/src/index.ts`: emit a development-only diagnostic containing actual connected database name, readyState and listening port.
- `frontend/vite.config.ts`: predictable loopback port 5175, strict conflict handling and a development-only /api proxy to 3001.
- `frontend/src/router/protectedRoutes.tsx`: retain retry and add Return to sign in through existing logout/local cleanup.
- `frontend/src/pages/auth/signIn.tsx`: provide the same recovery action on the public authentication entry point.

Created:

- Root `package.json`: development/check/test commands, without new dependencies.
- `scripts/start-development.mjs`: explicit repository paths, isolated configuration checks, enforced frontend API destination, fixed ports, actual database readiness gating, Windows-safe child spawning and owned-tree cleanup. Uses the absolute Windows taskkill utility and warns if complete cleanup cannot be confirmed.
- `scripts/start-development.test.mjs`: configuration isolation, occupied-port safety and actual parent-plus-descendant cleanup tests.
- `docs/LOCAL_DEVELOPMENT.md` and this report.
- Ignored `.local/development.json`: local paths only.

External QA scripts, reports and screenshots are under `C:\Users\Admin\Desktop\Work\EVLiter-QA-Evidence\runtime-recovery`, outside application assets.

## Actual verification

| Check | Result |
| --- | --- |
| Isolated configuration validation | PASS; no fallback to the original database |
| Actual driver database identity and ping before QA writes | PASS: evliter_dev |
| Backend startup diagnostic | PASS: database evliter_dev, readyState 1, port 3001 |
| Root launcher regression tests | PASS: 3, including nested child shutdown |
| Occupied-port CLI behavior | PASS: launch refused occupied 3001 without stopping its owner |
| Backend TypeScript typecheck and production build | PASS |
| Frontend lint | PASS: zero errors; existing mockServiceWorker unused-eslint-disable warning |
| Frontend production build with native config loader | PASS: 2050 modules; existing large-chunk warning |
| git diff --check | PASS; existing line-ending conversion notices |
| Anonymous direct-route protection | PASS against running application |
| Supplied Electric Road SVG logo | PASS: one full supplied logo on sign-in |
| Actual UI registration and mandatory onboarding | PASS: registration HTTP 201, explicit review/confirmation and vehicle save HTTP 201 |
| Actual UI logout, login and confirmed-vehicle progression | PASS |
| Authenticated reload and invalid-token rejection | PASS against actual backend |
| Restoration transport failure | PASS on protected and sign-in routes; connection failure was deliberately injected, not replaced with successful mock data |
| Station catalogue | PASS: real API returned 22 non-demonstration listings |
| Station selection and external directions link | PASS |
| Vehicle image | PASS: persisted Geely EX2 used its licensed matching model-reference asset |
| Activity | PASS against live backend |
| Responsive screenshots and horizontal overflow | PASS at 1536x1024, 768x1024 and 390x844 for sign-in, Home, Vehicle and Activity |
| Live Mapbox basemap | PASS: actual application reached tile-idle state |
| Fresh live road-route assertion | INCOMPLETE/FAILED harness stage; detailed request outcome was not retained |

The live harness completed fourteen checks, but its **overall result remains failed** because its final road-route stage did not finish. This is retained in `live-results.json`; it is not relabeled as a passing full test suite. The failure alone does not establish an application routing defect. The owner subsequently instructed **no further provider requests**; no retry or additional provider request was made after that instruction. Physical GPS/driving was not tested.

One synthetic development account and one minimal explicitly confirmed vehicle were created for these checks. Existing accounts, passwords and vehicle records were not changed. No charging records were created. No production database was accessed and no explicit database migration or index migration was executed.

The harness captured no uncaught page exceptions. Two dependent vehicle-options requests were cancelled (`ERR_ABORTED`) during input/navigation transitions; they were not API 5xx failures. Its field named consoleErrors monitors uncaught page exceptions, not a complete browser-console transcript. Most responsive screenshots deliberately blocked provider traffic to stay within the approved allowance; they should not be presented as screenshots of a live map. The separate live-map assertion is recorded explicitly above.

## Feature coverage retained

The consolidated implementation contains mandatory onboarding; VIN/make-model-year recognition and suggestions; owned vehicle selection; model-specific licensed images and unknown-image states; the 22-listing registry and separated demonstration data; Mapbox road navigation and external links; contextual app-managed sessions with server validation; and Activity.

This recovery did not redesign or rebuild those features. Manual vehicle entry/review/persistence, selected-vehicle display, catalogue, images and Activity were exercised live. Paid AI recognition, multi-vehicle switching, new charging-session creation, navigation restoration and physical driving were not re-exercised in this recovery. Their previous implementation is preserved; no fresh acceptance claim is made for unrun cases.

## Remaining limitations

- The historical remote TLS alert's exact earlier cause remains unproven; current certificate-validated connectivity is working.
- The fresh road-route assertion remains unresolved because further provider calls were explicitly declined. Prior routing evidence is preserved; it is not substituted for a fresh passing assertion.
- Slow cold dependency/module loading remains observable on this host. Startup now reports progress and separates initialization from MongoDB readiness.
- Browser sessions are origin-specific. Sign in on port 5175; authentication storage on 5173/5174 is not migrated or copied.

There is no remaining observed registration, login, session-restoration, branding or catalogue blocker on the canonical running instance. Use the single canonical URL and the absolute-prefix startup command above.
