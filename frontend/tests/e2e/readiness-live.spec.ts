import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test, expect } from "./browser";
import { capture } from "./fixtures";

test("opt-in live isolated catalogue, confirmation, manual readings, ownership and Activity", async ({ page }) => {
  test.skip(process.env.EVLITE_RUN_READINESS_LIVE !== "1", "Requires fresh evliter_dev diagnostics and the restricted development configuration");
  test.setTimeout(300000);
  const requireBackend = createRequire(new URL("../../../backend/package.json", import.meta.url));
  const mongoose = requireBackend("mongoose"), dotenv = requireBackend("dotenv");
  const envFile = process.env.EVLITE_DEV_ENV_FILE;
  if (!envFile) throw new Error("BLOCKED: isolated environment file must be explicitly selected");
  const config = dotenv.parse(readFileSync(envFile));
  if (config.MONGODB_DB !== "evliter_dev" || config.NODE_ENV !== "development" || !/^mongodb(?:\+srv)?:\/\//.test(config.MONGODB_URI ?? "")) throw new Error("BLOCKED: isolated configuration rejected");
  const database = await mongoose.connect(config.MONGODB_URI, { dbName: "evliter_dev", autoIndex: false, autoCreate: false, maxPoolSize: 1, serverSelectionTimeoutMS: 15000 });
  if (database.connection.db.databaseName !== "evliter_dev") throw new Error("BLOCKED: connected database identity rejected");
  await database.connection.db.command({ ping: 1 });
  const db = database.connection.db;
  const indexes = await db.collection("chargingsessions").indexes();
  if (!["one_active_session_per_user", "session_creation_key"].every(name => indexes.some((index: { name: string; unique?: boolean }) => index.name === name && index.unique))) throw new Error("BLOCKED: session safeguards are not provisioned; no account created");
  const createdUsers: Array<{ id: string; email: string }> = [];
  const evidence: { database: string; checks: string[]; cleanup?: boolean } = { database: db.databaseName, checks: ["isolated connection identity and ping"] };
  const api = async (path: string, token?: string, body?: object, method = body ? "POST" : "GET", expected = 200, key?: string) => {
    let response;
    try { response = await page.request.fetch("http://127.0.0.1:3001/api" + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(key ? { "Idempotency-Key": key } : {}) }, ...(body ? { data: body } : {}), timeout: 40000 }); }
    catch { throw new Error("Live isolated API request did not complete; request credentials omitted"); }
    if (response.status() !== expected) throw new Error(`Live ${method} ${path.split("?")[0]} returned HTTP ${response.status()} instead of ${expected}`);
    return response.json();
  };
  const shots = async (name: string) => {
    for (const [size, width, height] of [["desktop", 1536, 1024], ["tablet", 768, 1024], ["mobile", 390, 844]] as const) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      await capture(page, `live-${size}-${name}`, true);
    }
  };
  try {
    const registered = [];
    for (let index = 0; index < 2; index++) {
      const email = `readiness-${randomUUID()}@example.invalid`;
      const result = await api("/auth/register", undefined, { email, password: randomUUID() + "Qa!9", name: "Readiness synthetic QA" }, "POST", 201);
      createdUsers.push({ id: result.user.id, email }); registered.push(result);
    }
    const token = registered[0].accessToken, otherToken = registered[1].accessToken;
    await page.addInitScript(({ access, refresh }) => { localStorage.setItem("gp_access_token", access); localStorage.setItem("gp_refresh_token", refresh); }, { access: token, refresh: registered[0].refreshToken });
    // Paid-provider traffic stays blocked. Backend APIs and catalogue retrieval are live.
    await page.route(/https:\/\/(api|events)\.mapbox\.com\//, route => route.abort());
    const errors: string[] = []; page.on("pageerror", error => errors.push(error.name));
    let recognitionRequests = 0, profileWrites = 0;
    page.on("request", request => { const path = new URL(request.url()).pathname; if (path === "/api/ai/car-recognition/model" && request.method() === "POST") recognitionRequests++; if (path === "/api/vehicles" && request.method() === "POST") profileWrites++; });
    await page.goto("/dashboard/home");
    await expect(page.getByRole("heading", { name: "Add your electric vehicle", exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Make and model", exact: true }).click();
    await page.getByLabel("Make", { exact: true }).fill("BYD");
    await expect(page.locator('#onboarding-models option[value="Dolphin"]')).toHaveCount(1, { timeout: 40000 });
    await page.getByLabel("Model", { exact: true }).fill("Dolphin");
    await page.getByLabel("Year", { exact: true }).fill("2023");
    const recognized = page.waitForResponse(response => new URL(response.url()).pathname === "/api/ai/car-recognition/model" && response.request().method() === "POST");
    await page.getByRole("button", { name: "Look up by model", exact: true }).click();
    const recognition = await (await recognized).json();
    expect(recognition.identificationSource).toBe("catalogue"); expect(recognition.imageUrl ?? null).toBeNull();
    await expect(page.getByRole("heading", { name: "Confirm your vehicle details" })).toBeVisible();
    const picker = page.getByLabel("Select a matching configuration (optional)");
    await expect(picker).toBeVisible(); await expect(picker.locator("option")).not.toHaveCount(1);
    await expect(page.getByRole("button", { name: "Save vehicle", exact: true })).toBeDisabled();
    expect(profileWrites).toBe(0); expect(recognitionRequests).toBe(1);
    await picker.selectOption({ index: 1 });
    const selectedVariant = await picker.inputValue();
    await shots("vehicle-review");
    await page.getByLabel("I confirm this configuration and the details describe my vehicle.", { exact: true }).check();
    await page.getByRole("button", { name: "Save vehicle", exact: true }).click();
    await expect(page).toHaveURL(/dashboard\/home/); expect(profileWrites).toBe(1);
    const profile = (await api("/vehicles/primary", token)).vehicle;
    expect(profile.catalogueVariantId).toBe(selectedVariant); expect(profile.make).toBe("BYD");
    const first = (await api(`/vehicle-specifications/${selectedVariant}`, token)).variant;
    const cached = await api("/vehicle-specifications/lookup?make=BYD&model=Dolphin&year=2023", token);
    expect(cached.candidates.some((candidate: { id: string; retrievedAt: string }) => candidate.id === first.id && candidate.retrievedAt === first.retrievedAt)).toBe(true);
    expect(first.datasetLicense).toBe("CDLA-Permissive-2.0"); evidence.checks.push("live free recognition; explicit configuration confirmation; profile association and catalogue cache reuse");
    await page.goto("/dashboard/vehicle"); await expect(page.locator(".vehicle-showcase")).toContainText("Dolphin");
    await expect(page.locator('.vehicle-showcase img[src*="tesla"],.vehicle-showcase img[src*="nissan"]')).toHaveCount(0);
    await shots("vehicle");
    await page.getByRole("button", { name: /Specifications & configuration/ }).click();
    await expect(page.getByRole("dialog")).toContainText("Dolphin"); await shots("vehicle-modal"); await page.keyboard.press("Escape");
    const listing = (await api("/ai/charging-stations/company", token)).stations.find((station: { id: string }) => station.id === "ng-possible-evs-abuja");
    expect(Boolean(listing)).toBe(true); expect(listing.location).toBeNull(); expect(listing.navigationEligible).toBe(false);
    const options = await api(`/charging/stations/${listing.id}/session-options?vehicleId=${profile.id}`, token);
    const connector = options.connectors.find((candidate: { recordOnly?: boolean }) => candidate.recordOnly);
    expect(connector.source).toBe("user-reported"); expect(options.connectorOptional).toBe(true);
    await api("/charging/sessions/start", token, { stationId: listing.id, vehicleId: profile.id, connectorId: connector.id, connectorType: "NACS" }, "POST", 400, randomUUID());
    const payload = { stationId: listing.id, vehicleId: profile.id, connectorId: connector.id, compatibilityAcknowledged: true }, key = randomUUID();
    const started = await api("/charging/sessions/start", token, payload, "POST", 201, key);
    const repeated = await api("/charging/sessions/start", token, payload, "POST", 201, key);
    expect(repeated.data.id).toBe(started.data.id); expect(started.data.vehicleId).toBe(profile.id);
    await api(`/charging/sessions/${started.data.id}/reported-values`, otherToken, { reportedEnergyKWh: 100 }, "PUT", 404);
    await page.goto("/dashboard/charging?session=" + started.data.id);
    await page.getByText("Your readings and expenditure", { exact: true }).click();
    await page.getByLabel("Energy · user reported (kWh)", { exact: true }).fill("0");
    await page.getByLabel("Expenditure · user reported", { exact: true }).fill("0");
    await page.getByRole("button", { name: "Save readings", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Your reported values are saved" })).toBeVisible();
    const recorded = (await api(`/charging/sessions/${started.data.id}`, token)).session;
    expect(recorded.reportedEnergyKWh).toBe(0); expect(recorded.reportedCost).toBe(0); expect(recorded.energyDelivered).toBeNull(); expect(recorded.totalCost).toBeNull(); expect(recorded.averagePower).toBeNull();
    await shots("reported-session");
    await page.getByRole("button", { name: "End session", exact: true }).click(); await page.getByRole("button", { name: "Confirm end", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Session ended", exact: true })).toBeVisible();
    await page.getByRole("link", { name: /View activity/ }).click();
    await expect(page.locator(".history-row")).toContainText("Dolphin"); await expect(page.locator(".history-row")).toContainText("User reported");
    await shots("activity");
    const stats = await api("/charging/stats?scope=real&filter=all-time", token);
    expect(stats.reportedValues.energyKWh).toBe(0); expect(stats.reportedValues.energySessions).toBe(1); expect(stats.totalEnergyUsed).toBeNull();
    const correction = await api(`/ai/charging-stations/${listing.id}/corrections`, token, { message: "Synthetic QA: operator entrance and connector evidence still need review." }, "POST", 201);
    expect(correction.status).toBe("pending");
    const unchanged = (await api("/ai/charging-stations/company", token)).stations.find((station: { id: string }) => station.id === listing.id);
    expect(unchanged.location).toBeNull(); expect(unchanged.connectorTypes).toHaveLength(0);
    evidence.checks.push("live idempotent manual session; actual zero readings; cross-user write rejection; end/history/Activity; correction queue leaves registry unchanged");
    expect(errors).toEqual([]);
  } finally {
    await page.close();
    if (createdUsers.length && db.databaseName === "evliter_dev") {
      const ids = createdUsers.map(user => user.id), objectIds = ids.map(id => new mongoose.Types.ObjectId(id));
      // Only synthetic records created by this test are eligible for cleanup.
      for (const collection of ["vehicles", "carrecognitions", "chargingsessions", "stationcorrections"]) await db.collection(collection).deleteMany({ userId: { $in: [...ids, ...objectIds] } });
      for (const user of createdUsers) await db.collection("users").deleteOne({ _id: new mongoose.Types.ObjectId(user.id), email: user.email });
      evidence.cleanup = true;
    }
    writeFileSync(new URL("live-readiness-results.json", "file:///" + process.env.EVLITE_QA_EVIDENCE_DIR!.replace(/\\/g, "/") + "/"), JSON.stringify(evidence, null, 2));
    await mongoose.disconnect();
  }
});
