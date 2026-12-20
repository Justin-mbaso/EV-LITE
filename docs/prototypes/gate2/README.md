# Gate 2 design review

**16 December 2026 · Design artifacts only · Pending owner visual acceptance.**

Open [the prototype](index.html) directly in Microsoft Edge. No install, application server or backend is required. Use the **Review screen** selector in the dark top toolbar to explore every state. The selector and all controls marked **Prototype outcomes** are review tools, not proposed production UI.

An optional loopback preview is available at **http://127.0.0.1:5186/** while its process is running. To reopen it later, from the frontend repository:

```powershell
node docs/prototypes/gate2/serve.cjs
```

This serves only whitelisted prototype assets; it does not import the application, load environment files, call APIs or connect to MongoDB. Stop that preview process with Ctrl+C. Do not enter real account details or a real VIN into the prototype.

## Review walkthrough

1. **Home:** inspect the map-first composition, three destinations, search and station list. Open a Demo station. Live directions are disabled.
2. **Demo station → Create session record:** the station is checked first. Use the reviewer outcome controls to preview pass or failure. Failed/pending checks block creation.
3. **Station · eligible fixture → Get directions:** inspect preview → navigation → arrival → station check → prefilled creation. Enter a synthetic starting battery percentage to continue. End the app record and open Activity. No real session is created.
4. **Onboarding · profile check:** use the reviewer outcomes to compare an existing profile, no profile and lookup error. Lookup error only permits retry; there is no Skip. A valid-profile outcome enters Home; a confirmed absent-profile outcome enters setup.
5. **VIN / Make & model → Review:** review known identity, optional configuration and explicit confirmation. Save stays disabled until confirmed. This is a fixture transition, not real recognition or persistence.
6. **Vehicle:** inspect the representative cutout, essential identity, generic 82 kWh capacity marked type unspecified, unknown specs and expandable source/history treatment.
7. **Activity:** compare first-use empty state, failed request, active record, unknown measurements, verified-zero fixture and mixed-provenance records. Unavailable is never replaced by zero.
8. **Recovery states:** inspect route failure, GPS loss, resume after interruption, unresolved creation, unresolved end and uncertain vehicle save. These preserve the distinction between a confirmed result and an unanswered request.

## Scope and limits

The 42 scenes cover Home and contextual journeys, Vehicle and setup, Activity, authentication and Account. Admin has no ordinary consumer entry and is not redesigned. Advisor is absent. There are no camera/photo controls.

Every map, route, station, account and session is illustrative. The map is a schematic drawn for layout review, not a Mapbox/Google response. Controls preview state changes; search/filter controls and time displays do not run real providers or measurement calculations. No external requests, cookies, local/session storage, authentication tokens or database writes are used. The sign-in mock always offers a reviewer-controlled primary-profile outcome; it does not authenticate.

P01/P02 are documented requirements and visible blocked-action states here. Actual server revalidation, route guards, concurrency, idempotency, database persistence and secure API behavior are **not verified or implemented by this prototype**. Later gates must enforce them independently of UI controls.

The logo and representative Tesla cutout are byte-for-byte copies of existing repository assets. No new image service or external image license is claimed. The exact-trim image distinction is retained. Inter is the target font, with installed system fallback in these offline screenshots; font delivery is a later implementation concern.

## Evidence and checks

- [All screenshots](../../../../../EVLiter-QA-Evidence/gate2-2026-12-16/gallery.html)
- [Selected screen comparison](../../../../../EVLiter-QA-Evidence/gate2-2026-12-16/overview.html)
- [Machine-readable QA results](../../../../../EVLiter-QA-Evidence/gate2-2026-12-16/results.json)
- [Desktop Home](../../../../../EVLiter-QA-Evidence/gate2-2026-12-16/desktop-home.png)
- [Tablet Home](../../../../../EVLiter-QA-Evidence/gate2-2026-12-16/tablet-home.png)
- [Mobile Home](../../../../../EVLiter-QA-Evidence/gate2-2026-12-16/mobile-home.png)

Evidence is outside the application and production assets at `C:\Users\Admin\Desktop\Work\EVLiter-QA-Evidence\gate2-2026-12-16`.

Run only the standalone prototype QA using the already installed Playwright/Edge:

```powershell
node --check docs/prototypes/gate2/prototype.js
node --check docs/prototypes/gate2/capture.cjs
node --check docs/prototypes/gate2/serve.cjs
node docs/prototypes/gate2/capture.cjs
git diff --check
```

Actual results on 16 December 2026: **126 screenshots** (42 states × desktop 1536×1024, tablet 768×1024, mobile 390×844), **24 interaction checks passed**, zero browser/console/request errors, zero broken images, zero horizontal overflows and no obscured recenter controls. Edge version: `158.0.4370.61`. Seven token contrast checks passed: primary action 5.58:1, body 15.81:1, muted text 5.07:1, uncertainty 6.06:1, error 5.93:1, focus 6.28:1 and input boundary 3.48:1.

Visual inspection corrected the initial auth image sizing, mobile recenter overlap, route endpoint/marker alignment and transparent-margin vehicle sizing. Prototype screenshots are viewport captures; longer content remains scrollable. Browser width tests are not physical-device or full screen-reader testing.

JavaScript syntax checks and `git diff --check` passed in both repositories. Git reported existing LF-to-CRLF notices on pre-existing application files and backend `package.json`; none were edited for this gate. Full application lint/build and backend/live integration tests were not run because no application code changed.

## Preservation and changed files

Application `src`, `public` and `scripts` trees matched the pre-task SHA-256 baselines: frontend 177 files, backend 58 files. No environment files were read or modified, no services restarted, no accounts created, and no database/provider requests made. The only new running process is the standalone loopback prototype preview.

This gate updates frontend `AGENTS.md` and the seven planning documents (`PRODUCT_SPECIFICATION`, `USER_FLOWS`, `SCREEN_SPECIFICATION`, `ACCEPTANCE_CRITERIA`, `DECISION_LOG`, `IMPLEMENTATION_ROADMAP`, `DESIGN_SYSTEM`) to record Gate 1 acceptance and the Gate 2 proposal. Backend `AGENTS.md` only updates the authorization pointer. The historical audit and existing implementation notes remain intact.

New review artifacts: `index.html`, `prototype.css`, `prototype.js`, `capture.cjs`, `serve.cjs`, this README and the two copied assets in this directory. Generated screenshots/results are outside the repositories. No dependency, package, application source, production style or database configuration changes were made. Gate 3 has not started.
