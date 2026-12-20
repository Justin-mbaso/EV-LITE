# EV-LITE screen and contextual-state specification — Gate 1

Status: Gate 1 behavior baseline accepted on 16 December 2026. Gate 2B Palette B and the compact rail are subsequently approved; `prototypes/gate2b` is the current visual authority. The consolidated [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) supersedes earlier schedules. Session 1 implements Gates 3–5; actual results and blocked checks are in [SESSION_1_IMPLEMENTATION_REPORT.md](SESSION_1_IMPLEMENTATION_REPORT.md). Product requirements and routes are in [PRODUCT_SPECIFICATION.md](PRODUCT_SPECIFICATION.md); state transitions are in [USER_FLOWS.md](USER_FLOWS.md). **Home, Vehicle and Activity are the only primary consumer destinations.** The other surfaces below are public/guarded pages, secondary Account or contextual stages. Later Vehicle/session/Activity design remains outside Session 1.

Every surface must have a visible loading state where it awaits data, an actionable error rather than a false empty result, keyboard focus management, touch-accessible actions, semantic status text and no horizontal overflow at 390, 768 or 1536 pixels. A real map failure must leave non-map information usable. Status labels never rely on color alone. The page or sheet must not auto-submit on entry. “Primary” below means the single main action in that state; secondary actions do not compete visually.

## Authentication — public page

- **Purpose/flow:** sign in, sign up or request password recovery. Entry from `/`, protected-route redirect or logout; exit after token response to primary-vehicle check. Primary: submit current form. Secondary: switch mode, recovery, return to sign-in.
- **Information:** permanently show mode, labeled required fields and submit. Show validation and server error only when relevant. Password rules/recovery instructions can be concise. Remove repeated welcome/marketing feature blocks from the immediate form task.
- **Data/API/state:** existing `/api/auth/login`, `/register`, `/forgot-password`, refresh/me and frontend auth context. Pending blocks duplicate submit; a failed request leaves entered values intact without echoing secrets. No account-existence inference from a generic recovery response.
- **Responsive/accessibility:** one form column on mobile and desktop; hero may be desktop-only. Input autocomplete, visible errors, password visibility control, focus on first invalid field and keyboard mode switches. **Acceptance:** AUTH-01 and UI-01.

## Mandatory vehicle onboarding — guarded page

- **Purpose/flow:** create one owned primary vehicle before main-app entry. Entry only when authenticated primary lookup returns `null`; valid profile exits to Home. Primary: identify vehicle, then continue to review. Secondary: switch VIN/manual method, retry lookup, correct inputs. No Skip.
- **Information:** show method, make/model/year or VIN field, concise progress. Recognition result/uncertainty appears when returned. Detailed specs and catalogue provenance are on demand; provider configuration language and decorative vehicle facts are removed.
- **Data/API/state:** `/api/vehicles/primary`, VIN/model recognition endpoints, catalogue lookup. Make/model/integer year are minimum confirmed identity; VIN, trim, connectors and capacities are optional. Profile lookup error has Retry and never becomes `null`. Provider error permits honest user-entered identity review without simulated recognition.
- **Responsive/accessibility:** input and next action visible early on mobile; method tabs are keyboard operable. Loading shows progress, not a save success. **Acceptance:** AUTH-01, ONB-01, ONB-02.

## Vehicle review and confirmation — onboarding state

- **Purpose/flow:** let the owner correct recognized or manually entered identity before save. Entry after lookup/manual entry; exit on confirmed profile readback to Home. Primary: Confirm and save. Secondary: edit, choose an explicitly recognized catalogue candidate, return to identification.
- **Information:** show editable known identity and known charging facts, unknowns as blank/Unavailable. Explain once that user confirmation is not manufacturer verification. Candidate differences/source detail appear on demand; no silent trim/battery assignment.
- **Data/API/state:** `POST /api/vehicles` with `confirmed:true` and a stable Idempotency-Key; candidate ID only if selected. Reuse exact key/payload after ambiguous response. After refresh read primary and proposed user-scoped `GET /api/vehicles/creation-state` before a new logical create. `in-progress`/`unresolved` blocks a new attempt while allowing status retry; errors never become `none`. Successful response updates primary query.
- **Responsive/accessibility:** labeled fields, candidate radio/list semantics, focus on save error, pending disabled action. **Acceptance:** ONB-01–03, VEH-01.

## Home discovery — primary destination

- **Purpose/flow:** find and select a charging destination. Entry after valid vehicle setup or Home nav; exit into station sheet, internal navigation, Vehicle or Activity. Primary: search/select station. Secondary: location/recenter, filters, current vehicle, return to active journey/session.
- **Information:** map, search, marker/list results, concise vehicle entry and current activity when applicable. Station attributes only after selection. No analytics grid, AI recommendation, long welcome or permanent technical panel.
- **Data/API/state:** station search/company endpoints, owned primary, active session, Mapbox/Google surfaces. Search/filter/list/marker/cluster all use one result set. No results leaves map and search usable; denied location retains manual search; map error retains list, retry and selected station. Distances require valid coordinates.
- **Responsive/accessibility:** mobile map with reachable search and contextual sheet; desktop map with coordinated result panel. Marker/list selection has equivalent keyboard path; manual map controls remain. **Acceptance:** HOME-01–02, STA-01.

## Station selection — contextual sheet/panel

- **Purpose/flow:** review one result and choose directions or an at-station session. Entry from card/marker; exit to preview, session initiation or Home. Primary: Get directions where a live route is safe; otherwise Create session record when supported. Secondary: close/change station, expand details.
- **Information:** actual supplied name/address, determinable compatibility, distance only with location, known rated power/tariff and visible `Demo` or `Unverified` record label. Connector/amenity/source details on demand. Never display unavailable port occupancy as live.
- **Data/API/state:** selected station ID from current results, server listingStatus, primary connector knowledge. Invalid coordinates keep the detail but disable directions; a changed filter clears/marks out-of-results selection and old route. Error/retry retains safe selection.
- **Responsive/accessibility:** sheet does not cover map recenter/zoom; desktop adjacent panel. Focus enters/returns to trigger, Escape/back works. **Acceptance:** STA-01–03.

## Route preview — contextual sheet/panel

- **Purpose/flow:** decide whether to navigate along a complete driving route. Entry after explicit Directions request; exit via Start navigation or return to station. Primary: Start navigation. Secondary: cancel/change station, route alternative if provider supplies one.
- **Information:** route distance, ETA, provider source and selected station. Maneuver list and assumptions on demand. No straight-line distance described as a road route; `Demo` permanently visible for a test path.
- **Data/API/state:** fresh browser location and Mapbox/Google road routing; geometry is memory-only. Pending request shows cancel/progress. Permission denial, timeout, no-route or parse failure returns a selected-station recovery state. No automatic demo fallback.
- **Responsive/accessibility:** compact bottom sheet on mobile, adjacent preview on desktop; map remains operable. Route alternatives have labeled controls. **Acceptance:** NAV-01–03.

## Active navigation — internal Home journey route

- **Purpose/flow:** guide an explicitly started journey. Entry only with valid road route or explicitly selected Demo; exit on arrival hint or End navigation. Primary: follow next maneuver; action control: Recenter. Secondary: End navigation, pause/retry when GPS fails.
- **Information:** map, current position, next maneuver/road, remaining distance/ETA, recenter/end, visible `Demo` if simulated. Technical engine commentary and duplicate instruction panels removed; safety status appears only on GPS loss/uncertain location.
- **Data/API/state:** memory-only route/GPS, provider source and selected station ID. Refresh never claims navigation active; user must resume by fresh permission and recalculation. Denied/lost/low-accuracy GPS shows meaningful status; manual pan/zoom remains available. Never infer charger operation from map endpoint.
- **Responsive/accessibility:** mobile instruction sheet stays reachable without hiding core map controls; desktop uses same map with side/bottom guidance. Announce maneuver changes without excessive speech. **Acceptance:** NAV-01–03.

## Arrival — contextual state

- **Purpose/flow:** bridge a route endpoint hint to an optional app session. Entry on acceptable route/GPS endpoint condition; exit to session initiation, selected station or Home. Primary: Create session record. Secondary: End navigation/change station.
- **Information:** selected station and a brief qualification that the location must be checked physically. No “charger connected” or “charging started” statement. More station detail on demand.
- **Data/API/state:** arrival is a transient client hint, cleared on refresh/station change; server active session overrides it. Low GPS accuracy cannot assert arrival. An at-station user can reach initiation without ever seeing arrival.
- **Responsive/accessibility:** concise mobile/desktop sheet; explicit action and focus order. **Acceptance:** NAV-03, SES-01.

## Session initiation — Home sheet or Activity fallback

- **Purpose/flow:** intentionally create an app-managed record. Entry from selected station/arrival or an Activity fallback with station picker; exit to the shared active record. Primary: Create session record. Secondary: correct connector or battery entry, cancel.
- **Information:** station name prefilled, connector choice if known, user-entered start battery and one concise statement that a record does not start a charger. Listed price/power may be shown as station facts, not measured session facts.
- **Data/API/state:** `GET /api/charging/sessions/active` before create, then `POST /api/charging/sessions/start` with existing payload and proposed user-scoped retry key. The server derives any optional vehicle association from the authenticated owned primary. Pending disables duplicates. Failure re-reads active; station remains selected. Unknown connector cannot be invented. Backend must revalidate station identity for trusted snapshots.
- **Responsive/accessibility:** compact form, clear errors, focus returned after close. **Acceptance:** SES-01–02, SES-04.

## Active session — shared Home/Activity panel

- **Purpose/flow:** track one server-owned app record. Entry after confirmed start or existing active GET; exit on confirmed End record. Primary: End record. Secondary: view station details or Activity.
- **Information:** station, app-record status, elapsed time, available energy/cost. Unknown metrics visibly `Unavailable`; `0` only for a genuine trusted zero. No invented progress, charging power or physical-connection status. Detailed user-reported battery/source on demand.
- **Data/API/state:** `/api/charging/sessions/active`, session start timestamp and polling/refetch. A network error shows retry but keeps last confirmed record labeled stale; it does not assert completed. End button disabled while pending. Same component/state used from Home and Activity.
- **Responsive/accessibility:** one focused panel rather than a grid of metrics; time updates should not flood a live region. **Acceptance:** SES-03–04.

## Session completion — contextual state

- **Purpose/flow:** confirm the app record ended. Entry only from server end response/readback; exit to Activity or Home. Primary: View Activity. Secondary: return Home.
- **Information:** station, start/end/duration and only known measured values. “Record ended” is distinct from physical charge completion. No fabricated cost, energy or battery gain.
- **Data/API/state:** `POST /api/charging/sessions/end`, then owned session/history and stats refetch. If response ambiguous, re-read before showing completion. A failure keeps the active state and Retry. Duplicate end does not create a new record.
- **Responsive/accessibility:** concise confirmation with focus on heading/action. **Acceptance:** SES-03–04, ACT-02.

## Vehicle — primary destination

- **Purpose/flow:** view, identify and manage the owned primary vehicle. Entry from nav, Home vehicle entry or old recognition/profile link; exit to Home/Activity. Primary action depends on state: Recognize vehicle when missing, View details when present, Save reviewed correction when editing. Secondary: VIN/manual mode, history, candidate selection.
- **Information:** make/model/year, representative/source-labeled image if available, primary status and known relevant charging facts. Provenance, catalogue candidates, exact trim uncertainty and full specs on demand. Avoid giant permanent spec panels.
- **Data/API/state:** primary/resolved vehicle hooks, `/api/ai/car-recognition/*`, catalogue lookup/detail, owned vehicle PATCH, recognition history. Loading/error leaves saved identity intact; unknowns remain unknown. A recognition result alone never overwrites a confirmed profile.
- **Responsive/accessibility:** single-column essential identity on mobile, richer detail on desktop; image alt states representative nature, candidate controls keyboard-accessible. **Acceptance:** VEH-01, UI-01.

## Activity — primary destination

- **Purpose/flow:** show active record, charging history and valid usage overview. Entry from nav/completion; exit to shared active panel, session detail or Home. Primary: Resume active record if present, otherwise select a history record. Secondary: period filter and station detail.
- **Information:** active status first, session count, verified energy/spend when complete, recent records. Trends only with sufficient valid data. Vehicle details are not repeated. “Session records” remains the count label while cancelled records are included by current stats API.
- **Data/API/state:** `/api/charging/dashboard`, `/sessions`, `/stats`; invalidation after start/end. No records shows a useful empty prompt. Failed query shows Retry rather than zero/empty. A mixed-provenance period shows unavailable energy/cost, not a partial total. Time label matches requested period.
- **Responsive/accessibility:** list-first mobile presentation and concise desktop overview; filters and details operable by keyboard. **Acceptance:** ACT-01–02, SES-03.

## Account and settings — secondary protected entry

- **Purpose/flow:** access supported account details, update name or password and logout. Entry from avatar/menu; exit back to the prior consumer destination or sign-in. Primary action is the one currently selected (e.g. Save name); logout is clearly available. No Advisor relocation.
- **Information:** display server-provided name and read-only email, with existing account actions; no invented preferences or operational station claims. Password fields never echo values. Error and success text is concise.
- **Data/API/state:** existing `/api/auth/me`, `PUT /me`, `PUT /password`, logout. Loading/error includes retry; a missing profile does not expose another user. Preserve auth refresh and ownership.
- **Responsive/accessibility:** secondary page or sheet, not primary nav item; dialogs have focus trap/return and clear form labels. **Acceptance:** ACC-01, AUTH-02.

## Support states and retained admin

Unauthorized, server error and not-found pages retain existing protected/public behavior, a reason and a safe recovery action. They do not reveal private backend details. Admin routes remain `/admin` and `/admin/approve-onboard` under ADMIN role, without a consumer navigation item. Smart Advisor UI is removed from the consumer app; the existing backend conversation routes, data and tests remain. No screen above sends an Advisor request or mounts the floating assistant. **Acceptance:** AUTH-02, UI-02.
