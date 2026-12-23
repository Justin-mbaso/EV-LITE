import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const evidenceRoot = process.env.EVLITE_QA_EVIDENCE_ROOT ? path.resolve(process.env.EVLITE_QA_EVIDENCE_ROOT) : path.resolve(projectRoot, "..", "..", "EVLiter-QA-Evidence");
mkdirSync(evidenceRoot, { recursive: true });

const runId = `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}`;
const evidenceDirectory = path.join(evidenceRoot, `shared-shell-${runId}`);
if (existsSync(evidenceDirectory)) {
  throw new Error("The generated QA evidence directory already exists; refusing to overwrite it.");
}
mkdirSync(evidenceDirectory);

const playwrightCli = path.join(projectRoot, "node_modules", "@playwright", "test", "cli.js");
if (!existsSync(playwrightCli)) {
  throw new Error("Playwright is not installed. Run `npm install` before the E2E checks.");
}

const child = spawn(process.execPath, [playwrightCli, "test", ...process.argv.slice(2)], {
  cwd: projectRoot,
  env: {
    ...process.env,
    EVLITE_QA_EVIDENCE_DIR: evidenceDirectory,
  },
  stdio: "inherit",
});

child.on("error", () => {
  console.error("Unable to start the shared-shell Playwright checks.");
  process.exitCode = 1;
});

child.on("close", (code) => {
  process.exit(code ?? 1);
});
