import { mkdir } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "./browser";

const vehicle = {
  id: "qa-mapbox-vehicle", make: "Tesla", model: "Model 3", year: 2023,
  supportedConnectorTypes: ["CCS"], confirmationStatus: "user-confirmed",
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
};

const stations = [
  ...Array.from({ length: 8 }, (_, index) => ({
    id: `qa-mapbox-close-${index}`,
    name: `Enugu test location ${index + 1} (demo)`,
    address: "Synthetic Enugu test coordinate",
    location: { lat: 6.450 + index * 0.0007, lng: 7.500 + index * 0.0007 },
    connectorTypes: ["CCS"], isCompanyStation: false,
    listingStatus: "demonstration",
  })),
  {
    id: "qa-mapbox-east", name: "East test location (demo)", address: "Synthetic test coordinate",
    location: { lat: 6.47, lng: 7.53 }, connectorTypes: ["CCS"],
    isCompanyStation: false, listingStatus: "demonstration",
  },
  {
    id: "qa-mapbox-west", name: "West test location (demo)", address: "Synthetic test coordinate",
    location: { lat: 6.43, lng: 7.47 }, connectorTypes: ["CCS"],
    isCompanyStation: false, listingStatus: "demonstration",
  },
  {
    id: "qa-mapbox-unmappable", name: "Unmapped test location (demo)", address: "Location unknown",
    location: { lat: null, lng: null }, connectorTypes: ["CCS"],
    isCompanyStation: false, listingStatus: "demonstration",
  },
];

function browserOnlyToken() {
  const payload = Buffer.from(JSON.stringify({
    userId: "qa-mapbox-user", role: "user", exp: Math.floor(Date.now() / 1000) + 3600,
  })).toString("base64url");
  return `qa.${payload}.visual-only`;
}

async function prepare(page: Page) {
  const failures = {
    local: 0, mapbox: 0, mapboxAborted: 0, page: 0,
    mapboxStatuses: {} as Record<number, number>,
    mapboxFailureCodes: {} as Record<string, number>,
  };
  page.on("response", (response) => {
    if (new URL(response.url()).hostname.endsWith("mapbox.com")) {
      failures.mapboxStatuses[response.status()] = (failures.mapboxStatuses[response.status()] ?? 0) + 1;
    }
  });
  page.on("pageerror", () => { failures.page += 1; });
  page.on("requestfailed", (request) => {
    const hostname = new URL(request.url()).hostname;
    const errorCode = request.failure()?.errorText.match(/net::ERR_[A-Z_]+/)?.[0];
    if (hostname.endsWith("mapbox.com")) {
      if (errorCode === "net::ERR_ABORTED") failures.mapboxAborted += 1;
      else {
        failures.mapbox += 1;
        const safeCode = errorCode ?? "other";
        failures.mapboxFailureCodes[safeCode] = (failures.mapboxFailureCodes[safeCode] ?? 0) + 1;
      }
    }
    else if (["localhost", "127.0.0.1", "::1"].includes(hostname)) failures.local += 1;
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (success: (position: unknown) => void) => success({
          coords: { latitude: 6.44, longitude: 7.49, accuracy: 12 }, timestamp: Date.now(),
        }),
        watchPosition: () => 1,
        clearWatch: () => undefined,
      },
    });
  });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const pathname = url.pathname;
    if (url.hostname === "api.mapbox.com" && pathname.startsWith("/directions/v5/")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ code: "NoRoute", routes: [] }) });
    } else if (pathname.endsWith("/auth/me")) { await route.fulfill({json:{id:"legacy-qa",role:"user",name:"QA Driver"}}); return; }
    if (pathname.endsWith("/vehicles/primary")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ vehicle }) });
    } else if (pathname.endsWith("/ai/car-recognition")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ recognitions: [], count: 0 }) });
    } else if (pathname.endsWith("/ai/charging-stations/company")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ stations, count: stations.length }) });
    } else if (pathname.startsWith("/api/") || url.port === "3000" || url.port === "3001") {
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    } else {
      await route.continue();
    }
  });
  await page.goto("/auth/sign-in", { waitUntil: "domcontentloaded" });
  await page.evaluate((token) => localStorage.setItem("gp_access_token", token), browserOnlyToken());
  await page.goto("/dashboard/charging-stations", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Charging stations" })).toBeVisible();
  return failures;
}

async function waitForMap(page: Page, failures: Awaited<ReturnType<typeof prepare>>) {
  try {
    await expect(page.getByText("Loading Mapbox map…")).toBeHidden({ timeout: 45_000 });
  } catch {
    throw new Error(`Mapbox did not complete loading. Sanitized request counts: ${JSON.stringify(failures)}`);
  }
}

test("live Mapbox renders clustered synthetic stations and retains the map instance", async ({ page }) => {
  test.setTimeout(120_000);
  const evidenceDirectory = process.env.EVLITE_QA_EVIDENCE_DIR;
  if (!evidenceDirectory) throw new Error("QA evidence directory is missing.");
  const screenshotDirectory = path.join(evidenceDirectory, "screenshots");
  await mkdir(screenshotDirectory, { recursive: true });
  const failures = await prepare(page);
  const map = page.locator('[aria-label="Interactive Mapbox map"]');
  await expect(map.locator("canvas.mapboxgl-canvas")).toBeVisible({ timeout: 30_000 });
  await waitForMap(page, failures);
  await expect(map).toHaveAttribute("data-mappable-stations", "10");
  await expect(page.getByText("1 station locations unavailable on map.")).toBeVisible();
  await expect(page.getByRole("button",{name:/Unmapped test location/})).toBeVisible();
  await map.locator(".mapboxgl-ctrl-zoom-out").click();
  await map.locator(".mapboxgl-ctrl-zoom-out").click();
  await page.screenshot({ path: path.join(screenshotDirectory, "mapbox-stations-cluster-probe.png"), animations: "disabled" });
  await expect.poll(async () => Number(await map.getAttribute("data-visible-clusters")), { timeout: 20_000 }).toBeGreaterThan(0);
  await map.evaluate((element) => Object.defineProperty(window, "__qaMapCanvas", {
    value: element.querySelector("canvas.mapboxgl-canvas"), configurable: true,
  }));
  await page.screenshot({ path: path.join(screenshotDirectory, "mapbox-stations-before-zoom-desktop.png"), animations: "disabled" });

  const zoomBefore = Number(await map.getAttribute("data-map-zoom"));
  const mapBox = await map.boundingBox();
  if (!mapBox) throw new Error("The live map has no visible bounds.");
  await map.click({ position: { x: mapBox.width * 0.525, y: mapBox.height * 0.48 } });
  await expect.poll(async () => Number(await map.getAttribute("data-map-zoom"))).toBeGreaterThan(zoomBefore);
  await page.getByRole("button", { name: /Enugu test location 1/ }).click();
  await expect(page.getByRole("heading", { name: /Enugu test location 1/ })).toBeVisible();
  await expect.poll(async () => Number(await map.getAttribute("data-map-zoom"))).toBeGreaterThanOrEqual(15);
  await map.click({ position: { x: mapBox.width / 2, y: mapBox.height / 2 } });
  await expect(page.getByRole("heading",{name:/Enugu test location 1/})).toBeVisible();
  expect(await map.evaluate((element) => Reflect.get(window, "__qaMapCanvas") === element.querySelector("canvas.mapboxgl-canvas"))).toBe(true);

  for (const viewport of [
    { name: "desktop", width: 1536, height: 1024 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await expect.poll(async () => map.evaluate((element) => {
      const canvas = element.querySelector("canvas.mapboxgl-canvas");
      return canvas ? Math.abs(canvas.getBoundingClientRect().width - element.getBoundingClientRect().width) : Infinity;
    })).toBeLessThan(2);
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: path.join(screenshotDirectory, `mapbox-stations-after-${viewport.name}.png`), animations: "disabled" });
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if (viewport.name !== "desktop") {
      await page.locator(".home-map").scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(screenshotDirectory, `mapbox-stations-map-${viewport.name}.png`), animations: "disabled" });
    }
  }
  console.log("Sanitized Mapbox station network summary", JSON.stringify(failures));
  expect(failures.local).toBe(0);
  expect(failures.mapbox).toBe(0);
  expect(failures.page).toBe(0);
});

test("manual zoom remains stable during demo navigation progress and recenter", async ({ page }) => {
  test.setTimeout(120_000);
  const evidenceDirectory = process.env.EVLITE_QA_EVIDENCE_DIR;
  if (!evidenceDirectory) throw new Error("QA evidence directory is missing.");
  const screenshotDirectory = path.join(evidenceDirectory, "screenshots");
  await mkdir(screenshotDirectory, { recursive: true });
  const failures = await prepare(page);
  await page.getByRole("button", { name: /Enugu test location 1/ }).click();
  await page.getByRole("button", { name: "Explore demo navigation" }).click();
  await page.getByRole("button", { name: "Start demo navigation" }).click();
  const map = page.locator('[aria-label="Interactive Mapbox map"]');
  await expect(map.locator("canvas.mapboxgl-canvas")).toBeVisible({ timeout: 30_000 });
  await waitForMap(page, failures);
  await map.evaluate((element) => Object.defineProperty(window, "__qaMapCanvas", {
    value: element.querySelector("canvas.mapboxgl-canvas"), configurable: true,
  }));
  await page.screenshot({ path: path.join(screenshotDirectory, "mapbox-navigation-before-zoom-desktop.png"), animations: "disabled" });
  await map.locator(".mapboxgl-ctrl-zoom-in").click();
  await map.locator(".mapboxgl-ctrl-zoom-in").click();
  const manualZoom = Number(await map.getAttribute("data-map-zoom"));
  const mapBox = await map.boundingBox();
  if (!mapBox) throw new Error("The navigation map has no visible bounds.");
  await page.mouse.move(mapBox.x + mapBox.width * 0.65, mapBox.y + mapBox.height * 0.48);
  await page.mouse.down();
  await page.mouse.move(mapBox.x + mapBox.width * 0.75, mapBox.y + mapBox.height * 0.55, { steps: 8 });
  await page.mouse.up();
  await page.screenshot({ path: path.join(screenshotDirectory, "mapbox-navigation-manual-camera-desktop.png"), animations: "disabled" });
  await page.getByText("Demo controls",{exact:true}).click();
  const before=await page.locator(".guidance-stats p").innerText();
  await page.getByRole("button",{name:"Advance demo",exact:true}).click();
  await expect(page.locator(".guidance-stats p")).not.toHaveText(before);
  await expect.poll(async () => Number(await map.getAttribute("data-map-zoom"))).toBeGreaterThanOrEqual(manualZoom - 0.05);
  expect(await map.evaluate((element) => Reflect.get(window, "__qaMapCanvas") === element.querySelector("canvas.mapboxgl-canvas"))).toBe(true);
  await page.getByRole("button", { name: "Recenter map" }).first().click();
  await page.getByRole("button", { name: "Advance demo",exact:true }).click();
  await expect(page.locator(".guidance-stats")).toBeVisible();
  for (const viewport of [
    { name: "desktop", width: 1536, height: 1024 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.screenshot({ path: path.join(screenshotDirectory, `mapbox-navigation-after-${viewport.name}.png`), animations: "disabled" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  }
  console.log("Sanitized Mapbox navigation network summary", JSON.stringify(failures));
  expect(failures.local).toBe(0);
  expect(failures.mapbox).toBe(0);
  expect(failures.page).toBe(0);
});
