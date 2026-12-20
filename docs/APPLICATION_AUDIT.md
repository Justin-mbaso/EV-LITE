# EV-LITE application audit — Gate 0

Status: **Audit and proposals only; product owner approval pending.** 15 December 2026. No application source, database record, environment file, or production configuration was changed for this audit. The frontend and backend working trees already contained extensive tracked and untracked changes; they remain the source of truth.

## Evidence and limits

- Source inspected: `EVLiter/src` and `EvLiter-Server/src`, including routes, page/layout/component inventory, API clients, schemas, services, models, styles, and tests. This document uses paths relative to the appropriate repository.
- Rendered QA: existing Playwright suites against `http://127.0.0.1:5173` with **synthetic browser authentication, mocked API responses, and blocked external map/AI traffic**. The visual suite passed one test, saving 47 screenshots at 1536×1024, 768×1024, and 390×844; the station/navigation suites passed 5 tests. Six extra screenshots cover the public sign-up and password-recovery modes at the same widths, without submitting a form. Results and images: `C:\Users\Admin\Desktop\Work\EVLiter-QA-Evidence\shared-shell-2026-12-15T17-51-09-552Z-4ce51fb3` and `C:\Users\Admin\Desktop\Work\EVLiter-QA-Evidence\shared-shell-2026-12-15T17-57-49-652Z-ec731f4d`.
- No horizontal overflow, broken images, page exceptions, browser console errors, or failed local requests were reported by the visual suite. Station/navigation checks also reported no unexpected local failures. These results establish rendering and fixture-driven interactions, **not** live provider, database, authentication, telemetry, or production behavior.
- The backend was unavailable during this audit and was not started, so no database was selected or accessed. No live station availability, road routing, registration, recognition, or charging mutation was verified. The existing frontend on port 5173 was left intact; a temporary extra Vite process was stopped.
- Frontend source already has Playwright configuration and targeted specs under `tests/e2e`. Backend has unit/service and opt-in Mongo integration tests under `src/services`; they were inspected, not rerun in Gate 0. Existing `docs/map-provider-setup.md` and backend `docs/smart-advisor-conversations.md` are current implementation notes; backend `docs/CHARGING_SESSION_FLOW.md` contains future-looking examples and must not be treated as proof of implemented charger telemetry.

## 1. Application and route inventory

| Surface | Active route / source | Current behavior and status |
| --- | --- | --- |
| Entry/authentication | `/` redirects to `/auth/sign-in`; `src/pages/auth/signIn.tsx`, `src/router/routes.tsx` | Sign in, sign up, forgotten-password modes on one page. Form validation and token handling exist. Rendered sign-in and mode switching checked with fixtures; live authentication not checked. |
| Mandatory onboarding | `/dashboard/vehicle-onboarding`; `vehicleOnboardingPage.tsx`, `vehicleProfileGate.tsx` | VIN/manual recognition, catalogue candidates, review/confirmation and save flow. Rendered form checked; live recognition and save not checked. Gate allows station discovery/navigation without profile. |
| Home/dashboard | `/dashboard/overview`; `dashboardOverviewPage.tsx` | Primary vehicle, profile modal, shortcuts, recent sessions. Mock screenshot reviewed. Large card dominates mobile. |
| Legacy vehicle route | `/dashboard/my-vehicle` redirects to overview; `vehicleProfilePage.tsx` | Page file exists but is not the active route. Reusable `VehicleProfileDialog.tsx` is active. |
| Recognition/history | `/dashboard/ai-car-recognition`; `aiCarRecognitionPage.tsx` | VIN and make/model/year lookup, history and image rendering. Rendered form checked; provider calls not made. |
| Station discovery | `/dashboard/charging-stations`; `chargingStationsPage.tsx` | Search, filters, compatible/all tabs, station cards, selected details, route preview, map provider. Mocked interactions passed. Existing correction remains accepted; no Gate 0 changes proposed to its code. |
| Navigation | `/dashboard/navigation`; `navigationPage.tsx` | Route preview to guided view, GPS handling, separate explicitly labeled demo. Mocked demo interactions passed. Map network was blocked for QA; live road routing unverified. |
| Charging | `/dashboard/my-charging`; `myChargingPage.tsx` | App-managed creation, active record, end, history, stats and station details. Empty state rendered; mutations not exercised live. |
| Advisor | `/dashboard/smart-advisor`; `smartAdvisorPage.tsx`, `advisor/*` | Full conversation page plus floating assistant in consumer gate. Mock UI rendered; OpenAI not called. |
| Consumer admin placeholder | `/dashboard/admin`; `adminDashboardPage.tsx` | Appears in consumer navigation but displays unavailable/admin-data placeholders. It is distinct from protected admin routes. |
| Protected admin | `/admin`, `/admin/approve-onboard`; `src/pages/admin/*`, `AdminLayout.tsx` | ADMIN role routes retained; fixture screenshots only. |
| Errors | `/unauthorized`, `/500`, route wildcards | Rendered at all three widths. |

The consumer shell is `DashboardLayout.tsx` with a desktop sidebar, breadcrumb/header, and mobile drawer. `src/hooks/useNavigationItems.ts` exposes Dashboard, AI Car Recognition, Charging Stations, Smart Advisor, My Charging, and Admin Dashboard. There is no primary consumer Activity destination, bottom navigation, or dedicated account/settings route. The route gate redirects a failed primary-vehicle lookup to onboarding for most destinations (`vehicleProfileGate.tsx`); a lookup error is not evidence that the user lacks a vehicle.

Component inventory by responsibility: shell/navigation (`sidebar/*`, `layout/PageHeader`, `logo`, `DashboardLayout`, `AdminLayout`); vehicle (`vehicles/VehicleImage`, `vehicles/VehicleProfileDialog`, recognition/onboarding pages); maps/navigation (`Map`, `MapSurface`, `MapboxMapSurface`, `GoogleMapSurface`, `navigation/RoutePreviewPanel`, navigation context/services); charging/stations (`stations/StationCard`, `StationInfoModal`, `StartChargingDialog`, `sessions/SessionCard`, `SessionManager`); advisor (`advisor/*`, recommendations); generic controls (`ui/*`, form and upload controls, metrics). Some generic upload components exist but no active photo-recognition route was found. Generic UI primitives support forms, dialogs, popovers, tabs, status, and accessibility and should be reused where appropriate.

Backend API inventory: auth routes in `src/routes/auth/index.ts`; VIN/manual recognition and history in `src/routes/ai/carRecognition.ts`; station search and company listings in `src/routes/ai/chargingStations.ts`; advice/conversations in `src/routes/ai/carAdvisor.ts` and `advisorConversations.ts`; sessions/stats in `src/routes/charging/index.ts`; owned vehicle primary/create/edit in `src/routes/vehicles/index.ts`; catalogue lookup/detail in `src/routes/vehicleSpecifications.ts`. `src/index.ts` mounts these and serves generated vehicle images. Models include User, Vehicle, VehicleSpecification, CarRecognition, ChargingSession, and Advisor collections. `/health` returns static status; it does not prove MongoDB readiness.

## 2. Reference study — observed interface patterns

This is a pattern study, not permission to use Uber/Bolt marks or assets. Sources are public official materials and actual interface imagery in them:

| Observed | Evidence | EV-LITE relevance |
| --- | --- | --- |
| Uber rider journey starts with destination entry, then pickup confirmation, car selection/arrival tracking, trip details and rating. Map and a small number of contextual actions advance the trip. | [Uber, How it works](https://www.uber.com/us/en/ride/how-it-works/) (interface imagery and steps) | Proposed station discovery starts with search/map, then station sheet, route preview and active navigation in the same journey. Do not copy rider mechanics literally. |
| Uber's driver interface illustrates a map-led home with one prominent Go action and a small set of primary sections; it is a driver product, not the rider app. | [Uber, Driver app](https://www.uber.com/us/en/drive/driver-app/) | Principle: one clear action in a given state, not multiple equally weighted dashboard cards. |
| Bolt's order flow asks for destination, optional stops/category, then confirmation; pickup can be adjusted by moving a map pin. | [Bolt, How to order a ride](https://bolt.eu/en-gb/support/articles/115002296213/) | Search, selection, map and route should remain linked. |
| Bolt exposes ETA and trip sharing in the context of an active ride, rather than as a permanent information wall. | [Bolt, ETA and trip sharing](https://bolt.eu/en-at/support/articles/115003353433/) | Put navigation and charging status in a contextual sheet. |
| Bolt's published brand update shows a restrained green identity, Inter typography, adaptable grid and app visuals. | [Bolt, brand refresh](https://bolt.eu/en/campaigns/refresh/) | EV-LITE can simplify type, surfaces and action hierarchy while retaining its own brand. |

Proposed, **not observed as a current EV-LITE implementation**: mobile four-destination bottom navigation, a persistent station-to-session context, a compact amber uncertainty control, and a unified Explore flow. Exact tokens, interactions and prototypes require later-gate approval.

## 3. Screen-by-screen UX findings and information disposition

| Screen / current evidence | Disposition and reason | Preserve / future verification |
| --- | --- | --- |
| Auth `signIn.tsx`, `welcome-auth-*`, `welcome-signup-*`, `welcome-recovery-*` screenshots: one form with sign-in/sign-up/forgot modes, hero and lower feature trio; small “Welcome back” heading repeats the main title. | **SIMPLIFY** repeated heading and secondary marketing on mobile; **KEEP** form, mode switching, validation and recovery. | Preserve auth endpoints/guards; test sign-in/up/error/recovery in isolated environment later. |
| Onboarding `vehicleOnboardingPage.tsx`, mobile screenshot: four-step explanation and image take most first viewport; input follows below fold. | **SIMPLIFY** progress copy and move the immediate vehicle input/action earlier; **KEEP** explicit review, candidate uncertainty and confirmation. | Preserve VIN/manual and idempotent save; test with real provider only when safe. |
| Home `dashboardOverviewPage.tsx`, dashboard screenshots: primary car card + 3 shortcuts + recent charging; vehicle profile and saved-specification actions overlap in purpose; mobile image partly obscured in captured mock. | **CONSOLIDATE** profile actions; **SIMPLIFY** visual density; **KEEP** primary vehicle, find-station action and recent/active session. | Preserve representative-image label, source/unknown distinctions; screenshot regression at 3 sizes. |
| Recognition `aiCarRecognitionPage.tsx`, screenshot: full separate route with VIN/manual tabs, history, large empty result area. | **CONSOLIDATE** into proposed Vehicle destination after approval; **KEEP** recognition/history and review. Camera/photo is not active and is a scope conflict, not a Gate 0 implementation. | Verify exact API behavior later. |
| Explore `chargingStationsPage.tsx`, screenshots: accepted list/map split, search, filters, tabs, selected detail and route preview; multiple up-front warnings before search, and map can fall below station list on mobile. | **SIMPLIFY** repeated explanation into one contextual station-level uncertainty disclosure; **PRESERVE FOR SAFETY** that listings are demonstrations, not verified operational locations. **KEEP** search/filter/list/map/selection. | Do not reopen accepted page in Gate 0; later integration tests determine whether a change is needed. |
| Navigation `navigationPage.tsx`, active mobile screenshot: demo guidance repeated in top banner and bottom sheet; developer-facing GPS commentary and route caveats consume space. | **CONSOLIDATE** guidance and **DISCLOSE ON DEMAND** technical detail; **PRESERVE FOR SAFETY** demo label, route source, loss of GPS, and inability to guarantee physical station arrival. | Keep real road routing path, off-route handling and Mapbox controls; live provider testing needed. |
| Charging `myChargingPage.tsx`, mobile screenshot: four tall lifetime metric cards fill first viewport, history lower down; unavailable energy/cost shown honestly. | **SIMPLIFY** metric presentation and prioritize active record/primary action. **PRESERVE FOR SAFETY** app-managed wording and unknown-versus-zero. | Preserve session creation/end/history/stats and ownership; isolated DB mutation tests later. |
| Advisor `smartAdvisorPage.tsx` and floating component, screenshot: full page plus floating entry, double persistent explanation blocks, suggestion cards. | **CONSOLIDATE/REMOVE FROM PRIMARY NAV** only after approval; preserve backend and reachable alternative if product owner approves. | Keep quotas, context boundaries and conversation history. |
| Vehicle modal `VehicleProfileDialog.tsx`, screenshot: representative image and unspecified capacity correctly labeled; multiple nested borders and explanations push configuration below fold. | **SIMPLIFY** essential identity/status first and **DISCLOSE ON DEMAND** detailed specifications/provenance. | Preserve profile ownership, variant selection and source attribution. |
| Consumer admin `adminDashboardPage.tsx`, screenshot: Admin Dashboard item leads to “unavailable” metrics; actual role-protected admin area is separate. | **REMOVE** consumer admin nav link, pending approval; **KEEP** true admin routes and authorization. | Role tests later. |
| Errors and empty states: render coherently in fixture QA, but numerous permanent panels explain unavailable integrations. | **KEEP** actionable error/retry, **SIMPLIFY** passive explanatory text, **PRESERVE FOR SAFETY** material uncertainty. | Exercise network/provider failures and screen readers later. |

Information classification applies to each repetition of the same fact; do not replace paragraphs with a field of badges. Essential next action, station name, route status, elapsed time and owned vehicle identity are KEEP. Long developer-facing setup/configuration messages are SIMPLIFY or REMOVE from consumer screens. Detailed specification provenance is DISCLOSE ON DEMAND, except the brief indication that a result is unverified. Duplicate route labels, two profile actions and two advisor entries are CONSOLIDATE. Demonstration station location, demo navigation, unknown measurements, and lack of physical charger control are PRESERVE FOR SAFETY. An amber uncertainty indicator is a **proposal** for a later design gate; it must have a text label, keyboard/touch affordance and one record-level explanation.

### Visible-copy and state examples

| Existing UI text/state | Classification | Reason and proposed handling |
| --- | --- | --- |
| “Welcome back” plus “Welcome Back”; “Join EVLite” plus “Get Started Now” (`signIn.tsx`) | CONSOLIDATE | One heading identifies the mode. Preserve validation and action labels. |
| “Find stations / Plan a charge / Track sessions” trio below every auth mode (`signIn.tsx`) | DISCLOSE ON DEMAND or REMOVE on small screens | Adds length before/after a simple form without helping submission. |
| “Your EV, at a glance” plus “Your vehicle and recent charging activity” (`dashboardOverviewPage.tsx:106-108`) | SIMPLIFY | State the immediate purpose once; maintain the vehicle summary. |
| “View vehicle profile” and “View saved specifications” (`dashboardOverviewPage.tsx:111,211`) | CONSOLIDATE | Both enter the same vehicle-information task. |
| “Primary vehicle” and “Reviewed by you” (`dashboardOverviewPage.tsx:121-124`) | KEEP / SIMPLIFY | Primary status matters; user review must remain distinct from manufacturer verification, but repeated badges are avoidable. |
| “Current station listings are demonstration data…” (`chargingStationsPage.tsx:580`), repeated per selected listing (`:494`) | PRESERVE FOR SAFETY / CONSOLIDATE | The uncertainty is material. Show one concise contextual indication; avoid repeated long paragraphs. |
| “Vehicle compatibility could not be checked” (`chargingStationsPage.tsx:585`) | KEEP in error state | A failed lookup is distinct from no vehicle. All Stations must remain usable. |
| “Location unavailable. Distances are hidden.” (`chargingStationsPage.tsx:615`) | KEEP when relevant, then DISCLOSE ON DEMAND | Permission/data loss affects distance and routes; one actionable message is enough. |
| “Demo navigation” plus demo explanations in two panels (`navigationPage.tsx:287,392`) | PRESERVE FOR SAFETY / CONSOLIDATE | Keep Demo visible, one guidance location and short route-source explanation. |
| “App-managed records are separate from live charger telemetry” (`dashboardOverviewPage.tsx:252`) and similar text in My Charging (`myChargingPage.tsx:438-442`) | PRESERVE FOR SAFETY / SIMPLIFY | Never imply physical start/stop; a concise explanation can be attached to the session action/status. |
| “A daily message allowance applies…” (`advisorConversationExperience.tsx:369`) | DISCLOSE ON DEMAND | Keep quota/error information when relevant; avoid persistent legalistic copy around the composer. |
| Unavailable statistics and Admin management placeholder (`adminDashboardPage.tsx`) | REMOVE from consumer navigation, KEEP actual admin access | A consumer-facing dead-end is distracting; role-protected admin functions remain separate. |

Loading/retry/error behavior exists across auth, profile lookup, station search/map, advisor, and session queries. The fixture QA exercised selected empty and fallback states only; provider failures, denied geolocation, real auth rejection, active charging, and account recovery submission still require isolated live tests. Route-level error pages rendered at all three widths.

## 4. Preserved functionality and actual data provenance

| Capability / source | Current evidence | Must preserve; uncertainty |
| --- | --- | --- |
| Authentication / `authService.ts`, auth routes, `protectedRoutes.tsx` | Existing login/register/refresh/me, route guards and ownership plumbing. | Preserve tokens, redirects and ADMIN/USER boundaries. Mocked UI does not verify live auth. |
| Vehicle recognition/profile/catalogue | VIN/manual endpoints, history, idempotent vehicle create, owned primary profile, variant candidates and shared resolved vehicle hooks. | Preserve unknown values and user confirmation; do not silently assign exact trim. No photo recognition is implemented. |
| Station listings / `chargingStationService.ts` | Ten hard-coded **demonstration** company listings; filtering/distance calculations use supplied coordinates. No live operational feed is proven. | Do not represent as verified operating chargers or fabricate availability. Preserve search and filtering. |
| Map/routing / map components and navigation services | Mapbox primary, Google provider option, explicit demo routing and opt-in live road Directions mode. Current QA blocked external map traffic. | Preserve provider compatibility, route-source distinction and GPS error handling. Live road routing unverified here. |
| Session records / `ChargingSession.ts`, `chargingSessionService.ts` | User-scoped app-managed start/end/history. Elapsed duration computed from timestamps; energy/power/cost nullable and provenance-gated. Start battery is user-provided. Stop marks record ended, not charger control. | Preserve null vs genuine zero and record ownership. Do not label station rated power or listed price as live session measurement. |
| Advisor / conversations, trusted context and tools | Backend conversation and usage limits; tool estimates are separate from measured session data. | Preserve service and data even if primary navigation changes. No paid AI call in this audit. |
| Admin | Separate ADMIN protected routes plus consumer placeholder. | Preserve access controls and admin functionality; remove only consumer exposure after approval. |

Known cross-screen gap: selecting “Create app session record” from station details navigates to My Charging without carrying the selected station (`chargingStationsPage.tsx`); the dialog requires selecting a station again. `NavigationSessionContext.tsx` holds route state only in React memory, so browser refresh loses it. Neither issue warrants an unapproved Gate 0 code change. Backend `GET /health` returns static status and should not stand in for database verification.

## 5. Proposed information architecture and charging journey

**Proposed primary destinations** (requires Gate 1 approval): Home, Explore, Vehicle, Activity; profile/settings in an account menu; admin in protected admin space; Advisor backend retained but consumer placement decided by owner. Assess an alternative of combining Home/Explore at Gate 1, not by unilateral implementation.

**Proposed continuous journey**: Home “Find a charger” → Explore map/search → station selection sheet (source/compatibility/price/power only when known) → road-route preview → live navigation with map and one next action → arrival with optional “Create session record” → active app-managed record → end record → Activity and Home reflect persisted result. At-station users can begin a record directly. Reuse selected station and primary vehicle instead of reselecting. A refresh, cancelled route, denied permission, failed provider call or interrupted record must restore the correct safe state or show a recovery action. Do not claim that a record starts or stops a physical charger. Preserve a distinct, visibly labeled Demo path and never silently replace road directions with a straight line.

## 6. Proposed design direction, dependencies and risks

Design direction only: mobile map-led surfaces and contextual sheets, a compact account entry, four clear destinations, restrained green accent, existing EV-LITE mark, Inter with system fallback, neutral surfaces, high-contrast actions, fewer nested cards and no ornamental metrics. Desktop can use a rail and two-pane map/list. **No exact token values are approved**; Gate 2 must propose colors, type scale, spacing, radius, focus/reduced-motion behaviors and high-fidelity mobile/desktop prototypes before production styling changes.

Technical dependencies/risks: (1) live station data is demonstration only and cannot support operational trust; (2) Mapbox Directions mode and access/limits require verification before promising live navigation; (3) selected station/session context is lost across screen boundaries or refresh; (4) unknown metrics cannot become totals merely because the dashboard wants them; (5) onboarding gate error handling may misroute users when profile lookup fails; (6) current consumer admin placeholder conflicts with protected admin IA; (7) photo input requested in the directive conflicts with “do not add capabilities” and existing VIN/manual implementation; (8) old session-flow documentation has aspirational snippets that need reconciliation. All are evidence-backed scope/dependency items, not claims of current live failure.

## 7. Proposed gates and measurable acceptance

| Gate | Proposed output and proof; product-owner approval required before next |
| --- | --- |
| 0 Audit | This inventory, source/visual evidence, limitations, preservation matrix and decisions. No app source edits. |
| 1 Architecture/flows | Approved route/state chart, Home/Explore decision, journey persistence contract, precise error/unavailable flows; click-through workflow proof. |
| 2 Design/prototypes | Approved exact tokens and high-fidelity mobile/desktop prototypes for shell, Home, station sheet, route preview/active/arrival, recognition, active/completed charging, Activity. Accessibility and visual review. |
| 3 Shell/navigation | Existing routes/guards remain functional; mobile bottom nav and desktop rail reflect approved IA; no horizontal overflow at 390/768/1536; keyboard/focus/logout checks. |
| 4 Home | Active journey/session, vehicle and find-station are state-correct; unknown energy/cost unavailable; empty state useful. |
| 5 Explore | Search/filter/map/selection preserve existing API contracts; selected station carries into route and session; demonstration uncertainty shown once contextually. |
| 6 Navigation/arrival | Live route only from road-based provider; demo visibly distinct; GPS denial/loss/reroute/arrival recover; no false physical-arrival claim. |
| 7 Vehicle | Existing VIN/manual, review, variants, primary persistence and history pass; photo behavior resolved as an owner decision first. |
| 8 Charging | One active app record per user; station preselected; start/end do not imply physical control; measured vs unknown vs zero correct. |
| 9 Activity | History and valid totals agree with persisted sessions; unavailable measurements remain unavailable; empty/error/time filters tested. |
| 10 Integrated QA | Desktop/tablet/mobile screenshots, keyboard/screen-reader checks, route/permission/provider failure tests, isolated DB integration, lint/build/test; product-owner visual acceptance. |
| 11 Migration | Separate authorization for GitHub monorepo migration, repository safety and deployment plan. |

Every gate should report source changed, preservation regression results, screenshots, unmet external dependencies and any material deviation. Fixture passes alone do not establish live integration.

## 8. Decisions needed before implementation

1. Confirm the four-destination IA versus a combined Home/Explore alternative, and the desired treatment of existing deep links.
2. Resolve the photo/camera recognition conflict: existing VIN/manual only, versus a new photo capability explicitly named in the journey. A new capability needs its own scope and provider/privacy acceptance.
3. Decide whether station exploration remains possible before vehicle onboarding completes; the current gate explicitly permits it.
4. Confirm where Smart Advisor lives after leaving primary navigation, or whether consumer access is deferred while backend remains.
5. Confirm the handling of demonstration station destinations in a live journey, given unverified physical locations.
6. Confirm whether dashboard energy/cost totals should stay unavailable until trusted telemetry exists, and whether separately labeled estimates belong anywhere in Activity.
7. Confirm consumer admin removal from navigation while retaining protected admin routes.

## 9. Persistent documentation plan

This audit is the only document created in Gate 0. After approval, add/reconcile root `AGENTS.md` in **both repositories** as a short pointer to the product source of truth and preservation rules; `docs/PRODUCT_SPECIFICATION.md` for approved behavior and exclusions; `DESIGN_SYSTEM.md` for approved exact tokens/prototypes; `USER_FLOWS.md` for approved state journeys; `ACCEPTANCE_CRITERIA.md` for gate tests; `DECISION_LOG.md` for dated owner decisions (proposals explicitly marked pending); and `IMPLEMENTATION_ROADMAP.md` for gate status. Reconcile existing map/advisor/session docs rather than overwriting them. Neither repository currently has an `AGENTS.md`; do not mark this audit's proposals as approved requirements.
