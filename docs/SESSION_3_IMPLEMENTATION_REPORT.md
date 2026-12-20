# EV-LITE Session 3 — Gates 9–10 implementation and acceptance

Verification date: 20 December 2026. Scope: the existing production React and Express applications. Gate 11, repository consolidation, deployment and GitHub operations remain unauthorized and were not started.

## Resumed implementation

Sessions 1 and 2 already supplied the Palette B design system, Inter typography, compact rail, Home / Vehicle / Activity destinations, mandatory onboarding, recognition/catalogue review, real Mapbox integration, server-revalidated app sessions and Activity. These were retained. Earlier uncommitted work, prototypes and accepted layouts were not replaced.

Session 3 completed multiple owned vehicles with one server-selected vehicle, compact responsive controls, kilometre consistency, live isolated acceptance, safe index readiness and migration of obsolete browser assertions. The final continuation closed a reproducible recovery-form binding defect and assembled the review evidence.

## Implementation

### Owned vehicles and server-selected context

- `GET /api/vehicles` lists only the authenticated owner's usable confirmed vehicles and selected ID.
- `POST /api/vehicles/additional` uses the existing confirmed vehicle payload and `Idempotency-Key`. It saves an additional vehicle without silently selecting it.
- `POST /api/vehicles/:vehicleId/select` accepts `expectedSelectedVehicleId`, verifies ownership and confirmation, and uses a conditional User update. A stale selection produces a conflict; uncertain writes are read back before success is reported.
- Initial and additional creation retain user-scoped database uniqueness, deterministic payload fingerprints and same-key replay. A completed initial-creation replay returns its original result without changing a later selection.
- The interface provides **Switch vehicle**, **More cars**, owned vehicle selection and the existing reviewed Add vehicle flow. The reusable profile modal remains contextual; no separate replacement profile system was introduced.
- Confirmed selection refreshes the primary-vehicle and relevant station/session-option caches. Switching does not modify existing active or historical session vehicle/station snapshots.
- Exact pending creation payloads and keys remain in memory. Only a boolean pending-addition hint is kept in tab session storage. A reload requires checking saved owned vehicles before acknowledging a new logical entry. Reload cannot reconstruct a lost payload/key, and the UI does not claim the previous operation failed.

### Responsive refinement and truthful information

- Preserved Palette B, the compact 104 px desktop / 84 px tablet rail and three-item mobile navigation.
- Added responsive garage, action grouping, touch targets, reduced-motion behavior, route-change focus/scroll restoration and long-content checks down to 320 px.
- Vehicle images retain the complete silhouette and existing model-specific cutout treatment. Unknown specifications and representative-image distinctions remain visible.
- Distances now consistently use kilometres from the existing backend through the search/filter/display path. No vehicle range values were reclassified.
- Home compatibility is staged with its other filters; Clear also resets the compatible-only selection.
- Session records remain app-managed. No energy, cost, power, physical charger control or completion telemetry was invented. Ending a record preserves that distinction.

### Confirmed defects corrected

1. **Recognition client timeout:** an actual UI request was cancelled at about 30 seconds while the backend completed and stored its result after 40.536 seconds. The recognition API module now uses a request-specific 120-second timeout for VIN and make/model requests. Other API timeouts, recognition prompts/models and backend generation behavior are unchanged. One subsequent real UI Tesla Model 3 (2023) request returned HTTP 200 after 38.761 seconds and opened editable review without saving or selecting a catalogue variant automatically.
2. **Authentication mode field reuse:** changing from sign-in to recovery reused an email controller across separate React Hook Form instances. A filled recovery email became empty and no request was emitted. Keying the form by mode remounts the correct bindings. The focused regression verifies the exact email payload, a visible 503 error, successful retry, removal of stale error text and return to sign-in. A real request for a nonexistent synthetic address returned 200 with the honest unavailable-delivery notice; no account was changed.
3. **Recovery response disclosure:** the existing service exposed a recovery credential in every runtime mode. The response helper now includes it only in explicit development mode; non-development responses contain success only. Pure regression tests cover the guard. No password algorithm, existing password, JWT contract or account record was changed by this guard.
4. **Database readiness/logging:** a cached connected flag is now also checked against Mongoose readyState, and connection listeners are installed once. Diagnostics avoid printing the database host or connection string.
5. **Isolated launcher process spawning:** removed the Windows shell/argument combination. The launcher executes npm's Node entry point directly, preserving argument and exit-code behavior. Synthetic process checks verify a nonzero child exit and absence of DEP0190.

### Isolated connection diagnosis and indexes

Only the isolated startup configuration was used for database testing. It requires development mode and `evliter_dev`; no production URI fallback was added. The original environment files and credentials were not modified.

The bounded network preflight observed system SRV resolution time out after 6.022 seconds, while two public DNS resolvers returned three SRV records in 170 ms and 124 ms. All three MongoDB hosts passed TCP and certificate-validated TLS 1.3 checks. This establishes intermittent local DNS/SRV failure in this run; it does not establish an Atlas password or IP-access rejection.

The isolated launcher now checks SRV resolution with a bounded timeout. When necessary, a narrowly validated development-only Node preload supplies process-local fallback DNS servers. It does not change machine DNS, TLS validation or Atlas access rules. Both failed resolution paths stop startup. The fallback guard and process behavior were tested; the actual backend connected successfully, explicitly logged **Database: evliter_dev**, and listened on port 3000. Actual connection plus ping and database-name verification preceded writes; `/health` was not used as proof of database identity.

The existing integrity tool inspected actual indexes and conflict counts. No duplicate active-user or operation-key conflicts were found. It provisioned the two required partial unique session indexes in `evliter_dev`; the vehicle user/key uniqueness index already existed and was retained. Subsequent inspection confirmed readiness. No index was dropped and no conflicting historical data was rewritten.

## Acceptance results and evidence boundaries

### Actual isolated database and application

The native HTTP/Mongo integration test passed against verified `evliter_dev`. It exercised registration, duplicate email rejection, normalization, incorrect-password rejection, refresh persistence, owned vehicle creation, concurrent same-key additional creation, payload conflict, selection compare-and-set, cross-user rejection, compatible station options, concurrent session starts, immutable snapshots and repeat ending. The first development run exposed an incorrect test expectation for an incompatible connector (400 rather than 409); that assertion was corrected and the final run passed.

Actual browser automation against the running frontend/backend also verified:

- Registration HTTP 201, mandatory onboarding and direct-route protection before a confirmed vehicle exists.
- Explicit manual confirmation and persistence, returning-user login, logout and restored authenticated state.
- Ten actual company API listings, honestly marked Demo; Demo listings did not enable live directions.
- Explicit Demo route preview, navigation minimize/resume, arrival handoff, app-session creation, reload restoration and ending.
- Adding and selecting Nissan while a Tesla app record was active; the active and ended records still referenced Tesla. Read-only Mongo readback confirmed the selected Nissan, two owned vehicles, the ended Tesla snapshot and null energy/cost.
- Account switching in the same browser: the new empty account had zero vehicles and mandatory onboarding; the previous account recovered only its own selected Tesla and garage.
- An invalid access-token signature with a valid refresh credential recovered through the actual refresh endpoint (HTTP 200). This was not a physical wait for JWT expiration; timed expiry boundaries are fixture-tested.
- A deliberately intercepted primary-profile 503 remained a retry/error state rather than being interpreted as no vehicle. Removing the fault restored the real backend profile.
- Live recognition returned to review after the timeout fix. Confirmation remained required; generic capacity and unresolved variant identity stayed separate.

The one long opt-in CLI live-browser spec did not complete successfully during its initial selector/response-wait debugging and was skipped in the broad suite. The connected UI checks above were subsequently exercised with Playwright's browser library and have separate screenshots, status evidence and database readback. They must not be described as a passing run of that CLI spec.

Only dedicated synthetic development records were written. Some records from interrupted/failed acceptance attempts remain, including a Demo record owned by its dedicated test user. They were not deleted to conceal a failed test. No existing Tesla/customer profile was enriched, overwritten or silently assigned a trim.

### Real Mapbox routing

All four bounded requests used `mapbox/driving-traffic` and returned HTTP 200 with genuine road geometry:

| Origin → destination | Distance | Estimate | Geometry points | Maneuvers | Request latency |
|---|---:|---:|---:|---:|---:|
| Nsukka → Enugu | 75.271 km | 6,139 s | 1,146 | 18 | 726 ms |
| Ikeja → Victoria Island | 29.920 km | 2,499 s | 559 | 14 | 537 ms |
| Wuse → Maitama | 4.500 km | 569 s | 99 | 10 | 360 ms |
| Enugu → Onitsha | 103.386 km | 6,447 s | 1,121 | 14 | 422 ms |

Actual map tiles, rendered route features, camera pan/zoom/recenter and responsive layout were checked. GPS movement, rerouting, restoration and arrival scenarios used controlled/simulated location input. No physical driving/GPS accuracy claim is made. The end-to-end charging journey used explicitly Demo stations; it is not evidence of a connected physical charger.

### Automated verification

| Check | Result |
|---|---|
| Backend TypeScript and production build | PASS |
| Existing backend catalogue/Advisor unit suite | 33 PASS |
| Auth, session-integrity and station unit checks | 11 PASS |
| Actual isolated HTTP/Mongo integration | 1 PASS; no mocked database |
| Broad browser acceptance | 75 PASS, 2 explicit opt-in skips, 0 failures |
| Recognition timeout/vehicle regression follow-up | 9 PASS |
| VIN and authentication follow-up | 6 PASS |
| Recovery binding/retry regression | 1 PASS |
| Final auth transition/visual rerun | 6 PASS; executed after the form correction |
| Frontend TypeScript, lint and production build | PASS; known warnings below |
| Isolated launcher configuration/process checks | 5 PASS |
| Both repositories `git diff --check` | PASS |

Counts are separate executions with overlapping coverage; they are not a claim that their sum represents unique test cases. Existing meaningful browser coverage was updated to the approved navigation, modal, session and account contracts rather than disabled to obtain a passing result.

Known build warnings: one pre-existing unused ESLint-disable directive in `public/mockServiceWorker.js`, large Mapbox/application chunks and stale baseline-browser-mapping metadata. No dependency changes were made to suppress them. Some fixture tests deliberately abort provider requests or inject 401/503 responses; those are expected test inputs. They are distinguished from uncaught browser exceptions and failed real provider requests in the evidence.

Commands used include `npm.cmd run typecheck -- --pretty false`, `npm.cmd run build -- --pretty false` and `npm.cmd test` in the backend; the existing tsx runner executed the additional auth/integrity/station tests and opt-in isolated integration test. In the frontend: `npm.cmd run lint`, `node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit --pretty false`, `npm.cmd run build -- --configLoader runner` and `npm.cmd run test:e2e` with bounded suite/grep selections. Browser runs used the existing loopback frontend and dedicated QA CDP browser; no duplicate application server was started for tests. `git diff --check` was run separately from each repository root.

## Visual review

The review archive contains native-resolution production screenshots, an offline START.html gallery, a state/viewport manifest, and paired comparisons with the approved Gate 2B Palette B references. These are screenshots of the implemented React application, not substituted prototype renders. Desktop 1536×1024, tablet 768×1024, mobile 390×844 and narrow 320 px layouts include vehicle switching, additional review, long labels, session states, authentication and errors.

Live application screenshots are separated from fixture-driven application screenshots. Full-page supplements are explicitly distinguished from viewport captures. Actual image dimensions are recorded rather than inferred from filenames. The earliest live onboarding capture used the browser's default viewport and is labeled accordingly in the manifest.

Rendered inspection retained the approved composition and compact navigation. Real cartography, dynamic content, unavailable measurements and the authorized multi-vehicle controls differ intentionally from illustrative prototype data. The gallery provides full PNGs so typography can be inspected without relying on contact-sheet thumbnails.

Final package inventory: **320 application screenshots and 48 native-resolution reference comparison sheets**. The offline gallery rendered successfully with **740 relative asset/report links, zero missing assets and zero uncaught browser errors**. Its overview and preview are included. These counts describe saved evidence, not unique test cases.

## Preservation, configuration and remaining limitations

- Exact file inventory is in `SESSION_3_CHANGED_FILES.md`, computed against the pre-edit Session 3 file-hash snapshot rather than attributing the entire existing Git diff to this session. No baseline file is missing.
- Package files, lockfiles, mock service worker and backend recognition implementation were preserved byte-for-byte against that snapshot. Existing auth work was retained with the narrowly described recovery guard added.
- No environment file, production database, Atlas restriction, TLS setting or existing credential was changed. No migration, deletion, commit, push, repository consolidation or deployment was performed.
- The local isolated backend remains started with `npm.cmd run dev:isolated`; the current review frontend is on port 5174. The ordinary original-database startup command was not used for acceptance.
- Physical GPS/driving, a real charger connection/telemetry and recovery email delivery remain unverified/unavailable external acceptance work. No paid service/subscription was added. Two bounded calls to the existing recognition provider were made; provider billing was not inspected.
- Temporary DNS fallback depends on the configured public resolvers being reachable and should not be mistaken for a permanent fix to the owner's network resolver.
- Browser automation used installed Chrome through dedicated QA profiles after installed Edge launch proved unreliable. No browser download or package installation was required.
- Live provider recognition was verified by make/model/year. VIN normalization, response handling and explicit confirmation were fixture-tested; a further paid live VIN request was not made.
- Raw browser traces and error snapshots were excluded: Mapbox feedback URLs can contain its intended public browser token. Packaged text is sanitized and scanned for token/connection-string patterns. No credential rotation or account-restriction change was performed. This package scan is not a claim that every historical artifact outside the package was audited.
- A Vite instance once served an empty stale transformed module despite correct source. Restarting only that QA-owned Vite process restored it; this was a development-server cache/process condition, not a new application feature.

## Owner acceptance

Review the ZIP's START.html, then check the real application with a development account: switch vehicles, add/review one only if desired, reload the selected vehicle, verify old Activity retains its original vehicle, and inspect mobile navigation. Physical road use and live charger behavior require separate real-world acceptance. Session 3 implementation and software acceptance are complete subject to the documented external limitations. Gate 11 remains untouched.
