import { readFileSync } from "node:fs";
import { test, expect } from "./browser";
import { capture, installFixture, primary, stations } from "./fixtures";

const raw = JSON.parse(readFileSync(new URL("../../../backend/src/services/vehicleCatalog/fixtures/byd-dolphin-variants.json", import.meta.url), "utf8"));
const candidates = raw.vehicles.map((vehicle: { make: { name: string }; model: { name: string }; year: number; trim: { name: string }; markets: string[]; battery: { pack_capacity_kwh_gross?: number; pack_capacity_kwh_net?: number }; charging?: { ac?: { max_power_kw?: number }; dc?: { max_power_kw?: number } } }, index: number) => ({
  id: `507f1f77bcf86cd79943908${index}`, provider: "open-ev-data", providerVersion: raw.version,
  datasetUrl: "https://github.com/open-ev-data/open-ev-data-dataset", datasetLicense: "CDLA-Permissive-2.0", retrievedAt: "2026-12-21T00:00:00Z",
  identity: { make: vehicle.make.name, model: vehicle.model.name, year: vehicle.year, trim: vehicle.trim.name, markets: vehicle.markets },
  specifications: { batteryCapacityGrossKWh: vehicle.battery.pack_capacity_kwh_gross, batteryCapacityUsableKWh: vehicle.battery.pack_capacity_kwh_net, maxAcChargingPowerKw: vehicle.charging?.ac?.max_power_kw, maxDcChargingPowerKw: vehicle.charging?.dc?.max_power_kw },
  connectors: [], sources: [], images: [], marketMatch: "not-requested",
}));

for (const [size, width, height] of [["desktop", 1536, 1024], ["tablet", 768, 1024], ["mobile", 390, 844]] as const) {
  test(`${size} dependent catalogue suggestions, explicit configuration review and matching images`, async ({ page }) => {
    test.setTimeout(90000); await page.setViewportSize({ width, height });
    const state = await installFixture(page, null);
    await page.route("**/api/vehicle-specifications/options*", route => {
      const query = new URL(route.request().url()).searchParams;
      return route.fulfill({ json: { makes: ["BYD", "Tesla"], models: query.get("make") === "BYD" ? ["Dolphin"] : query.get("make") === "Tesla" ? ["Model 3"] : [], years: query.get("model") === "Dolphin" ? [2023] : [], trims: query.get("year") === "2023" ? [...new Set(candidates.map(candidate => candidate.identity.trim))] : [], provider: "open-ev-data" } });
    });
    await page.route("**/api/vehicle-specifications/lookup*", route => route.fulfill({ json: { status: "ambiguous", candidates, stale: false } }));
    await page.route("**/api/vehicle-specifications/507f*", route => route.fulfill({ json: { variant: candidates[0] } }));
    let requests = 0;
    await page.route("**/api/ai/car-recognition/model", route => { requests++; return route.fulfill({ json: { make: "BYD", model: "Dolphin", year: 2023, identificationSource: "catalogue", connectorTypes: [], confidence: 1 } }); });
    await page.goto("/dashboard/vehicle-onboarding");
    await page.getByRole("tab", { name: "Make and model", exact: true }).click();
    await page.getByLabel("Make", { exact: true }).fill("BYD");
    await expect(page.locator("#onboarding-models option")).toHaveAttribute("value", "Dolphin");
    await page.getByLabel("Model", { exact: true }).fill("Dolphin");
    await expect(page.locator("#onboarding-years option")).toHaveAttribute("value", "2023");
    await page.getByLabel("Year", { exact: true }).fill("2023");
    await expect(page.locator("#onboarding-trims option")).toHaveCount(new Set(candidates.map(candidate => candidate.identity.trim)).size);
    await capture(page, `${size}-readiness-catalogue-suggestions`, true);
    await page.getByRole("button", { name: "Look up by model", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Confirm your vehicle details" })).toBeVisible();
    expect(requests).toBe(1); expect(state.creates).toHaveLength(0);
    await expect(page.getByRole("button", { name: "Save vehicle", exact: true })).toBeDisabled();
    await page.getByLabel("Select a matching configuration (optional)").selectOption(candidates[0].id);
    await capture(page, `${size}-readiness-configuration-review`, true);
    await page.getByLabel("I confirm this configuration and the details describe my vehicle.", { exact: true }).check();
    await page.getByRole("button", { name: "Save vehicle", exact: true }).click();
    await expect(page).toHaveURL(/dashboard\/home/);
    expect(state.creates).toHaveLength(1); expect(state.creates[0].body.catalogueVariantId).toBe(candidates[0].id);
    await page.goto("/dashboard/vehicle");
    await expect(page.locator('.vehicle-stage[data-image-state="unavailable"]')).toBeVisible();
    await expect(page.locator('.vehicle-showcase img[src*="tesla"],.vehicle-showcase img[src*="nissan"]')).toHaveCount(0);
    await capture(page, `${size}-readiness-byd-vehicle`, true);
  });

  test(`${size} source-labelled stations, separate demos, unroutable unknown entrances and corrections`, async ({ page }) => {
    test.setTimeout(90000); await page.setViewportSize({ width, height }); await installFixture(page);
    const real = { id: "ng-qoray-ikoyi", name: "Qoray · Ikoyi", address: "12 Bourdillon Road, Ikoyi, Lagos", location: null, connectorTypes: [], isCompanyStation: false, listingStatus: "unverified", navigationEligible: false, verification: { operator: "Qoray", status: "operator-listed", reviewedAt: "2026-12-21", access: "unknown", entranceVerified: false, sources: [{ title: "Qoray operator directory", url: "https://qoraymobility.com/faq" }] } };
    await page.route("**/api/ai/charging-stations/company*", route => route.fulfill({ json: { stations: new URL(route.request().url()).searchParams.get("scope") === "demo" ? [stations[0]] : [real], count: 1 } }));
    let corrections = 0;
    await page.route("**/api/ai/charging-stations/*/corrections", route => { corrections++; return route.fulfill({ status: 201, json: { id: "fixture-correction", status: "pending" } }); });
    await page.goto("/dashboard/home");
    await expect(page.getByRole("button", { name: /Qoray.*Ikoyi/ })).toBeVisible();
    await expect(page.locator(".home-station-row")).toHaveCount(1);
    await page.locator(".home-station-row").click();
    await expect(page.getByRole("button", { name: "Get directions", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Start session", exact: true })).toBeDisabled();
    await page.getByText("Station details", { exact: true }).click();
    await expect(page.getByText(/Charger entrance unverified/)).toBeVisible();
    await page.getByRole("button", { name: "Station options", exact: true }).click();
    await page.getByRole("menuitem", { name: "Report incorrect information", exact: true }).click();
    await page.getByLabel("What needs correcting?").fill("Synthetic QA correction: please check the entrance before publishing a pin.");
    await page.getByRole("button", { name: "Submit correction", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Submitted for review" })).toBeVisible(); expect(corrections).toBe(1);
    await page.keyboard.press("Escape");
    await capture(page, `${size}-readiness-station-evidence`, true);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    await page.getByRole("combobox", { name: "Listings", exact: true }).click();
    await page.getByRole("option", { name: "Demonstration only", exact: true }).click();
    await page.getByRole("button", { name: "Apply filters", exact: true }).click();
    await expect(page.locator(".home-station-row")).toHaveCount(1);
    await expect(page.locator(".home-station-row .status-label")).toHaveText("Demo");
    await expect(page.locator(".home-station-row")).not.toContainText("Qoray");
    await capture(page, `${size}-readiness-separated-demo`, true);
  });
}

test("malformed road geometry never becomes a straight-line route", async ({ page }) => {
  await installFixture(page); await page.goto("/dashboard/vehicle");
  const rejected = await page.evaluate(async () => {
    const { computeMapboxRouteWithClient } = await import("/src/services/navigation/routeService.ts");
    try {
      await computeMapboxRouteWithClient({ latitude: 6.5, longitude: 3.4 }, { latitude: 6.6, longitude: 3.5 }, { getDirections: async () => ({ ok: true, status: 200, json: async () => ({ code: "Ok", routes: [{ distance: 1000, duration: 100, geometry: { type: "LineString", coordinates: [[3.4, 6.5], [null, 6.55], [3.5, 6.6]] }, legs: [{ steps: [{ distance: 1000, maneuver: { instruction: "Continue" } }] }] }] }) }) });
      return false;
    } catch { return true; }
  });
  expect(rejected).toBe(true);
});

test("saving historical owner readings preserves another vehicle's active session", async ({ page }) => {
  const state = await installFixture(page);
  state.active = { id: "507f1f77bcf86cd799439076", stationId: stations[0].id, stationName: stations[0].name, startTime: new Date().toISOString(), status: "active", vehicle: { make: "Tesla", model: "Model 3", year: 2023 }, vehicleId: primary.id, energyDelivered: null, totalCost: null, averagePower: null, metricProvenance: "unverified" };
  const ended = { ...state.active, id: "507f1f77bcf86cd799439077", status: "completed", endTime: new Date().toISOString(), duration: 20, vehicle: { make: "BYD", model: "Dolphin", year: 2023 } };
  await page.route("**/api/charging/sessions/507f1f77bcf86cd799439077", route => route.fulfill({ json: { session: ended } }));
  await page.route("**/api/charging/sessions/*/reported-values", route => route.fulfill({ json: { success: true, data: { ...ended, ...route.request().postDataJSON() } } }));
  await page.goto("/dashboard/charging?session=" + ended.id);
  await page.getByText("Your readings and expenditure", { exact: true }).click();
  await page.getByLabel("Energy · user reported (kWh)", { exact: true }).fill("0");
  await page.getByLabel("Expenditure · user reported", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save readings", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your reported values are saved" })).toBeVisible();
  await expect(page.locator(".session-measurements")).toContainText("0 kWh");
  await expect(page.locator(".session-measurements")).toContainText("Average powerUnavailable");
  await page.goto("/dashboard/activity"); await expect(page.getByRole("link", { name: /Session active/ })).toBeVisible();
});
