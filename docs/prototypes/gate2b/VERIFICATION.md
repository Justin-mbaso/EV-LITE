# Gate 2B verification

**16 December 2026 · Standalone review only · Microsoft Edge 158.0.4370.61**

## Automated results

| Check | Result |
|---|---|
| Local Playwright capture | Passed. 45 states × 3 sizes = 135 primary views. 39 alternate palette views and 3 alternate rail views bring the viewport total to 177. |
| Interaction scenarios | 43 passed. Fourteen common scenarios at each of three widths plus one phone-specific sheet scenario. See [results.json](../../../../../EVLiter-QA-Evidence/gate2b-2026-12-16/results.json). |
| Contrast | All 24 selected combinations met their thresholds. The lowest tested text ratios were 4.97 to 1 for A and 4.94 to 1 for B. Field edges reached 3.48 and 3.72 to 1 respectively. This is a token sample, not a conformance audit. |
| Layout and resources | No detected document or checked-component horizontal overflow, missing image or unloaded Inter face. No detected central hit obstruction for tested controls or marker intersection with attribution. No browser errors, failed requests or external HTTP calls detected. |
| Gallery | Loaded at all three widths. 87 native-size paired PNGs, with 45 baseline comparisons, 39 A/B comparisons and three desktop rail comparisons. Each pair preserves both original screenshot dimensions below a separate 76 px title strip. |
| Preservation | SHA-256 comparison of 194 existing frontend and 60 existing backend files found no changes or missing files. Git reported existing LF/CRLF notices and no whitespace errors in tracked diffs. No source, existing Gate 2 artifact, configuration or database changes. |

Desktop is 1536 × 1024, tablet 768 × 1024 and phone 390 × 844, at 1× pixel density. There are 14 additional long-page captures for primary views with vertical page scrolling. In those supplemental captures only, the fixed mobile bar is anchored to the document end so it does not cover the final rows. The regular screenshots show actual fixed positioning. Scrollable sheets retain their viewport height.

## Paths exercised

- Three primary destinations, secondary account, sign-out, profile-found and failed lookup, no skip, VIN and manual setup, explicit confirmation, edits resetting confirmation, unresolved save check.
- Area search, CCS filter, clear, synchronized pin count, selection from list and marker, correct power, live directions disabled on a demo, map failure with list intact, missing position and no results.
- Explicit demo guidance, minimize and resume, focused navigation, end, arrival, route failure and retry, GPS interruption with no current position, both route outcomes and selected stop continuity.
- Pending, blocked and passed station checks. Missing, out-of-range and zero battery inputs. Correct connector carryover, active-session return from a different station, ending, history detail and uncertain status checks.
- Unknown, zero, empty, partial, error and active Activity. Vehicle source disclosure, type-unspecified capacity, zoom and recenter.
- Keyboard focus, disclosure, Escape, reduced-motion spinner, mobile handle tap, arrows and pointer drag. A 44 px size check covered visible app buttons, select controls, disclosure summaries and brand links. Checkbox labels provide larger tap regions.

## Visual inspection

The 45 desktop compositions were reviewed at full resolution with targeted rechecks after corrections. The 104 px rail leaves more map visible than the 216 px alternative while keeping destination labels. On the 390 px Home comparison, the initial sheet starts roughly 100 px lower and retains two visible rows. The third row is reachable by scrolling or expanding. The tablet preview keeps the route to the right of the contextual sheet.

Refinements after inspection included fitting both route endpoints outside the overlays, aligning the route with the right-turn indication, removing stale position marks during GPS loss, moving a selected pin clear of the mobile attribution and removing duplicate recovery text. The charging form keeps context, the active session drops the map and the model image retains its own caption. Status and measurement caveats remain visible.

## Limits

This verifies a local design artifact in one browser, using viewport emulation and fictional examples. It does not verify physical devices, real touch hardware, screen-reader speech, all zoom levels, real driving safety, live Mapbox rendering, authentication, recognition, backend eligibility, telemetry, persistence or concurrency. The mock profile and time are fixed illustrations. A demonstration can preview success but cannot create a real session. App builds and API tests were outside this prototype-only gate. The colour and rail alternatives await owner review.

## Exact project file list

All 16 items are new under `EVLiter/docs/prototypes/gate2b/`. No existing project file was edited.

| Group | Files |
|---|---|
| Prototype | `index.html`, `prototype.css`, `prototype.js`, `serve.cjs` |
| Assets | `assets/evlite-mark.svg`, `assets/vehicle.png`, `assets/InterVariable.woff2`, `assets/Inter-LICENSE.txt` |
| QA and comparison generation | `capture.cjs`, `review.cjs`, `review.html` |
| Documentation | `README.md`, `DESIGN_SYSTEM.md`, `VALIDATION_CONDITIONS.md`, `COPY_INVENTORY.md`, `VERIFICATION.md` |

Generated files are outside the repositories in `EVLiter-QA-Evidence/gate2b-2026-12-16/`. See FILES.txt for the individual deliverables. Its sibling Gate 2 directory supplies the preserved original screenshots. The working-only preflight hash snapshot and initial preview log are excluded from the distribution. The archive is `EV-LITE-Gate-2B-Visual-Review.zip` in the Work directory.
