import { mkdirSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "@playwright/test";

const evidenceRoot = process.env.EVLITE_QA_EVIDENCE_ROOT ? path.resolve(process.env.EVLITE_QA_EVIDENCE_ROOT) : path.resolve(process.cwd(), "..", "..", "EVLiter-QA-Evidence");
const evidenceDirectoryValue = process.env.EVLITE_QA_EVIDENCE_DIR;
if (!evidenceDirectoryValue) {
  throw new Error("Run E2E checks with `npm run test:e2e` to create a unique evidence directory.");
}

const evidenceDirectory = path.resolve(evidenceDirectoryValue);
const relativeEvidencePath = path.relative(evidenceRoot, evidenceDirectory);
if (relativeEvidencePath.startsWith("..") || path.isAbsolute(relativeEvidencePath)) {
  throw new Error("QA evidence must be stored outside the frontend repository.");
}

mkdirSync(evidenceDirectory, { recursive: true });

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 15_000 },
  outputDir: path.join(evidenceDirectory, "artifacts"),
  reporter: [
    ["list"],
    ["json", { outputFile: path.join(evidenceDirectory, "playwright-report.json") }],
  ],
  use: {
    baseURL: process.env.EVLITE_QA_BASE_URL || "http://localhost:5175",
    browserName: "chromium",
    channel: "msedge",
    headless: true,
    viewport: { width: 1536, height: 1024 },
    // Screenshots and sanitized diagnostics are the review evidence. Traces can retain auth bodies/tokens.
    trace: "off",
  },
  // No webServer entry: this suite must reuse an already-running frontend.
});
