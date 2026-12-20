import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "./browser";

const directionsPath = "/directions/v5/";
const routeCases = [
  {
    name: "Nsukka to Enugu",
    origin: { latitude: 6.8561, longitude: 7.3927 },
    destination: { latitude: 6.4497, longitude: 7.5137 },
    coordinateSources: ["https://mapcarta.com/Nsukka", "https://mapcarta.com/Enugu"],
  },
  {
    name: "Ikeja to Victoria Island",
    origin: { latitude: 6.61432, longitude: 3.3578 },
    destination: { latitude: 6.42661, longitude: 3.4303 },
    coordinateSources: ["https://mapcarta.com/W568367632", "https://mapcarta.com/W88264239"],
  },
  {
    name: "Wuse to Maitama",
    origin: { latitude: 9.068925, longitude: 7.465106 },
    destination: { latitude: 9.086075, longitude: 7.494111 },
    coordinateSources: ["https://iiardjournals.org/get/RJPST/VOL.%208%20NO.%205%202025/GEOSPATIAL%20ASSESSMENT%20OF%20NOISE%2021-42.pdf#page=8"],
  },
  {
    name: "Enugu to Onitsha (interstate)",
    origin: { latitude: 6.4497, longitude: 7.5137 },
    destination: { latitude: 6.1462, longitude: 6.8019 },
    coordinateSources: ["https://mapcarta.com/Enugu", "https://mapcarta.com/Onitsha"],
  },
] as const;

function browserOnlyToken() {
  const payload = Buffer.from(JSON.stringify({
    userId: "qa-live-directions-user", role: "user", exp: Math.floor(Date.now() / 1000) + 3600,
  })).toString("base64url");
  return `qa.${payload}.visual-only`;
}

test.use({ trace: "off" });

test.describe("opt-in live Mapbox Directions", () => {
  test.skip(process.env.EVLITE_RUN_LIVE_DIRECTIONS !== "1", "Live Directions requests are opt-in and bounded.");

  test("four sourced Nigerian routes return road geometry and maneuvers", async ({ page }) => {
    test.setTimeout(180_000);
    const evidenceDirectory = process.env.EVLITE_QA_EVIDENCE_DIR;
    if (!evidenceDirectory) throw new Error("QA evidence directory is missing.");
    await page.goto("/auth/sign-in", { waitUntil: "domcontentloaded" });
    const results = [];

    for (const routeCase of routeCases) {
      let httpStatus: number | null = null;
      const onResponse = (response: { url: () => string; status: () => number }) => {
        if (new URL(response.url()).pathname.startsWith(directionsPath)) httpStatus = response.status();
      };
      page.on("response", onResponse);
      const result = await page.evaluate(async ({ origin, destination }) => {
        const { calculateLiveMapboxRoute } = await import("/src/services/navigation/routeService.ts");
        const { distanceBetweenPoints } = await import("/src/utils/navigationGeometry.ts");
        const started = performance.now();
        try {
          const route = await calculateLiveMapboxRoute(origin, destination, { trafficAware: true });
          return {
            status: "PASS" as const,
            latencyMs: Math.round(performance.now() - started),
            profile: "mapbox/driving-traffic",
            distanceMeters: Math.round(route.distanceMeters),
            durationSeconds: Math.round((route.durationMillis ?? 0) / 1000),
            geometryPoints: route.path.length,
            maneuverCount: route.steps.length,
            namedRoadSteps: route.steps.filter((step) => Boolean(step.roadName)).length,
            alternativeCount: route.alternatives?.length ?? 0,
            destinationSnapMeters: route.snappedDestination
              ? Math.round(distanceBetweenPoints(destination, route.snappedDestination))
              : null,
          };
        } catch (error) {
          return {
            status: "FAIL" as const,
            latencyMs: Math.round(performance.now() - started),
            error: error instanceof Error ? error.message : "Unknown routing error",
          };
        }
      }, routeCase);
      page.off("response", onResponse);
      results.push({ name: routeCase.name, coordinateSources: routeCase.coordinateSources, httpStatus, ...result });
      if (result.status === "FAIL") break;
    }

    await writeFile(path.join(evidenceDirectory, "mapbox-directions-live-results.json"), JSON.stringify(results, null, 2), "utf8");
    expect(results).toHaveLength(routeCases.length);
    for (const result of results) {
      expect(result.httpStatus).toBe(200);
      expect(result.status).toBe("PASS");
      if (result.status === "PASS") {
        expect(result.geometryPoints).toBeGreaterThan(2);
        expect(result.maneuverCount).toBeGreaterThan(0);
      }
    }
  });

  test("browser preview and navigation render the returned road geometry", async ({ page }) => {
    test.setTimeout(120_000);
    const evidenceDirectory = process.env.EVLITE_QA_EVIDENCE_DIR;
    if (!evidenceDirectory) throw new Error("QA evidence directory is missing.");
    const screenshots = path.join(evidenceDirectory, "screenshots");
    await mkdir(screenshots, { recursive: true });
    const pageErrors: string[] = [];
    const mapboxStatuses: Record<number, number> = {};
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("response", (response) => {
      if (new URL(response.url()).hostname.endsWith("mapbox.com")) {
        mapboxStatuses[response.status()] = (mapboxStatuses[response.status()] ?? 0) + 1;
      }
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: {
          getCurrentPosition: (success: (position: unknown) => void) => success({
            coords: { latitude: 6.8561, longitude: 7.3927, accuracy: 12, heading: null }, timestamp: Date.now(),
          }),
          watchPosition: (success: (position: unknown) => void) => {
            success({coords:{latitude:6.8561,longitude:7.3927,accuracy:12,heading:null},timestamp:Date.now()});
            return 1;
          },
          clearWatch: () => undefined,
        },
      });
    });
    const station = {
      id: "qa-geographic-enugu", name: "Enugu city-center test destination", address: "Routing fixture only; no charger asserted",
      location: { lat: 6.4497, lng: 7.5137 }, connectorTypes: [],
      isCompanyStation: false, listingStatus: "unverified",
    };
    const vehicle = {
      id: "qa-live-directions-vehicle", make: "Tesla", model: "Model 3", year: 2023,
      supportedConnectorTypes: ["CCS"], confirmationStatus: "user-confirmed",
      confirmedAt: "2026-01-01T00:00:00.000Z", createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/auth/me")) {
        await route.fulfill({json:{id:"qa-live-directions-user",role:"user",name:"QA"}});
      } else if (url.pathname.endsWith("/charging/sessions/active")) {
        await route.fulfill({json:{session:null}});
      } else if (url.pathname.endsWith("/vehicles/primary")) {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ vehicle }) });
      } else if (url.pathname.endsWith("/ai/car-recognition")) {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ recognitions: [], count: 0 }) });
      } else if (url.pathname.endsWith("/ai/charging-stations/company")) {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ stations: [station], count: 1 }) });
      } else if (["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.startsWith("/api/")) {
        await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      } else {
        await route.continue();
      }
    });

    await page.goto("/auth/sign-in", { waitUntil: "domcontentloaded" });
    await page.evaluate((token) => localStorage.setItem("gp_access_token", token), browserOnlyToken());
    await page.goto("/dashboard/charging-stations", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Charging stations" })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /Enugu city-center test destination/ }).click();
    const responsePromise = page.waitForResponse((response) => new URL(response.url()).pathname.startsWith(directionsPath), { timeout: 25_000 });
    await page.getByRole("button", { name: "Preview route" }).click();
    const providerResponse = await responsePromise;
    const providerData = await providerResponse.json();
    const providerPoints = providerData.routes?.[0]?.geometry?.coordinates?.length ?? 0;
    const preview = page.getByRole("complementary", { name: "Route preview" });
    await expect(preview.getByRole("note").filter({ hasText: "Live Mapbox" })).toBeVisible();
    expect(providerResponse.status()).toBe(200);
    expect(providerPoints).toBeGreaterThan(2);
    const previewMap = page.locator('[aria-label="Interactive Mapbox map"]');
    await expect(previewMap).toHaveAttribute("data-route-points", String(providerPoints));
    await expect(previewMap).toHaveAttribute("data-map-idle", "true", { timeout: 30_000 });
    for (const viewport of [{name:"desktop",width:1536,height:1024},{name:"tablet",width:768,height:1024},{name:"mobile",width:390,height:844}]) {
      await page.setViewportSize(viewport);
      await page.screenshot({path:path.join(screenshots,"live-road-preview-"+viewport.name+".png"),animations:"disabled"});
    }
    await preview.getByRole("button", { name: "Start navigation" }).click();
    await expect(page.getByRole("main", { name: "In-app navigation" })).toBeVisible();
    const navigationMap = page.locator('[aria-label="Interactive Mapbox map"]');
    await expect(navigationMap).toHaveAttribute("data-route-points", String(providerPoints));
    await expect(navigationMap).toHaveAttribute("data-map-idle", "true", { timeout: 30_000 });
    console.log("Route render diagnostics",await navigationMap.getAttribute("data-source-route-points"),await navigationMap.getAttribute("data-rendered-route-features"));
    await expect.poll(async()=>Number(await navigationMap.getAttribute("data-rendered-route-features"))).toBeGreaterThan(0);
    for (const viewport of [
      { name: "desktop", width: 1536, height: 1024 },
      { name: "tablet", width: 768, height: 1024 },
      { name: "mobile", width: 390, height: 844 },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.screenshot({ path: path.join(screenshots, `live-road-navigation-${viewport.name}.png`), animations: "disabled" });
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    }
    expect(pageErrors).toEqual([]);
    expect(mapboxStatuses[401] ?? 0).toBe(0);
    expect(mapboxStatuses[403] ?? 0).toBe(0);
    await writeFile(path.join(evidenceDirectory, "mapbox-directions-browser-results.json"), JSON.stringify({
      httpStatus: providerResponse.status(), providerGeometryPoints: providerPoints,
      sourceGeometryPoints: Number(await navigationMap.getAttribute("data-source-route-points")),
      renderedFeatureCount: Number(await navigationMap.getAttribute("data-rendered-route-features")), viewportScreenshots: 3,
      locationSource: "Synthetic browser geolocation at sourced Nsukka city-center coordinates; not a physical GPS field test.",
      destinationSource: "Sourced Enugu city-center coordinates used as a browser-only geographic destination fixture. No charging infrastructure asserted. No database writes.",
      pageErrors, mapboxStatuses,
    }, null, 2), "utf8");
  });
});
