# Current visual authority

Gate 2B Palette B and compact rail were approved on 16 December 2026. Use [the approved specification](prototypes/gate2b/DESIGN_SYSTEM.md). The text below is the superseded Gate 2 proposal and remains historical.

# EV-LITE design system — Gate 2 visual proposal

Prepared 16 December 2026. **Proposed for owner visual acceptance; application source implementation is not authorized.** Gate 1 behavior is accepted. This gate defines its appearance in a standalone local prototype, with no API, GPS, authentication or database connections.

Open [the interactive prototype](prototypes/gate2/index.html). The top review selector switches between illustrative states; it is not a production control. [Review instructions and evidence](prototypes/gate2/README.md) explain the limits. [PRODUCT_SPECIFICATION.md](PRODUCT_SPECIFICATION.md), [USER_FLOWS.md](USER_FLOWS.md) and [SCREEN_SPECIFICATION.md](SCREEN_SPECIFICATION.md) remain the behavioral baseline.

## Visual direction

Map-first consumer mobility: one dominant map, one current task, concise text and a restrained green action. Home has no analytics grid, promotional cards, chat or permanent vehicle specification panel. Vehicle owns vehicle details. Activity owns records and valid totals. Account stays secondary; Admin stays outside the consumer navigation. The existing EV-LITE mark is reused unchanged.

Deep green ink, quiet neutral map surfaces, white contextual sheets and green actions form the proposed identity. Blue is reserved for routes, location and keyboard focus. Amber means uncertainty, never success. All illustrative content is labeled; fictional stations and measurements do not represent real services.

## Color tokens

| Token | Value | Role |
| --- | --- | --- |
| Ink | `#132622` | Titles, essential data, selected segmented control |
| Muted | `#5D6D67` | Supporting text on light surfaces |
| Action | `#08783E` | Primary buttons, selected navigation, map pins |
| Action hover | `#065E31` | Hover/pressed emphasis |
| Canvas | `#F5F7F5` | Main page background |
| Surface | `#FFFFFF` | Forms, sheets, lists |
| Positive surface | `#E8F5EC` | Selected navigation and app-record status |
| Dark surface | `#102A26` | Navigation instruction and vehicle presentation |
| Divider | `#DFE5DF` | Decorative separators |
| Input border | `#7E8D85` | Non-text input boundary |
| Route/focus | `#245BC1` | Route, current position, keyboard outline |
| Uncertainty text/surface | `#865000` / `#FFF4D6` | Demo, Unverified, Estimated |
| Error text/surface | `#B42318` / `#FFF0ED` | Actionable failures |

The logo retains its original `#16A34A`; action green is darker for readable white text. Important information is on opaque surfaces, not directly over the map. Map labels are incidental; destinations and actions are repeated on accessible sheets.

## Typography, spacing and geometry

Inter is the target face. Stack: `Inter, "Segoe UI", Arial, sans-serif`. The prototype makes no font download or other network request. Screenshots use the installed system fallback where Inter is absent. Production font packaging/loading is a later implementation decision; layouts must survive fallback.

| Element | Desktop | Mobile |
| --- | --- | --- |
| Page heading | 32 px / 1.15, bold, −1.1 px tracking | 27–29 px / 1.15 |
| Section/sheet heading | 22–24 px / 1.2, bold | 21–22 px / 1.2 |
| Item title | 14–17 px, semibold | 14–17 px |
| Body | 14 px / 1.6 | 13–14 px / 1.6 |
| Form label | 13 px, semibold | 13 px |
| Supporting label | 12 px | 12 px |
| Caption | 11 px / 1.5 | 11 px; not essential actions |
| Elapsed time | 56 px, tabular numerals | 42–44 px |

Spacing uses 4/8/12/16/20/24/32/40/48 px increments, with 26 px map insets. Primary actions are at least 48 px high; map icon targets are 44 px. Buttons use 12 px corners, inputs 10 px, desktop sheets 20 px and mobile sheets 24 px top corners. One soft shadow (`0 8px 30px #162E2212`) separates a sheet from the map. Avoid nested frames, decorative glow and gradients under ordinary text.

## Responsive composition

| Layout | 1536 × 1024 desktop | 768 × 1024 tablet | 390 × 844 mobile |
| --- | --- | --- | --- |
| Primary navigation | 216 px left rail with labels | 82 px icon rail with accessible names | Three-item 76 px bottom bar |
| Account | Rail footer; avatar on content pages | Rail avatar | Avatar beside Home search or page header |
| Home map | Fills remaining viewport | Fills remaining viewport | Map above bottom navigation; contextual sheet overlays it |
| Search | 420 px input maximum, filter adjacent, vehicle entry opposite | Flexible input; compact vehicle entry | Flexible input, filter and account controls |
| Result/detail sheet | 382 px wide; inset 26 px, top 104 px | 330 px same flow | Full width; results max 52%, detail max 76%, filters max 80%; independent scrolling |
| Map controls | Bottom right | Bottom right | Above actual sheet height, never over its copy |
| Content page | Max width 1100 px; 40 px insets | 30 px insets | 22–24 px insets; single column |
| Vehicle | Identity/image beside one another; specs beneath | Compact two-column hero | Image below identity; stacked details |
| Authentication | One form column plus quiet illustration | Reduced illustration | Form only |

The 40 px desktop / 36 px mobile review toolbar is not part of the application. Screenshots include it to keep illustrative data unmistakable. Safe-area padding, on-screen keyboards and provider control placement need physical-device verification during implementation.

## Shared components

- **Navigation:** exactly Home, Vehicle, Activity. Selected state uses text/icon and surface. No consumer Advisor or Admin link.
- **Search/filter:** one location input. Connector, minimum power and distance live in a contextual sheet, with explicit Clear/Apply. Unknown vehicle connectors cannot imply compatibility.
- **Station result:** generic plug icon, supplied name/location, concise listed attributes and source status; no invented operator logos. List and marker open the same detail.
- **Station sheet:** essential identity and known attributes, unavailable live status, one primary action, details on demand. Demo has disabled live directions. Invalid coordinates must also disable live directions in implementation.
- **Journey:** selected station/vehicle continue across route, guidance, arrival and creation. ETA is estimated. Demo is separate; a route error does not become Demo automatically.
- **Session:** app-record language and unavailable energy/cost without measurement. A record does not start or stop a charger. Pending/failed server station checks block creation. No simulated battery progress or payments.
- **Vehicle:** VIN or make/model/year only. Review before save; optional configuration; user confirmation is distinct from manufacturer verification. Generic capacity stays type unspecified. The existing cutout is representative, not exact-trim imagery; its transparent margins are composed with CSS without altering the asset.
- **Activity:** active record first, concise count/energy/cost summary, then history. Empty, request error, verified zero and incomplete measurements are separate states. No fabricated trends.
- **Account:** name, read-only email, supported password/logout actions. No invented settings or Advisor relocation.
- **Statuses:** visible `Demo`, `Unverified`, `Estimated`, `Unavailable` text. Errors have a reason and retry; routine loading uses concise progress.

## State and safety coverage

The review selector covers Home/search/selection/empty/map-error/location-denied/loading; route preview/calculation/failure, guidance/Demo/GPS-loss/resume/arrival; station revalidation/pass/failure, create/active/end/uncertain mutation; Vehicle/VIN/manual/review, profile check/error/uncertain save; Activity normal/empty/error/active/zero/mixed; sign-in/sign-up/recovery; Account and tokens.

**P01:** Demo detail never offers enabled live directions. Demo navigation is an explicitly labeled reviewer scenario only. **P02:** Create session record first shows server revalidation. Pending/failed checks cannot create. “Prototype outcomes” controls only preview server success/failure; they must not ship. Actual server enforcement remains Gate 8 work.

Failed primary lookup does not grant Home access or infer absence. Uncertain save checks the previous operation rather than offering another create. Failed end does not assert completion. The artifact illustrates these contracts; it does not implement persistence, idempotency or route guards.

## Accessibility and motion

Use semantic headings, labeled inputs, explicit button names, native keyboard-operable controls and meaningful image alt text. Focus is a 3 px blue outline with 3 px offset. Disabled actions stay labeled and their reason is visible. Badges are text, not color-only signals.

Target AA normal-text contrast (4.5:1) and non-text control/focus contrast (3:1 where applicable). Decorative dividers need not carry meaning alone. Production sheets must restore focus to the invoking marker/list item. Recenter stays exposed while sheet content scrolls. Reduced motion removes loading rotation. Timers must not flood live regions; maneuvers and async failures need restrained announcements.

Prototype QA checks focus, reduced motion, overflow, image loading and blocked actions. It is not a complete WCAG audit: production screen-reader output, provider widgets, focus restoration and physical-device behavior remain later QA.

## Gate boundary

No app routes, React components, provider integrations, backend services, environment configuration or records were changed. No live database/provider result is claimed. Gate 2 acceptance approves visuals and state presentation; Gate 3 implements the shell/navigation. Later gates integrate providers and enforce server validation.
