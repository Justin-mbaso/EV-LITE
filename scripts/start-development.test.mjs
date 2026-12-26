import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
import { assertPortAvailable, backendPort, childEnvironments, frontendPort, isExpectedReadiness, loadConfiguration, stopOwnedChild } from "./start-development.mjs";
import { createChildEnvironment, loadLocalConfig } from "../backend/scripts/start-local-dev.mjs";

test("one local file selects the database; inherited configuration cannot replace it or reach Vite", () => {
  const directory = mkdtempSync(join(tmpdir(), "evlite-dev-test-"));
  try {
    mkdirSync(join(directory, "backend"));
    assert.throws(() => loadConfiguration(directory), /local .env file is missing/);
    const file = join(directory, "backend/.env");
    writeFileSync(file, "MONGODB_URI=mongodb://synthetic.invalid/\nNODE_ENV=development");
    assert.throws(() => loadConfiguration(directory), /MONGODB_DB must name/);
    writeFileSync(file, "MONGODB_URI=https://synthetic.invalid/\nMONGODB_DB=synthetic_local");
    assert.throws(() => loadConfiguration(directory), /MONGODB_URI is missing or invalid/);
    writeFileSync(file, "MONGODB_URI=mongodb://synthetic.invalid/\nMONGODB_DB=synthetic_local\nNODE_ENV=production\nJWT_SECRET=file-secret\nPORT=3333");
    const config = loadConfiguration(directory);
    const env = childEnvironments(config, { MONGODB_URI: "synthetic-secret", MONGODB_DB: "wrong", JWT_SECRET: "synthetic-secret", OPENAI_API_KEY: "synthetic-secret", BLOB_READ_WRITE_TOKEN: "synthetic-secret", VERCEL: "1", EVLITE_RUNTIME: "serverless", DOTENV_CONFIG_OVERRIDE: "true", VITE_API_BASE_URL: "http://wrong.invalid", VITE_UNEXPECTED_SECRET: "synthetic-secret" });
    assert.equal(env.frontend.VITE_API_BASE_URL, "http://localhost:3001/api");
    for (const key of ["MONGODB_URI", "JWT_SECRET", "OPENAI_API_KEY", "BLOB_READ_WRITE_TOKEN", "VERCEL", "EVLITE_RUNTIME", "VITE_UNEXPECTED_SECRET"]) assert.equal(env.frontend[key], undefined);
    assert.equal(config.database, "synthetic_local");
    assert.equal(env.backend.MONGODB_DB, "synthetic_local");
    assert.equal(env.backend.MONGODB_URI, "mongodb://synthetic.invalid/");
    assert.equal(env.backend.JWT_SECRET, "file-secret");
    assert.equal(env.backend.NODE_ENV, "development");
    assert.equal(env.backend.PORT, "3001");
    assert.equal(env.backend.VERCEL, undefined);
    assert.equal(env.backend.EVLITE_RUNTIME, undefined);
    assert.equal(env.backend.DOTENV_CONFIG_OVERRIDE, undefined);
    assert.equal(env.backend.EVLITE_DEV_PORT, "3001");
    assert.equal(env.backend.EVLITE_DEV_ENV_FILE, file);
    assert.equal(frontendPort, 5175); assert.equal(backendPort, 3001);
  } finally {
    assert.ok(directory.startsWith(tmpdir() + sep));
    rmSync(directory, { recursive: true });
  }
});

test("an explicit existing file path stays supported without adopting another file's database", () => {
  const directory = mkdtempSync(join(tmpdir(), "evlite-path-test-"));
  try {
    mkdirSync(join(directory, ".local"));
    mkdirSync(join(directory, "frontend"));
    const file = join(directory, "private.env");
    writeFileSync(file, "MONGODB_URI=mongodb://synthetic.invalid/\nMONGODB_DB=evliter_dev\nOPENAI_API_KEY=\n");
    const provider = join(directory, "provider.env");
    writeFileSync(provider, "MONGODB_URI=mongodb://wrong.invalid/\nMONGODB_DB=wrong\nOPENAI_API_KEY=synthetic-provider-key");
    writeFileSync(join(directory, ".local/development.json"), JSON.stringify({ backendEnvFile: file, openAIEnvFile: provider }));
    writeFileSync(join(directory, "frontend/.env.local"), "VITE_MAP_PROVIDER=mapbox\nVITE_MAPBOX_ACCESS_TOKEN=pk.synthetic\nVITE_FORBIDDEN=secret\n");
    const config = loadConfiguration(directory);
    const env = childEnvironments(config, {});
    assert.equal(config.backendEnvFile, file);
    assert.equal(env.backend.MONGODB_DB, "evliter_dev");
    assert.equal(env.backend.OPENAI_API_KEY, "synthetic-provider-key");
    assert.equal(env.frontend.VITE_MAPBOX_ACCESS_TOKEN, "pk.synthetic");
    assert.equal(env.frontend.VITE_FORBIDDEN, undefined);
    // The backend's normal launcher reparses the same file before importing the app.
    const reparsed = createChildEnvironment(loadLocalConfig(file), file, env.backend);
    assert.equal(reparsed.OPENAI_API_KEY, "synthetic-provider-key");
    assert.equal(reparsed.MONGODB_DB, "evliter_dev");
  } finally {
    assert.ok(directory.startsWith(tmpdir() + sep));
    rmSync(directory, { recursive: true });
  }
});

test("frontend readiness requires the actual configured database, connected state and expected port", () => {
  assert.equal(isExpectedReadiness({ database: "synthetic_local", readyState: 1, port: 3001 }, "synthetic_local"), true);
  for (const ready of [{ database: "wrong", readyState: 1, port: 3001 }, { database: "synthetic_local", readyState: 0, port: 3001 }, { database: "synthetic_local", readyState: 1, port: 3000 }, null]) {
    assert.equal(isExpectedReadiness(ready, "synthetic_local"), false);
  }
});

test("occupied ports fail clearly without choosing a different port or killing its owner", async () => {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, resolve));
  const port = server.address().port;
  try { await assert.rejects(assertPortAvailable(port), new RegExp(`Port ${port} is occupied`)); assert.ok(server.listening); }
  finally { await new Promise(resolve => server.close(resolve)); }
  await assertPortAvailable(port);
});

test("launcher cleanup stops its own child and nested descendant", { timeout: 60000 }, async () => {
  const code = "const {spawn}=require('node:child_process');const nested=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});console.log(nested.pid);setInterval(()=>{},1000)";
  const child = spawn(process.execPath, ["-e", code], { stdio: ["ignore", "pipe", "ignore"], windowsHide: true, shell: false, detached: process.platform !== "win32" });
  await new Promise((resolve, reject) => { child.once("spawn", resolve); child.once("error", reject); });
  const nestedPid = Number(await new Promise(resolve => child.stdout.once("data", chunk => resolve(chunk.toString().trim()))));
  assert.ok(Number.isInteger(nestedPid) && nestedPid > 0);
  const exited = new Promise(resolve => child.once("exit", (code, signal) => resolve({ code, signal })));
  try {
    stopOwnedChild(child);
    const result = await exited;
    assert.ok(result.code !== null || result.signal);
    const running = () => {
      try {
        process.kill(nestedPid, 0);
        // Linux can briefly retain a terminated orphan as a zombie until init reaps it.
        return process.platform !== "linux" || readFileSync(`/proc/${nestedPid}/stat`, "utf8").split(") ")[1][0] !== "Z";
      } catch (error) {
        if (["ESRCH", "ENOENT"].includes(error.code)) return false;
        throw error;
      }
    };
    const deadline = Date.now() + 3000;
    while (running() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 25));
    assert.equal(running(), false, "Owned descendant is terminated");
  } finally {
    child.kill();
    try { process.kill(nestedPid); } catch { /* The owned descendant already exited. */ }
  }
});
