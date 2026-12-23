import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const frontendPort = 5175;
export const backendPort = 3001;
const requireBackend = createRequire(resolve(root, "backend/package.json"));
const dotenv = requireBackend("dotenv");
const publicSettings = ["VITE_MAP_PROVIDER", "VITE_MAPBOX_ACCESS_TOKEN", "VITE_MAPBOX_TRAFFIC_AWARE", "VITE_GOOGLE_MAPS_API_KEY"];

export function loadConfiguration(directory = root) {
  const localPath = resolve(directory, ".local/development.json");
  const local = existsSync(localPath) ? JSON.parse(readFileSync(localPath, "utf8")) : {};
  const backendEnvFile = resolve(directory, local.backendEnvFile || "backend/.env.development.local");
  const openAIEnvFile = resolve(directory, local.openAIEnvFile || "backend/.env");
  const frontendEnvFile = resolve(directory, local.frontendEnvFile || "frontend/.env.local");
  if (!existsSync(backendEnvFile)) throw new Error("Isolated development file missing. See docs/LOCAL_DEVELOPMENT.md. No services started.");
  const config = dotenv.parse(readFileSync(backendEnvFile));
  if (config.MONGODB_DB !== "evliter_dev" || config.NODE_ENV !== "development" || !/^mongodb(?:\+srv)?:\/\/\S+$/i.test(config.MONGODB_URI?.trim() || "")) {
    throw new Error("Isolated configuration rejected: evliter_dev, development mode and a MongoDB URI are required. No services started.");
  }
  return { backendEnvFile, openAIEnvFile, frontendEnvFile };
}

export function childEnvironments(config, inherited = process.env) {
  const backend = { ...inherited, EVLITE_DEV_ENV_FILE: config.backendEnvFile, EVLITE_OPENAI_ENV_FILE: config.openAIEnvFile, EVLITE_DEV_PORT: String(backendPort) };
  // The isolated backend launcher enforces file-only MongoDB settings. Vite receives no server secrets.
  const frontend = { ...inherited };
  for (const key of Object.keys(frontend)) {
    if (/^(MONGODB_|JWT_|OPENAI_|DOTENV_|EVLITE_.*(?:ENV|DNS)|VITE_)/i.test(key)) delete frontend[key];
  }
  const values = existsSync(config.frontendEnvFile) ? dotenv.parse(readFileSync(config.frontendEnvFile)) : {};
  for (const key of publicSettings) if (values[key]) frontend[key] = values[key];
  frontend.NODE_ENV = "development";
  frontend.VITE_API_BASE_URL = `http://localhost:${backendPort}/api`;
  return { backend, frontend };
}

export async function assertPortAvailable(port) {
  await new Promise((resolveCheck, reject) => {
    const server = net.createServer();
    server.once("error", () => reject(new Error(`Port ${port} is occupied. Stop the identified EV-LITE instance or inspect the owner; no process was terminated.`)));
    // Wildcard bind detects conflicting localhost/IPv4/IPv6 listeners rather than picking another port.
    server.listen(port, () => server.close(resolveCheck));
  });
}

export function stopOwnedChild(child) {
  if (!child?.pid || child.exitCode !== null) return;
  if (process.platform === "win32") {
    const utility = resolve(process.env.SystemRoot || "C:\\Windows", "System32/taskkill.exe");
    const result = spawnSync(utility, ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", shell: false, windowsHide: true, timeout: 30000 });
    if (result.status !== 0) {
      console.error(`[development.stop] Complete shutdown of owned PID ${child.pid} could not be confirmed; inspect its descendants before restarting.`);
      child.kill("SIGTERM");
    }
  } else child.kill("SIGTERM");
}

export async function main(args = process.argv.slice(2)) {
  if (args.some(arg => arg !== "--check")) throw new Error("Use npm run dev or npm run dev:check; ports are fixed.");
  const config = loadConfiguration();
  const environments = childEnvironments(config);
  const npmCli = process.env.npm_execpath;
  if (!npmCli || !existsSync(npmCli)) throw new Error("Start from the consolidated root using npm.cmd run dev.");
  const check = spawnSync(process.execPath, [npmCli, "run", "dev:isolated", "--", "--check"], { cwd: resolve(root, "backend"), env: environments.backend, stdio: "inherit", shell: false, windowsHide: true });
  if (check.status !== 0) throw new Error("Isolated configuration check failed. No services started.");
  if (args.includes("--check")) {
    console.log("Configuration OK: consolidated repository; evliter_dev; frontend 5175 -> backend 3001. No connection attempted.");
    return;
  }
  await assertPortAvailable(frontendPort);
  await assertPortAvailable(backendPort);
  const children = [];
  let stopping = false;
  let timer;
  let progress;
  function stop(code) {
    if (stopping) return;
    stopping = true;
    clearTimeout(timer);
    clearInterval(progress);
    for (const child of children.reverse()) {
      stopOwnedChild(child);
      child.stdout?.destroy();
      child.stderr?.destroy();
      child.unref();
    }
    process.exitCode = code;
  }
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => stop(0));
  function launch(directory, arguments_, env, pipe = false) {
    const child = spawn(process.execPath, [npmCli, ...arguments_], { cwd: resolve(root, directory), env, stdio: pipe ? ["inherit", "pipe", "pipe"] : "inherit", shell: false, windowsHide: true });
    children.push(child);
    child.once("error", () => { console.error(`Could not start ${directory}.`); stop(1); });
    child.once("exit", code => { if (!stopping) stop(code || 1); });
    return child;
  }
  console.log("Starting the consolidated isolated backend. Frontend waits for actual database readiness.");
  const backend = launch("backend", ["run", "dev:isolated"], environments.backend, true);
  let buffer = "";
  let frontendStarted = false;
  backend.stderr.pipe(process.stderr);
  backend.stdout.on("data", chunk => {
    process.stdout.write(chunk);
    buffer += chunk.toString();
    let newline;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).replace(/\x1b\[[0-9;]*m/g, "").trim();
      buffer = buffer.slice(newline + 1);
      if (!line.startsWith("[development.ready] ")) continue;
      let ready;
      try { ready = JSON.parse(line.slice("[development.ready] ".length)); } catch { stop(1); return; }
      if (ready.database !== "evliter_dev" || ready.readyState !== 1 || ready.port !== backendPort) {
        console.error("Actual backend identity rejected. Frontend not started."); stop(1); return;
      }
      if (!frontendStarted && !stopping) {
        frontendStarted = true;
        clearTimeout(timer);
        clearInterval(progress);
        launch("frontend", ["run", "dev", "--", "--host", "127.0.0.1", "--port", String(frontendPort), "--strictPort", "--configLoader", "native"], environments.frontend);
        console.log(`Canonical application: http://localhost:${frontendPort}; API: http://localhost:${backendPort}/api; database: evliter_dev.`);
      }
    }
    if (buffer.length > 65536) buffer = buffer.slice(-65536);
  });
  const startedAt = Date.now();
  progress = setInterval(() => console.log(`Waiting for actual backend readiness (${Math.round((Date.now() - startedAt) / 1000)}s); frontend remains stopped.`), 30000);
  // Cold dependency loading on this Windows host took over four minutes in isolation.
  // This budget includes module loading; the existing MongoDB connection deadlines are unchanged.
  timer = setTimeout(() => { console.error("Backend did not establish evliter_dev readiness within 10 minutes. Development startup stopped."); stop(1); }, 600000);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => {
    const message = error instanceof Error ? error.message : "";
    const safe = /^(Port \d+ is occupied\.|Isolated (development file missing\.|configuration rejected:|configuration check failed\.)|Start from the consolidated root|Use npm run dev)/.test(message);
    console.error(safe ? message : "Development startup failed. Check the safe diagnostic above and docs/LOCAL_DEVELOPMENT.md.");
    process.exitCode = 1;
  });
}
