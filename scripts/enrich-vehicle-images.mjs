import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import dns from "node:dns";
import { pathToFileURL } from "node:url";
import { root, loadConfiguration } from "./start-development.mjs";
const require = createRequire(resolve(root, "backend/package.json"));
async function run() {
  const argumentsToForward = process.argv.slice(2).filter(argument => argument !== "--dns-fallback");
  const forceDnsFallback = process.argv.includes("--dns-fallback");
  const config = loadConfiguration();
  const values = require("dotenv").parse(readFileSync(config.backendEnvFile));
  const env = { ...process.env, ...values, MONGODB_DB: "evliter_dev", NODE_ENV: "development", DOTENV_CONFIG_PATH: config.backendEnvFile };
  delete env.DOTENV_CONFIG_OVERRIDE;
  const uri = new URL(values.MONGODB_URI);
  if (uri.protocol === "mongodb+srv:") {
    let timer;
    try { if (forceDnsFallback) throw new Error("Explicit bounded resolver selected"); await Promise.race([dns.promises.resolveSrv("_mongodb._tcp." + uri.hostname), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("DNS deadline")), 5000); })]); }
    catch {
      const resolver = new dns.promises.Resolver({ timeout: 2500, tries: 1 }); resolver.setServers(["1.1.1.1", "8.8.8.8"]);
      if (!(await resolver.resolveSrv("_mongodb._tcp." + uri.hostname)).length) throw new Error("DNS unavailable");
      env.EVLITE_ISOLATED_DNS_SERVERS = "1.1.1.1,8.8.8.8";
      env.NODE_OPTIONS = [env.NODE_OPTIONS, "--import=" + pathToFileURL(resolve(root, "backend/scripts/isolated-dns.mjs")).href].filter(Boolean).join(" ");
    } finally { clearTimeout(timer); }
  }
  const child = spawn(process.execPath, [require.resolve("tsx/cli"), "scripts/enrich-vehicle-images.ts", ...argumentsToForward], { cwd: resolve(root, "backend"), env, stdio: "inherit", shell: false, windowsHide: true });
  child.on("exit", code => { process.exitCode = code ?? 1; });
  child.on("error", () => { console.error("Image enrichment could not start"); process.exitCode = 1; });
}
run().catch(() => { console.error("Image enrichment stopped before startup: verify isolated configuration and DNS. No original-database fallback or TLS change was attempted."); process.exitCode = 1; });
