import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
import { assertPortAvailable, backendPort, childEnvironments, frontendPort, loadConfiguration, stopOwnedChild } from "./start-development.mjs";

test("isolated file is mandatory; original/inherited configuration is not a fallback", () => {
  const directory = mkdtempSync(join(tmpdir(), "evlite-dev-test-"));
  try {
    mkdirSync(join(directory, "backend"));
    assert.throws(() => loadConfiguration(directory), /Isolated development file missing/);
    const file = join(directory, "backend/.env.development.local");
    writeFileSync(file, "MONGODB_URI=mongodb://synthetic.invalid/\nMONGODB_DB=evliter\nNODE_ENV=development");
    assert.throws(() => loadConfiguration(directory), /Isolated configuration rejected/);
    writeFileSync(file, "MONGODB_URI=mongodb://synthetic.invalid/\nMONGODB_DB=evliter_dev\nNODE_ENV=production");
    assert.throws(() => loadConfiguration(directory), /Isolated configuration rejected/);
    writeFileSync(file, "MONGODB_URI=mongodb://synthetic.invalid/\nMONGODB_DB=evliter_dev\nNODE_ENV=development");
    const config = loadConfiguration(directory);
    const env = childEnvironments(config, { MONGODB_URI: "synthetic-secret", JWT_SECRET: "synthetic-secret", OPENAI_API_KEY: "synthetic-secret", VITE_API_BASE_URL: "http://wrong.invalid", VITE_UNEXPECTED_SECRET: "synthetic-secret" });
    assert.equal(env.frontend.VITE_API_BASE_URL, "http://localhost:3001/api");
    for (const key of ["MONGODB_URI", "JWT_SECRET", "OPENAI_API_KEY", "VITE_UNEXPECTED_SECRET"]) assert.equal(env.frontend[key], undefined);
    assert.equal(env.backend.EVLITE_DEV_PORT, "3001");
    assert.equal(env.backend.EVLITE_DEV_ENV_FILE, file);
    assert.equal(frontendPort, 5175); assert.equal(backendPort, 3001);
  } finally {
    assert.ok(directory.startsWith(tmpdir() + sep));
    rmSync(directory, { recursive: true });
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
  const child = spawn(process.execPath, ["-e", code], { stdio: ["ignore", "pipe", "ignore"], windowsHide: true, shell: false });
  await new Promise((resolve, reject) => { child.once("spawn", resolve); child.once("error", reject); });
  const nestedPid = Number(await new Promise(resolve => child.stdout.once("data", chunk => resolve(chunk.toString().trim()))));
  assert.ok(Number.isInteger(nestedPid) && nestedPid > 0);
  const exited = new Promise(resolve => child.once("exit", (code, signal) => resolve({ code, signal })));
  try {
    stopOwnedChild(child);
    const result = await exited;
    assert.ok(result.code !== null || result.signal);
    assert.throws(() => process.kill(nestedPid, 0), { code: "ESRCH" });
  } finally {
    child.kill();
    try { process.kill(nestedPid); } catch { /* The owned descendant already exited. */ }
  }
});
