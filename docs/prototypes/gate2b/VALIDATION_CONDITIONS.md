# What “Start session” means

**Gate 2B · Design clarification · 16 December 2026**

The person starts a session in EV-LITE. They operate the physical charger separately. The prototype’s **Pass** and **Fail** controls are review tools. They never contact the application. P02 remains a prerequisite for a future implementation.

## Five independent questions

| Question | What evidence answers it? | Consequence for the interface |
|---|---|---|
| Does the station exist in the trusted listing source? | A fresh server lookup of the selected identifier, with a valid station and connector for this request. | Pending, missing, invalid or unresolved results block creation. Offer retry or another station. A listing can exist even if physical infrastructure has never been verified. |
| Can we use its coordinates? | Finite values within latitude and longitude limits, a usable destination and, for distance, a valid user position. A routable road path is additionally needed for live guidance. | Missing or unusable coordinates suppress the marker, distance and live directions. Do not invent coordinates. The current start contract also requires numeric coordinates, so a listing without them cannot satisfy that contract. |
| Is the infrastructure independently verified? | Evidence of an actual charger from a trusted source, kept separate from the mere existence of a listing. | Retain Unverified where appropriate. A demonstration source is always Demo. P01 excludes it from live directions regardless of its coordinates. |
| Is this charger operating now? | Fresh, trustworthy status information specific to the equipment. A listed connector, tariff or rating does not answer this. | Use Unavailable without evidence. Independent operational confirmation is **not required** to track an app-managed session. Arrival does not prove a physical connection. |
| Can this user start this session? | Authenticated identity, a valid owned profile under the approved product gate, server revalidation, a valid connector, user-supplied starting percentage, no conflicting session and a deliberate action. | Carry context forward. When an active session exists, open it. Suppress duplicate submission. Reconcile uncertain responses before retry. Demo sessions remain explicitly separate from real usage. |

## What the existing backend actually checks

These references are relative to **EvLiter-Server**. They describe static source inspection. No request, model write, index change or service modification took place.

1. **Identity and response.** `src/routes/charging/index.ts:20–21,79–98` applies `requireAuth` and validates the body of `POST /api/charging/sessions/start`. It passes `req.user.id` to the service. Invalid requests and caught start errors return 400. The successful service result is sent with 201. Active session reads use the authenticated user at lines 46–59.
2. **Request contract.** `src/schemas/chargingSession.ts:76–83` requires string `stationId` and `connectorId`, the station object and numeric `batteryLevelStart` from 0 to 100 inclusive. `connectorType` is optional. A string check alone does not establish a nonempty, existing identifier. Zero is valid. No new vehicle selection or tariff field is needed from the driver.
3. **Submitted station.** `src/schemas/chargingStations.ts:13–33` requires string id, name and address, numeric lat/lng, an array of connector strings and an isCompanyStation boolean. It does not impose geographic ranges. Optional fields are positive powerOutput, numeric pricePerKWh and distance, amenities as strings, operatingHours as a string, realtimeAvailability (Available, Occupied or Out of Service) and listingStatus (verified, unverified or demonstration). These optional attributes do not prove operating status.
4. **Consistency and duplicates.** `src/services/chargingSessionService.ts:122–159` connects and checks for an active session owned by the user. It requires a station, compares station.id with stationId and checks that the submitted connectorTypes array includes connectorType or, if falsy, connectorId. Both sides of the station comparison come from the client. There is no independent station lookup here and no verification of an individual physical socket.
5. **Write and read semantics.** `src/services/chargingSessionService.ts:161–190` constructs and saves an active app-managed session with a station snapshot, user-reported start percentage, duration zero, unverified provenance and null current battery, average power, energy and cost. The service does not independently bind an owned vehicle in this start path. Lines 16–76 handle measurement visibility. Lines 200–210 scope an end lookup to session, user and active status.
6. **Storage constraints.** `src/models/ChargingSession.ts:41–86` requires user, station ID and name, connector ID, start time and starting battery level. Its user/status and user/start-time indexes are ordinary indexes. An active-session read before insertion cannot guarantee uniqueness under concurrent requests.

## What must still be enforced later

The current service checks consistency of a submitted snapshot. **It does not satisfy P02 by itself.** A future authorized implementation must validate the station against an authoritative server-side source at creation time, including a trusted connector list and demonstration classification. Keep authenticated ownership, validate any primary-vehicle association on the server and protect against concurrent starts and repeated requests. Make demonstration provenance durable or prevent demonstration writes to real history. No independent proof of current operation should become a required input.

The UI previews the sequence **Check → Pass → Start session → Active**. A check failure confirms that no creation request was attempted. A missing response after submission is different. In that case the UI first offers a status check. The demo shows one possible result, an active session. Recovery, concurrency, real navigation and server enforcement still require separate integration testing under an authorized gate.
