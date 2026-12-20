import { expect, test } from "./browser";

test.beforeEach(async ({page})=>{
 await page.route("**/api/ai/charging-stations/company",r=>r.fulfill({json:{stations:[],count:0}}));
 await page.route("**/api/ai/car-recognition**",r=>r.request().method()==="GET"?r.fulfill({json:{recognitions:[],count:0}}):r.continue());
 await page.route("**/api/charging/stats**",r=>r.fulfill({json:{totalSessions:0,totalEnergyUsed:null,totalSpent:null,monthlyUsage:[]}}));
 await page.route("**/api/auth/me",r=>r.fulfill({json:{id:"qa-recognition-flow",role:"user",name:"QA Driver"}}));
 await page.route("**/api/vehicles/creation-state",r=>r.fulfill({json:{vehicle:null,creationState:"none"}}));
 await page.route("**/api/charging/sessions/active",r=>r.fulfill({json:{session:null}}));
});

function visualUserToken() {
  const payload = Buffer.from(
    JSON.stringify({
      userId: "qa-recognition-flow",
      role: "user",
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  ).toString("base64url");

  return `qa.${payload}.visual-only`;
}

test("onboarding sends one recognition request and explains missing provider configuration", async ({ page }) => {
  await page.addInitScript((token) => {
    localStorage.setItem("gp_access_token", token);
  }, visualUserToken());

  await page.route("**/api/vehicles/primary", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ vehicle: null }),
    })
  );

  let recognitionRequestCount = 0;
  await page.route("**/api/ai/car-recognition/model", async (route) => {
    recognitionRequestCount += 1;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        error: "Recognition failed",
        message: "OPENAI_API_KEY not set",
      }),
    });
  });

  await page.goto("/dashboard/vehicle-onboarding");
  await page.getByRole("tab", { name: "Make and model" }).click();
  await page.getByRole("textbox", { name: "Make" }).fill("Tesla");
  await page.getByRole("textbox", { name: "Model" }).fill("Model 3");
  await page.getByRole("spinbutton", { name: "Year" }).fill("2023");
  const recognitionRequestStarted = page.waitForRequest((request) =>
    new URL(request.url()).pathname.endsWith("/api/ai/car-recognition/model")
  );
  await page.getByRole("button", { name: "Look up by model" }).click();
  await recognitionRequestStarted;

  const form = page.locator("form").filter({
    has: page.locator("#onboarding-make"),
  });
  await form.evaluate((element) => {
    for (let index = 0; index < 2; index += 1) {
      element.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
    }
  });

  await expect(
    page.getByText(
      "Vehicle recognition is not configured on the backend. Set OPENAI_API_KEY securely for local development."
    )
  ).toBeVisible();
  await expect(
    page.getByText("Failed to recognize vehicle", { exact: true })
  ).toHaveCount(1);
  expect(recognitionRequestCount).toBe(1);
});

test("preserves an unclassified recognized battery capacity in the confirmed profile", async ({ page }) => {
  await page.addInitScript((token) => {
    localStorage.setItem("gp_access_token", token);
  }, visualUserToken());

  let savedVehicle: Record<string, unknown> | null = null;
  let creationPayload: Record<string, unknown> | null = null;

  await page.route("**/api/vehicles/primary", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ vehicle: savedVehicle }),
    })
  );
  await page.route("**/api/ai/car-recognition/model", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        make: "Tesla",
        model: "Model 3",
        year: 2023,
        connectorTypes: ["Type 2", "CCS Combo 2"],
        charging: { capacityKWh: 82 },
        confidence: 0.9,
        sources: [],
      }),
    })
  );
  await page.route("**/api/vehicle-specifications/lookup**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "not-found", candidates: [], stale: false }),
    })
  );
  await page.route("**/api/vehicles", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }

    creationPayload = route.request().postDataJSON() as Record<string, unknown>;
    savedVehicle = {
      ...creationPayload,
      id: "qa-vehicle-profile",
      confirmationStatus: "user-confirmed",
      confirmedAt: "2026-11-04T00:00:00.000Z",
      createdAt: "2026-11-04T00:00:00.000Z",
      updatedAt: "2026-11-04T00:00:00.000Z",
    };

    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ vehicle: savedVehicle }),
    });
  });
  await page.route("**/api/charging/sessions**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sessions: [] }) })
  );
  await page.goto("/dashboard/vehicle-onboarding");
  await page.getByRole("tab", { name: "Make and model" }).click();
  await page.getByRole("textbox", { name: "Make" }).fill("Tesla");
  await page.getByRole("textbox", { name: "Model" }).fill("Model 3");
  await page.getByRole("spinbutton", { name: "Year" }).fill("2023");
  await page.getByRole("button", { name: "Look up by model" }).click();

  const reportedCapacity = page.locator("#profile-battery-unspecified");
  await expect(reportedCapacity).toHaveValue("82");
  await expect(
    page.locator("#profile-battery-usable")
  ).toHaveValue("");
  await expect(
    page.locator("#profile-battery-gross")
  ).toHaveValue("");

  await page
    .getByRole("checkbox", { name: /I reviewed these details/ })
    .check();
  await page.getByRole("button", { name: "Save vehicle" }).click();
  await expect(page).toHaveURL(/\/dashboard\/home$/);

  expect(creationPayload?.batteryCapacityKWh).toBe(82);
  expect(creationPayload?.supportedConnectorTypes).toEqual(["Type2", "CCS2"]);
  expect(creationPayload).not.toHaveProperty("batteryCapacityUsableKWh");
  expect(creationPayload).not.toHaveProperty("batteryCapacityGrossKWh");

  await page.goto("/dashboard/vehicle");
  await page.getByRole("button", { name: /Specifications & configuration/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByText("Capacity (type unspecified)", { exact: true })
  ).toBeVisible();
  await expect(page.getByRole("dialog").getByText("82 kWh", { exact: true })).toBeVisible();
});

test("existing profile keeps saved values and requires explicit confirmation before attaching a variant", async ({ page }) => {
  await page.addInitScript((token) => {
    localStorage.setItem("gp_access_token", token);
  }, visualUserToken());

  const candidateId = "64f1234567890abcdef12345";
  const candidate = {
    id: candidateId,
    provider: "open-ev-data",
    datasetUrl: "https://example.test/catalogue.json",
    datasetLicense: "CDLA-Permissive-2.0",
    retrievedAt: "2026-11-05T00:00:00.000Z",
    identity: { make: "Tesla", model: "Model 3", year: 2023, trim: "Long Range", markets: [] },
    specifications: { batteryCapacityGrossKWh: 82, batteryCapacityUsableKWh: 77 },
    connectors: [{ standard: "type_2", kind: "ac_only", originalLabel: "Type 2" }],
    images: [],
    sources: [],
    marketMatch: "not-requested",
  };
  let savedVehicle: Record<string, unknown> = {
    id: "qa-existing-vehicle",
    make: "Tesla",
    model: "Model 3",
    year: 2023,
    batteryCapacityKWh: 82,
    confirmationStatus: "user-confirmed",
    confirmedAt: "2026-11-04T00:00:00.000Z",
    createdAt: "2026-11-04T00:00:00.000Z",
    updatedAt: "2026-11-04T00:00:00.000Z",
  };
  let patchPayload: Record<string, unknown> | null = null;

  await page.route("**/api/vehicles/primary", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ vehicle: savedVehicle }) })
  );
  await page.route("**/api/ai/car-recognition**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ recognitions: [], count: 0 }) })
  );
  await page.route("**/api/vehicle-specifications/lookup**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "single-candidate", candidates: [candidate], stale: false }),
    })
  );
  await page.route(`**/api/vehicle-specifications/${candidateId}`, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ variant: candidate }) })
  );
  await page.route("**/api/vehicles/qa-existing-vehicle", async (route) => {
    patchPayload = route.request().postDataJSON() as Record<string, unknown>;
    savedVehicle = { ...savedVehicle, catalogueVariantId: candidateId };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ vehicle: savedVehicle }) });
  });
  await page.route("**/api/charging/sessions**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sessions: [] }) })
  );

  await page.goto("/dashboard/vehicle");
  await page.goto("/dashboard/vehicle");
  await page.getByRole("button", { name: /Specifications & configuration/ }).click();
  const profileDialog = page.getByRole("dialog");
  await expect(profileDialog).toBeVisible();
  const savedCapacity = profileDialog.locator("dt").filter({ hasText: "Capacity (type unspecified)" }).locator("xpath=following-sibling::dd[1]");
  await expect(savedCapacity).toHaveText("82 kWh");
  await expect(profileDialog.getByText("Confirmed by you", { exact: true })).toBeVisible();

  const candidateRadio = page.getByRole("radio", { name: /Tesla Model 3/ });
  await expect(candidateRadio).toBeVisible();
  await candidateRadio.check();
  await expect(page.getByText("Specifications for this option")).toBeVisible();
  await expect(savedCapacity).toHaveText("82 kWh");
  await expect(profileDialog.locator("dt").filter({ hasText: "Gross capacity" }).locator("xpath=following-sibling::dd[1]")).toHaveText("82 kWh");
  await page.getByRole("checkbox", { name: "I confirm this option matches my vehicle." }).check();
  await page.getByRole("button", { name: "Confirm configuration" }).click();
  await expect.poll(() => patchPayload).not.toBeNull();
  expect(patchPayload).toEqual({ catalogueVariantId: candidateId, confirmed: true });
  expect(savedVehicle.batteryCapacityKWh).toBe(82);
  await expect(page.getByText("Gross battery capacity", { exact: true })).toBeVisible();
});

test("onboarding shows a matching configuration for review and attaches only the selected option", async ({ page }) => {
  await page.addInitScript((token) => {
    localStorage.setItem("gp_access_token", token);
  }, visualUserToken());

  const candidateId = "64f1234567890abcdef54321";
  const candidate = {
    id: candidateId,
    provider: "open-ev-data",
    providerVersion: "fixture",
    datasetUrl: "https://example.test/catalogue.json",
    datasetLicense: "CDLA-Permissive-2.0",
    retrievedAt: "2026-11-05T00:00:00.000Z",
    identity: { make: "Tesla", model: "Model 3", year: 2023, trim: "Long Range", drivetrain: "awd", markets: ["US"] },
    specifications: { batteryCapacityGrossKWh: 82, batteryCapacityUsableKWh: 77 },
    connectors: [{ standard: "ccs2", kind: "combo", originalLabel: "CCS Combo 2" }],
    images: [],
    sources: [{ title: "Fixture source", url: "https://example.test/source", type: "dataset" }],
    marketMatch: "unknown",
  };
  let createPayload: Record<string, unknown> | null = null;
  let primaryVehicle: Record<string, unknown> | null = null;
  const savedVehicle: Record<string, unknown> = {
    id: "qa-new-vehicle",
    make: "Tesla",
    model: "Model 3",
    year: 2023,
    catalogueVariantId: candidateId,
    confirmationStatus: "user-confirmed",
    confirmedAt: "2026-11-05T00:00:00.000Z",
    createdAt: "2026-11-05T00:00:00.000Z",
    updatedAt: "2026-11-05T00:00:00.000Z",
  };

  await page.route("**/api/vehicles/primary", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ vehicle: primaryVehicle }) })
  );
  await page.route("**/api/ai/car-recognition/model", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ make: "Tesla", model: "Model 3", year: 2023, connectorTypes: ["Type 2", "CCS Combo 2"], charging: { capacityKWh: 82 }, confidence: 0.9, sources: [] }),
    });
  });
  await page.route("**/api/vehicle-specifications/lookup**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "single-candidate", candidates: [candidate], stale: false }) })
  );
  await page.route("**/api/vehicles", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    createPayload = route.request().postDataJSON() as Record<string, unknown>;
    primaryVehicle = savedVehicle;
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ vehicle: savedVehicle }) });
  });
  await page.route(`**/api/vehicle-specifications/${candidateId}`, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ variant: candidate }) })
  );
  await page.route("**/api/charging/sessions**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sessions: [] }) })
  );
  await page.goto("/dashboard/vehicle-onboarding");
  await page.getByRole("tab", { name: "Make and model" }).click();
  await page.getByRole("textbox", { name: "Make" }).fill("Tesla");
  await page.getByRole("textbox", { name: "Model" }).fill("Model 3");
  await page.getByRole("spinbutton", { name: "Year" }).fill("2023");
  await page.getByRole("button", { name: "Look up by model" }).click();
  await expect(page.getByRole("heading", { name: "Confirm your vehicle details" })).toBeVisible();
  await page.getByLabel("Select a matching configuration (optional)").selectOption(candidateId);
  await expect(page.getByText("Long Range · AWD", { exact: true })).toBeVisible();
  await expect(page.locator("#profile-trim")).toHaveValue("");
  await expect(page.locator("#profile-battery-usable")).toHaveValue("");
  await expect(page.locator("#profile-battery-gross")).toHaveValue("");
  await page.getByRole("checkbox", { name: /I confirm this configuration/ }).check();
  await page.getByRole("button", { name: "Save vehicle" }).click();
  await expect(page).toHaveURL(/\/dashboard\/home$/);

  expect(createPayload?.catalogueVariantId).toBe(candidateId);
  expect(createPayload?.supportedConnectorTypes).toEqual(["Type2", "CCS2"]);
  expect(createPayload).not.toHaveProperty("batteryCapacityUsableKWh");
  expect(createPayload).not.toHaveProperty("batteryCapacityGrossKWh");
});

test("AFDC Tesla capacity stays unclassified through onboarding and profile display", async ({ page }) => {
  await page.addInitScript((token) => {
    localStorage.setItem("gp_access_token", token);
  }, visualUserToken());

  const candidateId = "64f1234567890abcdef56789";
  const candidate = {
    id: candidateId,
    provider: "us-doe-afdc-2023",
    datasetUrl: "https://afdc.energy.gov/vehicles/search/download.pdf?year=2023",
    datasetLicense: "AFDC data download terms (may be used for any purpose; as-is; no DOE endorsement)",
    retrievedAt: "2026-11-05T00:00:00.000Z",
    dataQuality: "U.S. model-year drivetrain grouping; Tesla trim and battery configuration are not specified. The reported 84.0 kWh capacity is not identified as gross or usable. The AWD row combines multiple motor and range configurations. No connector standard is listed.",
    identity: {
      make: "Tesla",
      model: "Model 3",
      year: 2023,
      variant: "AWD grouping (trim and battery configuration unspecified)",
      drivetrain: "AWD",
      markets: ["US"],
    },
    specifications: {
      batteryCapacityKWh: 84,
      maxAcChargingPowerKw: 11.5,
      maxDcChargingPowerKw: 250,
    },
    connectors: [],
    images: [],
    sources: [{
      type: "government dataset",
      title: "AFDC 2023 Alternative Fuel and Advanced Technology Vehicles",
      publisher: "U.S. Department of Energy Alternative Fuels Data Center",
      url: "https://afdc.energy.gov/vehicles/search/download.pdf?year=2023",
      license: "AFDC data download terms (may be used for any purpose; as-is; no DOE endorsement)",
    }],
    marketMatch: "not-requested",
  };

  let primaryVehicle: Record<string, unknown> | null = null;
  let createPayload: Record<string, unknown> | null = null;
  const savedVehicleBase = {
    id: "qa-tesla-afdc-profile",
    make: "Tesla",
    model: "Model 3",
    year: 2023,
    batteryCapacityKWh: 82,
    supportedConnectorTypes: ["Type2", "CCS2"],
    catalogueVariantId: candidateId,
    confirmationStatus: "user-confirmed",
    confirmedAt: "2026-11-05T00:00:00.000Z",
    createdAt: "2026-11-05T00:00:00.000Z",
    updatedAt: "2026-11-05T00:00:00.000Z",
  };

  await page.route("**/api/vehicles/primary", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ vehicle: primaryVehicle }),
    })
  );
  await page.route("**/api/ai/car-recognition**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ recognitions: [], count: 0 }) })
  );
  await page.route("**/api/ai/car-recognition/model", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        make: "Tesla",
        model: "Model 3",
        year: 2023,
        connectorTypes: ["Type 2", "CCS Combo 2"],
        charging: { capacityKWh: 82 },
        confidence: 0.9,
        sources: [],
      }),
    })
  );
  await page.route("**/api/vehicle-specifications/lookup**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ambiguous", candidates: [candidate], stale: false }),
    })
  );
  await page.route(`**/api/vehicle-specifications/${candidateId}`, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ variant: candidate }) })
  );
  await page.route("**/api/vehicles", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    createPayload = route.request().postDataJSON() as Record<string, unknown>;
    primaryVehicle = { ...savedVehicleBase, ...createPayload };
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ vehicle: primaryVehicle }),
    });
  });
  await page.route("**/api/charging/sessions**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sessions: [] }) })
  );
  await page.route("**/api/ai/charging-stations/company", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        stations: [{
          id: "qa-model3-connector-station",
          name: "QA Model 3 Connector Station",
          address: "Sample Road, Enugu",
          location: { lat: 6.45, lng: 7.51 },
          connectorTypes: ["CCS2"],
          powerOutput: 100,
          isCompanyStation: true,
        }],
        count: 1,
      }),
    })
  );

  await page.goto("/dashboard/vehicle-onboarding");
  await page.getByRole("tab", { name: "Make and model" }).click();
  await page.getByRole("textbox", { name: "Make" }).fill("Tesla");
  await page.getByRole("textbox", { name: "Model" }).fill("Model 3");
  await page.getByRole("spinbutton", { name: "Year" }).fill("2023");
  await page.getByRole("button", { name: "Look up by model" }).click();
  await page.getByLabel("Select a matching configuration (optional)").selectOption(candidateId);

  await expect(page.getByText("Capacity (type unspecified): 84 kWh", { exact: true })).toBeVisible();
  await expect(page.getByText("Exact trim and battery details are not available.", { exact: true })).toBeVisible();
  await expect(page.locator("#profile-battery-unspecified")).toHaveValue("82");
  await expect(page.locator("#profile-battery-usable")).toHaveValue("");
  await expect(page.locator("#profile-battery-gross")).toHaveValue("");

  await page.getByRole("checkbox", { name: /I confirm this configuration/ }).check();
  await page.getByRole("button", { name: "Save vehicle" }).click();
  await expect(page).toHaveURL(/\/dashboard\/home$/);
  expect(createPayload?.catalogueVariantId).toBe(candidateId);
  expect(createPayload?.batteryCapacityKWh).toBe(82);
  expect(createPayload).not.toHaveProperty("batteryCapacityGrossKWh");
  expect(createPayload).not.toHaveProperty("batteryCapacityUsableKWh");

  await page.goto("/dashboard/vehicle");
  await expect(page.locator(".vehicle-showcase")).toContainText("82 kWh");
  await page.getByRole("button", { name: /Specifications & configuration/ }).click();
  const profileDialog = page.getByRole("dialog");
  const vehicleImage = profileDialog.getByAltText("Representative image of a 2023 Tesla Model 3; not trim-specific.");
  await expect(vehicleImage).toBeVisible();
  await expect.poll(() => vehicleImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(profileDialog.getByText("Configuration selected by you", { exact: true })).toBeVisible();
  await expect(profileDialog.getByText(/Available model data lists 84 kWh; your saved value remains unchanged\./)).toBeVisible();
  await expect(profileDialog.getByText("U.S. DOE AFDC", { exact: false })).toHaveCount(0);

  await page.keyboard.press("Escape");
  await page.goto("/dashboard/home");
  await page.getByRole("button",{name:"Filters",exact:true}).click();
  await expect(page.getByRole("checkbox",{name:"Compatible with my vehicle"})).toBeEnabled();
  await page.getByRole("checkbox",{name:"Compatible with my vehicle"}).check();
  await page.getByRole("button",{name:"Apply filters",exact:true}).click();
  await expect(page.getByRole("button",{name:/QA Model 3 Connector Station/})).toBeVisible();

  await page.goto("/dashboard/smart-advisor");
  await expect(page.getByRole("heading", { name: "Charging stations", exact:true })).toBeVisible();
  await expect(page.getByLabel("Ask Smart Advisor")).toHaveCount(0);
  await expect(page.getByRole("navigation",{name:"Primary navigation"}).filter({visible:true}).getByRole("link")).toHaveCount(3);
  await expect(page.getByText("82 kWh", { exact: true })).toHaveCount(0);
});

test("ambiguous Tesla variants require owner confirmation, preserve profile facts, and can be revisited", async ({ page }, testInfo) => {
  await page.addInitScript((token) => {
    localStorage.setItem("gp_access_token", token);
  }, visualUserToken());

  const profile = {
    id: "qa-tesla-ambiguous-profile",
    make: "Tesla",
    model: "Model 3",
    year: 2023,
    batteryCapacityKWh: 82,
    supportedConnectorTypes: ["CCS2"],
    maxAcChargingPowerKw: 11,
    maxDcChargingPowerKw: 250,
    confirmationStatus: "user-confirmed",
    confirmedAt: "2026-11-04T00:00:00.000Z",
    createdAt: "2026-11-04T00:00:00.000Z",
    updatedAt: "2026-11-04T00:00:00.000Z",
  };
  const variants = [
    {
      id: "64f1234567890abcdef5a001",
      provider: "us-doe-afdc-2023",
      datasetUrl: "https://afdc.energy.gov/vehicles/search/download.pdf?year=2023",
      datasetLicense: "AFDC data download terms; as-is; no DOE endorsement",
      retrievedAt: "2026-11-05T00:00:00.000Z",
      dataQuality: "AWD is a broad model-year grouping; exact trim and battery configuration are not specified. Capacity type is unspecified.",
      identity: {
        make: "Tesla",
        model: "Model 3",
        year: 2023,
        variant: "AWD grouping (trim and battery configuration unspecified)",
        drivetrain: "AWD",
        markets: ["US"],
      },
      specifications: { batteryCapacityKWh: 84, maxAcChargingPowerKw: 11.5, maxDcChargingPowerKw: 250 },
      connectors: [],
      images: [],
      sources: [{
        type: "government dataset",
        title: "AFDC 2023 vehicle data",
        publisher: "U.S. Department of Energy Alternative Fuels Data Center",
        url: "https://afdc.energy.gov/vehicles/search/download.pdf?year=2023",
        license: "AFDC data download terms; as-is; no DOE endorsement",
      }],
      marketMatch: "not-requested",
    },
    {
      id: "64f1234567890abcdef5a002",
      provider: "us-doe-afdc-2023",
      datasetUrl: "https://afdc.energy.gov/vehicles/search/download.pdf?year=2023",
      datasetLicense: "AFDC data download terms; as-is; no DOE endorsement",
      retrievedAt: "2026-11-05T00:00:00.000Z",
      dataQuality: "RWD is a broad model-year grouping; exact trim and battery configuration are not specified. Capacity type is unspecified and AC charging power is not reported.",
      identity: {
        make: "Tesla",
        model: "Model 3",
        year: 2023,
        variant: "RWD grouping (trim and battery configuration unspecified)",
        drivetrain: "RWD",
        markets: ["US"],
      },
      specifications: { batteryCapacityKWh: 60.9, maxDcChargingPowerKw: 250 },
      connectors: [],
      images: [],
      sources: [{
        type: "government dataset",
        title: "AFDC 2023 vehicle data",
        publisher: "U.S. Department of Energy Alternative Fuels Data Center",
        url: "https://afdc.energy.gov/vehicles/search/download.pdf?year=2023",
        license: "AFDC data download terms; as-is; no DOE endorsement",
      }],
      marketMatch: "not-requested",
    },
  ];
  let savedProfile: Record<string, unknown> = { ...profile };
  const patchPayloads: Array<Record<string, unknown>> = [];
  const retrievalIds: string[] = [];
  let createRequestCount = 0;
  const browserErrors: string[] = [];
  const failedLocalRequests: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });
  page.on("requestfailed", (request) => {
    if (request.url().startsWith("http://localhost:")) {
      failedLocalRequests.push(request.url());
    }
  });

  await page.route("**/api/vehicles/primary", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ vehicle: savedProfile }),
    })
  );
  await page.route("**/api/ai/car-recognition**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ recognitions: [], count: 0 }) })
  );
  await page.route("**/api/vehicle-specifications/lookup**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ambiguous", candidates: variants, stale: false }),
    })
  );
  for (const variant of variants) {
    await page.route("**/api/vehicle-specifications/" + variant.id, (route) => {
      retrievalIds.push(variant.id);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ variant }),
      });
    });
  }
  await page.route("**/api/vehicles/qa-tesla-ambiguous-profile", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    patchPayloads.push(route.request().postDataJSON() as Record<string, unknown>);
    const payload = route.request().postDataJSON() as { catalogueVariantId: string };
    savedProfile = { ...savedProfile, catalogueVariantId: payload.catalogueVariantId };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ vehicle: savedProfile }),
    });
  });
  await page.route("**/api/vehicles", async (route) => {
    if (route.request().method() === "POST") createRequestCount += 1;
    await route.continue();
  });
  await page.route("**/api/charging/sessions**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sessions: [] }) })
  );

  await page.goto("/dashboard/vehicle");
  await page.goto("/dashboard/vehicle");
  await page.getByRole("button", { name: /Specifications & configuration/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Choose the option that matches your vehicle. If the details do not identify yours clearly, leave the selection blank.")).toBeVisible();
  const radios = dialog.getByRole("radio");
  await expect(radios).toHaveCount(2);
  await expect(radios.nth(0)).not.toBeChecked();
  await expect(radios.nth(1)).not.toBeChecked();
  const awdCard = radios.nth(0).locator("xpath=ancestor::label[1]");
  const rwdCard = radios.nth(1).locator("xpath=ancestor::label[1]");
  await expect(awdCard).toContainText("AWD");
  await expect(awdCard).toContainText("84 kWh");
  await expect(awdCard).toContainText("11.5 kW");
  await expect(awdCard).toContainText("250 kW");
  await expect(rwdCard).toContainText("RWD");
  await expect(rwdCard).toContainText("60.9 kWh");
  await expect(rwdCard.getByText("Maximum AC charging")).toHaveCount(0);
  await expect(rwdCard).toContainText("250 kW");
  await expect(dialog.getByText("Market: US", { exact: false })).toHaveCount(0);
  await expect(dialog.getByText("U.S. DOE AFDC", { exact: false })).toHaveCount(0);
  expect(patchPayloads).toHaveLength(0);

  const variantSection = dialog.getByRole("heading", { name: "Choose a vehicle configuration" });
  const viewportEvidence = [
    { name: "desktop", width: 1536, height: 1024 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ];
  for (const viewport of viewportEvidence) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await variantSection.evaluate((element) => element.scrollIntoView({ block: "start" }));
    const dimensions = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
      dialogWidth: document.querySelector('[role="dialog"]')?.scrollWidth ?? 0,
      dialogClientWidth: document.querySelector('[role="dialog"]')?.clientWidth ?? 0,
    }));
    expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
    expect(dimensions.dialogWidth).toBeLessThanOrEqual(dimensions.dialogClientWidth);
    await page.screenshot({
      path: testInfo.outputPath("vehicle-variant-" + viewport.name + ".png"),
    });
  }

  await page.setViewportSize({ width: 1536, height: 1024 });
  await radios.nth(1).check();
  const confirmButton = dialog.getByRole("button", { name: "Confirm configuration" });
  await expect(confirmButton).toBeDisabled();
  const candidateSpecifications = dialog.getByText("Specifications for this option").locator("xpath=..");
  await expect(candidateSpecifications).toBeVisible();
  await expect(candidateSpecifications.getByText("60.9 kWh", { exact: true })).toBeVisible();
  await expect(candidateSpecifications.getByText("Exact trim and battery details are not available for this option.")).toBeVisible();
  for (const viewport of viewportEvidence) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await candidateSpecifications.evaluate((element) => element.scrollIntoView({ block: "start" }));
    await page.screenshot({
      path: testInfo.outputPath("vehicle-variant-review-" + viewport.name + ".png"),
    });
  }
  await page.setViewportSize({ width: 1536, height: 1024 });
  await dialog.getByRole("checkbox", { name: "I confirm this option matches my vehicle." }).check();
  await expect(confirmButton).toBeEnabled();
  await confirmButton.click();
  await expect.poll(() => patchPayloads.length).toBe(1);
  expect(patchPayloads[0]).toEqual({ catalogueVariantId: variants[1].id, confirmed: true });
  expect(savedProfile).toMatchObject({
    batteryCapacityKWh: 82,
    supportedConnectorTypes: ["CCS2"],
    maxAcChargingPowerKw: 11,
    maxDcChargingPowerKw: 250,
    catalogueVariantId: variants[1].id,
  });
  expect(savedProfile).not.toHaveProperty("batteryCapacityGrossKWh");
  expect(savedProfile).not.toHaveProperty("batteryCapacityUsableKWh");
  await expect(dialog.getByText("Configuration selected by you", { exact: true })).toBeVisible();
  expect(retrievalIds).toContain(variants[1].id);
  await expect(dialog.getByRole("region", { name: "Vehicle identity" }).getByText("RWD", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Exact trim and battery details are not available.")).toBeVisible();
  await expect(dialog.getByText("Capacity (type unspecified)", { exact: true })).toBeVisible();
  await expect(dialog.getByText("82 kWh", { exact: true })).toBeVisible();
  await expect(dialog.getByText(/Available model data lists 60.9 kWh; your saved value remains unchanged\./)).toBeVisible();
  await expect(dialog.getByText("AI recognition results are suggestions. Check them against your vehicle.", { exact: true })).toHaveCount(1);
  await expect(dialog.getByText("AFDC 2023 vehicle data", { exact: false })).toHaveCount(0);

  await dialog.getByRole("button", { name: "Change configuration" }).click();
  await expect(dialog.getByRole("radio")).toHaveCount(2);
  await expect(dialog.getByRole("radio").nth(0)).not.toBeChecked();
  await expect(dialog.getByRole("radio").nth(1)).not.toBeChecked();
  await dialog.getByRole("radio").nth(0).check();
  await dialog.getByRole("checkbox", { name: "I confirm this option matches my vehicle." }).check();
  await dialog.getByRole("button", { name: "Confirm configuration" }).click();
  await expect.poll(() => patchPayloads.length).toBe(2);
  expect(patchPayloads[1]).toEqual({ catalogueVariantId: variants[0].id, confirmed: true });
  await expect(dialog.getByRole("region", { name: "Vehicle identity" }).getByText("AWD", { exact: true })).toBeVisible();
  expect(retrievalIds).toContain(variants[0].id);

  await dialog.getByRole("button", { name: "Change configuration" }).click();
  await dialog.getByRole("radio").nth(0).check();
  await dialog.getByRole("checkbox", { name: "I confirm this option matches my vehicle." }).check();
  await dialog.getByRole("button", { name: "Confirm configuration" }).click();
  await expect.poll(() => patchPayloads.length).toBe(3);
  expect(patchPayloads[2]).toEqual(patchPayloads[1]);
  expect(createRequestCount).toBe(0);
  expect(savedProfile).toMatchObject({
    batteryCapacityKWh: 82,
    supportedConnectorTypes: ["CCS2"],
    maxAcChargingPowerKw: 11,
    maxDcChargingPowerKw: 250,
    catalogueVariantId: variants[0].id,
  });
  expect(savedProfile).not.toHaveProperty("batteryCapacityGrossKWh");
  expect(savedProfile).not.toHaveProperty("batteryCapacityUsableKWh");
  await expect(dialog.getByRole("region", { name: "Vehicle identity" }).getByText("AWD", { exact: true })).toBeVisible();
  expect(browserErrors).toEqual([]);
  expect(failedLocalRequests).toEqual([]);
});
