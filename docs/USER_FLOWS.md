# EV-LITE user flows and journey state — Gate 1

Status: Gate 1 accepted on 16 December 2026. Approved product decisions are in [DECISION_LOG.md](DECISION_LOG.md). State storage and recovery details are accepted implementation requirements for later gates, not currently verified behavior. No running journey was changed during Gate 1.

Session 1 update: [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) is the current gate schedule; Gate 2B is visually approved. Gates 3–5 now have production implementations and dated browser/provider evidence in [SESSION_1_IMPLEMENTATION_REPORT.md](SESSION_1_IMPLEMENTATION_REPORT.md). Source observations below retain their Gate 1 date. In particular, the routing-mode discrepancy has been resolved and real road guidance rendered; physical GPS testing and isolated database acceptance remain outstanding. Gates 6–11 are not authorized.

## 1. Authentication and mandatory onboarding

```mermaid
flowchart LR
  A[Open application] --> B{Authenticated USER?}
  B -- No --> C[Sign in or sign up]
  B -- ADMIN --> Z[Protected admin entry]
  C --> D[Read owned primary vehicle]
  B -- Yes --> D
  D -- Valid, confirmed --> H[Home map]
  D -- Null --> E[Vehicle setup]
  D -- Request error --> R[Retry profile check]
  R --> D
  E --> F[VIN or make, model, year]
  F --> G[Review and correct]
  G --> S[Explicitly confirm and save]
  S -- Saved/readback --> H
  S -- Ambiguous --> Q[Check primary and creation status]
  Q --> H
  Q --> R
```

Registration/login continue to use the existing authentication flow. The gate must distinguish `{vehicle:null}` from a failed GET; an error never grants main-app access or forces a false “no vehicle” conclusion. The current gate's station/navigation exception must be removed to satisfy mandatory setup. Make, model and integer year are sufficient identity for the existing vehicle schema. VIN, trim, capacity, connectors and exact variant are optional. Recognition can assist but is not manufacturer verification. An interrupted form can restart at identification; a pending save must be resolved through the proposed user-scoped `GET /api/vehicles/creation-state` before a new logical create. `in-progress`/`unresolved` displays Retry check and blocks a fresh create; `none` permits a new reviewed attempt; read failure remains an error. No pending VIN/payload is stored in browser storage. Existing vehicle create key/payload stay together in memory for same-tab retry.

## 2. Unified charging journey

```mermaid
stateDiagram-v2
  [*] --> Home
  Home --> Selected: Select station/result
  Selected --> Home: Change/cancel selection
  Selected --> RoutePending: Get directions
  RoutePending --> Preview: Valid road route
  RoutePending --> Selected: Error/permission denied/cancel
  Preview --> Navigating: Start navigation
  Preview --> Selected: Change station/cancel
  Navigating --> Arrived: Route endpoint hint
  Navigating --> Selected: End navigation
  Arrived --> Selected: End navigation/change station
  Selected --> StartPending: Create session record here
  Arrived --> StartPending: Create session record
  StartPending --> Active: Server confirms owned session
  StartPending --> Selected: Confirmed failure
  Active --> EndPending: End record
  EndPending --> Completed: Server confirms ended record
  EndPending --> Active: Confirmed failure/still active
  Completed --> Activity: View activity
  Active --> Activity: Open Activity
  Activity --> Active: Return to active record
```

The diagram expresses an ordinary live route. Demo routing uses the same interaction stages with a persistent visible `Demo` status and never presents its geometry, timing or movement as real driving. `Arrived` is a hint based on route/GPS, not proof of physical station access. Start requires a click/tap. From a selected station, the user can start a session without using directions. Home and Activity both return to the **same server-owned active session**.

### Transition table

| From → to | Trigger / guard | Writes and visible result | Failure/recovery |
| --- | --- | --- | --- |
| Home → Selected | Result card or marker; station ID in current search/source | Store user-scoped station ID and stage hint; highlight same item in list/map | If unmappable, keep list/detail but disable live route. |
| Selected → Home/Selected | Dismiss/change filters/station | Clear or replace selected ID and all old route/arrival state | If selected item leaves results, explicitly clear or identify it as outside results. |
| Selected → RoutePending | Get directions; valid coordinates; fresh user position and permitted provider | Request road route; keep station sheet and cancel control | Permission denied: offer location retry/manual station browsing. Never request demo implicitly. |
| RoutePending → Preview | Provider returns complete road geometry, steps and duration | Hold response in memory; show source/distance/ETA | HTTP/timeout/no road route returns Selected with retry. |
| Preview → Navigating | Explicit Start navigation | Begin GPS watch and camera follow; record local navigation start time only in memory | GPS unavailable: keep route preview with clear retry/end choice. |
| Navigating → Arrived | Endpoint/proximity logic and acceptable location quality | Keep selected station, show optional session initiation | Low accuracy/lost GPS cannot assert arrival; manual at-station path remains. |
| Navigating/Arrived → Selected | End navigation or station change | Stop GPS watch, clear route/arrival; retain selected station unless changed | Active charging record, if any, is independent and remains server-owned. |
| Selected/Arrived → StartPending | Explicit Create session record; no known active session; station/connector validated | Submit existing session payload plus proposed retry key/vehicle reference; disable repeat button | On timeout/ambiguous response, GET active and resolve same intent before retry. |
| StartPending → Active | Server returns/reads same owned active session | Set active session ID from server; clear navigation draft; invalidate relevant queries | A different active session takes precedence; never create another automatically. |
| Active → EndPending | Explicit End record with owned ID | Submit end; disable repeat button; retain active panel until confirmed | On timeout, re-read active and history by ID; do not show false completion. |
| EndPending → Completed → Activity | Server confirms ended record/status | Invalidate/refetch history and stats; show known duration/values | If still active, return Active with retry. Missing/foreign ID never displayed as owned. |

### Alternate and interrupted paths

| Event | Required behavior |
| --- | --- |
| Change station | Replace ID, invalidate old route, ETA, GPS endpoint and arrival status; do not move active session to a different station. |
| Denied location | Keep search/list/map; no fabricated distance or live route. Provide browser permission guidance and Retry location. At-station session action remains possible when station can be identified. |
| Map provider fails | Keep station results and selected sheet. Route action shows a retry/error; do not substitute a fake interactive map. |
| Route provider returns no road route | Keep station selected and show concise error. Demo is offered only as explicitly labeled development/test mode if available. |
| Connection drops during search/route | Preserve selected ID locally; clear stale provider route; retry without inventing success. |
| User leaves navigation | Stop or suspend GPS watch. Home offers Resume journey for a valid selected ID; resume gets fresh permission/route. |
| Browser refresh | Restore only user-scoped ID/stage hint if fresh; fetch auth, owned primary and active session first; refetch station; recalculate route after a user Resume action. Never claim ongoing guidance or arrival from stored hint. |
| User signs out/switches | Clear draft, GPS watch and in-memory provider data immediately; React Query cache must not show the previous user's profile/session. |
| Active session exists on entry | Show the server record as the single active state in Home/Activity. Do not offer a second Create action. |
| Start POST times out | Re-read `/api/charging/sessions/active`; same key/payload retry after server resolution; do not create new key for the same intent. Current server has no key contract, so this is a Gate 7 backend prerequisite. |
| End POST times out | Re-read active and recent history; show Ended only when the owned record is confirmed completed. |
| Station becomes unavailable/unresolvable | Keep only ID, show unavailable/retry/change station; never trust stale price, availability, coordinates or operator status. |
| Draft expires after 12 hours | Discard draft; Home opens normally. An active server session remains discoverable regardless of draft expiry. |

## 3. Minimal journey draft and precedence

Proposed sessionStorage draft shape is `{ version, userId, stationId, stationSource, stageHint, savedAt }`; each value is bounded/validated. It contains **no** VIN, battery, GPS point, route geometry, provider payload or token. The selected vehicle is re-read from owned primary rather than trusted from storage. A future multi-vehicle selection would require an owned vehicle lookup before use; current API exposes one primary profile. `stationSource` distinguishes existing demonstration/listing data from a future provider without claiming verification. On refresh, server active session > owned vehicle > validated station > draft hint; an impossible stage combination resets to Home/Selected.

Route geometry, current position, maneuver index, camera state and arrival observation live in memory. Browser storage is a recovery hint, never a substitute for live route or GPS. Mapbox responses are not retained beyond the route interaction. A user may revisit navigation by recalculating from their then-current location; provider failure leaves a usable station selection state.

## 4. Session mutation contract proposal

Existing endpoints and `{success,data}` mutation envelope remain. Gate 7 should add `Idempotency-Key` to `POST /api/charging/sessions/start`, scoped to authenticated user, with a persisted payload fingerprint and unique user/key index on the existing `ChargingSession` collection. Same key/equivalent payload resolves to the same persisted session ID; different payload conflicts. A user-scoped partial unique active-session index prevents simultaneous distinct keys from creating two active records, subject to index/data inspection before provisioning. Old records without a key remain readable. No new collection or transaction is required for this proposal. The client keeps key/payload for a pending intent, disables repeat submission, and reads active state after ambiguous responses. End uses the owned session ID and readback; a repeat end of an already ended owned record can be reported as its current state without implying physical charger completion. Exact HTTP status/error mapping and index rollout must be specified and tested before implementation.

For the station snapshot, server revalidates `stationId` against its known source and checks connector membership; it does not use client-supplied price/power/availability as authoritative measurements. Preserve the current payload shape during migration for older clients. The existing `stationId` and snapshot persist in history; an optional `vehicleId` derived by the server from the authenticated owned primary profile can link the vehicle at creation without rewriting existing records. Legacy sessions with no vehicle ID remain valid and are not retroactively assigned a vehicle.

## 5. Navigation verification boundary

`src/services/navigation/routeService.ts` contains a real Mapbox Directions request and a separate demo generator. `src/pages/dashboard/navigationPage.tsx` has GPS tracking and reroute logic. Existing `tests/e2e/mapbox-directions-live.spec.ts` is explicitly opt-in; the Gate 0 browser suite mocked/blocked external requests. No current live Mapbox Directions response, traffic coverage, GPS navigation or reroute was verified in Gate 1. Current map setup prose says live Directions is opt-in, while `getRoutingMode()` currently selects live when a Mapbox token is present (unless development explicitly selects demo). Resolve that discrepancy before relying on deployment mode. Map rendering alone does not establish live road guidance.
