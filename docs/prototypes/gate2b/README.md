# EV-LITE · Gate 2B review

**Standalone prototype · 16 December 2026 · Pending visual approval**

Open [index.html](index.html) in a recent Edge or Chrome browser. No login, network, install or development server is necessary. If using the review ZIP, first extract the entire archive, then open **START.html**. The [comparison gallery](../../../../../EVLiter-QA-Evidence/gate2b-2026-12-16/index.html) is separate from the interactive prototype. Select **Actual size** or open the PNG to inspect details at native resolution.

Use fictional inputs only. The dark strip controls the review, including the active screen, palette and desktop rail. Choosing a screen directly resets the example. Normal buttons carry context. Changing palette or rail keeps the current screen. The prototype opens with the unapproved B palette and compact desktop rail for evaluation. A is the existing green palette. Above 1100 px switch between the two rail options.

## Six review paths

1. **Home.** Select a marker or station row. Use Central Quarter in the search field. Apply CCS or 50 kW to narrow the results to Parkside. Clear restores the three demo stops. Other areas illustrate no results. On a phone tap the handle to cycle through the three heights, drag or use arrow keys and Home/End. The middle sheet scrolls independently.
2. **Station and navigation.** A Demo station disables live directions. Choose Explore demo navigation explicitly. For the route preview use the selector’s Station · eligible scenario, then Preview route → Start demo navigation. Minimize, resume, end or preview arrival. Try the location-lost and resume scenarios separately. The animation-free map is a drawing, with no provider or GPS.
3. **Session.** Start session from a stop or arrival. Choose Fail to check the retry screen or Pass to continue. Select a listed connector and enter a fictional starting percentage from 0 through 100. End the app session and open Activity. While active, change screens or inspect another stop and return to the original session. No real charging takes place.
4. **Vehicle setup.** From Sign in, enter fictional details or leave the mock fields blank. Profile exists returns to Home. No profile requires identification. Lookup failed allows retry. Try the 17-character placeholder AAAAAAAAAAAAAAAAA or Tesla / Model 3 / 2023. Both methods demonstrate the same example. Review the configuration, confirm, edit again and observe the confirmation reset. No input is sent or stored.
5. **Vehicle and Activity.** Expand the vehicle source note. Compare the first-use, incomplete, unavailable, genuine-zero example, active and error states. Open individual history rows. The timer and history are illustrative. Period choices share the same example dates. No live account statistics are calculated.
6. **Recovery.** Inspect interrupted saves, checking, blocked start, unconfirmed end, location denied, map failure and route failure. Reviewer outcomes allow both success and recovery paths without a live request.

## Documents and evidence

- [Design proposal](DESIGN_SYSTEM.md) covers layout, colours, type and interaction decisions.
- [Copy inventory](COPY_INVENTORY.md) compares text for all 45 states.
- [Station checks](VALIDATION_CONDITIONS.md) separates current backend checks from required server revalidation.
- [Verification and file list](VERIFICATION.md) describes coverage, evidence and limits.
- [State manifest](../../../../../EVLiter-QA-Evidence/gate2b-2026-12-16/state-manifest.json) links each hash to desktop, tablet and mobile captures. File paths in the manifest are relative to its directory.
- [Comparison index](../../../../../EVLiter-QA-Evidence/gate2b-2026-12-16/comparisons.json) lists the source pair and each full-size comparison sheet.

## Optional local commands

From the frontend repository, `node docs/prototypes/gate2b/serve.cjs` serves only the prototype assets at http://127.0.0.1:5187/. Stop that optional preview with Ctrl+C. Opening the local file is sufficient.

For maintainers in the original workspace with existing Playwright and Edge, run `node docs/prototypes/gate2b/capture.cjs` then `node docs/prototypes/gate2b/review.cjs`. These regenerate Gate 2B evidence and the copy inventory. They use the unchanged Gate 2 directory and original evidence as inputs. The ZIP contains the ready-to-use gallery and does not need these tools.

The source of truth for product decisions is the accepted Gate 1 documentation. Gate 3 is locked.
