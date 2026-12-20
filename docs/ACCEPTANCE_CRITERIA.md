# EV-LITE acceptance criteria — Gate 1 baseline

Status: Gate 1 criteria accepted on 16 December 2026. Future implementation criteria remain unexecuted unless dated evidence says otherwise. Gate 1 is satisfied by an internally consistent specification and preserved source, **not** by claims that these future behaviors already work. All live tests must use an independently verified isolated `evliter_dev` connection before database writes. Provider requests may be metered and need an explicitly bounded test plan.

## Session 1 acceptance status — 16 December 2026

17 December update: live registration/login, logout revocation, mandatory entry, account isolation and expired-token recovery pass against verified `evliter_dev`. Real station/map integration and the explicit Demo journey pass. The final connected arrival-dialog handoff remains blocked by renewed intermittent connectivity; physical GPS is not verified. See the dated implementation report for evidence and the distinction between real APIs and controlled faults/token/GPS fixtures. No Session 2 gate is authorized.

Gate 2B is visually approved. The consolidated IMPLEMENTATION_ROADMAP.md supersedes earlier gate numbering. Session 1 covers Gates 3–5. Vehicle, session integrity and Activity redesign belong to unauthorized Gates 6–8. AUTH-01/02, HOME-01/02, STA-01–04 and NAV-01–03 apply to the current implementation. An implemented feature is not live-verified merely because a fixture passes. See SESSION_1_IMPLEMENTATION_REPORT.md for dated actual results and remaining database/device blockers.

## Gate 1 document acceptance

- [x] Exactly three primary consumer destinations: Home, Vehicle, Activity; no Advisor, Admin, Explore or analytics Dashboard item.
- [x] Every existing route has a disposition and protected deep-link behavior; ADMIN access remains separate.
- [x] Mandatory onboarding, minimum identity and ambiguous-save recovery are specified without a Skip path.
- [x] Station selection through Activity is one journey with one selected station and server-owned session status.
- [x] User-scoped refresh/logout rules, session retry semantics and data retention are specified.
- [x] Unverified, Estimated, Demo and Unavailable information remain distinguishable without color-only cues.
- [x] All source-confirmed capabilities, API impacts, dependencies and unsupported capabilities are recorded.
- [x] Gate 2B visual tokens and responsive prototypes were subsequently approved for Session 1.

## Future implementation checks by capability

| ID | Observable acceptance result | Proof method / dependency |
| --- | --- | --- |
| AUTH-01 | New and existing USER authentication reaches profile check; a valid owned profile opens Home, `vehicle:null` opens setup, lookup error shows Retry and does not infer absence. | Isolated auth/profile integration and browser navigation. |
| AUTH-02 | ADMIN routes reject USER; consumer nav never exposes Admin; logout clears user-scoped journey/query state. | Role tests and browser route/deep-link checks. |
| ONB-01 | Make/model/integer year alone can be explicitly reviewed and saved; optional VIN/trim/specs do not block; no fabricated connector/capacity. | Validation/submit tests against isolated backend. |
| ONB-02 | VIN and make/model/year recognition are distinct; ambiguous catalogue candidates require owner selection; provider failure allows honest manual review. | Mocked provider failures and one controlled live test when configured. |
| ONB-03 | Same key/payload retry yields one owned profile; reload after uncertain save first resolves primary/creation state; no duplicate. | Isolated database race/ambiguous-response tests. |
| HOME-01 | At 390×844, 768×1024 and 1536×1024, Home map is the dominant interactive surface, search/location/primary navigation are reachable, and there is no horizontal overflow. | Screenshots, focus/touch and Playwright layout checks. |
| HOME-02 | Empty station results, denied location or map failure leave search/list/retry usable; no fake map or distance. | Network/geolocation fault fixtures. |
| STA-01 | Search/filter result count, list, markers/clusters and selected station remain synchronized; unmappable records stay in list without markers or directions. | Fixture tests with missing/invalid coordinates and filter changes. |
| STA-02 | Ten current demonstration listings carry visible `Demo` status; no live availability or operator ownership is inferred. | API source assertions and UI screenshot/copy checks. |
| STA-03 | Selecting a station, moving to route or start, and returning never forces reselection; a station change clears stale route/arrival state. | Browser journey test across routes. |
| STA-04 | Demo station IDs cannot start live navigation; an explicitly selected Demo test mode stays visibly separate. | UI guard and navigation-state tests; approved P01. |
| NAV-01 | A live route uses actual road geometry, maneuvers and provider source. Provider failure never becomes an unlabeled straight-line route. | Opt-in bounded live Directions response plus mocked error tests. Map tiles alone are insufficient. |
| NAV-02 | GPS denial/loss, off-route reroute, manual map pan/zoom, recenter and End navigation have clear recovery; Demo remains visibly separate. | Browser geolocation fixtures and bounded live device check. |
| NAV-03 | Refresh during navigation revalidates user/station and asks to resume with a newly calculated route; it does not show stale arrival or old GPS position. | Reload/expiry/user-switch tests. |
| SES-01 | Create from selected station or arrival prepopulates the same station and primary vehicle; start is intentional and only one active server session exists per user. | Isolated API/browser test and concurrent POST test after index provisioning. |
| SES-02 | Timeout/retry with same key/payload resolves one session; changed payload conflicts; different simultaneous keys cannot make two active records. | Isolated DB idempotency/index test, after existing data/index review. |
| SES-03 | Active record survives reload and appears consistently from Home and Activity; End record updates owned history/stats after server readback. | Isolated database integration/browser test. |
| SES-04 | User-provided battery is labeled as such; unknown energy/power/cost is unavailable, trusted zero is `0`; station rating/tariff is not live measurement. | Unit/API/UI fixture tests covering null, absent, zero and provenance. |
| SES-05 | Server station revalidation succeeds before creation. Pending/failed checks and invalid station snapshots cannot create a record, including direct API requests. | Isolated server/API tests plus blocked-action UI states; approved P02. Prototype screenshots alone cannot prove server enforcement. |
| ACT-01 | No records shows useful empty state. Count/period labels match server data; cancelled and ended records are distinguishable. | Statistics contract and filtered-history tests. |
| ACT-02 | Any unknown measurement in an aggregate causes nullable/unavailable total, not a partial sum or zero; completed session is reflected after cache invalidation. | Mixed-provenance backend tests plus browser readback. |
| VEH-01 | Vehicle retains owner-confirmed identity, variant, profile, recognition history and known charging facts with source labels; unknown specs stay unknown. | Existing vehicle tests plus profile/recognition browser checks. |
| UI-01 | One primary action per state; contextual secondary actions, concise error/retry, keyboard/touch access, focus return, non-color status, readable contrast and reduced-motion behavior. | Accessibility and responsive interaction tests at all three viewports. |
| UI-02 | Advisor page, floating assistant, chat and recommendations are absent from consumer routes; backend APIs/data/tests remain intact. | Route/component tests and backend regression suite. |
| ACC-01 | Account entry exposes only supported `/auth/me`, update, password and logout actions; no Advisor relocation or invented preference. | Protected account UI/API tests. |

## Evidence rules

Report **PASS**, **FAIL**, **BLOCKED**, or **NOT EXECUTED** per criterion. A mocked test can prove rendering/state transitions but cannot prove database persistence, paid provider availability, real GPS quality, real charger operation or station verification. For live routing record the provider status, route source, road geometry and test location without exposing a token or full request URL. For session tests record a synthetic account/session ID internally but omit credentials and customer data from reports. Capture desktop/tablet/mobile screenshots for each major state and compare with the Gate 2 approved prototypes before visual acceptance.
