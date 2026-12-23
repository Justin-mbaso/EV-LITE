import { test, expect, type Page } from "./browser";
import { capture, installFixture } from "./fixtures";

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.name));
  page.on("console", message => {
    if (message.type() === "error" && !/mapbox|ERR_FAILED/.test(message.text())) errors.push("console error");
  });
  page.on("requestfailed", request => {
    const url = new URL(request.url());
    // The shared fixtures deliberately block Mapbox; never retain request URLs or tokens.
    if (["localhost", "127.0.0.1"].includes(url.hostname) && request.failure()?.errorText !== "net::ERR_ABORTED") errors.push("failed local request");
  });
  page.on("response", response => {
    if (new URL(response.url()).pathname.startsWith("/brand/") && !response.ok()) errors.push("brand asset HTTP error");
  });
  return errors;
}

async function expectLogo(page: Page, selector: string, filename: string) {
  const image = page.locator(selector);
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAttribute("src", `/brand/${filename}.svg`);
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
  const dimensions = await image.evaluate((node: HTMLImageElement) => ({ width: node.width, height: node.height, ratio: node.naturalWidth / node.naturalHeight }));
  expect(Math.abs(dimensions.width / dimensions.height - dimensions.ratio)).toBeLessThan(0.12);
}

for (const [size, width, height] of [["desktop", 1536, 1024], ["tablet", 768, 1024], ["mobile", 390, 844]] as const) {
  test(`${size} Electric Road authentication, registration and recovery`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    const errors = watchErrors(page);
    await page.goto("/auth/sign-in");
    await expect(page.getByText("Sign in to your account.", { exact: true })).toBeVisible();
    for (const mode of ["sign-in", "registration", "recovery"]) {
      if (mode === "registration") await page.getByRole("button", { name: "Create account", exact: true }).click();
      if (mode === "recovery") {
        await page.getByRole("button", { name: "Back to sign in", exact: true }).click();
        await page.getByRole("button", { name: "Forgot password?" }).click();
      }
      await expectLogo(page, ".auth-brand .brand-logo", "logo-light");
      await expect(page.locator('img[src*="/brand/logo-"]')).toHaveCount(1);
      await expect(page.locator(".auth-production-hero > span")).toHaveCount(0);
      await expect(page.locator(".auth-production-hero h2")).toHaveText("Find a charge.Keep moving.");
      await capture(page, `${size}-electric-road-${mode}`, true);
    }
    const icons = await page.locator('link[rel="icon"],link[rel="apple-touch-icon"]').evaluateAll(nodes => nodes.map(node => node.getAttribute("href")));
    expect(icons).toEqual(["/brand/favicon.svg", "/brand/favicon.ico", "/brand/apple-touch-icon-180.png"]);
    for (const asset of icons) expect((await page.request.get(asset!)).ok()).toBe(true);
    expect(errors).toEqual([]);
  });

  test(`${size} Electric Road Home, Vehicle, Activity and Account`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height });
    await installFixture(page);
    const errors = watchErrors(page);
    for (const [route, heading] of [["home", "Charging stations"], ["vehicle", "Vehicle"], ["activity", "Activity"], ["account", "Account"]]) {
      await page.goto(`/dashboard/${route}`);
      await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
      await expectLogo(page, ".consumer-brand .brand-logo", "mark-green");
      await expect(page.locator(width < 720 ? ".consumer-bottom" : ".consumer-rail")).toBeVisible();
      await capture(page, `${size}-electric-road-${route}`, true);
    }
    // Navigation and logout retain their existing behavior; all API calls are fixtures.
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Good to see you.", exact: true })).toBeVisible();
    await expectLogo(page, ".auth-brand .brand-logo", "logo-light");
    expect(errors).toEqual([]);
  });

  test(`${size} Electric Road mandatory onboarding`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    const state = await installFixture(page, null);
    const errors = watchErrors(page);
    await page.goto("/dashboard/home");
    await expect(page.getByRole("heading", { name: "Add your electric vehicle", exact: true })).toBeVisible();
    await expectLogo(page, ".vehicle-setup .brand-logo", "logo-light");
    await expect(page.getByRole("button", { name: /Skip/ })).toHaveCount(0);
    await capture(page, `${size}-electric-road-onboarding`, true);
    expect(state.creates).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}

test("Electric Road startup loading mark preserves the pending authentication state", async ({ page }) => {
  await installFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/auth/me", async route => { await pending; await route.fallback(); });
  try {
    await page.goto("/dashboard/vehicle");
    await expect(page.getByRole("heading", { name: "Opening EV-LITE" })).toBeVisible();
    await expectLogo(page, ".feedback .brand-logo", "mark-green");
    await capture(page, "desktop-electric-road-startup");
  } finally { release(); }
  await expect(page.getByRole("heading", { name: "Vehicle", exact: true })).toBeVisible();
});

test("Electric Road admin branding retains responsive navigation and logout", async ({ page }) => {
  test.setTimeout(90000);
  await installFixture(page);
  await page.route("**/api/auth/me", route => route.fulfill({ json: { id: "branding-admin-fixture", role: "admin", name: "QA Admin" } }));
  const errors = watchErrors(page);
  for (const [size, width, height] of [["desktop", 1536, 1024], ["tablet", 768, 1024], ["mobile", 390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Admin overview", exact: true })).toBeVisible();
    await expect(page.getByText("EV-LITE workspace", { exact: true })).toHaveCount(0);
    if (width < 1024) await page.getByRole("button", { name: "Open navigation", exact: true }).click();
    await expectLogo(page, 'aside[aria-label="Admin navigation"] .brand-logo', "logo-light");
    await expect(page.locator('aside[aria-label="Admin navigation"] .brand-logo')).toBeVisible();
    await capture(page, `${size}-electric-road-admin`, true);
  }
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Good to see you.", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
