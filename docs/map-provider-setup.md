# Map provider setup

The frontend defaults to Mapbox. Add a **public** Mapbox token to the ignored
`.env.local` file as `VITE_MAPBOX_ACCESS_TOKEN=...`, then restart Vite. Because
Vite serves `VITE_*` values to browser code, use a public token restricted to
the local and deployed application origins. Do not put a secret-scope token in
the frontend environment.

`VITE_MAP_PROVIDER=mapbox` selects Mapbox. Setting `VITE_MAP_PROVIDER=google`
explicitly selects the existing Google Maps implementation; a Mapbox failure
does not automatically send requests to Google.

Map rendering and location geocoding do not by themselves verify driving
routes. In the current `routeService.ts`, a configured Mapbox token selects
live Mapbox Directions unless development explicitly sets
`VITE_MAPBOX_DIRECTIONS_MODE=demo`; without a token, Mapbox routing is
unavailable. `VITE_MAPBOX_DIRECTIONS_MODE=live` is therefore not currently
required to opt in. This differs from the earlier setup description and must
be reviewed before relying on a deployment's routing mode. The demo route is
clearly labeled. The current route request uses the traffic-aware Directions
profile unless `VITE_MAPBOX_TRAFFIC_AWARE=false`; traffic coverage varies by
geography. Geocoding uses
temporary forward-search results in the current browser session and does not
persist the returned coordinates.

Mapbox Geocoding and Directions use account-metered APIs. Check the account's
current limits before live testing. Automated checks use synthetic provider
responses and must not make billable Mapbox requests.


## Session 1 routing and styles

Mapbox is the primary provider. Its configured public browser token enables real Directions requests. Development mode never selects simulated routing automatically. Demo navigation requires its explicit development action and stays labelled. Demo station IDs cannot enter live road navigation. Google compatibility remains available only when explicitly selected and configured. Provider failure does not issue an alternate-provider request.

Home uses the light-v11 style. Focused guidance uses streets-v12 with a top route layer. Both use actual Mapbox tiles. The navigation source is initialized after the map load event. QA checks rendered route features as well as input geometry, since coordinates alone do not establish visible route rendering. No production credentials or provider restrictions were changed.
