# Session 1 final acceptance verification — 17 December 2026

## Acceptance decision

**PARTIALLY VERIFIED.** Gates 3–5 are implemented. Live authentication and ownership/entry checks passed after a targeted logout correction. Real station discovery, map tiles, search and explicit Demo journey progression passed against the running application. The final live arrival-to-session-dialog handoff remains **BLOCKED** by renewed intermittent backend/database connectivity. Earlier fixture handoff tests pass, but are not substituted for this live result. Physical GPS/driving verification remains NOT EXECUTED. Gates 6–8 and all later sessions remain unauthorized.

The current evidence and this dated decision supersede the initial 16 December snapshot preserved below and in the review package's history directory. A successful connection at one point does not establish continuing database availability.

## Running instances and database isolation

- Used the existing backend on port 3000. Its parent-process chain led to `npm.cmd run dev:isolated` and `scripts/start-isolated-dev.mjs`.
- Independently inspected only the selected environment fields of that active backend process: database `evliter_dev`, development mode and `.env.development.local` path were confirmed. No credentials were output. `/health` was not used as proof of database identity.
- Before successful test-account writes, a separate explicitly isolated connection confirmed the **actual** database name `evliter_dev`, Mongoose `readyState=1`, and a successful database ping. Evidence: `acceptance/database-readiness.json` and `acceptance/runtime-environment.json`.
- The supplied frontend port 5174 initially refused fresh connections, with no Vite listener. Started the existing frontend script on the same free port; did not replace a working listener or change environment files. Its effective API URL was `http://localhost:3000/api`.
- Backend source watch performed its normal reload when the confirmed authentication defect was corrected. No manual backend restart or MongoDB configuration change was performed in this final verification phase.

### Connectivity diagnosis and remaining uncertainty

The earlier credential-free diagnostic resolved SRV/TXT and all three hostnames, and established TCP connections to port 27017. TLS then failed on all hosts with alert 80 (`ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR`), before database authentication. After the owner's connection recovery, DNS/TCP and certificate-validated **TLS 1.3** passed on all three hosts, and the real isolated connection/ping and authentication writes succeeded.

Later, a fresh verifier again raised `MongooseServerSelectionError`; a subsequent authenticated backend read timed out. Thus connectivity was recovered for the successful tests but is still intermittent. Neither incorrect password handling nor dotenv loading has been established as the cause of these later network failures. No disabled certificate validation, alternate database, changed URI, DNS setting or security relaxation was used.

Atlas project access-list/cluster settings were not independently visible. IP access restrictions, cluster events and the local network/VPN/firewall remain possible contributors rather than confirmed causes. **Minimum owner action:** verify the Atlas cluster is Running and the current application egress IP has an active, unexpired `/32` access-list entry. Do not add unrestricted access. If both are correct, inspect Atlas connection events and the local network/VPN/firewall for the matching timeout period. Stable isolated connectivity is required to finish the one blocked live handoff check.

## Live authentication and entry results

| Requirement | Result and actual evidence |
|---|---|
| Real account registration | PASS: dedicated synthetic A and B created through the production registration UI, HTTP 201 with expected access/refresh-token fields. Tokens/passwords were retained only in test-process/browser memory and are excluded from reports. |
| Earlier uncertain registration | Read-only inspection of the synthetic namespace found zero records before replacement attempts. The initial timed-out request was not blindly replayed against an unknown account outcome. |
| Subsequent login | PASS: production UI login HTTP 200 for the newly registered accounts. |
| Logout | PASS after correction: UI logout HTTP 200, local identity cleared, replay of the same revoked refresh token HTTP 401. Before correction the replay incorrectly returned HTTP 200. |
| Incorrect password | PASS: real login endpoint rejected an incorrect synthetic password with HTTP 401. |
| First-time progression | PASS: registration enters mandatory onboarding. Direct Home, navigation, Vehicle and Activity URLs did not bypass setup. |
| Incomplete onboarding recovery | PASS: sign out and subsequent sign in return to required setup. Added a secondary sign-out action so this state is escapable without accessing the main application. |
| Returning confirmed vehicle | PASS: saved owned primary retrieved; subsequent UI login opened Home and skipped completed setup. |
| Authenticated restoration | PASS: page reload restored the actual authenticated account and confirmed vehicle. |
| Failed profile retrieval | PASS with controlled HTTP 503 injection on the profile request while other authentication/API calls stayed live: showed retry rather than onboarding; removing the fault and retrying restored real backend data. |
| Expired authentication | PASS using a deliberately expired, correctly signed **synthetic QA token fixture**: the real backend returned 401, real refresh returned 200, and the application recovered. Expired access plus invalid refresh cleared identity and requested sign in. No authentication setting was weakened. |
| Account switching | PASS: moving from synthetic A to newly registered B did not inherit A's primary vehicle or journey. B's live primary response was null before B's own confirmation. |
| Cross-user revocation | PASS: B could not revoke A's refresh session (HTTP 400). Three focused backend unit tests also reject wrong owner, wrong signature and access-token claims without a refresh-session ID. |
| Existing customer/developer accounts | NOT ACCESSED. Returning-user tests used only the dedicated synthetic accounts created for this verification; no personal credentials were requested. |

Two synthetic accounts and two minimal explicitly confirmed Tesla Model 3 (2023) profiles were created in `evliter_dev`. General battery/connector/power specifications were omitted, not invented. No existing customer, earlier Tesla regression profile, password, schema or production record was changed. No charging-session POST was intentionally submitted. The live dialog handoff was interrupted before it could be verified.

### Confirmed corrections

1. `EvLiter-Server/src/routes/auth/index.ts`: the logout route previously attempted CommonJS `require` in an ES module, swallowed failure and returned success; it also decoded an access token that contained no refresh `tid`. It now validates the refresh token already supplied by the existing frontend and calls the authenticated-user-scoped revocation service. Missing/invalid input no longer silently succeeds.
2. `EvLiter-Server/src/services/authService.ts`: added signature/claim/owner validation before removing only the matching user's refresh-token record. Existing hashing, login, JWT lifetime and other auth behavior remain intact.
3. `EvLiter-Server/src/services/authService.test.ts`: three focused tests using the existing Node/tsx setup, with synthetic signing material and no database access.
4. `EVLiter/src/pages/dashboard/vehicleOnboardingPage.tsx`: added secondary sign out, disabled during recognition/save. Mandatory setup remains enforced. No Gate 6 redesign was started.

## Connected mobility verification

- PASS: actual company endpoint HTTP 200, ten listings, all ten explicitly `demonstration`.
- PASS: real Mapbox tiles rendered with ten valid station markers; production Home captured at 1536×1024, 768×1024 and 390×844 without horizontal overflow.
- PASS: station-name search synchronized the actual list and map count.
- PASS: Demo listings could not start live directions. Only the deliberate development Demo action was used for these listing-based journey checks.
- PASS: explicit Demo preview/navigation, minimize/resume, refresh restoration prompt and safe return to the selected stop. Restoration did not silently turn a Demo station into a live destination.
- PASS: arrival reached by explicit **simulated** Demo movement, with responsive captures.
- BLOCKED: final connected arrival-to-session-dialog handoff. An authenticated profile read failed/timed out; a follow-up identity read and a fresh database verifier also failed. Previous mocked handoff evidence is retained as mocked evidence. A later handoff-only attempt used a short-lived synthetic QA-token fixture to avoid creating a third account, but stopped at the backend read and did not establish a pass.
- NOT EXECUTED: physical GPS/driving tests and a live route to a verified operational charger. Current supplied station data contains only Demo listings; no operational infrastructure was fabricated or added.

### Preserved genuine Nigerian road-route evidence

All four cases used `mapbox/driving-traffic`, actual Mapbox Directions responses and sourced public geographic coordinates. Results are time-specific estimates, not physical GPS validation or a guarantee of traffic coverage.

| Origin → destination | Distance | Estimated duration | Geometry points | Maneuvers | Outcome | Latency |
|---|---:|---:|---:|---:|---|---:|
| Nsukka → Enugu | 58.752 km | 1 h 39 m 16 s | 1,002 | 17 | HTTP 200 PASS | 3,089 ms |
| Ikeja → Victoria Island | 29.909 km | 37 m 39 s | 555 | 14 | HTTP 200 PASS | 1,218 ms |
| Wuse → Maitama | 4.500 km | 8 m 50 s | 101 | 10 | HTTP 200 PASS | 2,703 ms |
| Enugu → Onitsha | 103.734 km | 1 h 41 m 10 s | 1,135 | 13 | HTTP 200 PASS | 1,296 ms |

The separate real browser road-route run returned HTTP 200 with 1,139 provider/source geometry points and visible rendered route features. Its three-size preview/guidance screenshots remain included. Those locations were geographic routing fixtures; no charger was asserted there. These successful provider requests were not repeated unnecessarily.

## Token/artifact handling

The exposure was the intended public browser Mapbox token, matching the configured `VITE_MAPBOX_ACCESS_TOKEN`, not a secret Mapbox token. The scanner inspected 259 text/trace entries at its latest pre-package pass: eight raw diagnostic files contained the public token; no configured private credential, private Mapbox token or OpenAI key match was found. Environment files were comparison inputs only, never exported. Raw traces and error contexts are excluded from this package.

One bounded read-only restriction check returned HTTP 200 with an intentionally unapproved Referer/Origin, so URL restriction was **not observed**. Owner action before public deployment: use an application-specific public token with only necessary scopes and approved local/production URL restrictions. No account setting or credential was changed. Public exposure alone does not require secret-key rotation; review usage and rotate the public token if misuse is suspected. See [Mapbox's official security guidance](https://docs.mapbox.com/help/dive-deeper/how-to-use-mapbox-securely/).

## Checks and evidence

- Focused backend auth tests: **3 PASS**. Backend typecheck and production build: **PASS** after correcting a test-file top-level-await compatibility issue.
- Frontend lint and production build (including TypeScript): **PASS**. The existing mock-worker lint warning and large bundle warnings remain; no dependency upgrades were made.
- Prior responsive fixture suite: **11 PASS, 1 opt-in SKIP**; separate live-tile suite: **10 PASS**. Successful results were preserved rather than rerun as a broad suite.
- `git diff --check` in both repositories: PASS at final packaging review.
- Live evidence consists of the dated result records in `acceptance/`. An interrupted harness and failed later handoff attempt are explicitly distinguished from passing individual checks; the whole live harness is not represented as an uninterrupted green run.
- All original **33 production screenshots**, 28 approved reference images and additional live captures are retained at native PNG resolution. Gallery labels distinguish real APIs, fixture data, real road geometry and Demo movement. Gate 2B images are comparison references, not substitutes for production captures.

The archive entry point is `START.html`. Exact changed files and their baseline hashes are in `changed-file-inventory.json` and `CHANGED_FILES.csv`. The archive excludes application environment files, credentials, tokens, database exports, dependencies and raw traces. CRC and per-file SHA-256 verification results are recorded separately beside the archive.

## Preservation and next action

Preserved existing staged/unstaged/untracked work and the accepted designs. No production database access, migrations, dependency installs, commits, pushes or deployments. Source changes in this final acceptance increment are limited to the four listed corrections and the current acceptance documentation.

Next: restore stable connectivity for the existing isolated backend and finish the **one blocked connected arrival-dialog check**. Apply the public-token restrictions through the owner account before public deployment. Physical driving/GPS checks remain later acceptance work. Do not begin Session 2 without authorization.

---

# Historical implementation snapshot — 16 December 2026

The following snapshot describes the earlier implementation and its then-current blockers. The dated final acceptance results above supersede its verification status.

# Session 1 implementation and verification

16 December 2026. Scope: approved Gates 3, 4 and 5. The revised consolidated roadmap and Gate 2B Palette B/compact rail govern this work. Gate 2/2B prototypes were preserved. Gates 6–11 were not started.

## Current status

The production implementation for Gates 3–5 is present. Static checks, responsive browser fixtures, real Mapbox tiles and genuine road-route rendering pass. **Live registration/login and database-backed journey acceptance remain BLOCKED.** The isolated launcher passed its configuration check for `evliter_dev`, but the actual connection attempts failed with `MongooseServerSelectionError` at `mongoose.connect`, after approximately 33.56 and 30.99 seconds, with `readyState=0`. No successful database connection was observed. The precise network/server-selection cause has not been established by this implementation session.

No database queries, test-account creation, session creation, migrations or production-database fallback were performed. The existing process on port 3000 was not used as a substitute. The approved station-to-session handoff opens the existing dialog; it does not prove a session was persisted or revalidated by the server.

## Implemented

### Gate 3

- Central Palette B tokens, licensed local Inter Variable, control sizing, focus styles, compact desktop/tablet rail and three-item mobile navigation with safe-area support.
- Real authentication API integration retained for sign in, registration, supported recovery request, refresh, account update, password change and logout. No simulated authentication or additional identity provider in application code.
- Server-backed session restoration distinguishes unauthenticated, loading and temporary request failure. User/profile errors offer retry rather than implying a missing vehicle.
- Mandatory vehicle gate now protects Home, station and navigation deep links. Existing confirmed profiles bypass setup. Registration follows the existing token contract into mandatory setup.
- Logout clears user-specific query/journey state. Refresh responses cannot resurrect an account after logout or replace a newer account's tokens.
- Exactly Home, Vehicle and Activity are primary destinations. Account is secondary. Consumer Advisor/chat/Admin entry points are removed; backend Advisor functionality and existing administrative authorization are preserved.
- Legacy overview/charging-station/my-vehicle/my-charging links redirect to current destinations. Vehicle, onboarding and Activity remain bridges to existing functionality until their later gates.
- Recovery does not claim an email was delivered: the existing backend has no connected email-delivery integration.

### Gate 4

- Map-first Home with a search row, staged connector/power/distance filters, known-connector compatibility filtering, real provider map and contextual station sheet.
- One selected-station state shared by map/list/journey. Existing company-station and search services remain the data sources. Demo/unverified status, rated output, listed tariff and unknown fields remain explicit.
- Records without valid coordinates remain in the list and count, but cannot create markers or live directions. Search geography is not treated as a GPS reading.
- Three-position mobile sheet supports handle gestures, button interaction and arrow/Home/End keys. Independent scrolling, recentering and map attribution remain reachable.
- Station selection exposes route preview and the existing app-session flow without another station selection. Existing server validation/session-integrity work remains Gate 7.

### Gate 5

- Actual Mapbox road routing, source attribution, distance/duration estimates, maneuvers, alternatives and a deliberate Start navigation action. Provider failure never silently becomes a demo route.
- Demo stations are blocked from live navigation. Development-only demo exploration requires an explicit separate action and retains Demo provenance.
- Focused navigation hides primary navigation, retains genuine geometry, follows current location and supports manual camera movement, recenter, pause/resume, minimize/end, off-route rerouting and location-loss recovery.
- A minimal user-scoped station restoration hint expires after 12 hours. It contains no GPS position, route geometry or VIN. Reload asks to resume, reloads station information and obtains a fresh route before a deliberate restart. This is browser-session restoration, not server-persisted navigation.
- Arrival is proximity guidance from browser location, not proof of a physical charger connection. Start session opens the existing app-record dialog with the selected station and current vehicle context; there is no automatic POST.

## Defects corrected during verification

- Removed mandatory-onboarding bypasses from station/navigation routes and distinguished failed profile lookup from confirmed absence.
- Preserved selected-station restoration until station loading completes, preventing premature loss of the journey on minimize/return.
- Canceled stale route results when station selection or search changes.
- Corrected distance filtering for station-name matches when a valid location is already available.
- Kept one map instance across ordinary selection/filter updates and resized the existing canvas as responsive layout changes.
- Fixed the route-load race by initializing the route source from the current plan. Switched focused guidance to Mapbox `streets-v12`, where genuine route geometry was actually verified as drawn. Discovery retains `light-v11`; provider attribution is preserved.
- Corrected the desktop vehicle composition and retained the approved tablet split authentication layout. Kept mobile map controls clear of the expanded sheet.
- The cluster test now waits for each zoom animation. Rapid queued clicks were an invalid test assumption; no application zoom behavior was changed for that assertion.

## Verification actually performed

Application APIs in browser fixtures are intercepted. These results do not establish live authentication, vehicle ownership, station-service availability or database persistence.

| Check | Actual result |
|---|---|
| Frontend standalone TypeScript (`npm.cmd exec tsc -- -b --pretty false`) | PASS during implementation; final production build also reran `tsc -b` successfully |
| Frontend `npm.cmd run lint` | PASS, zero errors; one pre-existing unused eslint-disable warning in untouched `public/mockServiceWorker.js` |
| Frontend `npm.cmd run build -- --configLoader runner` | PASS; 2,049 modules; existing large-chunk warnings remain (main approximately 823.5 kB, Mapbox approximately 1,971.5 kB before gzip) |
| Backend `npm.cmd run typecheck` | PASS; no backend feature source changed |
| Backend `npm.cmd run build` | PASS; no database connection performed by compilation |
| `git diff --check` in both repositories | PASS after removing this session's extra EOF blank lines; Git emitted LF/CRLF notices, with no remaining whitespace errors |
| Focused Session 1 browser suite | Final fixture run: 11 PASS, 1 opt-in live-map SKIP. Separate live-tile run: 10 PASS, including map clustering and navigation fixture on real tiles |
| Supplemental sheet/arrival captures | 2 PASS; all three arrival sizes plus collapsed/expanded mobile sheet captured |
| Four real Nigerian route-service cases | PASS, HTTP 200 for Nsukka–Enugu, Ikeja–Victoria Island, Wuse–Maitama and Enugu–Onitsha; actual geometry and maneuvers returned |
| Real road-route browser journey | PASS, HTTP 200; provider geometry 1,139 points; route layer had visible rendered features; desktop/tablet/mobile preview and guidance screenshots |
| Browser diagnostics | No uncaught page errors or failed local requests in the final fixture run. Console errors were the deliberate provider aborts and injected 401/503 responses. Live road check recorded no Mapbox 401/403 responses |
| Horizontal overflow | PASS for every screenshot taken by the focused fixture screenshot helper and the live guidance checks at 1536×1024, 768×1024 and 390×844 |
| Isolated configuration | `npm.cmd run dev:isolated -- --check` PASS, database configured as `evliter_dev` |
| Actual isolated MongoDB connection | BLOCKED: server selection failed, no verified connection, no records accessed |
| Real sign in/register/refresh/database persistence | NOT EXECUTED because isolated database readiness was not established |
| Physical GPS, on-road rerouting/arrival and real charger operation | NOT EXECUTED; browser location fixtures are not field tests |
| Google Maps live compatibility | NOT EXECUTED; existing provider-neutral surface retained, no fallback requests issued |

The default sandboxed Vite build initially encountered a filesystem/config-loading permission issue. The successful production command above uses Vite's existing `runner` config loader. No dependency was installed or upgraded. The full historical E2E suite was not represented as passing: this session ran the focused suite and the relevant live Mapbox checks. Earlier failing attempts remain as diagnostic history.

Playwright also emitted the environment-only NO_COLOR/FORCE_COLOR warning, and the development server noted stale baseline-browser-mapping data. Neither was corrected through an unsolicited dependency change.

## Evidence and visual comparison

Curated gallery: `C:\Users\Admin\Desktop\Work\EVLiter-QA-Evidence\session1-2026-12-16\index.html`.

The gallery includes native-resolution PNGs, a screenshot manifest, the preserved approved Gate 2B reference images and viewport controls for direct comparison. Reference screenshots include the historical reviewer toolbar; production intentionally omits it. Real map geography, actual route lengths and longer real maneuver instructions differ from prototype drawings. The native captures were inspected and used to correct layout, image scale, sheet positioning and route visibility. This does not constitute product-owner acceptance or a physical-device field test.

Evidence runs:

- `shared-shell-2026-12-16T22-39-15-606Z-7d378099`: final fixture suite and sanitized browser diagnostics.
- `shared-shell-2026-12-16T22-41-28-840Z-fca2f453`: supplemental responsive sheet/arrival captures.
- `shared-shell-2026-12-16T22-31-11-309Z-8c8a91e5`: passing real tile/cluster check; authentication/station APIs are browser fixtures.
- `shared-shell-2026-12-16T22-24-08-961Z-16df15bc`: genuine road-route preview/guidance, synthetic browser GPS and a geographic Enugu destination fixture. No charger is asserted at that location.
- `shared-shell-2026-12-16T21-46-39-920Z-57c1a9a2`: the four passing service-level road-route cases. Its then-obsolete browser test failed and was subsequently corrected; the entire historical run is not claimed as passing.

## Exact files changed in this session

Paths below are relative to `EVLiter`. Many were already modified or untracked before the session; their full Git diff must not be attributed solely to this work. `before.json` and `preservation.json` in the evidence directory identify the session baseline and changed-file hashes.

New files:

- `public/fonts/InterVariable.woff2`, `public/fonts/Inter-LICENSE.txt`: licensed local font copied from the preserved approved prototype assets.
- `src/styles/mobility.css`: production Palette B layouts and responsive states.
- `src/components/ContextSheet.tsx`: accessible contextual sheet.
- `src/components/ui/feedback.tsx`: status and actionable feedback components.
- `src/pages/dashboard/accountPage.tsx`: secondary account entry using existing services.
- `src/pages/dashboard/vehicleDestination.tsx`: existing profile-modal/recognition bridge, not the Gate 6 redesign.
- `tests/e2e/session1.spec.ts`: focused browser regression, screenshot and sanitized diagnostic coverage.
- `docs/SESSION_1_IMPLEMENTATION_REPORT.md`: this consolidated report.

Modified existing files:

| Area | Exact files | Purpose |
|---|---|---|
| Foundation | `src/index.css`, `index.html`, `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, `src/components/ui/form-field.tsx` | Central tokens, local font, control geometry, password visibility and accessible errors |
| Auth | `src/context/AuthContext.tsx`, `src/services/apiClient.ts`, `src/services/api/modules/auth.ts`, `src/services/hooks/auth.ts`, `src/pages/auth/signIn.tsx` | Entry/session restoration, refresh/logout isolation and production authentication presentation |
| Routes/shell | `src/layouts/DashboardLayout.tsx`, `src/router/protectedRoutes.tsx`, `src/router/routes.tsx`, `src/router/vehicleProfileGate.tsx`, `src/pages/dashboard/vehicleOnboardingPage.tsx` | Approved navigation, profile enforcement, legacy redirects and Home destination |
| Home/map | `src/pages/dashboard/chargingStationsPage.tsx`, `src/components/MapboxMapSurface.tsx` | Map-first composition, real layers, selection, filters, recovery and responsive lifecycle |
| Navigation | `src/context/NavigationSessionContext.tsx`, `src/context/navigationSessionState.ts`, `src/pages/dashboard/navigationPage.tsx`, `src/components/navigation/RoutePreviewPanel.tsx`, `src/services/navigation/routeService.ts` | Shared journey state, genuine routing, deliberate restoration and focused guidance |
| Handoff | `src/components/StartChargingDialog.tsx`, `src/pages/dashboard/myChargingPage.tsx` | Existing selected-station initiation path without reselection; existing server contract preserved |
| QA | `playwright.config.ts`, `tests/e2e/mapbox-directions-live.spec.ts` | Reuse available local port, genuine geographic fixtures and actual rendered-route assertions |
| Current documentation | `AGENTS.md`, `docs/ACCEPTANCE_CRITERIA.md`, `docs/DECISION_LOG.md`, `docs/DESIGN_SYSTEM.md`, `docs/IMPLEMENTATION_ROADMAP.md`, `docs/PRODUCT_SPECIFICATION.md`, `docs/SCREEN_SPECIFICATION.md`, `docs/USER_FLOWS.md`, `docs/map-provider-setup.md` | Reconcile approved scope, tokens, numbering, provider setup and verification status |

The only backend change is `EvLiter-Server/AGENTS.md`, documenting approved scope. Backend authentication, database, recognition, charging and Advisor implementation files remain byte-identical to the session baseline. Frontend package/lock files, environment configuration, the mock worker and Gate 2/2B artifacts were preserved. No baseline file was removed, and no reset, stash, clean, commit, push, deployment or repository migration was performed.

## Remaining limitations and exact next actions

1. Restore the isolated Atlas connection without changing database isolation. Confirm an actual `evliter_dev` connection before running the approved synthetic registration/login/refresh and session-persistence checks. `/health` alone is insufficient.
2. Perform a physical-device GPS/navigation check. Current route/GPS testing establishes provider integration and browser state handling, not road safety, location accuracy or charger availability.
3. Keep server-authoritative station revalidation, session idempotency/atomic active-session protection and the Vehicle/Activity redesign in their approved later gates. The existing dialog handoff does not satisfy Gate 7 server-integrity acceptance.
4. Real station operations, charger telemetry and provider billing availability are not inferred from a rendered map or successful Directions response. Bounded Mapbox requests used the existing configured service; no paid service was purchased or introduced.

An intermediate raw diagnostic read included a public Mapbox token in an attribution URL. This curated gallery/report excludes raw error contexts, traces, full request URLs and token values. No credential was written into source or configuration. Historical raw browser artifacts should not be treated as a credential-free sharing package.

Frontend preview remains available at `http://127.0.0.1:5174/`. The pre-existing unresponsive listeners on 5173 were preserved. The running preview does not itself resolve the blocked live authentication check.
