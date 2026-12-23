# Station panel, in-app directions and licensed vehicle images

## Owner instruction recorded

The owner explicitly instructed that **Get directions must open EV-LITE's in-app navigation page, where the user can navigate to the destination. It must not automatically redirect to Google Maps.** External navigation is an explicit secondary option only.

The earlier selected-station handler opened Google Maps whenever a station lacked usable coordinates or route preparation failed. That branch made the existing in-app guidance engine difficult to reach for address-only listings. The handler now enters `/dashboard/navigation?station=<id>` for every genuine station. The navigation page retrieves the current server-owned listing, resolves a destination when supported, requests a real road route, and requires **Start navigation** before GPS guidance. Failed address/road lookups stay in EV-LITE with retry controls. No straight-line substitute is created. Demonstration stations remain excluded from live navigation.

Journey restoration uses the same in-app route preparation, followed by deliberate confirmation. Existing GPS progress, turn instructions, rerouting, arrival detection and station/vehicle session handoff remain in the active navigation implementation. External Maps is available only through an explicit overflow/Other options selection.

## Station panel

- Station name and address, two equal-height actions: Get directions and secondary Start session.
- Retry location, Copy address, Report incorrect information and explicit external maps in the overflow menu.
- Additional source/access/hardware information inside expandable Station details; missing power, connectors, distance and tariff are omitted.
- Missing destinations leave the map available. Session creation still goes through server session-options validation.
- On mobile, a selected panel has enough height for a long public station name/address and both actions while retaining map space. The station list keeps its existing partial-sheet height. A viewport-bound regression assertion checks that the action row is not clipped.

## Shared image service

`GET /api/vehicle-images/resolve?make=...&model=...&year=...&trim=...` requires the existing authentication middleware. It accepts only public vehicle identity. VINs, owner IDs, account information and arbitrary URLs are rejected or never forwarded. Responses are `ready`, `pending` (HTTP 202), or `unresolved` with a bounded retry time.

Priority is the existing reviewed EV-LITE asset manifest, an approved persistent identity match, validated catalogue source files, then automatic Wikimedia discovery. Exact public Commons categories are checked without relying on full-text search order. A single unambiguous Wikidata identity can supply public labels/aliases, a Commons category and image candidates. Every file independently passes Commons identity, exterior-photo, resolution, MIME, licence, attribution and year/generation checks. Ambiguous identity, unsupported licences, unknown generation and unmatched body variants remain unresolved. Capture dates never establish model year. Representative images do not claim exact-trim or manufacturer verification. File licences and attribution are checked individually, following [Commons reuse guidance](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia).

Approved binaries are content-addressed in `backend/.local/vehicle-images`, served by `/vehicle-images`, and deduplicated by content hash. Licence, photographer, source page, identity evidence, match status and verification date are stored in `VehicleImageResolution`. Credits are available at `/vehicle-image-credits`. The existing `.local` ignore policy excludes downloaded binaries. Production persistence/backup of this local directory must be provided by the deployment; the service introduces no paid storage provider.

MongoDB's unique `_id` scopes work by canonical public identity. Leases prevent simultaneous workers from overwriting one another; an expired worker cannot finalize without its lease token. A separate provider lease spaces requests across workers, honours numeric/HTTP-date Retry-After, and records public stage/error codes only. In-process requests/downloads are deduplicated; negative identity results persist for seven days, temporary provider failures for one hour. Transport failures also pause the shared provider. Negative caches from an older validation-policy version are eligible for one new evaluation after a parser correction; approved ready assets remain cached. No application request blocks on a provider lookup. Images remain optional.

Saved confirmed profiles are backfilled after backend readiness. Only public identity fields are read; profiles, recognition history, user-confirmed specifications and generic battery classifications are not rewritten. Recognition triggers the same resolver. Automatic AI-generated vehicle photographs are no longer requested. Historical generated files are preserved but are not used as verified matching-photo fallbacks.

The frontend's shared query/resolver is used by recognition/review, the Vehicle showcase/profile modal and the saved-vehicle picker/More cars. Switching identities clears the previous image. Approved original imagery remains available while unknown models show a small vehicle glyph.

## Resumable development commands

Run from the consolidated repository. These commands reuse the existing isolated configuration and refuse a database other than `evliter_dev`; each connection checks the actual database name and ping. They never use the original database as a fallback.

```powershell
npm.cmd run images:audit -- --report ../../EVLiter-QA-Evidence/station-images/catalogue-final.json
npm.cmd run images:enrich -- --report ../../EVLiter-QA-Evidence/station-images/catalogue-final.json
npm.cmd run images:enrich -- --limit 25 --report ../../EVLiter-QA-Evidence/station-images/catalogue-final.json
```

The default job inventories every supported model/configuration, including saved public identities, and persists checkpoints. Re-running skips ready results and unexpired negative caches. Provider backoff pauses enrichment safely; the report retains unsearched entries as `not-yet-enriched`. `--retry-temporary` is an explicit operator retry for temporary provider failures after their cause is corrected. This is not a guarantee of complete image availability.

An owner-reviewed source can be ingested through the same generic pipeline, without adding a vehicle-specific source-code entry:

```powershell
npm.cmd run images:enrich -- --make FangChengBao --model Bao5 --year 2024 --review-source File:Fangchengbao_Bao_5_front01.jpg --confirm-generation
```

The supplied Bao 5 CC0 file passed live metadata and binary checks and was stored with its photographer and source link. It is labelled an owner-reviewed representative model image; its capture date does not prove model year or trim.

Live Commons metadata also exposed two parser defects during implementation: canonical Creative Commons licence URLs may omit a trailing slash, and large-image thumbnails are served from the official `thumb.wikimedia.org` CDN. Both URL forms are now supported. Only the two explicit official Wikimedia image hosts are permitted; HTTPS, licence, identity and quality checks remain enforced. Returned thumbnail dimensions, rather than original-file dimensions, are retained when a thumbnail is stored.

## Verification evidence and limits

Evidence is outside application assets in `C:\Users\Admin\Desktop\Work\EVLiter-QA-Evidence\station-images` and timestamped shared-shell QA directories. The owner-facing application remains `http://localhost:5175`, API `http://localhost:3001/api`, started with `npm.cmd run dev` from the consolidated root.

### Actual catalogue coverage

`catalogue-final.json`, captured on 22 December 2026 at 14:32 UTC, inventories **260 supported catalogue models, 262 catalogue/saved model identities, and 853 configurations**. It read only public identity columns from 30 confirmed profiles, including the two new synthetic QA profiles. The report contains every model/configuration and its actual result; it is not a sample of selected manufacturers.

**Ten models / 27 configurations** had approved existing or persistent images at that checkpoint. The remaining counts were: 703 not yet enriched, 115 due for validation-policy recheck, five requiring year/generation review, two provider-rate-limited, and one without a validated licensed candidate. The 27 ready results comprise ten existing reviewed assets and seventeen validated source results. An earlier resumed run processed nine configurations before HTTP 429. After the cooldown, a bounded batch processed another seven before Commons returned `cirrussearch-too-busy-error` (an API error within HTTP 200). The job retained checkpoints and respected provider backoff. **Image coverage remains partial.** Run the documented resumable command to continue after the provider recovers; unresolved results keep the minimal fallback. The audit itself evaluates coverage for the entire inventory, while discovery has not yet searched the 703 entries explicitly marked not yet enriched.

Automatic discovery also approved **2020 Honda e** independently of the supplied Bao 5 source: `File:2020_Honda_E_Advance_black.jpg`, photographer MrWalkr, CC BY-SA 4.0. It retained the source/licence and representative-model status. A second CLI process reused the same content hash and verification date, demonstrating persistent reuse. Its saved synthetic public identity is included in the final inventory. The live backend served both Honda and Bao binaries with HTTP 200 and matching approved SHA-256 hashes; `/vehicle-image-credits` included both credits, and the unauthenticated resolution API returned HTTP 401.

### Checks actually executed

| Check | Result |
| --- | --- |
| Backend `npm.cmd test` | 99/99 passed |
| Focused image-policy suite after the final CDN/licence/body-variant corrections | 7/7 passed |
| Backend `npm.cmd run typecheck -- --pretty false` | Passed |
| Backend `npm.cmd run build -- --pretty false` after final backend changes | Passed |
| Frontend TypeScript `tsc --noEmit -p tsconfig.app.json --pretty false` | Passed |
| Frontend `npm.cmd run lint` | No errors; existing unused eslint directive in `public/mockServiceWorker.js` |
| Frontend `npm.cmd run build` | Passed; existing warning for bundles larger than 500 kB |
| Focused station/image, navigation and Nigeria Playwright regression run after the in-app clarification | 18/18 passed |
| Additional Session 1 navigation progression/restoration/arrival regression | 1/1 passed |
| Final station/image Playwright rerun after correcting mobile action visibility | 4/4 passed, including long station names/addresses at all three viewports |
| `git diff --check` | Passed; line-ending conversion notices only |

The final unchanged frontend build command initially hit a Windows sandbox read denial while esbuild traversed junction-linked dependencies. Re-running the same command with the required filesystem access passed (2,058 modules, 5m 34s). No Vite, package, dependency or environment change was made to address that host restriction. The final lint rerun again had zero errors and the existing mock-service-worker warning.

The 18-test browser run and additional arrival test use controlled station/vehicle/authentication/road/GPS fixtures and block Mapbox requests. They verify responsive layout, one primary in-app directions entry, route preparation, explicit Start navigation, restoration, error/empty handling, optional connector handoff, and identity-specific imagery. They do **not** establish physical GPS or live road-provider operation. Their screenshots are in `shared-shell-2026-12-22T09-28-53-684Z-14ba189b` and the subsequent Session 1 QA evidence directory. Final panel screenshots and the four-test rerun are in `shared-shell-2026-12-22T14-24-23-070Z-102c99eb`. The local `station-images/index.html` gallery links the final panel, actual backend image/session checks, and real-provider route screenshots with their test scope clearly labelled.

### Connected application acceptance

A fresh actual MongoDB identity and ping check at 10:39 UTC confirmed **evliter_dev**, readyState 1, before any QA account/profile writes. One approved synthetic QA account and two minimal synthetic vehicles (Bao 5 and Honda e) were used. No existing owner account was used or changed. The following actual browser/API checks passed without mocked backend responses:

- Registration and mandatory onboarding, explicit review/confirmation, then creation of the synthetic Bao 5 profile without an AI request.
- Approved Bao 5 image, CC0 attribution and representative-model status served by the canonical backend.
- Images displayed in the saved Vehicle page and shared profile modal; they survived refresh without re-registration.
- Real vehicle switching between Bao 5 and Honda e retained the correct identity-specific image; picker thumbnails were correct.
- All 22 server-owned station listings were returned. The compact selected-station panel exposed secondary tools through its overflow menu.
- External Maps opened only when its explicit secondary menu item was chosen. The outbound page request was blocked after verifying the destination; external Maps rendering was not tested.
- Real session-options validation retained the selected station and Bao 5 vehicle. No charging-session record was created.
- Desktop 1536×1024, tablet 768×1024 and mobile 390×844 screenshots and horizontal-overflow checks were captured for review, Vehicle, profile modal, vehicle picker, selected station and session handoff.

The first combined live harness timed out before it selected the route-test station and made **zero** Mapbox requests. Its temporary authenticated browser context was closed when that harness stopped; another account was not created to replace it. `live-results.json` retains that partial run honestly, including the passed authenticated checks and its timeout.

The separate `live-navigation-results.json` check subsequently **passed** through the actual application using controlled browser authentication, the unmodified canonical station registry, simulated GPS, and **real Mapbox responses**. It performed no database writes. This is live provider/UI evidence, not a claim that authentication was live in that particular browser context:

- Get directions opened `/dashboard/navigation?station=ng-qoray-ilupeju`; it opened no external map.
- Mapbox returned HTTP 200 / `Ok` using `mapbox/driving-traffic` from latitude 6.54, longitude 3.35 to the published Qoray Ilupeju site coordinate (6.5555625, 3.366421875).
- Actual route: **4,439.21 metres**, **900.159 seconds**, **128 geometry points**, **15 maneuvers**, **1,456 ms** captured response latency.
- One live basemap reached idle and rendered the road geometry. Desktop, tablet and mobile screenshots were captured without horizontal overflow.
- Explicit Start navigation opened EV-LITE guidance with the returned road instructions. The second map surface's requests were blocked to respect the one-map allowance; those guidance screenshots therefore verify live-route instructions but not a second live basemap.
- **One map load and one driving request** were used, within the authorized one-map/two-route cap. No geocoding request was made. No application page errors or failed local requests were recorded in this check.

Physical driving, moving-device GPS accuracy, and a single uninterrupted authenticated-backend-to-live-route journey remain unverified. Existing mocked GPS regressions cover progression, rerouting, restoration, arrival and session handoff; they are not physical-driving evidence.

An earlier automatic approval-review attempt was blocked by workspace credits; no alternative bypassed it. A later normal approval-review attempt succeeded and allowed the above live acceptance run.

### Runtime and preservation

One source-triggered backend watcher reload failed with MongoAPIError, readyState 0, while Vite remained available. A single controlled restart through the unchanged canonical root launcher restored the backend. A subsequent independent connection check confirmed evliter_dev, readyState 1 and ping success; the frontend, licensed binaries and credits endpoint returned HTTP 200. MongoDB configuration, TLS validation, credentials and environment files were not changed.

The final complete Git inventory and baseline comparison found **19 targeted modified files and 18 new task files**, preserved 381 other canonical files unchanged, and found no baseline file missing. All 262 frontend and 126 backend baseline files in the two original repositories had identical content hashes, with no added or missing files there. The canonical HEAD remained `fc7ee1178101a415d7fb8572d7ed437f9d6326d4`. No commit, push, reset, stash, production access or dependency installation was performed.

## Exact task file inventory

The following inventory is relative to the captured task baseline; many of these files already contained unrelated uncommitted work, which was retained.

| Files | Reason |
| --- | --- |
| `frontend/src/components/stations/SelectedStationPanel.tsx` (new); `frontend/src/components/stations/StationVerificationDetails.tsx`; `frontend/src/pages/dashboard/chargingStationsPage.tsx` | Compact selected panel, optional information, controlled report dialog and primary in-app directions handoff |
| `frontend/src/components/navigation/NavigationRouteSetup.tsx` (new); `frontend/src/pages/dashboard/navigationPage.tsx`; `frontend/src/components/navigation/RoutePreviewPanel.tsx`; `frontend/src/services/map/stationDestination.ts`; `frontend/src/styles/mobility.css` | Dedicated in-app route preparation, explicit navigation start, recovery, concise statuses and responsive panel positioning |
| `backend/src/models/VehicleImageResolution.ts`; `backend/src/models/VehicleImageProviderState.ts` (both new) | Persistent image results, identity/provider leases, negative cache and rate-limit state |
| `backend/src/services/vehicleImages/identity.ts`; `commons.ts`; `wikidata.ts`; `publicFetch.ts`; `resolver.ts` (all new) | Public identity normalization, licensed discovery/validation, bounded fetching and content-addressed cache/backfill |
| `backend/src/routes/vehicleImages.ts` (new); `backend/src/index.ts` | Authenticated resolver endpoint, static approved image serving, credits and background backfill after readiness |
| `backend/src/services/carRecognitionService.ts` | Trigger shared photo resolution; stop automatic AI-generated vehicle-photo requests |
| `backend/scripts/enrich-vehicle-images.ts`; `scripts/enrich-vehicle-images.mjs` (new); root `package.json` | Isolated resumable catalogue enrichment/audit commands |
| `frontend/src/services/api/modules/vehicleImages.ts`; `frontend/src/services/hooks/vehicleImages.ts`; `frontend/src/components/vehicles/VehicleThumbnail.tsx` (all new) | Shared typed API/query and thumbnail integration |
| `frontend/src/components/vehicles/VehicleImage.tsx`; `frontend/src/components/vehicles/SavedVehiclePicker.tsx`; `frontend/src/services/hooks/resolvedVehicle.ts`; `frontend/src/utils/vehicleImages.ts`; `frontend/src/pages/dashboard/aiCarRecognitionPage.tsx`; `frontend/src/pages/dashboard/vehicleOnboardingPage.tsx` | Identity-specific shared image resolution, review/picker surfaces, attribution and minimal honest fallback |
| `backend/src/services/vehicleImages/vehicleImages.test.ts` (new); `backend/package.json` | Image validation/privacy/backoff regression tests added to the existing test command |
| `frontend/tests/e2e/station-images.spec.ts` (new); `frontend/tests/e2e/navigation.spec.ts`; `frontend/tests/e2e/nigeria-corrections.spec.ts`; `frontend/tests/e2e/session1.spec.ts` | Responsive panel/image/in-app navigation regression coverage and updated expectations |
| `docs/STATION_PANEL_AND_VEHICLE_IMAGES.md` (new) | Owner instruction, implementation, operational commands, file inventory, actual coverage and verification limits |
