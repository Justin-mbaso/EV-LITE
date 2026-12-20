import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "./browser";

const viewportCases = [
  { name: "desktop", width: 1536, height: 1024 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
] as const;

function safeEndpoint(value: string) {
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`;
  } catch {
    return "unavailable endpoint";
  }
}

function redactMessage(value: string) {
  return value
    .replace(/https?:\/\/[^\s)]+/gi, "[url]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/(token|password|secret|api[_-]?key)=([^&\s]+)/gi, "$1=[redacted]");
}

test("public dashboard entry and responsive viewport evidence", async ({ page, baseURL }) => {
  const evidenceDirectory = process.env.EVLITE_QA_EVIDENCE_DIR;
  if (!evidenceDirectory || !baseURL) {
    throw new Error("The local QA evidence directory or frontend base URL is not configured.");
  }

  const screenshotDirectory = path.join(evidenceDirectory, "screenshots");
  await mkdir(screenshotDirectory, { recursive: true });

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: Array<{ endpoint: string; error: string; sameOrigin: boolean }> = [];
  const httpErrors: Array<{ endpoint: string; status: number; sameOrigin: boolean }> = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(redactMessage(message.text()));
    }
  });

  page.on("pageerror", (error) => {
    pageErrors.push(redactMessage(error.message));
  });

  page.on("requestfailed", (request) => {
    const requestUrl = request.url();
    failedRequests.push({
      endpoint: safeEndpoint(requestUrl),
      error: redactMessage(request.failure()?.errorText ?? "request failed"),
      sameOrigin: new URL(requestUrl).origin === new URL(baseURL).origin,
    });
  });

  page.on("response", (response) => {
    if (response.status() >= 400) {
      const responseUrl = response.url();
      httpErrors.push({
        endpoint: safeEndpoint(responseUrl),
        status: response.status(),
        sameOrigin: new URL(responseUrl).origin === new URL(baseURL).origin,
      });
    }
  });

  const viewportResults: Array<{
    name: string;
    width: number;
    height: number;
    route: string;
    horizontalOverflow: boolean;
    screenshot: string;
  }> = [];

  for (const viewport of viewportCases) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/dashboard/overview", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/auth\/sign-in(?:\?.*)?$/);
    await expect(page.locator("body")).toBeVisible();

    const screenshotPath = path.join(screenshotDirectory, `entry-${viewport.name}.png`);
    const actualViewport = await page.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    }));
    expect(actualViewport.width).toBe(viewport.width);
    expect(actualViewport.height).toBe(viewport.height);
    await page.screenshot({ path: screenshotPath, fullPage: true, animations: "disabled" });
    viewportResults.push({
      name: viewport.name,
      width: actualViewport.width,
      height: actualViewport.height,
      route: new URL(page.url()).pathname,
      horizontalOverflow: actualViewport.horizontalOverflow,
      screenshot: screenshotPath,
    });
  }

  const sameOriginFailedRequests = failedRequests.filter((request) => request.sameOrigin);
  const sameOriginHttpErrors = httpErrors.filter((response) => response.sameOrigin);
  const status =
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    sameOriginFailedRequests.length === 0 &&
    sameOriginHttpErrors.length === 0
      ? "PASS"
      : "FAIL";

  const results = {
    status,
    tested: "Unauthenticated dashboard redirect and public page rendering",
    authenticatedShell: {
      status: "BLOCKED",
      reason: "The dashboard shell requires a safe authenticated session against evliter_dev; none was supplied for this run.",
    },
    viewportScreenshots: viewportResults,
    consoleErrors,
    pageErrors,
    failedRequests,
    httpErrors,
    navigationAndLogout: {
      status: "NOT TESTED",
      reason: "These interactions require an authenticated shell session.",
    },
  };

  await writeFile(
    path.join(evidenceDirectory, "shared-shell-smoke-results.json"),
    JSON.stringify(results, null, 2),
    "utf8"
  );

  expect(pageErrors, "Browser page errors").toEqual([]);
  expect(consoleErrors, "Browser console errors").toEqual([]);
  expect(
    sameOriginFailedRequests,
    "Failed frontend requests"
  ).toEqual([]);
  expect(
    sameOriginHttpErrors,
    "Frontend HTTP error responses"
  ).toEqual([]);
});
