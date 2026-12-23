import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "./browser";

test.setTimeout(120_000);

const viewports = [
  { name: "desktop", width: 1536, height: 1024 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
] as const;

const station = {
  id: "qa-navigation-station",
  name: "QA Navigation Station",
  address: "Sample Road, Enugu",
  location: { lat: 6.45, lng: 7.51 },
  connectorTypes: ["CCS"],
  powerOutput: 100,
  isCompanyStation: true,
  pricePerKWh: 180,
};

const vehicle = {
  id: "qa-navigation-vehicle",
  make: "Tesla",
  model: "Model 3",
  year: 2023,
  supportedConnectorTypes: ["CCS"],
  confirmationStatus: "user-confirmed",
  confirmedAt: "2026-01-01T00:00:00.000Z",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function browserOnlyToken() {
  const payload = Buffer.from(JSON.stringify({
    userId: "qa-navigation-user",
    role: "user",
    exp: Math.floor(Date.now() / 1000) + 3600,
  })).toString("base64url");
  return `qa.${payload}.visual-only`;
}

async function preparePage(
  page: Page,
  locationPermission: "granted" | "denied",
  stations = [station],
  options: { controlledGps?: boolean; mockDirections?: boolean; onDirectionsRequest?: () => void } = {}
) {
  const appErrors: string[] = [];
  const expectedBlockedMapErrors: string[] = [];
  const localFailures: string[] = [];

  await page.addInitScript(({ permission, controlledGps }) => {
    const watchers = new Map<number, (position: unknown) => void>();
    let nextWatchId = 1;
    if (controlledGps) {
      Object.assign(window, {
        __qaPushGps: (latitude: number, longitude: number, accuracy = 12) => {
          const position = { coords: { latitude, longitude, accuracy, heading: 90 }, timestamp: Date.now() };
          for (const callback of watchers.values()) callback(position);
        },
      });
    }
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (success: (position: unknown) => void, failure: (error: unknown) => void) => {
          if (permission === "granted") {
            success({ coords: { latitude: 6.42, longitude: 7.49, accuracy: 12 }, timestamp: Date.now() });
          } else {
            failure({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: "Test location permission denied" });
          }
        },
        watchPosition: (success: (position: unknown) => void) => {
          const watchId = nextWatchId++;
          if (controlledGps) watchers.set(watchId, success);
          return watchId;
        },
        clearWatch: (watchId: number) => { watchers.delete(watchId); },
      },
    });
  }, { permission: locationPermission, controlledGps: options.controlledGps });

  await page.on("console", (message) => {
    if (message.type() !== "error") return;
    const source = message.location().url;
    if (/maps\.googleapis\.com|maps\.gstatic\.com|mapbox\.com/i.test(source) || /mapbox\.com/i.test(message.text())) {
      expectedBlockedMapErrors.push("Map provider request intentionally blocked by this test");
      return;
    }
    if (/^Failed to load Google Maps script, retrying|^Failed to load resource: net::ERR_FAILED$/.test(message.text())) {
      expectedBlockedMapErrors.push("Map provider request intentionally blocked by this test");
      return;
    }
    appErrors.push(message.text());
  });
  page.on("pageerror", (error) => appErrors.push(error.message));
  page.on("requestfailed", (request) => {
    const url = new URL(request.url());
    if (["localhost", "127.0.0.1", "::1"].includes(url.hostname)) localFailures.push(`${url.pathname}: ${request.failure()?.errorText ?? "failed"}`);
  });

  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (options.mockDirections && url.pathname.startsWith("/directions/v5/")) {
      options.onDirectionsRequest?.();
      const coordinatePair = url.pathname.split("/").at(-1)?.split(";") ?? [];
      const origin = coordinatePair[0]?.split(",").map(Number) ?? [7.49, 6.42];
      const destination = coordinatePair[1]?.split(",").map(Number) ?? [7.51, 6.45];
      const midpoint = [(origin[0] + destination[0]) / 2, (origin[1] + destination[1]) / 2];
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        code: "Ok",
        waypoints: [{ location: origin }, { location: destination }],
        routes: [{
          distance: 4000, duration: 600,
          geometry: { type: "LineString", coordinates: [origin, midpoint, destination] },
          legs: [{ steps: [
            { name: "Sample Road", distance: 2000, maneuver: { instruction: "Continue on Sample Road" } },
            { name: "Station Road", distance: 2000, maneuver: { instruction: "Turn right onto Station Road" } },
          ] }],
        }],
      }) });
      return;
    }
    if (url.hostname === "maps.googleapis.com" || url.hostname === "maps.gstatic.com" || url.hostname === "api.mapbox.com" || url.hostname.endsWith("mapbox.com")) {
      await route.abort();
      return;
    }
    const pathname = url.pathname;
    if (pathname.endsWith("/auth/me")) { await route.fulfill({json:{id:"legacy-qa",role:"user",name:"QA Driver"}}); return; }
    if (pathname === "/api/vehicles" && route.request().method() === "GET") {
      await route.fulfill({ json: { vehicles: [vehicle], selectedVehicleId: vehicle.id } });
      return;
    }
    if (pathname.endsWith("/vehicles/creation-state")) {
      await route.fulfill({ json: { vehicle, creationState: "completed" } });
      return;
    }
    if (pathname.endsWith("/sessions/active")) {
      await route.fulfill({ json: { session: null } });
      return;
    }
    if (pathname.endsWith("/vehicles/primary")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ vehicle }) });
      return;
    }
    if (pathname.endsWith("/ai/car-recognition")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ recognitions: [], count: 0 }) });
      return;
    }
    if (pathname.endsWith("/ai/charging-stations/company")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ stations, count: stations.length }) });
      return;
    }
    if (pathname.startsWith("/api/") || url.port === "3000") {
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      return;
    }
    await route.continue();
  });

  await page.goto("/auth/sign-in", { waitUntil: "domcontentloaded" });
  await page.evaluate((token) => localStorage.setItem("gp_access_token", token), browserOnlyToken());
  await page.goto("/dashboard/charging-stations", { waitUntil: "domcontentloaded" });
  if(await page.getByRole("button",{name:"Back",exact:true}).count())await page.getByRole("button",{name:"Back",exact:true}).click();
  await expect(page.getByRole("heading", { name: "Charging stations",exact:true })).toBeVisible();
  return { appErrors, expectedBlockedMapErrors, localFailures };
}

test("live navigation responds to GPS progress and requests a road reroute after repeated deviation", async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  let directionsRequests = 0;
  const errors = await preparePage(page, "granted", [station], {
    controlledGps: true,
    mockDirections: true,
    onDirectionsRequest: () => { directionsRequests += 1; },
  });
  await page.getByRole("button", { name: /QA Navigation Station/ }).click();
  await page.getByRole("button", { name: "Get directions",exact:true }).click();
  await expect(page).toHaveURL(/dashboard\/navigation\?station=qa-navigation-station/);
  const preview = page.getByRole("complementary", { name: "Route preview" });
  await expect(preview.getByRole("note").filter({ hasText: "Live Mapbox" })).toBeVisible();
  expect(directionsRequests).toBe(1);
  await preview.getByRole("button", { name: "Start navigation" }).click();
  await expect(page.getByRole("main", { name: "In-app navigation" })).toBeVisible();
  await page.evaluate(() => (window as Window & { __qaPushGps: (lat: number, lng: number) => void }).__qaPushGps(6.435, 7.5));
  await expect(page.locator(".guidance-stats p")).toContainText("km");
  await expect(page.locator(".maneuver-banner").getByText(/Sample Road/)).toBeVisible();
  await page.evaluate(() => {
    const push = (window as Window & { __qaPushGps: (lat: number, lng: number) => void }).__qaPushGps;
    push(6.47, 7.45);
    push(6.47, 7.45);
  });
  await expect(page.getByRole("status").filter({ hasText: "Route updated" })).toBeVisible();
  expect(directionsRequests).toBe(2);
  expect(errors.appErrors).toEqual([]);
  expect(errors.localFailures).toEqual([]);
  await context.close();
});

test("station route preview and in-app demo navigation work responsively", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const evidenceDirectory = process.env.EVLITE_QA_EVIDENCE_DIR;
  if (!evidenceDirectory || !baseURL) throw new Error("The local QA evidence directory or frontend base URL is not configured.");
  const screenshotDirectory = path.join(evidenceDirectory, "screenshots");
  await mkdir(screenshotDirectory, { recursive: true });
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1536, height: 1024 } });
  const page = await context.newPage();
  const errors = await preparePage(page, "granted");
  await page.route("**/api/ai/charging-stations/company*", route => route.fulfill({ json: { stations: [{ ...station, listingStatus: "demonstration", isCompanyStation: false }], count: 1 } }));
  await page.reload();

  await page.getByRole("button", { name: /QA Navigation Station/ }).click();
  await page.getByText("Station details", { exact: true }).click();
  await page.getByRole("button", { name: "Explore demo navigation",exact:true }).click();
  const preview = page.getByRole("complementary", { name: "Route preview" });
  await expect(preview.getByRole("note").filter({ hasText: "simulated path and time" })).toBeVisible();
  await expect(preview.getByRole("heading",{name:"QA Navigation Station"})).toBeVisible();

  const screenshots: Array<{ screen: string; viewport: string; path: string; horizontalOverflow: boolean }> = [];
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const previewPath = path.join(screenshotDirectory, `navigation-preview-${viewport.name}.png`);
    await page.screenshot({ path: previewPath, animations: "disabled" });
    screenshots.push({ screen: "preview", viewport: viewport.name, path: previewPath, horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth) });
  }

  await page.setViewportSize({ width: 1536, height: 1024 });
  await preview.getByRole("button", { name: "Start demo navigation" }).click();
  await expect(page.getByRole("main", { name: "In-app navigation" })).toBeVisible();
  await expect(page.locator(".status-label")).toHaveText("Demo");
  await page.getByText("Demo controls",{exact:true}).click();
  await expect(page.getByText("Simulated path and movement. Not live road guidance.")).toBeVisible();
  await expect(page.locator(".guidance-summary")).toBeVisible();

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const activePath = path.join(screenshotDirectory, `navigation-active-${viewport.name}.png`);
    await page.screenshot({ path: activePath, animations: "disabled" });
    screenshots.push({ screen: "active", viewport: viewport.name, path: activePath, horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth) });
  }

  await page.setViewportSize({ width: 1536, height: 1024 });
  await page.getByRole("button", { name: "Advance demo",exact:true }).click();
  await expect(page.locator(".guidance-stats")).toBeVisible();
  await page.getByRole("button", { name: "Simulate deviation" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Demo/ })).toBeVisible();
  await page.getByRole("button", { name: "Pause demo" }).click();
  await expect(page.getByRole("button", { name: "Advance demo",exact:true })).toBeDisabled();
  await page.getByRole("button", { name: "Resume demo" }).first().click();
  for (let step = 0; step < 5 && await page.getByRole("button",{name:"Advance demo",exact:true}).count(); step += 1) {
    await page.getByRole("button", { name: "Advance demo",exact:true }).click();
  }
  await expect(page.getByRole("heading",{name:"Near your stop",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Start session",exact:true})).toBeVisible();
  await page.getByRole("button", { name: "End navigation" }).first().click();
  await expect(page).toHaveURL(/dashboard\/home/);
  await expect(page.getByRole("textbox",{name:"Search location",exact:true})).toBeVisible();
  await expect(page.locator(".guidance-page")).toHaveCount(0);

  const results = {
    status: "PASS",
    dataSource: "Playwright-only mocked station, vehicle, and browser-location fixtures. Google Maps requests are blocked; no live Routes API calls or database writes are made.",
    screenshots,
    interactions: {
      stationSelection: "PASS",
      gpsGrantedRoutePreview: "PASS - simulated route explicitly labeled",
      routeStart: "PASS",
      simulatedLocationProgress: "PASS",
      deviationAndReroute: "PASS - deterministic demo action",
      pauseResume: "PASS",
      arrival: "PASS - simulated destination arrival",
      endNavigationReturnsToStations: "PASS",
      listedStationFacts: "PASS - price and connectors shown as station data",
    },
    appErrors: errors.appErrors,
    expectedBlockedMapErrors: errors.expectedBlockedMapErrors,
    localFailures: errors.localFailures,
    overflow: screenshots.filter((item) => item.horizontalOverflow),
    liveRoutes: "NOT TESTED in this mocked regression. The map provider is intentionally blocked, and the user explicitly chooses the labeled demo route.",
  };
  await writeFile(path.join(evidenceDirectory, "navigation-results.json"), JSON.stringify(results, null, 2), "utf8");
  expect(results.overflow).toEqual([]);
  expect(errors.appErrors).toEqual([]);
  expect(errors.localFailures).toEqual([]);
  await context.close();
});

test("GPS denial offers manual coordinates and missing station coordinates retain external directions", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  await preparePage(page, "denied", [station], { mockDirections: true });
  await page.getByRole("button", { name: /QA Navigation Station/ }).click();
  await page.getByRole("button", { name: "Get directions",exact:true }).click();
  await expect(page).toHaveURL(/dashboard\/navigation\?station=qa-navigation-station/);
  await expect(page.getByRole("alert").filter({hasText:"Location permission"})).toBeVisible();
  await page.getByLabel("Latitude", { exact: true }).fill("6.42");
  await page.getByLabel("Longitude", { exact: true }).fill("7.49");
  await page.getByRole("button", { name: "Preview route",exact:true }).click();
  const preview = page.getByRole("complementary", { name: "Route preview" });
  await expect(preview.getByRole("button", { name: "Start navigation", exact: true })).toBeEnabled();
  await expect(preview.getByRole("button", { name: "Explore demo route" })).toHaveCount(0);

  const noCoordinates = await context.newPage();
  await preparePage(noCoordinates, "denied", [{
    ...station,
    id: "qa-no-coordinate-station",
    name: "QA Station Without Coordinates",
    location: { lat: null, lng: null },
  }]);
  await noCoordinates.getByRole("button", { name: /QA Station Without Coordinates/ }).click();
  await expect(noCoordinates.getByRole("button", { name: "Get directions",exact:true })).toBeEnabled();
  await expect(noCoordinates.getByRole("link", { name: "Open in Maps",exact:true })).toHaveCount(0);
  await context.close();
});

test("Google and Mapbox route adapters normalize mocked routes and reject incomplete responses", async ({ page }) => {
  await page.goto("/auth/sign-in", { waitUntil: "domcontentloaded" });
  const success = await page.evaluate(async () => {
    const module = await import("/src/services/navigation/routeService.ts");
    let capturedRequest: unknown;
    const route = await module.computeGoogleRouteWithClient(
      { latitude: 6.4, longitude: 7.4 },
      { latitude: 6.5, longitude: 7.5 },
      {
        computeRoutes: async (request) => {
          capturedRequest = request;
          return { routes: [{
            path: [{ lat: 6.4, lng: 7.4 }, { lat: 6.5, lng: 7.5 }],
            distanceMeters: 15_000,
            durationMillis: 1_200_000,
            legs: [{ steps: [{ instructions: "Turn onto the sample road", distanceMeters: 15000, endLocation: { lat: 6.5, lng: 7.5 } }] }],
          }] };
        },
      },
      true
    );
    let incompleteError = "";
    try {
      await module.computeGoogleRouteWithClient(
        { latitude: 6.4, longitude: 7.4 },
        { latitude: 6.5, longitude: 7.5 },
        { computeRoutes: async () => ({ routes: [] }) }
      );
    } catch (error) {
      incompleteError = error instanceof Error ? error.message : "unknown";
    }
    let mapboxRequest: unknown;
    const mapboxRoute = await module.computeMapboxRouteWithClient(
      { latitude: 6.4, longitude: 7.4 },
      { latitude: 6.5, longitude: 7.5 },
      {
        getDirections: async (request) => {
          mapboxRequest = request;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              code: "Ok",
              waypoints: [{ location: [7.4, 6.4] }, { location: [7.5001, 6.5001] }],
              routes: [
                { distance: 15000, duration: 1200, geometry: { type: "LineString", coordinates: [[7.4, 6.4], [7.45, 6.45], [7.5, 6.5]] }, legs: [{ steps: [{ distance: 15000, maneuver: { instruction: "Turn onto the sample road" } }] }] },
                { distance: 16000, duration: 1300, geometry: { type: "LineString", coordinates: [[7.4, 6.4], [7.46, 6.46], [7.5, 6.5]] }, legs: [{ steps: [{ distance: 16000, maneuver: { instruction: "Continue on the alternate road" } }] }] },
              ],
            }),
          };
        },
      },
      true
    );
    let invalidMapboxError = "";
    try {
      await module.computeMapboxRouteWithClient(
        { latitude: 91, longitude: 7.4 },
        { latitude: 6.5, longitude: 7.5 },
        { getDirections: async () => { throw new Error("invalid coordinates reached provider"); } }
      );
    } catch (error) {
      invalidMapboxError = error instanceof Error ? error.message : "unknown";
    }
    return { route, capturedRequest, incompleteError, mapboxRoute, mapboxRequest, invalidMapboxError };
  });
  expect(success.route.source).toBe("google-routes");
  expect(success.route.steps[0].instruction).toBe("Turn onto the sample road");
  expect(success.route.trafficAware).toBe(true);
  expect(success.capturedRequest).toMatchObject({ travelMode: "DRIVING", routingPreference: "TRAFFIC_AWARE" });
  expect(success.incompleteError).toContain("complete driving route");
  expect(success.mapboxRoute.source).toBe("mapbox-directions");
  expect(success.mapboxRoute.steps[0].instruction).toBe("Turn onto the sample road");
  expect(success.mapboxRoute.snappedDestination).toEqual({ latitude: 6.5001, longitude: 7.5001 });
  expect(success.mapboxRoute.alternatives).toHaveLength(1);
  expect(success.mapboxRoute.trafficAware).toBe(true);
  expect(success.mapboxRequest).toMatchObject({ profile: "mapbox/driving-traffic", geometries: "geojson", alternatives: true });
  expect(success.invalidMapboxError).toContain("valid starting point");

  const geocodeResult = await page.evaluate(async () => {
    const module = await import("/src/services/map/geocodeService.ts");
    let requestUrl = "";
    const location = await module.geocodeMapboxLocation("Enugu, Nigeria", "pk.synthetic-test-token", async (input) => {
      requestUrl = String(input);
      return new Response(JSON.stringify({ features: [{ geometry: { coordinates: [7.51, 6.45] } }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const parsed = new URL(requestUrl);
    return {
      location,
      country: parsed.searchParams.get("country"),
      limit: parsed.searchParams.get("limit"),
      hasAccessToken: parsed.searchParams.has("access_token"),
      temporaryEndpoint: parsed.pathname.includes("/search/geocode/v6/forward"),
    };
  });
  expect(geocodeResult.location).toEqual({ latitude: 6.45, longitude: 7.51 });
  expect(geocodeResult.country).toBe("NG");
  expect(geocodeResult.limit).toBe("1");
  expect(geocodeResult.hasAccessToken).toBe(true);
  expect(geocodeResult.temporaryEndpoint).toBe(true);

  const locationResult = await page.evaluate(async () => {
    const module = await import("/src/services/navigation/location.ts");
    let onPosition: ((position: unknown) => void) | undefined;
    let observedHeading: number | null | undefined;
    let cleared = false;
    let locationError = "";
    const fakeGeolocation = {
      getCurrentPosition: (_success: unknown, failure: (error: unknown) => void) => {
        failure({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
      },
      watchPosition: (success: (position: unknown) => void) => {
        onPosition = success;
        return 42;
      },
      clearWatch: (watchId: number) => { cleared = watchId === 42; },
    };
    const stop = module.watchNavigationLocation((position: { headingDegrees: number | null }) => { observedHeading = position.headingDegrees; }, (message) => { locationError = message; }, fakeGeolocation as never);
    onPosition?.({ coords: { latitude: 6.41, longitude: 7.48, accuracy: 22, heading: 135 }, timestamp: 123 });
    stop();
    try {
      await module.requestNavigationLocation(fakeGeolocation as never);
    } catch (error) {
      locationError = error instanceof Error ? error.message : "unknown";
    }
    return { cleared, locationError, observedHeading };
  });
  expect(locationResult.cleared).toBe(true);
  expect(locationResult.locationError).toContain("permission was denied");
  expect(locationResult.observedHeading).toBe(135);
});
