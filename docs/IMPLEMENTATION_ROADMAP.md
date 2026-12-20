# EV-LITE authoritative implementation roadmap

Approved consolidated schedule, 16 December 2026. This supersedes earlier gate numbering. Gate 2B is approved, including Palette B and compact desktop rail. Historical audit and prototypes remain unchanged.

| Session | Gate | Scope | Status |
|---|---|---|---|
| Planning | 0, 1, 2, 2B | Audit, product architecture, design and final refinement | Approved |
| 1 | 3 | Production design system, authentication, application entry and shell | Implemented; live isolated auth/entry checks pass after logout correction |
| 1 | 4 | Map-first Home, station discovery/search/filter/selection and navigation handoff | Implemented; real tiles, ten live API Demo listings and search synchronization verified |
| 1 | 5 | Genuine road routes, preview, active navigation, restoration, arrival and session handoff | 20 December: live road geometry and connected Demo arrival/session handoff verified; physical driving outstanding |
| 2 | 6 | Vehicle recognition, mandatory onboarding and management | 20 December: actual isolated persistence and live model recognition verified; VIN and ambiguity fixtures pass |
| 2 | 7 | Session experience, server revalidation, integrity and recovery | 20 December: actual indexes verified/provisioned safely; isolated concurrency, ownership and immutable snapshots pass |
| 2 | 8 | Activity, history and usage | 20 December: ended app record and nullable metrics verified in actual isolated readback; responsive fixtures pass |
| 3 | 9 | Application refinement, multiple owned vehicles and one server-selected vehicle | Implemented; responsive garage, selection, recovery and long-label checks pass |
| 3 | 10 | Integrated testing, live services, regression and final acceptance | Software acceptance complete with documented external limitations; see SESSION_3_IMPLEMENTATION_REPORT.md |
| 4 | 11 | Secure consolidated repository, final scoped polish, documentation and integrated verification | Local implementation and acceptance complete; fresh paid AI retest and publication remain explicitly bounded in SESSION_4_GATE_11_REPORT.md |

## Current execution authorization

Session 4: the owner accepted Sessions 1-3 subject to documented external limitations and authorized Gate 11. Work proceeds in the separate EV-LITE repository, preserving both originals, all accepted product behavior, clean history and author attribution. Only local commits are authorized; GitHub destination, publication and deployment need separate owner approval. See SESSION_4_GATE_11_REPORT.md for completion evidence.

20 December completion: [SESSION_3_IMPLEMENTATION_REPORT.md](SESSION_3_IMPLEMENTATION_REPORT.md) and [SESSION_3_CHANGED_FILES.md](SESSION_3_CHANGED_FILES.md) consolidate the current results. Actual evliter_dev connection/ping, safe session indexes, owned multi-vehicle persistence and connected Demo charging acceptance supersede the historical connectivity blockers below. The broad browser run passed 75 tests with two opt-in skips; focused follow-ups are reported separately. Physical driving, live charger telemetry and recovery email delivery remain external limitations. Gate 11 is not authorized or started.

20 December: the Session 3 directive authorizes Gates 9�10 continuously. It explicitly replaces the single-vehicle restriction with multiple saved, confirmed vehicles and one server-selected vehicle. Preserve immutable session associations, Palette B and Home / Vehicle / Activity. Isolated connectivity diagnosis, safe development index provisioning and obsolete test migration are in scope. Gate 11 remains unauthorized. The 17 December authorization below is historical.

17 December: Session 1 is conditionally accepted. The Session 2 master directive authorizes Gates 6–8 as one continuous implementation session. Preserve Gate 2B and Session 1. Carry forward charging handoff, mobile station actions and server integrity into Gate 7. Defer physical GPS, map polish, secondary Account polish, recovery email delivery, intermittent connectivity investigation and public-token restrictions to their existing later acceptance scopes. Gates 9–11 remain unauthorized.

## Session 1 execution (historical)

Gates 3–5 are internal checkpoints. Inspect, implement, run relevant checks, inspect actual desktop/tablet/mobile renders against Gate 2B, correct defects and continue. Return one consolidated report. No per-screen approvals or additional corrective gates. If an essential external dependency blocks a specific test, document it and complete unaffected work.

Keep exactly Home, Vehicle and Activity. Account remains secondary. Existing vehicle, session and Activity implementations stay available while their later redesign gates remain locked. A profile request error never implies no vehicle. Demo station identifiers never enter live navigation. Preserve real provider provenance and never fall back silently to demo. Use one user-scoped journey with a minimal station identifier restoration hint and no stored GPS, geometry or VIN.

Implementation and dated evidence are consolidated in [SESSION_1_IMPLEMENTATION_REPORT.md](SESSION_1_IMPLEMENTATION_REPORT.md). The 17 December results supersede the initial authentication blocker. Renewed intermittent connectivity still prevents final connected arrival-dialog acceptance. This status does not authorize Gates 6–11.

## Verification boundaries

Confirm evliter_dev from actual connection diagnostics before any database-dependent testing. Registration/login tests may use isolated synthetic records only. No production data, credential changes, dependency upgrades, deployment or destructive Git operations. Session 2 adds server-authoritative station revalidation, immutable vehicle/station snapshots, user-scoped idempotency, atomic conditional ending and declared partial unique indexes. Starts fail closed until the actual index definitions are present. Index provisioning and database concurrency behavior remain unverified while isolated connectivity is unavailable. Live provider checks must be bounded and report actual results. Mocked QA does not establish live integration. See SESSION_2_IMPLEMENTATION_REPORT.md for dated evidence and the full legacy-suite failure inventory.
