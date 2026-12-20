# EV-LITE · Gate 2B design proposal

**16 December 2026 · Visual review pending.** This document accompanies the standalone prototype. The original Gate 2 design and the approved Gate 1 product documents remain unchanged.

## What the driver sees

| Moment | Visual decision | What stays visible |
|---|---|---|
| Find a station | Let the map occupy the canvas. Replace the introduction and repeated vehicle summary with a single search and a compact list. | One heading, result count, place, rated kW, listed connectors, Demo text and recenter. Vehicle is a primary destination. |
| Choose a stop | Enlarge the selected pin. Keep secondary information behind Station details. | Location, rated output, listed connector types, status, route eligibility and session entry. Combine unknown distance, tariff and compatibility into a single sentence. |
| Preview a route | Fit the whole route beside or above the sheet. Frame minutes and kilometres as estimates. | Destination, route name, journey length and a deliberate demo start. |
| Follow guidance | Remove both primary bars. Place the next turn in an opaque dark banner, the route in blue and journey controls at the opposite edge. | Road, maneuver and distance, direction arrow, estimated arrival, recenter, minimize, end and Demo. Pause when location disappears. |
| Arrive and start | Switch to a focused form after station checking. Keep the station and car together. | Connector and starting battery are the only form inputs. The driver reads the percentage from their car. One line explains the scope of app control. |
| Track and finish | Replace the map with a large time display. Keep supporting context adjacent on wide screens and below the time on phones. | App-managed status, location, time, energy and cost when known. End session changes the application session only. |
| Manage Vehicle | Place the representative cutout directly onto the dark surface with a separate caption. | Identity, unconfirmed trim, battery classification, AC/DC and connectors. Sources expand on request. |
| Review Activity | Put an active-session shortcut first when applicable. Use a single dark overview followed by chronological rows. | Spent, energy and count. The fixture shows three historical sessions. Do not mix incomplete measurements into a total or treat cancelled sessions as completed. |
| Authenticate and identify | Use the automotive image on wide layouts and a form-first layout on phones. Keep progress to Identify and Confirm. | Profile lookup, VIN or make/model/year, corrections and explicit review. Configuration stays optional. No photo input or skip. |
| Recover | Ask for the next safe action. Avoid routine technical commentary and duplicate back links. | An unavailable result, an empty result and an unanswered write have distinct states. |

Only **Home, Vehicle and Activity** are primary. Avatar access is secondary. No separate Explore, Dashboard, consumer Advisor or Admin item exists here. Mandatory setup, D01–D07 and P01–P02 in the approved decision log remain in force. The scenario selector can jump between states for review. It does not represent a consumer route or permission check.

## Palette comparison

A recreates the existing colour tokens on the new composition. B is a proposal shown first for comparison. The original Gate 2 screenshots remain available to separate layout changes from the colour test.

| Use | A · Green neutrals | B · Crisp neutrals |
|---|---|---|
| Ink | #132622 | #101114 |
| Secondary text | #5D6D67 | #545961 |
| Primary action | #08783E | #101114 |
| Surface and canvas | #FFFFFF / #F5F7F5 | #FFFFFF / #F4F5F6 |
| Brand action and tint | #08783E / #E8F5EC | #007842 / #DEF7E9 |
| Navigation banner and hero | #102A26 | #121519 |
| Divider and field edge | #DFE5DF / #7E8D85 | #E3E5E7 / #80858B |
| Route, position and keyboard focus | #245BC1 | #164FD2 |
| Uncertainty | #865000 / #FFF4D6 | #804900 / #FFF0CE |
| Error | #B42318 / #FFF0ED | #A62214 / #FFF0EE |

**Recommendation for review** — B with the compact rail. Near-black primary buttons distinguish the next action from green selection and blue guidance. A offers greater green continuity, especially in session initiation. Neither the palette nor rail alternative has owner approval. Use the same-state comparisons before choosing. Do not use colour alone for Demo, Unverified, Estimated or Unavailable.

## Type, space and controls

- Local [Inter Variable 4.1](https://github.com/rsms/inter/releases/tag/v4.1), bundled with SIL Open Font License 1.1. Arial and sans-serif are fallbacks. Body 16 px at 1.45. Supporting text 13 px. Small uppercase labels 12 px. Titles 20 px and section headings 28 px. Main headings scale from 36 to 52 px on larger layouts with compact tracking. Vehicle name and timer use larger display scales. Mobile type contracts to the available width.
- Use a 4 px rhythm with 8–16 px control gaps. Main actions have a 56 px minimum height and 14 px radius. Compact secondary actions, links and icon controls retain 44 px targets. Labels expand the hit region of small checkboxes. Icon strokes share a 24-unit viewBox with rounded joins. Critical text sits on opaque surfaces.
- The toolbar is a **48 px review control** occupying space in all new captures. Omit it in a future product implementation. Above 1100 px the compact rail uses 104 px instead of 216 px, freeing 112 px for the map. Both use text labels. At 721–1100 px the rail is 84 px. At 720 px and below the three destinations occupy 76 px plus safe-area inset. Guidance hides both navigation treatments.
- Wide Home uses a 32 px inset and a sheet width of 31vw clamped to 400–492 px. Tablet uses 18 px and 340 px respectively. Content pages cap at 1336 px. On mobile the initial sheet shows the first two stops and scrolls. Collapse to 100 px or expand to the available height. The map controls and attribution follow the actual sheet height. Tap, drag, arrow keys and Home/End all work without requiring a gesture.
- Use native inputs, disclosures and select controls. Keep a 3 px focus indicator with separation from adjacent surfaces. Restore attention to the main context after a transition. Announce asynchronous messages using status or alert roles. Respect reduced motion. No decorative gradients, glows, artificial battery fills or charts.

## Composition references and boundaries

The [Uber rider experience](https://www.uber.com/us/en/ride/how-it-works/) groups destination, review and confirmation into successive decisions. The [Uber driver app](https://www.uber.com/us/en/drive/driver-app/) gives the current trip step prominence. These informed the transition from map to guidance to elapsed session time. The [Bolt visual refresh](https://bolt.eu/en/campaigns/refresh/) informed the restrained use of green, variable type and flexible grid. These are design observations. The prototype uses its own schematic map, icons and EV-LITE assets. No third-party interface screenshots or logos were imported.

The street art, road names, prices if available in future, ETA and station positions cannot validate a routing provider. None of these screens activates GPS or a physical charger. See [station validation](VALIDATION_CONDITIONS.md) and [verification](VERIFICATION.md) for implementation boundaries.
