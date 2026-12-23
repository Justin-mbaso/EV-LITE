import { test, expect, type Page } from "./browser";
import { capture, installFixture, primary } from "./fixtures";
import { NIGERIAN_STATIONS } from "../../../backend/src/data/nigerianStations";
test.setTimeout(90000);

const geely = { ...primary, batteryCapacityKWh: undefined, make: "Geely", model: "EX2", year: 2025, trim: "Base", supportedConnectorTypes: [] };
const sizes = [["desktop", 1536, 1024], ["tablet", 768, 1024], ["mobile", 390, 844]] as const;
function diagnostics(page: Page) {
  const errors: string[] = [], failures: string[] = [];
  page.on("pageerror", error => errors.push(error.name));
  page.on("console", message => { if (message.type() === "error" && !/mapbox\.com/.test(message.location().url) && !/mapbox|Failed to load resource: net::ERR_FAILED/i.test(message.text())) errors.push("Unexpected browser console error"); });
  page.on("requestfailed", request => { const url = new URL(request.url()); const expectedCancellation = url.pathname.endsWith("/vehicle-specifications/options") && request.failure()?.errorText === "net::ERR_ABORTED"; if (["localhost", "127.0.0.1"].includes(url.hostname) && !expectedCancellation) failures.push(url.pathname); });
  return () => { expect(errors).toEqual([]); expect(failures).toEqual([]); };
}

for (const [size, width, height] of sizes) {
  test(`${size} fixture: stable dependent entry and stale-response isolation`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await installFixture(page, null); const check = diagnostics(page);
    const queries: string[] = [];
    await page.route("**/api/vehicle-specifications/options*", async route => {
      const query = new URL(route.request().url()).searchParams, make = query.get("make"); queries.push(query.toString());
      if (make === "BYD") await new Promise(resolve => setTimeout(resolve, 700));
      await route.fulfill({ json: { makes: ["Geely", "BYD", "Volvo"], models: make === "Geely" ? ["EX2"] : make === "BYD" ? ["Dolphin"] : make === "Volvo" ? ["EX30"] : [], years: query.get("model") === "EX2" ? [2025] : [], trims: query.get("year") === "2025" ? ["Base", "Max"] : [] } }).catch(() => {});
    });
    await page.goto("/dashboard/vehicle-onboarding"); await page.getByRole("tab", { name: "Make and model", exact: true }).click();
    const make = page.getByLabel("Make", { exact: true }), model = page.getByLabel("Model", { exact: true });
    await make.click(); await make.pressSequentially("Geely", { delay: 45 });
    await expect(make).toBeFocused(); await expect(make).toHaveValue("Geely");
    await expect(page.locator('#onboarding-models option[value="EX2"]')).toHaveCount(1);
    await model.fill("EX2"); await page.getByLabel("Year", { exact: true }).fill("2025");
    await expect(page.locator('#onboarding-trims option[value="Base"]')).toHaveCount(1);
    await make.focus(); await make.press("End"); await make.press("Backspace");
    await expect(make).toHaveValue("Geel"); await expect(model).toHaveValue("EX2");
    await expect(make).toBeFocused(); await make.press("y"); await make.press("Tab"); await expect(model).toHaveValue("EX2");
    await make.fill("BYD"); await page.waitForTimeout(230); await make.fill("Volvo");
    await expect(model).toHaveValue(""); await expect(page.locator('#onboarding-models option[value="EX30"]')).toHaveCount(1);
    await page.waitForTimeout(800); await expect(page.locator('#onboarding-models option[value="Dolphin"]')).toHaveCount(0);
    await make.fill("Regional import"); await make.press("Tab");
    await expect(page.getByText(/No matching catalogue option/)).toBeVisible();
    expect(queries.filter(query => /make=G(?:e|ee|eel)&/.test(query))).toHaveLength(0);
    check();
  });

  test(`${size} fixture: saved Geely model photograph, switch and reload`, async ({ page }) => {
    await page.setViewportSize({ width, height }); const state = await installFixture(page, geely); const check = diagnostics(page);
    state.vehicles = [geely, { ...geely, trim: undefined, id: "507f1f77bcf86cd799439021", make: "BYD", model: "Dolphin", year: 2025 }, { ...geely, trim: undefined, id: "507f1f77bcf86cd799439022", make: "Hyundai", model: "IONIQ 5", year: 2024 }, { ...geely, trim: undefined, id: "507f1f77bcf86cd799439023", make: "Volvo", model: "EX30", year: 2024 }, { ...geely, trim: undefined, id: "507f1f77bcf86cd799439024", make: "BMW", model: "i4", year: 2022 }];
    await page.goto("/dashboard/vehicle"); const image = page.locator('.vehicle-showcase img[src*="geely-ex2"]');
    await expect(image).toBeVisible(); await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0 && el.naturalHeight > 0)).toBe(true);
    await expect(page.getByText(/Model reference image/).first()).toBeVisible(); await capture(page, `${size}-geely-model-reference`);
    await page.reload(); await expect(image).toBeVisible();
    await page.getByRole("button", { name: "Switch vehicle", exact: true }).click();
    const thumbs = page.locator('.saved-vehicle-thumb img'); await expect(thumbs).toHaveCount(5);
    await expect.poll(() => thumbs.evaluateAll(nodes => nodes.every(node => (node as HTMLImageElement).complete && (node as HTMLImageElement).naturalWidth > 0))).toBe(true);
    expect(new Set(await thumbs.evaluateAll(nodes => nodes.map(node => (node as HTMLImageElement).src))).size).toBe(5);
    await page.getByRole("button", { name: "Select BYD Dolphin", exact: true }).click();
    await expect(page.locator('.vehicle-showcase img[src*="byd-dolphin"]')).toBeVisible();
    await page.reload(); await expect(page.locator('.vehicle-showcase img[src*="byd-dolphin"]')).toBeVisible();
    await expect(page.locator('.vehicle-showcase img[src*="tesla"],.vehicle-showcase img[src*="nissan"]')).toHaveCount(0);
    if (size === "desktop") { await page.getByRole("button", { name: /Specifications & configuration/ }).click(); await expect(page.getByRole("dialog").locator('img[src*="byd-dolphin"]')).toBeVisible(); await capture(page, "desktop-licensed-profile-modal"); }
    check();
  });
}

test("fixture: recognition review uses the same Geely photograph without saving or supplying Max facts", async ({ page }) => {
  const state = await installFixture(page, null); let requests = 0;
  await page.route("**/api/vehicle-specifications/options*", route => route.fulfill({ json: { makes: ["Geely"], models: ["EX2"], years: [2025], trims: ["Base"] } }));
  await page.route("**/api/ai/car-recognition/model", route => { requests++; return route.fulfill({ json: { make: "Geely", model: "EX2", year: 2025, trim: "Base", identificationSource: "catalogue", connectorTypes: [], confidence: 1 } }); });
  await page.goto("/dashboard/vehicle-onboarding"); await page.getByRole("tab", { name: "Make and model", exact: true }).click();
  await page.getByLabel("Make", { exact: true }).fill("Geely"); await page.getByLabel("Model", { exact: true }).fill("EX2"); await page.getByLabel("Year", { exact: true }).fill("2025");
  await page.getByRole("button", { name: "Look up by model", exact: true }).click(); await expect(page.getByRole("heading", { name: "Confirm your vehicle details" })).toBeVisible();
  await expect(page.locator('img[src*="geely-ex2"]')).toBeVisible(); expect(state.creates).toHaveLength(0); expect(requests).toBe(1);
  await expect(page.getByLabel("Trim (optional)")).toHaveValue("Base"); await capture(page, "desktop-geely-recognition-review");
});

test("fixture: address-only CASS stays actionable and handoff permits an unknown connector", async ({ page }) => {
  const state = await installFixture(page, geely); const check = diagnostics(page); const cass = NIGERIAN_STATIONS.find(station => station.id === "ng-possible-evs-abuja")!;
  let record: Record<string, unknown> | null = null, startBody: Record<string, unknown> | null = null, starts = 0;
  const sessionId = "507f1f77bcf86cd799439075";
  await page.route("**/api/charging/sessions/start", route => {
    starts++; startBody = route.request().postDataJSON();
    expect(route.request().headers()["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/i);
    record = { id: sessionId, userId: "session3-qa", stationId: cass.id, stationName: cass.name, stationAddress: cass.address, connectorId: cass.id + "-unknown", vehicleId: geely.id, vehicle: { make: geely.make, model: geely.model, year: geely.year, trim: geely.trim }, startTime: new Date().toISOString(), status: "active", sessionMode: "app-managed", metricProvenance: "unverified", batteryLevel: null, batteryLevelStart: null, energyDelivered: null, totalCost: null, averagePower: null };
    state.active = record; return route.fulfill({ json: { success: true, data: record } });
  });
  await page.route("**/api/charging/sessions/" + sessionId, route => route.fulfill({ json: { session: record } }));
  await page.route("**/api/charging/sessions/" + sessionId + "/reported-values", route => { record = { ...record, ...route.request().postDataJSON() }; state.active = record; return route.fulfill({ json: { success: true, data: record } }); });
  await page.route("**/api/charging/sessions/end", route => { record = { ...record, status: "completed", endTime: new Date().toISOString(), duration: (Date.now() - Date.parse(String(record?.startTime))) / 60000 }; state.active = null; return route.fulfill({ json: { success: true, data: record } }); });
  await page.route(/\/api\/charging\/sessions(?:\?|$)/, route => route.fulfill({ json: { sessions: record?.status === "completed" ? [record] : [], hasMore: false } }));
  await page.route("**/api/ai/charging-stations/company*", route => route.fulfill({ json: { stations: [cass], count: 1 } }));
  await page.route("**/api/charging/stations/*/session-options*", route => route.fulfill({ json: { station: cass, vehicle: geely, connectorOptional: true, connectors: [{ id: cass.id + "-unknown", type: "Not recorded", source: "user-reported", compatibility: "unknown", recordOnly: true }] } }));
  await page.goto("/dashboard/home"); await page.locator(".home-station-row").click();
  await expect(page.getByText("Operator listed", { exact: true })).toHaveCount(0); await expect(page.getByRole("button", { name: "Get directions", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Station options", exact: true }).click();
  const url = new URL((await page.getByRole("menuitem", { name: "Open external maps", exact: true }).getAttribute("href"))!);
  await page.keyboard.press("Escape");
  expect(url.searchParams.get("destination_place_id")).toBe(cass.googlePlaceId); expect(url.searchParams.get("origin")).toBeNull(); expect(url.searchParams.get("dir_action")).toBe("navigate");
  await capture(page, "desktop-cass-external-directions"); await page.setViewportSize({ width: 390, height: 844 }); await capture(page, "mobile-cass-external-directions");
  await expect(page.getByLabel("Latitude", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Station options", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start session", exact: true }).click();
  await expect(page).toHaveURL(new RegExp("station=" + cass.id)); await expect(page).toHaveURL(new RegExp("vehicle=" + geely.id));
  await expect(page.getByRole("button", { name: "Start session", exact: true })).toBeEnabled();
  await expect(page.getByText("No compatibility claim", { exact: true })).toBeVisible(); await capture(page, "mobile-optional-connector-handoff");
  await page.getByRole("button", { name: "Start session", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your session", exact: true })).toBeVisible();
  expect(starts).toBe(1); expect(startBody).toMatchObject({ stationId: cass.id, vehicleId: geely.id, connectorId: cass.id + "-unknown" }); expect(startBody).not.toHaveProperty("connectorType");
  await page.getByText("Your readings and expenditure", { exact: true }).click();
  await page.getByLabel("Energy · user reported (kWh)", { exact: true }).fill("0"); await page.getByLabel("Expenditure · user reported", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save readings", exact: true }).click();
  await expect(page.locator(".session-measurements")).toContainText("0 kWh"); await expect(page.locator(".session-measurements")).toContainText("Average powerUnavailable");
  await page.getByRole("button", { name: "End session", exact: true }).click(); await page.getByRole("button", { name: "Confirm end", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Session ended", exact: true })).toBeVisible();
  await page.getByRole("link", { name: /View activity/ }).click(); await expect(page.locator(".history-row")).toContainText("Geely"); await expect(page.locator(".history-row")).toContainText("User reported");
  check();
});

test("fixture: geocoder rejects broad, foreign, axis-swapped and low-confidence matches", async ({ page }) => {
  await installFixture(page); await page.goto("/dashboard/vehicle");
  const results = await page.evaluate(async () => {
    const { acceptedStationAddress } = await import("/src/services/map/stationDestination.ts");
    const station = { geocodingAddress: { addressLine1: "7 Hombori Street", place: "Abuja", region: "FCT", country: "NG" } } as Parameters<typeof acceptedStationAddress>[1];
    const good = { geometry: { coordinates: [7.4, 9.07] }, properties: { feature_type: "address", name: "7 Hombori Street", match_code: { confidence: "high", street: "matched" }, context: { country: { country_code: "ng" }, region: { name: "Federal Capital Territory" }, place: { name: "Abuja" } } } };
    return { good: Boolean(acceptedStationAddress(good, station)), broad: Boolean(acceptedStationAddress({ ...good, properties: { ...good.properties, feature_type: "place" } }, station)), zero: Boolean(acceptedStationAddress({ ...good, geometry: { coordinates: [0, 0] } }, station)), reversed: Boolean(acceptedStationAddress({ ...good, geometry: { coordinates: [9.07, 7.4] }, properties: { ...good.properties, context: { country: { country_code: "cm" } } } }, station)), low: Boolean(acceptedStationAddress({ ...good, properties: { ...good.properties, match_code: { confidence: "low" } } }, station)) };
  });
  expect(results).toEqual({ good: true, broad: false, zero: false, reversed: false, low: false });
});

test("fixture: unavailable Kia EV6 catalogue coverage retains honest manual review", async ({ page }) => {
  const state = await installFixture(page, null); let recognitionRequests = 0;
  await page.route("**/api/vehicle-specifications/options*", route => route.fulfill({ json: { makes: ["Geely"], models: [], years: [], trims: [] } }));
  await page.route("**/api/ai/car-recognition/model", route => { recognitionRequests++; return route.fulfill({ status: 503, json: { error: "Not used by manual entry" } }); });
  await page.goto("/dashboard/vehicle-onboarding", { waitUntil: "domcontentloaded" });
  await page.getByRole("tab", { name: "Make and model", exact: true }).click();
  await page.getByLabel("Make", { exact: true }).fill("Kia"); await page.getByLabel("Model", { exact: true }).fill("EV6"); await page.getByLabel("Year", { exact: true }).fill("2023");
  await page.getByRole("button", { name: "Review entered details", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Confirm your vehicle details" })).toBeVisible();
  await expect(page.locator("#profile-make")).toHaveValue("Kia"); await expect(page.locator("#profile-model")).toHaveValue("EV6");
  await expect(page.locator('img[src*="tesla"],img[src*="nissan"]')).toHaveCount(0);
  expect(recognitionRequests).toBe(0); expect(state.creates).toHaveLength(0);
});
