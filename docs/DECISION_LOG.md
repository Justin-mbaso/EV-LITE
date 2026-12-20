# EV-LITE product decision log

## Session 4 authorization — Gate 11

The owner accepted Sessions 1–3 with their documented external limitations and authorized the existing final Gate 11: four scoped presentation refinements, a separate consolidated repository, safe history preservation, source/history secret review, developer documentation and integrated regression verification. Original repositories remain unchanged backups. Local commits in the new repository are authorized. GitHub destination, visibility, remote creation, push and deployment remain subject to explicit owner authorization. This supersedes the historical Gate 11 lock below without changing the approved product or visual direction.

## Session 3 authorization — 20 December 2026

The owner conditionally accepted Session 2 and authorized Gates 9–10 continuously. Palette B, Inter, the compact rail and Home/Vehicle/Activity remain approved. The prior single-vehicle limit is explicitly superseded: authenticated users may save multiple confirmed vehicles and persist one selected vehicle using the existing User.primaryVehicleId relationship. Switching affects future context, never historical or active session snapshots. Add vehicles through the existing reviewed recognition/manual flow; preserve ownership, idempotency, unknown specifications and ambiguity recovery. Do not implement deletion, wallets, payments or fleet administration. Migrate obsolete browser assertions without disabling meaningful coverage. Diagnose isolated connectivity without weakening security; verify evliter_dev before any writes. Gate 11 requires separate authorization after acceptance.

Authority: product owner. Historical status: **approved for Gate 1 specification**, 15 December 2026. These decisions supersede conflicting *proposals* in `APPLICATION_AUDIT.md`; the Gate 0 audit remains historical evidence. Gate 2 visual values and prototypes were not approved at that point. The subsequent Gate 2B approval and Session 1 authority recorded below supersede that historical visual/scope status.

| ID | Approved decision | Consequence for implementation |
| --- | --- | --- |
| D01 | Combine Home and Explore into one map-first Home. | One Home navigation item; station discovery, route preview and navigation are contextual stages. No separate Explore or analytics Dashboard item. |
| D02 | Vehicle setup is mandatory before the main consumer app. | Keep authenticated profile gate; valid primary profile bypasses onboarding; no Skip action. |
| D03 | Remove Smart Advisor from ordinary consumer experience. | No Advisor nav, page, floating assistant, chat entry or unsolicited recommendations. Retain backend security, records and tests. Do not relocate it to Account. |
| D04 | Keep existing supported vehicle recognition methods; simplify presentation. | VIN and make/model/year are the source-confirmed methods. No camera/photo UI or new provider capability in this redesign. |
| D05 | Combine dashboard and Activity. | Activity contains charging overview, active session and history. No separate analytics destination. |
| D06 | Separate administration from consumer navigation. | Keep `/admin` role protection and existing tools; remove `/dashboard/admin` from ordinary consumer navigation. |
| D07 | Communicate uncertainty with compact visible text. | Use `Unverified`, `Estimated`, `Demo`, and `Unavailable` contextually. A yellow dot alone is insufficient; no repeated permanent disclaimer panels. |

## Gate 1 acceptance — 16 December 2026

| ID | Approved decision | Required behavior |
| --- | --- | --- |
| P01 | Keep demo stations out of live navigation. | Demo station details have no enabled live-directions action. Separate explicitly labeled demo navigation remains a prototype/test scenario. |
| P02 | Require server revalidation before session creation. | Pending or failed station validation cannot create a session; present a clear checking or retry state. |

The product owner approved Gate 1 and authorized Gate 2 design-system specifications and visual prototypes only. Application source changes remain unauthorized. Gate 2 visual tokens and prototypes require review before Gate 3 implementation.

## Session 1 authorization — 16 December 2026

Gate 2B is approved as the authoritative visual baseline. Palette B and the compact rail are selected. Gates 3–5 are authorized as one sequential production implementation session. The consolidated IMPLEMENTATION_ROADMAP.md supersedes all prior gate numbering. Gate 5 includes route preview, active navigation, restoration and arrival. Vehicle, session and Activity redesign remain Gates 6, 7 and 8. Gates 6–11 are not authorized. Internal engineering checkpoints require tests and rendered inspection, without routine owner approvals. D01–D07 and P01–P02 remain unchanged.
