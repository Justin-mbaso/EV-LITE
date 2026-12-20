# EV-LITE consumer product specification — Gate 1

**Status:** Gate 1 accepted by the product owner on 16 December 2026, including P01 (no demo station in live navigation) and P02 (server station revalidation before session creation). The specification below is the accepted implementation baseline, not a claim that the running application already implements it. This document is the authoritative product planning source for both repositories; [APPLICATION_AUDIT.md](APPLICATION_AUDIT.md) remains a dated Gate 0 snapshot.

Current implementation authority: Gate 2B Palette B/compact rail is approved and Session 1 implements Gates 3–5 under [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md). Statements below about source capability describe the Gate 1 baseline. The routing-mode discrepancy noted there was resolved in Session 1; live road geometry was verified, while isolated database acceptance remains blocked. See [SESSION_1_IMPLEMENTATION_REPORT.md](SESSION_1_IMPLEMENTATION_REPORT.md) for current evidence. P02 server enforcement remains Gate 7 work.

## 1. Scope and structure

EV-LITE helps an authenticated user find a station, navigate to it, identify a vehicle, keep an app-managed charging session record, and view charging history. Ordinary users have exactly **Home, Vehicle, Activity** as primary destinations. Account is a secondary entry. Admin routes are separate. Smart Advisor has no consumer entry; its backend and data remain intact. No photo recognition, payment, charger control, telemetry integration, or new station provider is implied.

The main app requires an owned, confirmed primary vehicle. The current `GET /api/vehicles/primary` response distinguishes a real `null` from an error. A failed lookup presents retry and never asserts that a vehicle is absent. Successful authentication/vehicle creation goes to map-first Home. Existing valid profiles bypass onboarding. Account actions use existing auth endpoints where available; no new account capability is promised.

### Canonical route tree and deep-link migration

The three canonical consumer destinations are `/dashboard/home`, `/dashboard/vehicle`, and `/dashboard/activity` under the existing USER guard and vehicle gate. `/dashboard/account` is secondary. `/dashboard/vehicle-onboarding` remains a guarded setup route. `/dashboard/navigation` remains an **internal journey route**, with the same Home map/navigation shell and no primary nav item. A direct visit without a restorable journey returns to Home with a concise recovery message. The ADMIN guard and `/admin` subtree are unchanged.

| Existing path | Gate 1 disposition | Result / deep-link rule |
| --- | --- | --- |
| `/` | Retain entry redirect | Authenticated, confirmed USER → Home; unauthenticated → sign-in; ADMIN → existing admin entry. |
| `/auth/sign-in` | Retain | Existing sign-in, sign-up, recovery modes. Auth success checks primary vehicle. |
| `/unauthorized`, `/500`, public wildcard | Retain | Preserve error and unknown-route handling. |
| `/admin`, `/admin/approve-onboard`, admin wildcard | Retain | ADMIN only; no consumer nav exposure. |
| `/dashboard/vehicle-onboarding` | Retain | USER only; a confirmed primary redirects Home. |
| `/dashboard`, `/dashboard/overview` | Redirect | Home. Existing dashboard links do not become a second destination. |
| `/dashboard/charging-stations` | Redirect | Home with station discovery active; sanitize/discard unsupported query parameters. |
| `/dashboard/navigation` | Retain internally | Restore a user-scoped station reference, reauthorize location and recalculate live route; otherwise Home with recovery. |
| `/dashboard/my-vehicle` | Redirect | Vehicle; profile content remains available there. |
| `/dashboard/ai-car-recognition` | Redirect | Vehicle with recognition section open; no duplicated recognition screen. |
| `/dashboard/my-charging` | Redirect | Activity; show active record first when present. |
| `/dashboard/smart-advisor` | Remove consumer presentation | Redirect to Home. No Advisor component is mounted by the consumer gate. Backend remains. |
| `/dashboard/admin` | Remove consumer presentation | Ordinary USER → unauthorized; ADMIN uses `/admin`. |
| dashboard wildcard | Retain | Not-found state under the protected shell. |
| `/dashboard/home`, `/dashboard/vehicle`, `/dashboard/activity`, `/dashboard/account` | New canonical routes | Home/Vehicle/Activity only in primary nav; Account from secondary avatar/menu. |

Redirects preserve login intent where safe; a protected old link still passes auth and vehicle checks. Do not carry raw coordinates, provider response bodies, credentials, or unvalidated station objects through URLs.

## 2. First-time vehicle setup

Flow: authenticate → read primary vehicle → if `null`, identify → review/correct → explicitly confirm → save → Home. Required identity is **make, model and integer year**, matching `EvLiter-Server/src/schemas/vehicles.ts`. VIN, exact trim, catalogue variant, connector types, capacity and charging power are optional. An empty connector set means **unknown**, not incompatible. VIN may prefill identity; make/model/year lookup may return recognition details; both require owner review. If provider lookup fails, the user may review their manually entered make/model/year as user-provided data without invented specifications. Catalogue candidates remain optional; ambiguous candidates are never selected silently. A selected candidate is owner-confirmed identity, while its published data retains source/provenance.

Save uses existing `POST /api/vehicles` with `confirmed: true` and one `Idempotency-Key` per logical payload. Keep exact payload and key in memory for same-tab retry. On refresh, check primary first. If an ambiguous write has not resolved to a primary profile, do not silently create a new operation; the existing backend stores creation status but lacks a user-scoped status read endpoint. Gate 6 should add authenticated `GET /api/vehicles/creation-state`, returning `{ vehicle: VehicleProfile | null, creationState: "none" | "in-progress" | "unresolved" | "completed" }` for the authenticated user's primary/creation records only. A confirmed primary yields `completed`; no primary plus a pending/unresolved reservation blocks a new create and offers Retry check; `none` permits a fresh reviewed attempt. An inconsistent completed record without an owned primary is reported `unresolved`. Database/read errors are not `none`. Do not return VIN, payload, key or another user's record. This narrow recovery read is needed before claiming fully reliable interrupted-save recovery. Do not persist VIN or pending vehicle payload in browser storage. Identity/profile edits use existing owned `PATCH /api/vehicles/:vehicleId`; exact variant remains optional.

## 3. Home, station discovery and contextual charging journey

Home opens with a map as the dominant interactive surface, a station search, current-location/recenter control, markers, primary navigation, and a compact current-vehicle entry. If a journey or session is active, its return action takes precedence. No analytics cards, AI prompts, promotional grid, repeated specifications or permanent technical commentary belong on Home. On mobile, selection, route preview and active status use contextual sheets/overlays; desktop adapts the same flow to map and adjacent panel. Gate 2 defines appearance.

Search/filter inputs and returned station IDs are the authority for **one synchronized result set**. Derive list, count, map markers/clusters and compatible view from that set. Selected station must either be in the active result set or be explicitly retained in a selected detail state with its source; when filters remove it, clear selection or show it as outside results. A station without valid coordinates remains in the list but has no map marker or live directions action. Unknown vehicle connectors make compatibility unavailable, never compatible. Distance appears only with valid user position and station coordinates. Never claim live port availability from a listed connector. The ten current backend stations are demonstration data and need one concise, visible `Demo` record label plus contextual explanation.

Selected station sheet shows name, location, determinable compatibility, known rated power/tariff, source status, and one primary action. “Get directions” is primary when a safe live route can be requested. “Create session record” is available without navigation when the user is already at the location; this does not activate a physical charger. Further amenities/connectors/details are disclosed on demand. If routing is unavailable, keep station information and direct session initiation available where its station data can be validated.

The journey stages and recovery rules are formalized in [USER_FLOWS.md](USER_FLOWS.md). Route preview requires an actual road route for live guidance. Demo stations cannot enter live navigation (approved P01). Demo navigation is a separate, visible mode; no straight-line fallback masquerades as driving. Arrival is a navigation/geofence hint, **not** proof of station operation or physical charger connection. Session creation always requires an intentional user action and successful server station revalidation (approved P02); pending or failed revalidation blocks creation. On arrival, the selected station and vehicle are already populated. The current charging API creates an app-managed record and uses authenticated user ownership; it does not start a charger. The approved safeguards describe later implementation requirements, not an assertion that current APIs already enforce them.

## 4. Shared journey state and persistence

Use one user-scoped journey controller (extending the existing `NavigationSessionContext`), not independent page state. Keep the **server** as the source for owned vehicle and active/completed charging sessions; use a minimal **sessionStorage** draft for a selected station and recovery hint across refresh; hold GPS positions, Mapbox geometry and navigation progress in memory only. A user switch/logout clears the draft. Do not persist coordinates, geocoding response bodies, route geometry, maneuver lists, GPS trace or tokens. On refresh, verify auth and primary, fetch active session first, re-fetch station by ID from the existing station source, re-check availability of routing/location, and recalculate a route only after the user's navigation action. Never auto-resume turn-by-turn guidance from stale client state.

| State | Authority / owner | Persistence, restoration and invalidation | Validation / API |
| --- | --- | --- | --- |
| Authenticated user ID | Auth context/server token | Existing auth persistence; clear draft on logout/user change | Existing auth middleware and `/api/auth/me` |
| Primary/selected vehicle ID | Owned `Vehicle` returned by server | React Query; re-read at entry/refresh, never trust stored ID alone | `GET /api/vehicles/primary`, confirm owner/status; `PATCH` for edits |
| Selected station ID and source | Search result or explicit station selection | User-scoped sessionStorage identifier only, up to 12 hours; refetch and validate after refresh; clear on change/cancel/logout/expiry | Existing station search/company endpoint; valid ID and listing status |
| Journey stage | Client controller | Minimal stage hint (`selected`/`preview`/`navigating`/`arrived`) in sessionStorage for 12 hours; restoration never claims active navigation or arrival | Reconcile with active session; ignore impossible combinations |
| Route source/geometry/maneuvers | Live provider or explicit demo generator | Memory only; discard on refresh, station change, permission loss or expiry; recalculate from fresh position for live resume | Mapbox/Google Routes; `source=demo` must remain labeled |
| Current position and GPS quality | Browser geolocation | Memory only; re-request permission after refresh, no historical trace | Browser permission/accuracy checks |
| Navigation/arrival status and timestamps | Client GPS/route engine | Memory only; reset to unknown on refresh. Arrival does not prove physical charging. | Road endpoint/geofence checks; no server write |
| Active session ID, start/end/status, station snapshot | Owned `ChargingSession` on server | Durable; always fetch `/api/charging/sessions/active` before offering create; refresh/return restores active record | Authenticated `/api/charging/*`; user-scoped queries |
| Session completion and stats | Server session and aggregate | Durable; invalidate/refetch session, history, stats and dashboard queries after mutation | Existing `/api/charging/sessions`, `/stats`, `/dashboard` |
| Information provenance | Source API/model field | Server for profile/listing/session; provider response only in memory unless existing catalogue cache permits | Never upgrade `Demo`/`Unverified`/`Estimated` to verified by copying UI state |

The 12-hour draft TTL is a proposed recovery limit, not a guarantee for route or provider data. It applies to IDs and stage hints only. Server session state always wins over a conflicting draft. If station refetch fails, show retry and allow safe return Home; do not use a stale snapshot as verified facts. When a session becomes active, clear the navigation draft or mark it subordinate to the server session. Existing query caches are invalidated on completion. Use a single start intent and disable repeat submission in the UI; the backend needs a user-scoped idempotency key and an active-session uniqueness guard to close concurrent/ambiguous-write races. See technical changes below.

## 5. Vehicle, session and Activity data semantics

Vehicle shows owner-confirmed identity, representative/source-labeled image where available, primary status and relevant charging specifications. VIN/manual recognition, history, variant candidates, correction and confirmation remain accessible within this destination. The existing `useResolvedPrimaryVehicle` combines profile, catalogue and recognition data; generic capacity is never silently mapped to gross or usable. Deep technical values and provenance can open on demand. A failed recognition does not save a vehicle.

Session initiation prepopulates selected station, connector only when known/valid, and primary vehicle context. Ask only for fields the existing API requires, including user-entered starting battery percentage; mark that value user-reported. The server derives any optional vehicle association from the authenticated user's owned primary profile, rather than trusting a client vehicle ID. An active record shows station, record status, elapsed time and End record. Energy, power and cost show `Unavailable` unless a trustworthy measured source exists; listed station tariff/power remain station attributes, never live session metrics. End record marks the app record complete; it does not claim physical charging stopped. Failed start/end rechecks server active status before offering retry or declaring failure.

Activity leads with an active record if present, then history and a small usage summary. With no sessions, genuine counts and sums can be zero. If any included record lacks verified metric provenance, aggregate energy/cost is `Unavailable`, not zero or a partial total. The current backend `getUserStats` already returns nullable totals and monthly values, but counts completed **and cancelled** records in `totalSessions`; an “Ended sessions” label requires a separate accurate count or a contract change. Until then label the existing figure “Session records” and show cancelled status in history. No charts until sufficient valid data exists. Time filters must use a matching stats period; do not label lifetime totals as monthly.

## 6. Information and status language

Use visible text labels with record-level scope: **Unverified** = factual listing/specification not independently confirmed; **Estimated** = a calculation with stated inputs and assumptions; **Demo** = intentionally illustrative station/route; **Unavailable** = absent or cannot currently be determined. “Verified” is reserved for evidence-backed source fields and never inferred from owner confirmation. A user-reviewed vehicle identity is “Reviewed by you.” A zero value is rendered as `0` only when the trusted source actually supplies zero. Source/assumption detail opens on demand; errors and permissions remain directly actionable. Color may support, but never replace, the text.

| Existing wording / source | Gate 1 copy direction | Visibility |
| --- | --- | --- |
| “Your EV, at a glance” + vehicle/activity subtitle (`dashboardOverviewPage.tsx`) | Home has no welcome/overview heading over the map; Activity uses “Activity.” | Remove from Home |
| “View vehicle profile” + “View saved specifications” | One “Vehicle details” action in Vehicle/account context | Consolidate |
| “Current station listings are demonstration data…” repeated per page/record | “Demo station” at selected record; short “Location and operation unverified” detail | Visible label + on-demand detail |
| “Vehicle compatibility could not be checked” | “Compatibility unavailable. Retry vehicle details.” | Only on lookup error |
| “Location unavailable. Distances are hidden.” | “Use location to see distance” with Retry/permission action | Only when distance/route needed |
| Double “Demo navigation” guidance panels | One “Demo route” label beside the single next instruction | Always in Demo; detail on demand |
| “App-managed records are separate from live charger telemetry” repeated in cards | “Create session record” / “End record”; one short explanation at first action | Safety-critical context |
| Four large lifetime metric cards with unknown values | Small Activity summary; unknown metric shows “Unavailable” | Conditionally visible |
| Smart Advisor page/floating invitation | No consumer replacement | Remove consumer presentation |
| Consumer Admin Dashboard unavailable cards | Use ADMIN-protected `/admin` only | Remove consumer presentation |

At every stage the essential task, primary action and critical uncertainty remain visible. Long setup instructions, API configuration hints, duplicate source notes, and decorative statistics leave the ordinary interface. Do not replace them with many badges or tooltips.

## 7. Technical preservation and required changes

| Existing capability | Frontend/backend source | Gate 1 treatment | Contract impact |
| --- | --- | --- | --- |
| Auth, refresh, ownership | `AuthContext`, `protectedRoutes`, auth routes/service | Retain and reuse; remove Advisor mount from consumer gate only | None |
| Mandatory onboarding / profile | `vehicleProfileGate`, onboarding, vehicles routes/service/model | Adapt redirect target and lookup-error handling; preserve owned, confirmed profile and idempotent create | New authenticated `GET /api/vehicles/creation-state` for ambiguous reload |
| VIN/manual recognition/history | Recognition page/hooks and `/api/ai/car-recognition/*` | Consolidate into Vehicle, preserve response/history/image behavior | None |
| Catalogue/variant/resolved vehicle | `useResolvedPrimaryVehicle`, catalogue routes, Vehicle model | Retain sources, user selection, null semantics | None |
| Station search/filter/markers | ChargingStations page, API module, station routes/service, Mapbox/Google surfaces | Consolidate into Home, keep sync/clusters/camera controls | None for discovery; authoritative station lookup needed for safe session snapshot |
| Mapbox and Google routing, GPS/demo | routeService, navigation page/context, map components | Adapt to Home journey controller; live road route only, separate Demo | No provider rewrite; reconcile routing-mode doc/code |
| Session create/update/end/ownership | charging API/hooks, service/model/routes | Share selected station, render app record honestly, recover ambiguous results | Add optional server-derived vehicle association and start idempotency header/readback; partial unique active index after data/index review |
| History/stats | charging `/sessions`, `/stats`, `/dashboard`; My Charging | Consolidate into Activity; retain nullable metrics | Optional explicit completed/cancelled counts for exact labeling |
| Advisor | consumer page/components, backend conversation/routes/models | Remove page/nav/floating/unsolicited AI from consumer; retain backend/data/tests | Backend unchanged |
| Admin | `/admin` ADMIN guard; `/dashboard/admin` USER placeholder | Remove consumer item/placeholder; retain admin routes | None |
| Isolated development | existing `dev:isolated` launcher | Retain for later integration tests; verify actual `evliter_dev` before writes | None |

The session start API currently accepts a client-supplied station object and validates only matching ID/connector. For trusted journey snapshots, a later gate should resolve the selected ID against server-owned station data where available, keep the existing request shape for compatibility during transition, and reject mismatches. This is a data-integrity dependency, not a new station provider. The current active-session check is a read-before-save without a unique active index, so concurrent starts can race. Add a user-scoped start key to the session model and a partial unique active index only after checking existing data/index provisioning in the isolated environment; no transaction claim or automatic production migration is made in Gate 1. Same-key retries must return the persisted session identity, same key/different payload must conflict, and ambiguous responses must be resolved by authenticated active-session read before another logical create. End retries similarly read current owned session state and do not report physical completion.

**Proposed backward-compatible mutation contract:** keep `POST /api/charging/sessions/start` and `{success,data}`. Add a validated 16–128-character URL-safe `Idempotency-Key` header for new clients; continue handling old clients during a deliberate compatibility window. Return `201` for a new record, `200` for an equivalent replay, `409` for key reuse with different normalized payload or a different active session, and a retryable error with no success claim when database outcome cannot be resolved. The key is unique per authenticated user and stored on the session document with a payload hash; it is not logged. The client reuses the same key/payload after timeout. The server derives any optional `vehicleId` from the authenticated owned primary vehicle. A partial unique active index is a separate concurrency guard, provisioned only after existing active records are checked. Exact rollout and status mapping are Gate 7 engineering acceptance items, not current API behavior.

### Complete capability disposition

| Existing foundation | Gate 1 consumer treatment | Engineering boundary |
| --- | --- | --- |
| Authentication, refresh and role authorization | Retain | Existing middleware and client token flow; no auth rewrite |
| Mandatory onboarding | Adapt | Remove current station/navigation bypass; distinguish lookup error from `null` |
| Primary vehicle persistence and ownership | Retain | Existing confirmed profile and user-derived owner |
| VIN/model recognition and history | Consolidate in Vehicle | Existing provider/API/history; no photo capability |
| Catalogue candidate selection | Retain | Explicit owner choice; preserve sources |
| Shared resolved vehicle and connector normalization | Retain | Do not invent specs or gross/usable classification |
| Station retrieval/search/filter APIs | Adapt in Home | Same endpoints and result semantics |
| Station listing provenance | Retain and surface compactly | Ten demo records remain demonstration data |
| Mapbox map and marker clustering | Adapt in Home | Keep selection sync, stable camera, manual controls |
| Google Maps provider compatibility | Retain | Explicit provider selection, no silent fallback |
| Live road routing | Adapt into Home journey | Verify actual Directions response before claiming live guidance |
| Demo routing | Retain separately | Visible Demo label, never a live fallback |
| GPS/location handling | Adapt | Fresh permission, no stored trace, error/recenter handling |
| Navigation state | Extend | Minimal user-scoped draft; route geometry remains transient |
| Charging calculations/estimates | Retain only where truthful | Existing advisor estimate tools stay backend; no estimate becomes measurement |
| Session start/update/end and persistence | Adapt | Owned server record; idempotent start and active uniqueness needed |
| Charging history/statistics | Consolidate in Activity | Preserve null provenance and mixed-period semantics |
| User-scoped data ownership | Retain throughout | Never accept client owner ID; validate optional vehicle association server-side |
| Advisor backend, quota and records | Retain backend, remove consumer presentation | No data deletion or backend feature expansion |
| ADMIN access controls | Retain outside consumer shell | `/admin` ADMIN guard unchanged |
| Isolated development configuration | Retain | Verify actual `evliter_dev` before any later DB writes |

`docs/map-provider-setup.md` says live Mapbox Directions is opt-in, while current `getRoutingMode()` returns live when a Mapbox public token is present unless development explicitly selects `demo`. The source, documentation and deployment mode must be reconciled in Gate 5 before live guidance is claimed. A live Directions test exists behind `EVLITE_RUN_LIVE_DIRECTIONS=1`; Gate 0/1 did not execute it, and current live routing, traffic coverage, GPS and rerouting are **unverified**. Map tiles alone do not verify road routing. Demo remains explicit.

## 8. Screen and contextual-state contract

The following rules apply to every retained screen: one primary action, keyboard/focus semantics, descriptive labels, no color-only status, 390/768/1536 responsive QA, visible loading/empty/error recovery, and authenticated ownership. On mobile, contextual stages use a reachable sheet/overlay with map controls exposed; desktop uses the same data and state in an adjacent panel. Gate 2 decides exact layout and style.

| Screen/state (kind) | Entry → primary action → exit | Permanent essentials; on-demand detail; removed | Data/API and loading/empty/error contract |
| --- | --- | --- | --- |
| Sign in/sign up/recovery (public page) | Open/auth required → submit valid form → primary check/Home or onboarding | Form labels, submit, mode/recovery link; remove repeated marketing copy | Existing auth routes. Disable repeat submit, show field errors and one request error; maintain focus on error. |
| Vehicle onboarding lookup (guarded page) | Primary `null` → choose VIN or make/model/year → review | Method/input/progress; specs hidden until result; no Skip | `GET /vehicles/primary`, recognition POST. Loading, no result, provider error and manual fallback are distinct. |
| Vehicle review/save (guarded page state) | Identification/manual identity → confirm reviewed fields → Home | Make/model/year and editable known data; source detail on demand | Catalogue lookup, `POST /vehicles` key. Invalid required fields inline; ambiguous save resolves by primary/status check; no auto-confirm. |
| Home discovery (primary page) | Confirmed primary → find/select station → station sheet | Map, search, location, compact vehicle/current journey; no analytics/AI grid | Station GET/search, primary, active session, map provider. Empty list leaves map useful; denied location leaves manual search; map failure keeps list and retry. |
| Station selection (sheet/panel) | Select result/marker → Get directions or Create session record → route preview/initiation | Station name/location, determinable compatibility, known power/tariff, `Demo`/`Unverified` label; amenities/connectors on demand | Selected ID validated against result/source; missing coordinates disables directions, not details; provider/load error keeps selection. |
| Route preview (sheet/panel) | Directions request → Start navigation → active nav | Road route distance/ETA and route source; alternatives on demand | Fresh geolocation + Mapbox/Google route. Loading/cancel/error return station sheet; demo separate; no straight-line live fallback. |
| Active navigation (internal Home route) | Explicit start → follow/recenter/end → arrival or Home | Map, position, next maneuver/road, remaining distance/ETA, recenter/end, visible Demo if applicable | Fresh route/GPS. On refresh ask to resume with recompute; denied/lost GPS shows action; manual pan/zoom remains usable. |
| Arrival (navigation sheet) | Route endpoint hint → Create session record or End navigation → initiation/Home | Selected station and brief arrival qualification | Arrival is not physical charger proof; no automatic session start. If station changed, clear stale arrival. |
| Session initiation (Home sheet, Activity fallback) | Station selected or user already there → Create session record → active record | Station prefilled, validated connector and user-entered battery; physical-control caveat once | Active-session GET before POST; same-key retry; inline validation/error; failure re-read active record. |
| Active session (shared Home/Activity panel) | Server active record → End record → completed Activity | Station, app-record status, elapsed time, available metrics, End record | `GET /charging/sessions/active`; zero/null distinct; loading/connection loss do not infer completion; mutation disabled while pending. |
| Session completion (sheet/state) | End mutation and readback → View Activity → history | End time/duration and known values; unavailable metrics labeled | `POST /charging/sessions/end`, invalidate/refetch; ambiguous end checks server; no claim charger stopped. |
| Vehicle (primary page) | Nav/deep link → recognize/review or open details → saved profile | Identity, primary, relevant connectors/power/image with source label; full specs/history/variant on demand | Primary/resolved hooks, recognition/catalogue/owned PATCH. Provider errors do not erase profile; unknown values stay unknown. |
| Activity (primary page) | Nav/completion → open active/history/detail → shared session panel/detail | Active record, history, honest count and valid totals; trends only when data supports them | `/charging/dashboard`, `/sessions`, `/stats`. Empty new-user state, separate load error/retry, nullable aggregate display, period labels match values. |
| Account (secondary page/panel) | Avatar/menu → view supported profile/settings or logout → Home/auth | Name/email and existing account actions; no Advisor | Existing `/auth/me`, `PUT /auth/me`, `/auth/password`, logout. No invented preferences; loading/error/retry and protected ownership. |
| Unauthorized/error/not found (supporting pages) | Guard/failure → safe retry or Home/sign-in | Clear reason and recovery action | Existing routes; no sensitive details; focus on status heading. |

No separate Explore, Advisor, analytics Dashboard, My Charging or consumer Admin destination remains. The active session is one shared component/state wherever it is surfaced, avoiding competing records. Detailed screen contracts are in [SCREEN_SPECIFICATION.md](SCREEN_SPECIFICATION.md), transitions in [USER_FLOWS.md](USER_FLOWS.md), and measurable tests in [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md).

## 9. Remaining product decisions and limitations

The seven architecture decisions above need no further approval. P01/P02 are also approved: demo stations cannot enter live navigation, and session creation must wait for successful server station revalidation. Current provider availability and billing limits, map mode discrepancy, active-session index state, and ambiguous onboarding recovery are technical verification/dependency items. Gate 2 must present high-fidelity prototypes; no typography, colors, spacing, radii or visual compositions are approved here.


## Session 3 amendment � selected vehicle

The owner authorizes multiple owned, explicitly confirmed vehicles and one server-persisted selected vehicle, using the existing primaryVehicleId relationship for compatibility. Adding and selecting are separate confirmed operations. Switching changes future station matching and session setup; historical and active session vehicle snapshots remain immutable. No vehicle deletion or fleet management is authorized. This amendment supersedes earlier single-vehicle wording.
