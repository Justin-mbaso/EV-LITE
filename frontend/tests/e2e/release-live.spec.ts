import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test, expect } from "./browser";
import { capture } from "./fixtures";

// Opt-in isolated acceptance only. Synthetic credentials are DPAPI-encrypted for
// resumption; no plaintext storageState, HTTP traces, passwords or tokens in evidence.
test.setTimeout(600000); // Include browser/page fixture setup, before the test body starts.
test("live isolated authentication, confirmed vehicles, fixture-guided arrival and real session Activity", async ({ page, context, browser }) => {
  test.skip(process.env.EVLITE_RUN_RELEASE_LIVE !== "1", "Requires explicitly authorized isolated development services");
  page.setDefaultTimeout(30000);
  const readiness = await page.request.get("http://localhost:3001/ready");
  const diagnostic = await readiness.json();
  if (readiness.status() !== 200 || diagnostic.databaseName !== "evliter_dev" || diagnostic.readyState !== 1) throw Error("BLOCKED: actual connected database identity and ping not verified");
  if (process.platform !== "win32") throw Error("BLOCKED: this reusable local QA identity store requires Windows DPAPI");
  const directory = resolve("../.local/deployment-readiness/live"); mkdirSync(directory, { recursive: true });
  const identityFile = resolve(directory, "synthetic-accounts.dpapi");
  const powershell = resolve(process.env.SystemRoot || "C:/Windows", "System32/WindowsPowerShell/v1.0/powershell.exe");
  const protect = (input: string, decrypt = false) => execFileSync(powershell, ["-NoProfile", "-NonInteractive", "-Command", "Add-Type -AssemblyName System.Security; $v=[Console]::In.ReadToEnd(); " + (decrypt ? "[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($v),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))" : "[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($v),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))")], { input, encoding: "utf8", windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }).trim();
  type Identity = { email: string; password: string; created?: boolean };
  const identities: Identity[] = existsSync(identityFile) ? JSON.parse(protect(readFileSync(identityFile, "utf8"), true)) : Array.from({ length: 2 }, () => ({ email: `release-qa-${randomUUID()}@example.invalid`, password: randomUUID() + "Qa!9" }));
  const saveIdentities = () => writeFileSync(identityFile, protect(JSON.stringify(identities)));
  saveIdentities(); // Reserve stable test identities before any potentially ambiguous write.
  const evidence = { database: "evliter_dev", checkedAt: new Date().toISOString(), checks: [] as string[], providerRequestsSent: 0, routeSource: "intercepted test fixture; not live Mapbox", gps: "simulated", completed: false, failedStage: "" };
  const record = (name: string) => { evidence.checks.push(name); writeFileSync(resolve(directory, "results.json"), JSON.stringify(evidence, null, 2)); console.log("PASS: " + name); };
  const api = async (path: string, token?: string, data?: object, method = data ? "POST" : "GET", expected = 200, key?: string) => {
    const response = await page.request.fetch("http://localhost:3001/api" + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(key ? { "Idempotency-Key": key } : {}) }, ...(data ? { data } : {}) });
    if (response.status() !== expected) throw Error(`Isolated ${method} ${path.split("?")[0]} HTTP ${response.status()} (expected ${expected}); response credentials omitted`);
    return response.json();
  };
  const screenshots = async (state: string) => {
    for (const [size, width, height] of [["desktop", 1536, 1024], ["tablet", 768, 1024], ["mobile", 390, 844]] as const) { await page.setViewportSize({ width, height }); await capture(page, `release-live-${state}-${size}`, true); }
    await page.setViewportSize({ width: 1536, height: 1024 });
  };
  await context.route(/https:\/\/[^/]*(?:mapbox\.com|mapbox\.cn|googleapis\.com|gstatic\.com)\//, route => route.abort());
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 6.553, longitude: 3.36, accuracy: 5 });
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.name));
  const login = async (identity: Identity) => {
    stage = "sign-in document"; await page.goto("/auth/sign-in", { waitUntil: "domcontentloaded" });
    stage = "sign-in email control"; await page.getByLabel("Email address", { exact: true }).fill(identity.email);
    stage = "sign-in password control"; await page.getByLabel("Password", { exact: true }).fill(identity.password);
    stage = "sign-in submit"; await page.getByRole("button", { name: "Sign in", exact: true }).click();
  };
  const logout = async () => { await page.goto("/dashboard/account"); await page.getByRole("button", { name: "Sign out", exact: true }).click(); await expect(page).toHaveURL(/auth\/sign-in/); };
  let stage = "registration";
  try {
    const first = identities[0], second = identities[1];
    const previousResultFile = resolve(directory, "results.json");
    const previousResult = existsSync(previousResultFile) ? JSON.parse(readFileSync(previousResultFile, "utf8")) : null;
    if (previousResult?.completed) {
      // The complete journey already passed. Recheck browser lifecycle and persisted
      // reads after a driver cleanup failure; never create duplicate QA records.
      evidence.completed = true; // A failed read-only recheck must not repeat the writing journey.
      stage = "completed journey browser cleanup verification";
      evidence.checks.push(...previousResult.checks);
      stage = "returning QA login";
      await login(first); await expect(page).toHaveURL(/dashboard\/home/);
      stage = "returning QA session restoration";
      await page.reload(); await expect(page).toHaveURL(/dashboard\/home/);
      const token = await page.evaluate(() => localStorage.getItem("gp_access_token"));
      if (!token) throw Error("Authenticated test session unavailable");
      stage = "persisted primary vehicle read";
      const saved = (await api("/vehicles/primary", token)).vehicle; expect(saved.model).toBe("Dolphin");
      stage = "real registry read";
      const listings = (await api("/ai/charging-stations/company", token)).stations;
      expect(listings).toHaveLength(22); expect(listings.some((station: { id: string }) => station.id === "ng-qoray-awolowo")).toBe(false);
      const history = await api("/ai/car-recognition", token);
      stage = "owner isolation reads";
      if (history.recognitions.length) {
        const secondAuth = await api("/auth/login", undefined, { email: second.email, password: second.password });
        await api("/ai/car-recognition/" + history.recognitions[0].id, secondAuth.accessToken, undefined, "GET", 404);
        await api("/ai/car-recognition/" + history.recognitions[0].id, undefined, undefined, "GET", 401);
        expect((await api("/ai/car-recognition/search?make=Tesla", secondAuth.accessToken)).recognitions).toHaveLength(0);
        const ownedSessions = (await api("/charging/sessions", token)).sessions;
        if (ownedSessions.length) await api("/charging/sessions/" + ownedSessions[0].id, secondAuth.accessToken, undefined, "GET", 404);
        record("actual saved-recognition reads reject anonymous/cross-user access and search remains owner-scoped");
      }
      await api("/ai/car-recognition/model", undefined, {}, "POST", 401);
      await api("/ai/car-recognition/model", token, {}, "POST", 400);
      stage = "cached image coverage reads";
      const inventoryFile = resolve(directory, "../images-final.json");
      if (existsSync(inventoryFile)) {
        const ready = JSON.parse(readFileSync(inventoryFile, "utf8")).rows.filter((row: { status: string }) => row.status === "ready");
        for (const identity of ready) {
          const query = new URLSearchParams({ make: identity.make, model: identity.model, year: String(identity.year), ...(identity.trim ? { trim: identity.trim } : {}) });
          const result = await api("/vehicle-images/resolve?" + query, token); expect(result.status).toBe("ready");
          const path = result.image.url as string;
          if (!path.startsWith("/vehicle-images/") && !path.startsWith("/vehicles/")) throw Error("Image is not a locally persisted or packaged asset");
          const origin = path.startsWith("/vehicles/") ? "http://localhost:5175" : "http://localhost:3001";
          const loaded = await page.evaluate(url => new Promise<boolean>(resolve => { const image = new Image(); image.onload = () => resolve(image.naturalWidth >= 640); image.onerror = () => resolve(false); image.src = url; }), origin + path);
          expect(loaded).toBe(true);
        }
        record(`all ${ready.length} available image identities resolve through the real API and load their packaged/cached image bytes`);
      }
      await page.goto("/dashboard/vehicle"); await expect(page.locator('.vehicle-showcase img[src*="byd-dolphin"]')).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect.poll(() => page.locator('.vehicle-showcase img[src*="byd-dolphin"]').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
      await screenshots("vehicle-settled");
      await page.getByRole("button", { name: /Specifications & configuration/ }).click();
      await expect(page.getByRole("dialog")).toContainText("Dolphin"); await screenshots("vehicle-modal-settled"); await page.keyboard.press("Escape");
      await page.goto("/dashboard/activity"); await expect(page.locator(".history-row").first()).toContainText("Dolphin");
      evidence.completed = true; record("completed live journey retained; persisted image/history and returning session rechecked without new profile/session records");
      return;
    }
    if (!first.created) {
      const existing = await page.request.post("http://localhost:3001/api/auth/login", { data: { email: first.email, password: first.password } });
      if (existing.status() === 200) { first.created = true; saveIdentities(); }
      else {
        if (existing.status() !== 401) throw Error("Cannot establish reserved QA registration state");
        await page.goto("/auth/sign-in"); await page.getByRole("button", { name: "Create account", exact: true }).click();
        await page.getByLabel("Name", { exact: true }).fill("Release synthetic QA"); await page.getByLabel("Email address", { exact: true }).fill(first.email); await page.getByLabel("Password", { exact: true }).fill(first.password); await page.getByRole("checkbox").check();
        const registration = page.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/register"); await page.getByRole("button", { name: "Create account", exact: true }).click();
        if ((await registration).status() !== 201) throw Error("UI registration did not return 201"); first.created = true; saveIdentities();
        await expect(page).toHaveURL(/vehicle-onboarding/); record("actual UI registration and first-time mandatory onboarding");
      }
    }
    await page.goto("/auth/sign-in");
    if (await page.evaluate(() => Boolean(localStorage.getItem("gp_access_token")))) await logout();
    await login(first);
    const auth = await api("/auth/login", undefined, { email: first.email, password: first.password });
    const token = auth.accessToken;
    await api("/auth/register", undefined, { name: "Release synthetic QA", email: first.email, password: first.password }, "POST", 400);
    await api("/auth/login", undefined, { email: first.email, password: randomUUID() }, "POST", 401);
    record("duplicate registration rejected; wrong password rejected; expected tokens returned without exposure");
    let primary = (await api("/vehicles/primary", token)).vehicle;
    if (!primary) {
      stage = "mandatory onboarding and catalogue review";
      await page.goto("/dashboard/activity"); await expect(page).toHaveURL(/vehicle-onboarding/);
      await page.reload(); await expect(page.getByRole("heading", { name: "Add your electric vehicle", exact: true })).toBeVisible();
      await page.getByRole("tab", { name: "Make and model", exact: true }).click();
      await page.getByLabel("Make", { exact: true }).fill("Tesla"); await page.getByLabel("Model", { exact: true }).fill("Model 3"); await page.getByLabel("Year", { exact: true }).fill("2023");
      const response = page.waitForResponse(r => new URL(r.url()).pathname === "/api/ai/car-recognition/model");
      await page.getByRole("button", { name: "Look up by model", exact: true }).click();
      const recognized = await (await response).json(); expect(recognized.identificationSource).toBe("catalogue");
      await expect(page.getByRole("heading", { name: "Confirm your vehicle details" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Save vehicle", exact: true })).toBeDisabled();
      const variants = page.getByLabel("Select a matching configuration (optional)"); await expect(variants).toBeVisible(); await variants.selectOption({ index: 1 });
      await screenshots("recognition-review");
      await page.getByLabel("I confirm this configuration and the details describe my vehicle.", { exact: true }).check(); await page.getByRole("button", { name: "Save vehicle", exact: true }).click(); await expect(page).toHaveURL(/dashboard\/home/);
      primary = (await api("/vehicles/primary", token)).vehicle;
      record("live free catalogue recognition, explicit variant/owner confirmation and persisted primary vehicle");
    }
    stage = "saved vehicles and images";
    const garage = await api("/vehicles", token);
    let byd = garage.vehicles.find((v: { make: string; model: string; year: number }) => v.make === "BYD" && v.model === "Dolphin" && v.year === 2025);
    if (!byd) byd = (await api("/vehicles/additional", token, { make: "BYD", model: "Dolphin", year: 2025, confirmed: true, supportedConnectorTypes: ["Type2", "CCS2"] }, "POST", 201, "release-image-byd-dolphin-2025")).vehicle;
    await page.goto("/dashboard/vehicle");
    const current = (await api("/vehicles/primary", token)).vehicle;
    if (current.id !== byd.id) { await page.getByRole("button", { name: "Switch vehicle", exact: true }).click(); await page.getByRole("button", { name: "Select BYD Dolphin", exact: true }).click(); }
    await expect(page.locator(".vehicle-showcase")).toContainText("Dolphin"); await expect(page.locator('.vehicle-showcase img[src*="byd-dolphin"]')).toBeVisible();
    await screenshots("vehicle"); await page.reload(); await expect(page.locator('.vehicle-showcase img[src*="byd-dolphin"]')).toBeVisible();
    await page.getByRole("button", { name: /Specifications & configuration/ }).click(); await expect(page.getByRole("dialog")).toContainText("Dolphin"); await screenshots("vehicle-modal"); await page.keyboard.press("Escape");
    record("actual additional vehicle, switching, shared licensed image and refresh persistence");
    stage = "station discovery and provider-blocked route";
    const stations = (await api("/ai/charging-stations/company", token)).stations;
    expect(stations.length).toBe(22); const station = stations.find((s: { id: string }) => s.id === "ng-qoray-ilupeju");
    expect(station.location).toBeTruthy();
    const destination = station.location;
    // Synthetic geometry is confined to this network interceptor. Never a fallback in app code.
    await page.route("**/directions/v5/**", route => route.fulfill({ json: { code: "Ok", routes: [{ distance: 900, duration: 240, geometry: { type: "LineString", coordinates: [[3.36, 6.553], [3.365, 6.553], [destination.lng, destination.lat]] }, legs: [{ steps: [{ distance: 500, name: "QA fixture segment", maneuver: { instruction: "Follow the QA fixture segment", location: [3.36, 6.553] } }, { distance: 400, name: "QA fixture arrival", maneuver: { instruction: "Arrive at the selected stop", location: [3.365, 6.553] } }] }] }], waypoints: [{ location: [3.36, 6.553] }, { location: [destination.lng, destination.lat] }] } }));
    await page.goto("/dashboard/home"); await page.locator(".home-station-row").filter({ hasText: station.name }).click(); await screenshots("station-panel");
    await page.getByRole("button", { name: "Get directions", exact: true }).click(); await expect(page).toHaveURL(/dashboard\/navigation\?station=/);
    await expect(page.getByRole("button", { name: "Start navigation", exact: true })).toBeVisible(); await screenshots("route-preview-fixture");
    await page.getByRole("button", { name: "Start navigation", exact: true }).click(); await page.reload(); await expect(page.getByRole("heading", { name: "Resume your journey?" })).toBeVisible();
    await page.getByRole("button", { name: "Update route", exact: true }).click(); await page.getByRole("button", { name: "Start navigation", exact: true }).click();
    await context.setGeolocation({ latitude: destination.lat, longitude: destination.lng, accuracy: 5 }); await expect(page.getByRole("heading", { name: "Near your stop", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Start session", exact: true }).click(); await expect(page.getByRole("heading", { name: "Start your session", exact: true })).toBeVisible();
    await expect(page.locator(".session-context")).toContainText("Dolphin"); await expect(page.locator(".session-context")).toContainText(station.name);
    record("live station listing and server options; intercepted route preview/restoration and simulated arrival preserve station/vehicle");
    stage = "manual session and Activity";
    const active = (await api("/charging/sessions/active", token)).session;
    if (!active) {
      await page.locator('input[name="connector"]').first().check();
      const acknowledgement = page.getByLabel("I checked that this connector fits my vehicle."); if (await acknowledgement.isVisible()) await acknowledgement.check();
      await page.getByRole("button", { name: "Start session", exact: true }).click();
    } else await page.goto("/dashboard/charging?session=" + active.id);
    await expect(page.getByRole("heading", { name: "Your session", exact: true })).toBeVisible();
    await page.getByText("Your readings and expenditure", { exact: true }).click(); await page.getByLabel("Energy · user reported (kWh)", { exact: true }).fill("0"); await page.getByLabel("Expenditure · user reported", { exact: true }).fill("0"); await page.getByRole("button", { name: "Save readings", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Your reported values are saved" })).toBeVisible(); await screenshots("manual-session");
    await page.getByRole("button", { name: "End session", exact: true }).click(); await page.getByRole("button", { name: "Confirm end", exact: true }).click(); await page.getByRole("link", { name: /View activity/ }).click();
    await expect(page.locator(".history-row").first()).toContainText("Dolphin"); await screenshots("activity");
    const stats = await api("/charging/stats?scope=real&filter=all-time", token); expect(stats.totalEnergyUsed).toBeNull(); expect(stats.reportedValues.energyKWh).toBe(0);
    record("live manual creation/end/history and user-reported zero remain separate from unavailable measured values");
    stage = "account isolation and recovery";
    if (!second.created) { const r = await page.request.post("http://localhost:3001/api/auth/login", { data: { email: second.email, password: second.password } }); if (r.status() !== 200) await api("/auth/register", undefined, { name: "Release isolation QA", email: second.email, password: second.password }, "POST", 201); second.created = true; saveIdentities(); }
    await logout(); await login(second); await expect(page).toHaveURL(/vehicle-onboarding/); await page.goto("/dashboard/activity"); await expect(page).toHaveURL(/vehicle-onboarding/);
    await logout(); await login(first); await expect(page).toHaveURL(/dashboard\/home/); await page.reload(); await expect(page).toHaveURL(/dashboard\/home/);
    await page.route("**/api/vehicles/primary", route => route.fulfill({ status: 503, json: { error: "QA injected profile outage" } })); await page.reload(); await expect(page.getByText("Couldn’t load your vehicle", { exact: true })).toBeVisible(); await page.unroute("**/api/vehicles/primary"); await page.getByRole("button", { name: "Try again", exact: true }).click(); await expect(page.getByRole("heading", { name: "Charging stations", exact: true })).toBeVisible();
    record("logout/login, returning-user bypass, session restoration, direct-route protection, user-state isolation and injected profile-failure recovery");
    const expired = await browser.newContext(); await expired.route(/mapbox\.com|googleapis\.com|gstatic\.com/, route => route.abort()); await expired.addInitScript(() => { localStorage.setItem("gp_access_token", "invalid-synthetic-qa-token"); localStorage.setItem("gp_refresh_token", "invalid-synthetic-qa-refresh"); }); const expiredPage = await expired.newPage(); await expiredPage.goto("http://localhost:5175/dashboard/activity"); await expect(expiredPage).toHaveURL(/auth\/sign-in/); await expired.close(); record("invalid authentication returns to sign-in without bypassing protection");
    expect(errors).toEqual([]); evidence.completed = true;
  } catch (error) { evidence.failedStage = stage; throw Error("Live isolated acceptance failed at " + stage + " (" + (error instanceof Error ? error.name : "unknown error") + "); credentials and response bodies omitted"); }
  finally { writeFileSync(resolve(directory, "results.json"), JSON.stringify(evidence, null, 2)); }
});
