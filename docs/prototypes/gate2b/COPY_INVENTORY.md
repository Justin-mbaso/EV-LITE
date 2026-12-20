# Gate 2B copy inventory

Each list combines the three rendered viewport sizes for the named scene. It includes labels for assistive technology, closed disclosures, select options, placeholders, example values and embedded map text. Repeated text is listed once per state. See copy-by-state.json in the evidence directory for the exact strings by size. A before entry and an after entry on the same row need not correspond one to one. The three new scene IDs have no previous screen.

## Editorial decisions

| Context | Gate 2 treatment | Gate 2B treatment |
|---|---|---|
| Discovery | Introductory heading, instructions, listings and current car | “Where to charge?” and “Charging stations” with count. Vehicle remains one tap away. |
| Search | “Find the right stop” | “Filters”. Unknown connectors disable compatibility. |
| Selection | Generic fixture names and multiple status metrics | Named demo stops. Show rated kW and listed connectors. Combine unknowns on one line and disclose operating status. |
| Navigation | Persistent navigation and instructions about navigation | Show the turn, road, ETA and direct exit. Keep “Demo” visible and require an explicit demo action. |
| Initiation | Create a session record and validation commentary | “Start session”. Check first. “EV-LITE tracks your session. It doesn’t start or stop the charger.” appears once. |
| Session | Record terminology | “End session” and “Session complete”. Retain “App-managed” and measurement status. |
| Activity | Recorded usage and session records | “Charging overview” and “Sessions”. Explain incomplete totals only when relevant or on request. |
| Vehicle | Extensive confirmation and source text | Compact “Type unspecified · Unverified” and “Exact trim unconfirmed”. Keep evidence in a disclosure. |
| Setup | Technical lookup language | “Couldn’t identify vehicle” with retry and manual entry. An unresolved save asks for a status check. |
| Account | Implementation language | Direct sign-in, reset and sign-out actions. Explicit prototype warnings prevent real credential use. |

## Interaction-only and reviewer text

“View session” and “View active session” return to the active stop. “Resume demo journey” restores a minimized illustration. Dynamic station names, connector text, power, session minutes, counts, date fragments and sheet expand/collapse labels follow the selected fixture. The single filtered count is “1”. The recovery toast reads “Preview only · no email sent”. Account toasts are in the Account row. Native browser validation messages vary by locale. No real account action runs.

The review bar uses G2B, Review screen, Palette proposal, Rail proposal, B · Neutral proposal, A · Existing palette, Compact rail, Expanded rail and DESIGN REVIEW · FICTIONAL DATA. Scene titles below populate its selector. Prototype outcomes, fixture controls and the token specimen are reviewer tools. Browser title suffix is EV-LITE Gate 2B.

## Home · discovery (home)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Journey details” · “Find your next stop” · “Demo listings” · “Choose a station to see its details.” · “Station listings” · “3 results” · “Example demo station 1” · “Illustrative location” · “Type 2 · CCS · 50 kW listed” · “Example demo station 2” · “Type 2 · CCS · 22 kW listed” · “Example demo station 3” · “Your primary vehicle”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Map · Parkside” · “Map · Market Square” · “Map · Riverside” · “Example position” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Charging stations” · “3” · “Select Parkside” · “Parkside” · “50 kW · Type 2 / CCS” · “Select Market Square” · “Market Square” · “22 kW · Type 2” · “Select Riverside” · “Expand station sheet”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Demo”

## Home · collapsed sheet (home-collapsed)

**Removed or replaced**  —

**Introduced or revised**  “Primary navigation” · “EV-LITE home” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “GARDENS” · “Riverside” · “East Bank” · “Central Quarter” · “Map · Parkside” · “Map · Market Square” · “Map · Riverside” · “Example position” · “Illustrative map · Demo” · “Where to charge?” · “Search location” · “Search” · “Open filters” · “Recenter map” · “Zoom in” · “Charging stations” · “3” · “Select Parkside” · “Parkside” · “50 kW · Type 2 / CCS” · “Demo” · “Select Market Square” · “Market Square” · “22 kW · Type 2” · “Select Riverside” · “Expand station sheet”

**Retained**  —

## Home · expanded sheet (home-expanded)

**Removed or replaced**  —

**Introduced or revised**  “Primary navigation” · “EV-LITE home” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “GARDENS” · “Riverside” · “East Bank” · “Central Quarter” · “Map · Parkside” · “Map · Market Square” · “Map · Riverside” · “Example position” · “Illustrative map · Demo” · “Where to charge?” · “Search location” · “Search” · “Open filters” · “Recenter map” · “Zoom in” · “Charging stations” · “3” · “Select Parkside” · “Parkside” · “50 kW · Type 2 / CCS” · “Demo” · “Select Market Square” · “Market Square” · “22 kW · Type 2” · “Select Riverside” · “Collapse station sheet”

**Retained**  —

## Search & filters (search)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Find the right stop” · “Filter the station listings.” · “Location” · “Enter a city or area” · “Central quarter” · “All connector types” · “Within 10 km” · “Only compatible with my vehicle” · “Add known connector types in Vehicle to use compatibility. Listed connectors do not confirm live availability.” · “Clear”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Map · Parkside” · “Map · Market Square” · “Map · Riverside” · “Example position” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Filters” · “Area” · “City or area” · “Any connector” · “Location needed” · “Compatible with my vehicle” · “Your vehicle’s connectors are unknown.” · “Clear filters”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Journey details” · “Back” · “Connector” · “CCS” · “Type 2” · “Minimum power” · “Any power” · “50 kW” · “Distance” · “Any distance” · “Apply filters”

## Station · demo restriction (demo)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Example demo station” · “Central quarter · Illustrative location” · “Max station power” · “Live availability” · “Connectors” · “Listed tariff” · “Station information” · “This demonstration location is not verified. Live directions are disabled. No live charger status is available.” · “Create session record” · “Demo destinations cannot be used for live navigation.”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Map · Parkside” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Parkside” · “Rated output” · “Listed connectors” · “Compatibility, distance and tariff unavailable.” · “Station details” · “Operating status” · “Fictional location. Live directions are disabled.” · “Start session” · “Explore demo navigation”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Journey details” · “Back” · “Demo” · “50” · “kW” · “Type 2 · CCS” · “Unavailable” · “Live directions unavailable”

## Station · eligible scenario (station)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Illustrative fixture” · “Example charging hub” · “Central quarter · Illustrative location” · “Max station power” · “Live availability” · “Connectors” · “Listed tariff” · “Station information” · “This is an illustrative verified-listing scenario for design review. No live charger status is available.” · “Get directions” · “Create session record” · “Session creation checks the station again.”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Unverified” · “Central charging hub” · “Rated output” · “Listed connectors” · “Compatibility, distance and tariff unavailable.” · “Station details” · “Operating status” · “The charger and its operating status are unverified.” · “Preview route” · “Start session”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Journey details” · “Back” · “50” · “kW” · “Type 2 · CCS” · “Unavailable”

## Route preview · illustrative (route)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Selected station” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Illustrative route” · “Ready when you are” · “To Example charging hub” · “12 min” · “Estimated travel time” · “4.8 km” · “Driving distance” · “Route” · “Road-route preview scenario. No live route request has been made.” · “Start navigation”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Estimated” · “Central charging hub” · “12” · “min” · “4.8” · “km” · “Demo route · no live guidance” · “Start demo navigation”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Journey details” · “Back” · “Via North Avenue”

## Navigation · illustrative (navigation)

**Removed or replaced**  “Primary navigation” · “EV-LITE” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Selected station” · “Illustrative map · not for navigation” · “Prototype map recentered” · “Prototype zoom control” · “Turn right onto North Avenue” · “Example charging hub” · “Prototype” · “To arrival · estimated” · “4.8 km” · “Remaining” · “Preview arrival state”

**Introduced or revised**  “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Illustrative map · Demo” · “Turn right” · “Demo” · “Minimize navigation” · “4.8 km · ETA 14:32” · “Preview arrival”

**Retained**  “GARDENS” · “Recenter map” · “Zoom in” · “In 300 m” · “Journey details” · “12 min” · “End navigation”

## Navigation · explicit Demo (demo-navigation)

**Removed or replaced**  “Primary navigation” · “EV-LITE” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Selected station” · “Illustrative map · not for navigation” · “Prototype map recentered” · “Prototype zoom control” · “Turn right onto North Avenue” · “Example charging hub” · “To arrival · estimated” · “4.8 km” · “Remaining” · “Preview arrival state”

**Introduced or revised**  “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Illustrative map · Demo” · “Turn right” · “Minimize navigation” · “4.8 km · ETA 14:32” · “Preview arrival”

**Retained**  “GARDENS” · “Recenter map” · “Zoom in” · “In 300 m” · “Demo” · “Journey details” · “12 min” · “End navigation”

## Navigation · minimized (navigation-minimized)

**Removed or replaced**  —

**Introduced or revised**  “Primary navigation” · “EV-LITE home” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “GARDENS” · “Riverside” · “East Bank” · “Central Quarter” · “Illustrative map · Demo” · “Where to charge?” · “Search location” · “Search” · “Open filters” · “Recenter map” · “Zoom in” · “Charging stations” · “Resume demo journey” · “3” · “Select Parkside” · “Parkside” · “50 kW · Type 2 / CCS” · “Demo” · “Select Market Square” · “Market Square” · “22 kW · Type 2” · “Select Riverside” · “Expand station sheet”

**Retained**  —

## Arrival (arrival)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Selected station” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Illustrative arrival” · “You’re near your stop” · “Example charging hub” · “Check the station entrance and charger in person.” · “Create session record”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Demo” · “Near your stop” · “Central charging hub” · “Check the entrance and charger in person.” · “Start session”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Journey details” · “Back to Home”

## Session · checking (checking)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “GARDENS” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Search location” · “Open filters” · “Open primary vehicle” · “Tesla Model 3” · “Recenter map” · “Prototype map recentered” · “Zoom in” · “Prototype zoom control” · “Journey details” · “Checking the station” · “We’ll confirm the station details before you create a record.” · “Checking…” · “Prototype outcomes” · “Preview pass” · “Preview failure”

**Introduced or revised**  “EV-LITE home” · “Demo” · “Getting ready” · “Checking station details…” · “Start session” · “Parkside” · “Central Quarter” · “2023 Tesla Model 3” · “Primary vehicle” · “Prototype outcomes · no server request” · “Pass” · “Fail”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Back”

## Session · validation failed (blocked)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “GARDENS” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Search location” · “Open filters” · “Open primary vehicle” · “Tesla Model 3” · “Recenter map” · “Prototype map recentered” · “Zoom in” · “Prototype zoom control” · “Journey details” · “Station check failed” · “We couldn’t revalidate this station. No session has been created.” · “Retry station check” · “Create session record”

**Introduced or revised**  “EV-LITE home” · “Demo” · “Can’t start yet” · “Station details couldn’t be checked. No session was started.” · “Try again” · “Parkside” · “Central Quarter” · “2023 Tesla Model 3” · “Primary vehicle” · “Choose another station”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Back”

## Session · initiation (start)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “GARDENS” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Search location” · “Open filters” · “Open primary vehicle” · “Tesla Model 3” · “Recenter map” · “Prototype map recentered” · “Zoom in” · “Prototype zoom control” · “Journey details” · “Station revalidated” · “Create a session record” · “Example charging hub” · “Starting battery · entered by you” · “Enter percentage” · “This records your session in EV-LITE. It does not start the charger.” · “Create session record”

**Introduced or revised**  “EV-LITE home” · “Demo” · “Start session” · “Starting battery (%)” · “Enter battery level” · “Enter the percentage shown in your car.” · “EV-LITE tracks your session. It doesn’t start or stop the charger.” · “Parkside” · “Central Quarter” · “Live charger status unavailable.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Back” · “Connector” · “CCS” · “Type 2” · “2023 Tesla Model 3” · “Primary vehicle”

## Session · active (active)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “GARDENS” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Search location” · “Open filters” · “Open primary vehicle” · “Tesla Model 3” · “Recenter map” · “Prototype map recentered” · “Zoom in” · “Prototype zoom control” · “Journey details” · “App record” · “Session in progress” · “Example charging hub” · “Energy recorded” · “Cost recorded” · “About these measurements” · “No live charger telemetry is connected. Your record tracks time; energy and cost remain unavailable.” · “End record”

**Introduced or revised**  “EV-LITE home” · “Back” · “Your session” · “Active · App-managed” · “Demo” · “Energy” · “Cost” · “End session” · “Parkside” · “Central Quarter · CCS” · “2023 Tesla Model 3” · “Primary vehicle” · “Session details” · “Energy and cost need verified measurements.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “00:22:14” · “Elapsed time” · “Unavailable”

## Session · complete (complete)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “GARDENS” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Search location” · “Open filters” · “Open primary vehicle” · “Tesla Model 3” · “Recenter map” · “Prototype map recentered” · “Zoom in” · “Prototype zoom control” · “Journey details” · “Record ended” · “Example charging hub” · “Energy recorded” · “Cost recorded” · “Your record is in Activity. Check the physical charger separately.”

**Introduced or revised**  “EV-LITE home” · “Back” · “Session complete” · “Complete · App-managed” · “Demo” · “Energy” · “Cost” · “Parkside” · “Central Quarter · CCS” · “2023 Tesla Model 3” · “Primary vehicle” · “Session details” · “Energy and cost need verified measurements.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “22 min” · “Duration” · “Unavailable” · “View Activity”

## Activity · overview (activity)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “activity” · “Your charging, in one place.” · “Recorded usage” · “Illustrative records” · “Session records” · “Energy recorded” · “Cost recorded” · “History” · “Most recent first” · “Example demo station 1” · “Today · 22 min” · “App record” · “Ended” · “Example demo station 2” · “Yesterday · 38 min” · “Example demo station 3” · “12 December · 17 min” · “How usage is reported” · “Only verified measurements contribute to totals. Unavailable data is not zero, and a partial sum is not presented as a complete total.”

**Introduced or revised**  “EV-LITE home” · “Charging overview” · “Demo” · “Total spent” · “Energy” · “Sessions” · “Parkside” · “Today · 22 min · Demo” · “Complete” · “Market Square” · “Yesterday · 38 min · Demo” · “Riverside” · “12 December · 17 min · Demo” · “About your overview” · “Only verified measurements contribute to energy and cost totals. Totals stay unavailable if any measurements are missing.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Activity period” · “All time” · “This month” · “Unavailable” · “3”

## Activity · first use (activity-empty)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “activity” · “Your charging, in one place.” · “Session records will appear here after you create one.”

**Introduced or revised**  “EV-LITE home” · “Charging overview” · “No sessions” · “Total spent” · “—” · “Energy” · “Sessions” · “0” · “No charging measurements yet.” · “Your sessions will appear here.” · “About your overview” · “Only verified measurements contribute to energy and cost totals. Totals stay unavailable if any measurements are missing.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Activity period” · “All time” · “This month” · “Your first stop is ahead” · “Find a station”

## Activity · incomplete metrics (activity-mixed)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “activity” · “Your charging, in one place.” · “Recorded usage” · “Illustrative records” · “Session records” · “Energy recorded” · “Cost recorded” · “Some records have no measurements. Complete totals are unavailable.” · “History” · “Most recent first” · “Example demo station 1” · “Today · 22 min” · “App record” · “Ended” · “Example demo station 2” · “Yesterday · 38 min” · “Example demo station 3” · “12 December · 17 min” · “How usage is reported” · “Only verified measurements contribute to totals. Unavailable data is not zero, and a partial sum is not presented as a complete total.”

**Introduced or revised**  “EV-LITE home” · “Charging overview” · “Demo” · “Total spent” · “Energy” · “Sessions” · “Some sessions have no measurements. Totals unavailable.” · “Parkside” · “Today · 22 min · Demo” · “Complete” · “Market Square” · “Yesterday · 38 min · Demo” · “Riverside” · “12 December · 17 min · Demo” · “About your overview” · “Only verified measurements contribute to energy and cost totals. Totals stay unavailable if any measurements are missing.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Activity period” · “All time” · “This month” · “Unavailable” · “3”

## Vehicle · primary profile (vehicle)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “vehicle” · “The details that travel with you.” · “Recognize vehicle” · “2023 Tesla Model 3” · “Exact trim not confirmed” · “Representative 2023 Tesla Model 3, not trim specific” · “Representative model image · not trim specific” · “Charging details” · “82 kWh*” · “Connector types” · “*Type unspecified · illustrative saved value.” · “Make it more specific” · “Choose a configuration only when you recognize it.” · “Sources and recognition history” · “Illustrative recognition history. User review does not establish manufacturer verification. Generic capacity stays separate from gross and usable capacity.”

**Introduced or revised**  “EV-LITE home” · “Identify vehicle” · “2023” · “Tesla” · “Model 3” · “Exact trim unconfirmed” · “Representative Tesla Model 3, not trim specific” · “Representative model · not exact trim” · “82” · “kWh” · “Type unspecified · Unverified” · “Connectors” · “Sources and vehicle details” · “Confirmation” · “Recognition history · 2023 Tesla Model 3. The manufacturer hasn’t verified this capacity. Gross and usable capacity are unknown.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Your vehicle” · “Primary vehicle” · “Review configuration” · “Battery capacity” · “Unavailable” · “Max AC / DC power” · “Reviewed by you”

## Onboarding · VIN (vin)

**Removed or replaced**  “01 / Your vehicle” · “Let’s meet your EV” · “Add your vehicle to find relevant charging options.” · “Review vehicle” · “You’ll review and confirm the result before saving.” · “Representative 2023 Tesla Model 3, not trim specific”

**Introduced or revised**  “1 · Identify” · “2 · Confirm” · “Which EV is yours?” · “Add your vehicle to continue.” · “Find my vehicle” · “Demo lookup uses a 2023 Tesla Model 3.” · “Representative Tesla Model 3, not trim specific”

**Retained**  “EV-LITE” · “Recognition method” · “VIN” · “Make & model” · “Vehicle identification number” · “Enter 17-character VIN” · “Representative model image”

## Onboarding · make & model (manual)

**Removed or replaced**  “01 / Your vehicle” · “Let’s meet your EV” · “Add your vehicle to find relevant charging options.” · “Review vehicle” · “You’ll review and confirm the result before saving.” · “Representative 2023 Tesla Model 3, not trim specific”

**Introduced or revised**  “1 · Identify” · “2 · Confirm” · “Which EV is yours?” · “Add your vehicle to continue.” · “Find my vehicle” · “Demo lookup uses a 2023 Tesla Model 3.” · “Representative Tesla Model 3, not trim specific”

**Retained**  “EV-LITE” · “Recognition method” · “VIN” · “Make & model” · “Make” · “e.g. Tesla” · “Model” · “e.g. Model 3” · “Year” · “e.g. 2023” · “Representative model image”

## Onboarding · review & confirm (review)

**Removed or replaced**  “02 / Review” · “Does this look right?” · “Confirm what you know. Missing specifications can stay unknown.” · “Model year” · “Optional charging specifications” · “Generic capacity: 82 kWh, type unspecified. Gross, usable capacity and connector types remain unknown in this example.” · “I have reviewed these details. This confirms my information, not manufacturer verification.” · “Confirm and save” · “Back to identification” · “Representative 2023 Tesla Model 3, not trim specific”

**Introduced or revised**  “1 · Identify” · “2 · Confirm” · “Review your EV” · “Confirm only what you know.” · “Year” · “Charging specifications” · “82 kWh · Type unspecified · Unverified. Usable capacity, gross capacity, power and connectors are unavailable.” · “I’ve reviewed these details.” · “Your confirmation is not manufacturer verification.” · “Confirm vehicle” · “Back” · “Representative Tesla Model 3, not trim specific”

**Retained**  “EV-LITE” · “Make” · “Tesla” · “Model” · “Model 3” · “2023” · “Configuration” · “Not confirmed” · “AWD grouping · exact trim unknown” · “RWD grouping · exact trim unknown” · “Representative model image”

## Sign in (auth)

**Removed or replaced**  “Welcome back” · “Ready for your next stop?” · “A simpler way to find your next charge.” · “New to EV-LITE?” · “Create an account” · “Design preview · do not enter real credentials.” · “Your next charge.” · “Within reach.” · “Find a stop. Keep moving.” · “Representative 2023 Tesla Model 3, not trim specific”

**Introduced or revised**  “Good to see you.” · “Sign in to EV-LITE.” · “Create account” · “Design preview · use fictional details only.” · “Find a charge.” · “Keep moving.” · “Representative Tesla Model 3, not trim specific”

**Retained**  “EV-LITE” · “Email address” · “you@example.com” · “Password” · “Enter your password” · “Sign in” · “Forgot password?”

## Create account (signup)

**Removed or replaced**  “Your next journey starts here” · “Create your account” · “A simpler way to find your next charge.” · “Already registered?” · “Sign in” · “Design preview · do not enter real credentials.” · “Your next charge.” · “Within reach.” · “Find a stop. Keep moving.” · “Representative 2023 Tesla Model 3, not trim specific”

**Introduced or revised**  “Create an account” · “Set up your vehicle after signing up.” · “Already have an account? Sign in” · “Design preview · use fictional details only.” · “Find a charge.” · “Keep moving.” · “Representative Tesla Model 3, not trim specific”

**Retained**  “EV-LITE” · “Name” · “Your name” · “Email address” · “you@example.com” · “Password” · “Enter your password” · “I agree to the terms and privacy policy.” · “Create account”

## Account recovery (recovery)

**Removed or replaced**  “Account recovery” · “Reset your password” · “Enter your email to request a reset link.” · “Design preview · do not enter real credentials.” · “Your next charge.” · “Within reach.” · “Find a stop. Keep moving.” · “Representative 2023 Tesla Model 3, not trim specific”

**Introduced or revised**  “Reset password” · “Request a link by email.” · “Design preview · use fictional details only.” · “Find a charge.” · “Keep moving.” · “Representative Tesla Model 3, not trim specific”

**Retained**  “EV-LITE” · “Email address” · “you@example.com” · “Send reset link” · “Back to sign in”

## Account (account)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “account” · “Illustrative account” · “Email address” · “Prototype only · no account changes” · “Prototype only · no password changes”

**Introduced or revised**  “EV-LITE home” · “Back” · “Demo account” · “Email” · “Preview only · nothing saved” · “Preview only · password unchanged”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Account” · “Jamie Driver” · “Name” · “driver@example.invalid” · “Save name” · “Change password” · “Current password” · “New password” · “Update password” · “Sign out”

## Home · no results (empty)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Journey details” · “Find your next stop” · “Demo listings” · “Choose a station to see its details.” · “Try another area or clear your filters.” · “Your primary vehicle”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Example position” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Charging stations” · “Try another area.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “No stations found” · “Clear filters”

## Home · map unavailable (unavailable)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Recenter map” · “Prototype map recentered” · “Zoom in” · “Prototype zoom control” · “Journey details” · “Find your next stop” · “Demo listings” · “Choose a station to see its details.” · “The map is unavailable. You can still browse stations.” · “Example demo station 1” · “Illustrative location” · “Type 2 · CCS · 50 kW listed” · “Your primary vehicle”

**Introduced or revised**  “EV-LITE home” · “Where to charge?” · “Search” · “Charging stations” · “3” · “Map unavailable.” · “Select Parkside” · “Parkside” · “Central Quarter” · “50 kW · Type 2 / CCS” · “Select Market Square” · “Market Square” · “22 kW · Type 2” · “Select Riverside” · “Riverside” · “Expand station sheet”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Search location” · “Open filters” · “Retry map” · “Demo”

## Home · location denied (location)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Journey details” · “Find your next stop” · “Demo listings” · “Choose a station to see its details.” · “Use location to see distance.” · “Station listings” · “3 results” · “Example demo station 1” · “Illustrative location” · “Type 2 · CCS · 50 kW listed” · “Example demo station 2” · “Type 2 · CCS · 22 kW listed” · “Example demo station 3” · “Your primary vehicle”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Map · Parkside” · “Map · Market Square” · “Map · Riverside” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Charging stations” · “3” · “Location unavailable. Distances are hidden.” · “Select Parkside” · “Parkside” · “50 kW · Type 2 / CCS” · “Select Market Square” · “Market Square” · “22 kW · Type 2” · “Select Riverside” · “Expand station sheet”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Retry location” · “Demo”

## Home · loading (loading)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Journey details” · “Your primary vehicle”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Example position” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Charging stations”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Finding stations…”

## Onboarding · profile check (profile-check)

**Removed or replaced**  “Checking your vehicle” · “We’ll open Home if your saved profile is ready.” · “Saved primary exists” · “No saved primary”

**Introduced or revised**  “Finding your vehicle” · “One moment…” · “Profile exists” · “No profile”

**Retained**  “EV-LITE” · “Vehicle setup” · “Prototype lookup outcomes” · “Lookup failed”

## Onboarding · lookup failed (lookup-failed)

**Removed or replaced**  “Couldn’t check your vehicle” · “Try again to continue. Your existing profile has not been changed.” · “Retry profile check”

**Introduced or revised**  “Couldn’t load your vehicle” · “Try again”

**Retained**  “EV-LITE” · “Vehicle setup”

## Vehicle · recognition failed (recognition-failed)

**Removed or replaced**  “Vehicle lookup unavailable” · “Try again, or review the identity you enter yourself.” · “Enter details manually”

**Introduced or revised**  “Couldn’t identify vehicle” · “Try again or enter its details yourself.” · “Enter manually”

**Retained**  “EV-LITE” · “Vehicle setup” · “Try again”

## Vehicle · save unresolved (save-uncertain)

**Removed or replaced**  “Checking whether it saved” · “The response was interrupted. Check the existing request before starting another.” · “Check saved profile”

**Introduced or revised**  “Did your vehicle save?” · “Check before starting another attempt.” · “Check saved vehicle”

**Retained**  “EV-LITE” · “Vehicle setup”

## Route · calculating (route-loading)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Back” · “Unavailable” · “Example charging hub” · “Calculating…”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Demo” · “Central charging hub” · “Calculating route” · “Prototype route outcomes” · “Route found” · “No route”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Journey details” · “Finding your route” · “Cancel”

## Route · unavailable (route-failed)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Back” · “Your station is still selected. Try again or choose another stop.” · “Example charging hub”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Example position” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Try again or choose another stop.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Journey details” · “Unavailable” · “No route available” · “Retry route” · “Back to station”

## Navigation · location lost (gps-lost)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Selected station” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Back” · “Guidance paused” · “Guidance is paused. Check location permission before continuing.” · “Example charging hub”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Demo” · “Guidance paused. Check location permission.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Journey details” · “Location signal lost” · “Retry location” · “End navigation”

## Navigation · resume (resume)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “NORTH AVENUE” · “Selected station” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Open primary vehicle” · “Tesla Model 3” · “Prototype map recentered” · “Prototype zoom control” · “Back” · “Guidance paused” · “Ready to resume?” · “Your destination is saved. We’ll get a fresh route from your current location.” · “Recalculate route” · “Example charging hub”

**Introduced or revised**  “EV-LITE home” · “Illustrative map” · “North Avenue” · “Market Road” · “Park Lane” · “West End” · “Green Park” · “Riverside” · “East Bank” · “Central Quarter” · “Illustrative map · Demo” · “Where to charge?” · “Search” · “Demo” · “Resume your journey?” · “We’ll update the route from your current location.” · “Update route”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “GARDENS” · “Search location” · “Open filters” · “Recenter map” · “Zoom in” · “Journey details” · “Back to station”

## Session · create unresolved (create-failed)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “GARDENS” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Search location” · “Open filters” · “Open primary vehicle” · “Tesla Model 3” · “Recenter map” · “Prototype map recentered” · “Zoom in” · “Prototype zoom control” · “Journey details” · “Unavailable” · “Checking your record” · “The request was interrupted. We need to check for an active record before trying again.” · “Back to station” · “Example charging hub”

**Introduced or revised**  “EV-LITE home” · “Demo” · “Did it start?” · “The response was interrupted. Check for an active session before trying again.” · “Parkside” · “Central Quarter” · “2023 Tesla Model 3” · “Primary vehicle” · “Session details” · “Energy and cost need verified measurements.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Back” · “Check session status”

## Session · end unresolved (end-failed)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Illustrative map, no real locations” · “PARK DISTRICT” · “CENTRAL QUARTER” · “GARDENS” · “NORTH AVENUE” · “Select example station” · “Select second example station” · “Select third example station” · “Illustrative position” · “Illustrative map · not for navigation” · “Where do you want to charge?” · “Search location” · “Open filters” · “Open primary vehicle” · “Tesla Model 3” · “Recenter map” · “Prototype map recentered” · “Zoom in” · “Prototype zoom control” · “Journey details” · “Record not confirmed ended” · “Your last confirmed record is still active. Check its status before trying again.” · “Check record status” · “View last record” · “Example charging hub”

**Introduced or revised**  “EV-LITE home” · “End unconfirmed” · “Last active · App-managed” · “Demo” · “00:22:14” · “Elapsed time” · “Energy” · “Cost” · “Check the session status before trying again.” · “Check session status” · “Parkside” · “Central Quarter · CCS” · “2023 Tesla Model 3” · “Primary vehicle” · “Session details” · “Energy and cost need verified measurements.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Back” · “Unavailable”

## Activity · request failed (activity-error)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “activity” · “Your charging, in one place.” · “Your history has not been cleared.” · “Retry Activity”

**Introduced or revised**  “EV-LITE home” · “Try again”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Activity period” · “All time” · “This month” · “Couldn’t load Activity”

## Activity · verified zero fixture (activity-zero)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “activity” · “Your charging, in one place.” · “Recorded usage” · “Verified-zero fixture” · “Session records” · “Energy recorded” · “NGN 0” · “Cost recorded” · “History” · “Most recent first” · “Example demo station 1” · “Today · 22 min” · “App record” · “Ended” · “Example demo station 2” · “Yesterday · 38 min” · “Example demo station 3” · “12 December · 17 min” · “How usage is reported” · “Only verified measurements contribute to totals. Unavailable data is not zero, and a partial sum is not presented as a complete total.”

**Introduced or revised**  “EV-LITE home” · “Charging overview” · “Demo” · “Total spent” · “₦0” · “Energy” · “Sessions” · “Parkside” · “Today · 22 min · Demo” · “Complete” · “Market Square” · “Yesterday · 38 min · Demo” · “Riverside” · “12 December · 17 min · Demo” · “About your overview” · “Only verified measurements contribute to energy and cost totals. Totals stay unavailable if any measurements are missing.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Activity period” · “All time” · “This month” · “0 kWh” · “3”

## Activity · active session (activity-active)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “activity” · “Your charging, in one place.” · “App record” · “Example demo station · 22 min elapsed” · “View active record” · “Recorded usage” · “Illustrative records” · “Session records” · “Energy recorded” · “Cost recorded” · “History” · “Most recent first” · “Example demo station 1” · “Today · 22 min” · “Ended” · “Example demo station 2” · “Yesterday · 38 min” · “Example demo station 3” · “12 December · 17 min” · “How usage is reported” · “Only verified measurements contribute to totals. Unavailable data is not zero, and a partial sum is not presented as a complete total.”

**Introduced or revised**  “EV-LITE home” · “22 min” · “Charging overview” · “Demo” · “Total spent” · “Energy” · “Sessions” · “Parkside” · “Today · 22 min · Demo” · “Complete” · “Market Square” · “Yesterday · 38 min · Demo” · “Riverside” · “12 December · 17 min · Demo” · “About your overview” · “Only verified measurements contribute to energy and cost totals. Totals stay unavailable if any measurements are missing.”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Activity period” · “All time” · “This month” · “Session in progress” · “Unavailable” · “3”

## Design system (tokens)

**Removed or replaced**  “EV-LITE” · “Jamie D.” · “Account” · “Your charging journey” · “Proposed foundation” · “Less interface. More journey.” · “Gate 2 tokens and components · pending visual approval” · “#132622” · “Brand green” · “#08783e” · “#f5f7f5” · “Route blue” · “#245bc1” · “#5d6d67” · “Positive surface” · “#e8f5ec” · “#865000” · “Border” · “#dfe5df” · “Heading 32” · “Section 24” · “Title 17” · “Body 14 / 1.6 · Inter with system fallback” · “Labels 12 · Caption 11” · “48 px actions · 3 px keyboard focus · 8 px spacing rhythm”

**Introduced or revised**  “EV-LITE home” · “Gate 2B · proposal” · “Clear by design.” · “Use the toolbar to compare palettes A and B.” · “--ink” · “Action” · “--action” · “--canvas” · “Navigation” · “--blue” · “--muted” · “Brand” · “--green” · “--amber” · “Surface” · “--surface” · “Inter / 48” · “Section / 28” · “Title / 20” · “Body / 16 · Inter Variable, locally bundled under SIL OFL 1.1.” · “Caption / 13 · 56 px primary actions · 3 px focus ring”

**Retained**  “Primary navigation” · “Home” · “Vehicle” · “Activity” · “Open account” · “JD” · “Ink” · “Canvas” · “Muted text” · “Uncertainty” · “Primary action” · “Secondary action” · “Unverified” · “Estimated” · “Demo” · “Unavailable” · “Labeled input” · “Enter a value”
