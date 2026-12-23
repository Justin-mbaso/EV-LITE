# EV-LITE real-world readiness upgrade

Implementation and verification: 21 December 2026. This extends the consolidated application; it does not replace its architecture or approved interface. Production was not accessed. Existing Electric Road branding and the original repositories are preserved.

## Causes and corrections

1. **Catalogue download failure.** The configured unversioned OpenEV release asset returned HTTP 404. The verified v1.24.0 asset returns HTTP 200 and contains 1,189 records from 65 manufacturers. The provider now pins that version, retains its attribution, reuses its in-process cache and refreshes older catalogue-cache coverage. A live cold request also exceeded the old 10-second deadline; the bounded download allowance is now 25 seconds, with a corresponding client allowance and a manual retry control.
2. **Missing structured discovery.** Existing forms had free-text inputs but no make/model/year/trim suggestion endpoint. Authenticated `/api/vehicle-specifications/options` now derives dependent suggestions from the same catalogue, including the existing AFDC Tesla supplement. Free-form entry remains available. Parent changes clear dependent selections. Unavailable suggestions do not trap the user or discard entered values.
3. **Recognition and image uncertainty.** Known model lookups now use structured catalogue records first; VIN lookup first uses NHTSA vPIC. Ambiguous variants remain unselected. Malformed AI results no longer create an Unknown vehicle with the current year or a generated Unknown-car image. Identification-source metadata distinguishes catalogue, VIN registry and legacy AI results. Existing AI capability remains a fallback; no paid AI request was used during verification.
4. **Unrelated image fallbacks.** Saved-vehicle presentations now require an exact make/model/year identity for catalogue or local imagery. Unverified generated recognition images remain in recognition history and are not automatic saved-profile fallbacks. The existing 2023 Tesla Model 3 cutout is only eligible for that model/year. Other vehicles receive an intentional unavailable state when no matching licensed asset exists. Licensed image coverage is smaller than specification coverage.
5. **Demonstration-only station data.** Discovery previously returned ten fictional locations. A server-owned, source-attributed Nigerian registry now separates reported installations from these stable demonstration records. The default discovery scope is real installations; demos require an explicit filter selection. Legacy demo-session identifiers and history remain supported.
6. **Missing owner reports.** Session energy and cost correctly remained unavailable without telemetry, but there was no separate place to record a receipt or charger reading. Nullable `reportedEnergyKWh`, `reportedCost`, `reportedCurrency` and `reportedAt` now store explicit owner reports. They never change `metricProvenance`, measured energy, measured cost or average power. Activity exposes separate reported totals and coverage counts, while preserving its measured-data semantics.
7. **Navigation edge cases.** Existing Mapbox routing, road geometry, GPS progression, turn instructions, off-route rerouting and restoration are retained. Malformed interior geometry is rejected rather than joined across an invented segment. Failed real driving routes cannot offer a demo substitute. GPS fixes must have valid coordinates, timestamps and accuracy; silent stale fixes lose tracking status. Arrival requires proximity to both the supplied destination and the provider-snapped endpoint. Arrival/manual-start links carry the selected vehicle ID, which the server revalidates.
8. **Optional location serialization.** An offline Mongoose document probe confirmed that an unset nested station location appeared as `{}`, failing the response schema. The session mapper now omits incomplete/nonfinite coordinates and preserves genuine zero coordinates. A regression covers both cases; stored records are unchanged.

## Vehicle sources and coverage

- [OpenEV Data v1.24.0](https://github.com/open-ev-data/open-ev-data-dataset/releases/tag/v1.24.0): active, reusable CDLA-Permissive-2.0 integration. Covers international manufacturers and Chinese-market variants. It is community-maintained, not blanket manufacturer verification. Markets, connector variants, rated-cycle ranges, gross capacity, usable capacity and unspecified capacity stay distinct. Twenty unchanged source records across twenty makes are retained as attributed regressions.
- [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/): active VIN identity decoder. A live Tesla model-list request succeeded. US manufacturer-registration coverage does not establish complete coverage for Chinese domestic imports. Missing battery and charger specifications remain unknown; failed/incomplete decodes can continue through the existing recognition/manual-entry flow.
- [vPIC coverage FAQ](https://vpic.nhtsa.dot.gov/api/home/index/faq): explicitly limits foreign-vehicle coverage to manufacturers registered for the US market. A successful model-list check is not a successful live VIN-decode test.
- Existing U.S. DOE AFDC 2023 Tesla AWD/RWD groupings remain supported. They do not identify an exact Tesla trim. Existing owner-confirmed fields and generic capacities are not rewritten or reclassified.
- [EV Database licensing](https://ev-database.org/data-services-api): evaluated, not integrated. API/export licensing requires a commercial agreement; automated collection and image hotlinking are not authorized by its small-scale-use terms. No scraping, purchase or credential setup was performed.

The regression corpus includes Tesla Cybertruck, Nissan Ariya, BYD Dolphin, MG Cyberster, Geely EX2, NIO EC6, XPeng G6, Changan Deepal L07, Chery eQ7, Dongfeng eπ 007, Leapmotor B01, GAC Aion ES, GWM Haval H6 GT, Zeekr 001, Hyundai IONIQ 5, BMW i4, Volkswagen ID.3, Toyota bZ3, Volvo EC40 and Audi A6 e-tron, at their source-record model years. Coverage is not a claim that all are battery-only vehicles or sold in Nigeria.

## Nigerian infrastructure evidence

The registry contains **16 reported installations**. No entrance coordinates, plug types, tariffs or live availability have been established for these records. They intentionally have `location: null`, empty connector arrays and `navigationEligible: false`. Source review is not a field inspection. Unknown public access is shown explicitly and prevents session initiation at that listing. For sites reported open to individual EV drivers, manual app records require the owner to check the connector; they do not command a charger.

| Operator | Evidence and treatment |
| --- | --- |
| Qoray | Eight addresses appear in its [operator directory](https://qoraymobility.com/faq). Site-specific access conditions remain unknown. A separate Federal Palace Hotel installation appears in the [operator's site list](https://www.linkedin.com/posts/qoray-mobility_qoray-qoraymobility-electricvehicles-activity-7454892242118340608-hvtJ) and a [report quoting the operator/hotel about public access](https://nairametrics.com/2026/04/10/qoray-expands-ev-charging-network-with-new-station-at-federal-palace-hotel-victoria-island/). No hotel/address match is inferred to resolve conflicting street numbering. |
| Possible EVS | Its [charging service](https://www.possibleev.com/charging-service) explicitly includes individual drivers; an [independent report](https://234drive.com/where-to-find-functional-ev-charging-stations-in-abuja-today/) associates the Wuse 2 installation with its address. New depot ratings are not assigned to that older hub. |
| NNPC | A [commissioning announcement](https://nnpcgroup.com/insights/press-release-nnpc-retail-unveils-smart-self-service-station-in-abuja) identifies EV infrastructure at Bill Clinton Drive. Connector details and actual EV access conditions remain unconfirmed. |
| IBILE | [Radio Nigeria](https://radionigerialagos.gov.ng/lagos-inaugurates-nigerias-first-integrated-energy-hub-in-oshodi/) and [The Guardian](https://guardian.ng/news/sanwo-olu-commissions-nigerias-first-integrated-energy-hub/) report the Oshodi hub. Marked independently reported; fuel-retail access is not proof of EV-charger access. |
| NADDC | The agency identifies [four commissioned installations](https://naddc.gov.ng/public/achievements). [UNILAG](https://unilag.edu.ng/minister-of-trade-and-investment-commissions-naddc-electric-vehicle-charging-station-at-unilag/) and [UNN](https://www.unn.edu.ng/unn-keys-into-sustainable-development-goal-13-by-introducing-e-mobility-for-campus-shuttle/) provide additional institutional evidence. Campus/public vehicle access is not assumed. |
| SAGLEV | Its [technology description](https://www.saglev.com/about/technology) discusses charging infrastructure. Specific operating, publicly accessible sites require corroboration; retained as a research lead, not an invented consumer stop. |
| Egoras | The available [independent announcement](https://thenationonlineng.net/egoras-to-launch-blockchain-powered-ev-charging-station/) describes planned operation. It does not establish current operation or an entrance. Research lead only. |
| Roxettes | Its [charging-centre page](https://roxettesmotors.com/charging-center/) makes claims requiring independent confirmation and conflates vehicle/fuel categories. Research lead only; no inferred connectors or operational status. |

Authenticated corrections are queued as `pending` in `StationCorrection`. User submissions cannot change registry facts, verification status, coordinates or routing permission. No new correction-review screen was introduced.

No map-provider coordinates were copied into the registry. [Mapbox's temporary-geocoding rules](https://docs.mapbox.com/help/dive-deeper/understand-temporary-vs-permanent-geocoding/) restrict persistent reuse; current interactive geocoding remains transient. No permanent-geocoding purchase or provider restrictions were changed.

## Compatibility and persistence

- All existing vehicle/session routes, authentication, ownership checks and idempotency safeguards remain. New catalogue options, correction submission and user-report endpoints are additive.
- The vehicle connector enum now preserves GB/T AC and GB/T DC separately. Broad GB/T and CCS values cannot prove a specific plug match. Unknown station plugs are owner-reported rather than presented as published facts; known incompatibility remains disabled.
- Session creation revalidates the station and selected vehicle server-side. Client station prices, rated output and ownership are not authoritative. Session vehicle snapshots remain unchanged when the owner later switches vehicles.
- Unknown station coordinates are nullable in the station API. The frontend excludes them from map markers, distances and directions. Existing finite-coordinate stations retain their response shape.
- Legacy session reports are unavailable, not zero. An explicit reported `0` remains zero. Reported costs in different currencies are not summed as one amount. Measured aggregates remain separate and conservative.
- No migrations, existing-profile enrichment, credential changes, deployment, commits or pushes were performed. Catalogue cache records can be upserted during a real lookup; synthetic acceptance records are scoped to dedicated QA users and cleaned up afterward.

## Verification and limitations

Live evidence independently establishes `evliter_dev` through connection identity, readiness and ping, plus actual backend startup diagnostics on port 3001. The live browser flow passed structured recognition, explicit configuration confirmation, profile/catalogue persistence, cached retrieval, matching-image fallback, manual session idempotency, explicit zero readings, cross-user rejection, session ending, Activity and the correction queue. Synthetic account/session records were cleaned up.

The free-provider check passed all twenty configurations against the actual downloaded release, and NHTSA returned HTTP 200. Responsive screenshots cover desktop 1536×1024, tablet 768×1024 and mobile 390×844. Exact commands, final counts, screenshot paths and preservation evidence are collected in the external `EVLiter-QA-Evidence/readiness-upgrade` directory.

Mapbox traffic is mocked or blocked in automated tests to avoid unapproved charges. Navigation/GPS simulations do not establish physical driving performance. A device in the field, operator-confirmed entrance/connector/access evidence, and an owner-confirmed Mapbox usage allowance are required before claiming live Nigerian driving acceptance. Full licensed photo coverage and manufacturer-level verification remain external data requirements, not fabricated successes.

### Final checks actually executed

| Check | Result |
| --- | --- |
| Backend `npm.cmd test` | 68 passed; includes 20 attributed vehicle configurations and the new serialization regression. Expected Advisor failure-fixture warnings are part of passing tests. |
| Backend `npm.cmd run typecheck -- --pretty false` | Passed. |
| Backend `npm.cmd run build -- --pretty false` | Passed. |
| Frontend `node node_modules/typescript/bin/tsc -b --pretty false` | Passed. |
| Frontend `npm.cmd run lint` | Passed with one pre-existing unused eslint-disable warning in `public/mockServiceWorker.js`; no auto-fixes applied. |
| Frontend `npm.cmd run build` | Passed. Initial sandbox directory-access denial was resolved by running the same command outside the sandbox. Existing bundle-size warning remains. |
| Browser regression matrix | 52 distinct relevant cases passed across the initial run and targeted reruns: 43 existing regressions, 8 focused readiness cases, and 1 live isolated acceptance case. This is not a claim that the entire repository E2E suite was run. |
| `git diff --check` | Passed; Git issued LF/CRLF notices only. |
| Preservation snapshot comparison | Both original repositories' compared files remain unchanged. Existing branding files and unrelated work remain; onboarding was intentionally extended within its existing form. |

The initial broader browser run had 31 passes and 12 failures. Automation recovery and narrowly scoped fixture corrections resolved them: dedicated QA browser contexts were replaced, missing vehicle-list fixtures were added, the session-options fixture now matches the vehicle query parameter, and GPS-denial tests use mocked driving geometry instead of expecting the deliberately removed demo fallback. Assertions for consent, compatibility, ownership and route safety were retained. Subsequent runs covered each previously failing case successfully. No personal browser or application service was terminated during QA-browser recovery.

The final live acceptance run completed in about two minutes after independently checking database identity, readiness, ping and session uniqueness indexes. It used two new synthetic accounts, selected a real catalogue BYD Dolphin configuration, and created a manual app record against the reported-public Federal Palace listing. This validates app-record persistence and connector acknowledgement; it does not establish a physical visit or successful charging. Cross-user reporting returned 404, missing acknowledgement returned 400, and the same-key start returned the same record. Both synthetic users and their test-owned vehicles, recognitions, sessions and corrections were cleaned up. General catalogue-cache upserts remain intentionally reusable. Existing Tesla profiles and all existing user records were not modified.

### Evidence and changed files

Evidence root: `C:\Users\Admin\Desktop\Work\EVLiter-QA-Evidence\readiness-upgrade`.

- `START.html`: full-resolution desktop, tablet and mobile screenshot gallery, labelled by live isolated backend versus mocked API/GPS.
- `CHANGED_FILES.md`: exact task-only file inventory, compared with the pre-task snapshot. This separates pre-existing branding work from this upgrade.
- `browser-results-summary.json`: latest result for each of the 52 relevant browser cases, including the initial failure history.
- `provider-verification.json`: actual free-provider verification of 20 configurations and NHTSA model-list availability. A successful live VIN decode is not claimed.
- `isolation.json`, `preservation-after.json`, `screenshot-manifest.json`: database isolation, source preservation and full-resolution screenshot inventory.
- Final live browser run: `shared-shell-2026-12-21T12-19-23-234Z-a58d3bf6/live-readiness-results.json` in the QA evidence root's parent. Reports `evliter_dev` and successful cleanup, without credentials or user data.

No additional provider purchase is needed for the implemented catalogue or manual-record functionality. Remaining owner actions are to establish operator-approved entrance coordinates, connector/access details and source permissions; arrange physical-device/driving acceptance; and confirm an authorized Mapbox usage allowance before fresh live routing checks. Community catalogue coverage and matching licensed imagery can then expand through the same provider and identity contracts.
