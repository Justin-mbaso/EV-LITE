# Nigeria research corrective implementation and verification

This report covers the owner-supplied research ZIP and `CODEX_DIRECTIVE.md`. It supersedes earlier station-coverage statements in the dated readiness report. No new planning gate, prototype, deployment, commit, dependency installation, environment edit or database migration was performed.

## Result and acceptance boundary

The corrective code is implemented. The running frontend is at **http://localhost:5175**. Its existing application layout and Electric Road branding are retained.

**Live database acceptance remains blocked.** The restricted configuration targets `evliter_dev`, but a connected database identity could not be verified: all three Atlas nodes resolve and accept TCP connections, then terminate certificate-validated TLS with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR`. The same stage fails in Node and Python before MongoDB authentication. The owner confirmed an active cluster and enabled current IP; an absent allowlist entry is therefore not an established explanation. No production fallback, TLS weakening, credential replacement or database writes were attempted. The reason for the remote TLS alert remains unconfirmed.

## Confirmed defects and corrections

- Dependent vehicle fields were reset from raw keystrokes. A shared controller now separates editable text, committed identities and debounced requests, forwards cancellation, preserves focus, and avoids stale suggestions. Browser tests additionally exposed and corrected completed-year commitment and rapid make switching while a dependent query was pending.
- The saved-image resolver had no Geely EX2 asset. Five genuine licensed photographs are now served locally for Geely EX2 2025, BYD Dolphin 2025, Hyundai IONIQ 5 2024, Volvo EX30 2024 and BMW i4 2022. The same resolver supports saved profiles, switcher, onboarding, recognition results and history. Unknown models retain a neutral fallback. The Geely photograph depicts Max and is labelled a model reference; it supplies no Base-trim specifications.
- The map could refuse initialization when no station had coordinates. It now has a display-only Nigeria overview independent of station data. Manual camera handling remains intact. Empty route data is a valid empty GeoJSON feature collection, never an invalid or invented line.
- Address-only stations could not start a preview. Explicit address resolution now uses temporary Mapbox v6 results, quality checks and endpoint validation. Failed matches retain destination-specific external Maps links and address copy. An unresolved destination no longer asks the user to repair it by entering an origin. Temporary geocodes and route plans remain in memory; persisted journey recovery retains identifiers only.
- The registry was too small and treated all coordinates/specifications alike. It is now a curated projection of the supplied evidence, with stable IDs/aliases, fact provenance, dated hardware/tariffs/hours, coordinate precision and an excluded research backlog. Consumer “Operator listed” badges were removed. Generic CCS/GB-T search categories include their subtypes without changing conservative compatibility rules.
- Manual session setup required a plug claim even when it was unknown. Eligible real listings now offer an explicit unknown-connector record option. The server still revalidates station eligibility, ownership and the selected vehicle. An unknown connector cannot claim a connector type or compatibility. Existing response envelopes, idempotency, recorded durations, user-reported values and immutable history remain intact.

## Catalogue and imagery evidence

Twenty genuine configurations across twenty manufacturers were selected from the already retrieved, pinned OpenEV v1.24.0 release and tested alongside the earlier corpus. They include Geely EX2, BYD Dolphin, IONIQ 5, MG4, EX30, BMW i4, VW ID.4, Mercedes EQE, Nissan LEAF and Tesla Model 3. The pinned release lacks Kia EV6; manual entry remains available rather than inventing an entry. Existing AFDC tests retain the limited 2023 U.S. Tesla AWD/RWD grouping semantics.

MG/MG Motor and VW/Volkswagen identity abbreviations are normalized. The Geely EX2/Xingyuan model alias is supported, consistent with [Geely's manufacturer announcement](https://www.geely.com/en/news/2025/geely-auto-brazil-launch-geely-ex2). No alias establishes market, trim or battery equivalence. Existing generic capacities are never reclassified as gross or usable.

All five photographs were actually downloaded, decoded, optimized and loaded from the running frontend with positive natural dimensions. Browser tests verified distinct images, switching and reload. Attribution, source pages, license links and modification notices are in `frontend/public/vehicles/IMAGE_CREDITS.json`; share-alike derivatives retain their source licenses. Source images came from the supplied Wikimedia Commons references plus a vetted BMW i4 photograph. No image service was purchased. The owner's existing Geely database record itself was not accessed because of the TLS blocker.

## Station disposition and location policy

| Disposition | Count | Handling |
| --- | ---: | --- |
| Reported facilities in consumer discovery | 22 | Source-backed listings; no live uptime or physical-access guarantee |
| Hold / ambiguous / insufficient evidence | 26 | Research backlog, excluded from discovery |
| Restricted / institutional / unsuitable consumer access | 4 | Excluded from discovery |
| Existing demonstration listings | 10 | Kept separate from real discovery and live routing |

Only Qoray Ilupeju has a persistent site-level point in this curated projection. It was decoded from the independently published operator location code in the [Qoray FAQ](https://qoraymobility.com/faq), not copied from Google. Its charger entrance remains unverified. Other listings retain unknown coordinates unless a user interaction obtains an acceptable temporary address match.

CASS retains the old `ng-possible-evs-abuja` identifier; Sheraton and Marriott also retain their older stable IDs and accept research aliases. Awolowo/Jara are not silently merged; the unresolved Awolowo lead remains held. Historic session snapshots and database documents were not changed. Charger counts are not advertised as free ports. Unspecified Tesla connector labels are not mapped to NACS. Mixed AC/DC prices do not become one authoritative session tariff.

The supplied ten charger place links were opened: nine resolved to matching headings; JEMAG remained inconclusive. This is external-link verification, not proof of charger operation. Qoray hardware/tariffs/hours retain their supplied dated source attribution; a fresh independent rendering of its detailed hardware page was not established. No Google coordinates or reviews were used as persistent Mapbox station data.

## Actual live Mapbox evidence

The approved allowance was fully used: **3 map loads, 8 geocode requests and 4 driving-route requests**. No further provider requests were made after that limit.

| Destination | Live result | Geometry / maneuvers | Endpoint check |
| --- | --- | --- | --- |
| Qoray Ilupeju | 2,094.513 m; initial 387.168 s estimate | 58 points; 9 maneuvers | 6 m from independent site point |
| Qoray Marina | 5,683.746 m; 915.704 s estimate | 138 points; 11 maneuvers | 0 m from temporary matched destination |

Origins were explicit simulated GPS positions near the destinations, not physical measurements. Later Ilupeju UI requests returned the same 58-point road geometry with refreshed duration estimates. Desktop/mobile screenshots visibly show the real blue road route, basemap, station destination and route estimates. The route geometry is provider supplied, not a straight-line fallback.

CASS/FCT, AOEV/Ogun, UNN and a later NNPC address attempt did not establish an accepted live driving destination in this run. Some address requests returned no acceptable match or an unavailable result. Their external Google Maps options remain available. The precise reason for every unavailable address response is not established; cross-region Mapbox coverage is **partial**, not accepted as complete.

The legacy map debug attributes for rendered/source feature counts remained zero despite a visibly rendered route. The raw follow-up JSON also retained a blocker field from an earlier attempt. Those are diagnostic-evidence limitations; the actual screenshots were inspected and are the visual evidence. No passing counter assertion is claimed.

## Verification performed

- Backend `npm.cmd test`: **92 passed**, including actual source-data normalization, aliases, registry dispositions, schema validity, connector categories, null/zero provenance and existing ownership/idempotency contracts. Provider/network boundaries in these unit tests are fixtures.
- Backend typecheck and production build: passed.
- Frontend production build, including TypeScript: passed. One sandboxed esbuild attempt was denied directory access; the same command passed outside that sandbox without configuration changes.
- Frontend lint: zero errors; existing unused eslint-disable warning in `public/mockServiceWorker.js` retained. Existing large-bundle warnings remain.
- Responsive Playwright checks exercise actual rendered code with explicit fixture authentication/data. They cover stable typing, delayed responses, manual fallback, image decoding/switch/reload, review without auto-save, discovery/filter/error states, route/GPS simulations, manual-session handoff, reported zero values, end/history and Activity. Exact latest case results and original runner JSON are linked in the local review package.
- Actual Mapbox basemap and driving responses were checked separately from those fixtures. No live database persistence or account/session acceptance is claimed.
- `git diff --check`: passed with line-ending notices. No automated formatting or fixes were run.

Some early browser failures were obsolete disabled-preview assertions; those were updated to the approved fallback behavior. One concurrent-run navigation timeout passed in isolation. A new console-recorder API typo was corrected in the test code. The raw runs remain available; results are not presented as one uninterrupted green run.

## Preservation and remaining work

SHA-256 comparison preserves all source files in both original repositories. In the consolidated repository, only the scoped corrections and their tests/assets/report differ from the pre-task snapshot; no files were deleted. Authentication, original environment files, branding and unrelated existing work were preserved. No accounts were created, no existing user records were queried or modified, and no migrations or index provisioning were run during this session.

Required owner-side follow-up is to resolve the isolated Atlas TLS alert on the current cluster/network, using the sanitized diagnostic evidence and Atlas support or a known trusted network. Do not broaden access to all IPs or disable certificate validation. Once the backend can independently verify `evliter_dev`, the opt-in live acceptance flow can verify persistence and the existing saved Geely record. Physical-device GPS, native Maps handoff and charger entrances remain unverified. Additional Mapbox QA beyond the exhausted allowance needs a new authorized usage budget.

[Open the ten-image local review gallery](../../EVLiter-QA-Evidence/nigeria-research-4c0aa628/START.html) · [Exact task file inventory](../../EVLiter-QA-Evidence/nigeria-research-4c0aa628/FILE_INVENTORY.md) · [Latest browser results](../../EVLiter-QA-Evidence/nigeria-research-4c0aa628/latest-browser-results.json) · [Safe TLS evidence](../../EVLiter-QA-Evidence/nigeria-research-4c0aa628/tls-preflight.json)
