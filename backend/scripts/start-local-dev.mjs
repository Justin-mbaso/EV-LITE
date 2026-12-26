import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import dotenv from "dotenv";

const backendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const localEnvPath = resolve(backendDirectory, process.env.EVLITE_DEV_ENV_FILE || process.env.DOTENV_CONFIG_PATH || ".env");

export function validateLocalConfig(values) {
  const uri = typeof values.MONGODB_URI === "string" ? values.MONGODB_URI.trim() : "";
  const validScheme = uri.startsWith("mongodb://") || uri.startsWith("mongodb+srv://");
  if (!uri || !validScheme || Array.from(uri).some((character) => character.charCodeAt(0) <= 0x20)) {
    throw new Error("MONGODB_URI is missing or invalid in the local .env. Backend was not started.");
  }
  if (!/^[A-Za-z0-9_-]{1,63}$/.test(values.MONGODB_DB || "")) {
    throw new Error("MONGODB_DB must name an explicit database in the selected local environment file. Backend was not started.");
  }

  return {
    ...values,
    MONGODB_URI: uri,
    MONGODB_DB: values.MONGODB_DB,
    NODE_ENV: "development",
  };
}

export function loadLocalConfig(path, fileExists = existsSync, readFile = readFileSync) {
  if (!fileExists(path)) {
    throw new Error("The local .env file is missing. Backend was not started.");
  }

  let contents;
  try {
    contents = readFile(path);
  } catch {
    throw new Error("The local .env file could not be read. Backend was not started.");
  }

  return validateLocalConfig(dotenv.parse(contents));
}

export function createChildEnvironment(config, path, inheritedEnvironment) {
  const providerPath = inheritedEnvironment.EVLITE_OPENAI_ENV_FILE;
  if (providerPath && existsSync(providerPath)) {
    const provider = dotenv.parse(readFileSync(providerPath));
    for (const key of ["OPENAI_API_KEY", "OPENAI_MODEL", "OPENAI_ADVISOR_MODEL"]) {
      if (!config[key] && provider[key]) config = { ...config, [key]: provider[key] };
    }
  }
  const environment = {
    ...inheritedEnvironment,
    ...config,
    MONGODB_URI: config.MONGODB_URI,
    MONGODB_DB: config.MONGODB_DB,
    NODE_ENV: "development",
    DOTENV_CONFIG_PATH: path,
  };

  // dotenv coerces non-empty strings to true; remove inherited override to keep .env precedence explicit.
  delete environment.DOTENV_CONFIG_OVERRIDE;
  delete environment.VERCEL;
  delete environment.EVLITE_RUNTIME;
  if (inheritedEnvironment.EVLITE_DEV_PORT) {
    environment.PORT = inheritedEnvironment.EVLITE_DEV_PORT;
    environment.CORS_ORIGINS = "http://localhost:5175,http://127.0.0.1:5175";
  }
  return environment;
}

function getNpmCliPath(environment) {
  const npmCliPath = environment.npm_execpath;
  if (typeof npmCliPath !== "string" || npmCliPath.length === 0 || !existsSync(npmCliPath)) {
    throw new Error("Could not locate npm's JavaScript CLI. Start the backend with npm run dev.");
  }
  return npmCliPath;
}

function spawnShellFree(executable, args, options) {
  return spawn(executable, args, {
    ...options,
    shell: false,
    windowsHide: true,
  });
}

function buildNpmArguments(npmCliPath, forwardedArguments = []) {
  const npmArguments = [npmCliPath, "run", "dev:watch"];
  if (forwardedArguments.length > 0) {
    npmArguments.push("--", ...forwardedArguments);
  }
  return npmArguments;
}

function runSelfTest() {
  const syntheticConfig = validateLocalConfig(
    dotenv.parse(
      Buffer.from(
        [
          "MONGODB_URI= mongodb+srv://synthetic.invalid/evliter ",
          "MONGODB_DB=evliter",
          "NODE_ENV=production",
        ].join(String.fromCharCode(10))
      )
    )
  );
  const childEnvironment = createChildEnvironment(
    syntheticConfig,
    "/synthetic/project/.env",
    {
      MONGODB_URI: "mongodb://inherited.invalid/other",
      MONGODB_DB: "evliter_dev",
      NODE_ENV: "production",
      DOTENV_CONFIG_PATH: "/synthetic/other.env",
      DOTENV_CONFIG_OVERRIDE: "true",
    }
  );

  if (childEnvironment.MONGODB_URI !== syntheticConfig.MONGODB_URI) {
    throw new Error("Self-test failed: local .env URI did not override inherited configuration.");
  }
  if (childEnvironment.MONGODB_DB !== syntheticConfig.MONGODB_DB) {
    throw new Error("Self-test failed: local database selection was not enforced.");
  }
  if (childEnvironment.NODE_ENV !== "development") {
    throw new Error("Self-test failed: development mode was not enforced.");
  }
  if (childEnvironment.DOTENV_CONFIG_PATH !== "/synthetic/project/.env") {
    throw new Error("Self-test failed: dotenv was not pointed at the local .env.");
  }
  if (Object.hasOwn(childEnvironment, "DOTENV_CONFIG_OVERRIDE")) {
    throw new Error("Self-test failed: inherited dotenv override was not removed.");
  }
  const forwardedNpmArguments = buildNpmArguments("/synthetic/npm-cli.js", ["--inspect"]);
  if (
    forwardedNpmArguments.length !== 5 ||
    forwardedNpmArguments[0] !== "/synthetic/npm-cli.js" ||
    forwardedNpmArguments[3] !== "--" ||
    forwardedNpmArguments[4] !== "--inspect"
  ) {
    throw new Error("Self-test failed: npm arguments were not forwarded safely.");
  }

  let missingConfigRejected = false;
  try {
    loadLocalConfig(
      "/synthetic/missing.env",
      () => false,
      () => {
        throw new Error("Synthetic read should not run.");
      }
    );
  } catch (error) {
    missingConfigRejected =
      error instanceof Error && error.message.startsWith("The local .env file is missing.");
  }
  if (!missingConfigRejected) {
    throw new Error("Self-test failed: missing local configuration did not fail closed.");
  }

  for (const invalidValues of [
    { MONGODB_URI: "", MONGODB_DB: "evliter" },
    { MONGODB_URI: "https://synthetic.invalid", MONGODB_DB: "evliter" },
    { MONGODB_URI: "mongodb://synthetic.invalid", MONGODB_DB: "" },
  ]) {
    let rejected = false;
    try {
      validateLocalConfig(invalidValues);
    } catch {
      rejected = true;
    }
    if (!rejected) {
      throw new Error("Self-test failed: invalid local configuration was accepted.");
    }
  }

  console.log("PASS: local dotenv parsing and URI whitespace normalization.");
  console.log("PASS: inherited database, URI, NODE_ENV, and dotenv override cannot supersede local configuration.");
  console.log("PASS: explicit file-selected database and development mode are enforced.");
  console.log("PASS: missing or invalid local configuration fails closed.");
}

function runProcessSelfTest() {
  let npmCliPath;
  try {
    npmCliPath = getNpmCliPath(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Could not locate npm's JavaScript CLI.");
    process.exitCode = 1;
    return;
  }

  const npmChild = spawnShellFree(process.execPath, [npmCliPath, "--version"], {
    cwd: backendDirectory,
    env: process.env,
    stdio: "ignore",
  });

  npmChild.on("error", () => {
    console.error("FAIL: npm CLI could not start through Node.");
    process.exitCode = 1;
  });

  npmChild.on("exit", (npmCode) => {
    if (npmCode !== 0) {
      console.error("FAIL: shell-free npm CLI check returned a nonzero exit code.");
      process.exitCode = 1;
      return;
    }

    const probeChild = spawnShellFree(process.execPath, ["-e", "process.exit(23)"], {
      cwd: backendDirectory,
      env: process.env,
      stdio: "ignore",
    });

    probeChild.on("error", () => {
      console.error("FAIL: synthetic child process could not start.");
      process.exitCode = 1;
    });

    probeChild.on("exit", (code, signal) => {
      const exitCode = code ?? (signal ? 1 : 0);
      if (exitCode !== 23) {
        console.error("FAIL: synthetic child exit code was not observed as expected.");
        process.exitCode = 1;
        return;
      }

      console.log("PASS: npm CLI starts through Node with shell disabled.");
      console.log("PASS: synthetic child exit code 23 was propagated.");
      process.exitCode = exitCode;
    });
  });
}

function main(arguments_ = process.argv.slice(2)) {
if (arguments_.length === 1 && arguments_[0] === "--self-test") {
  runSelfTest();
  process.exit(0);
}

if (arguments_.length === 1 && arguments_[0] === "--process-self-test") {
  runProcessSelfTest();
} else if (arguments_.length === 1 && arguments_[0] === "--check") {
  try {
    const config = loadLocalConfig(localEnvPath);
    console.log(`Local development configuration is valid. Selected database: ${config.MONGODB_DB}. Backend was not started.`);
    process.exit(0);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Local development configuration is invalid.");
    process.exit(1);
  }
} else {
  let config;
  try {
    config = loadLocalConfig(localEnvPath);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Local development configuration is invalid.");
    process.exit(1);
  }

  let npmCliPath;
  try {
    npmCliPath = getNpmCliPath(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Could not locate npm's JavaScript CLI.");
    process.exit(1);
  }

  const childEnvironment = createChildEnvironment(config, localEnvPath, process.env);
  const npmArguments = buildNpmArguments(npmCliPath, arguments_);

  const child = spawnShellFree(process.execPath, npmArguments, {
    cwd: backendDirectory,
    env: childEnvironment,
    stdio: "inherit",
  });

  child.on("error", () => {
    console.error("Could not start npm. Backend was not started.");
    process.exitCode = 1;
  });

  child.on("exit", (code, signal) => {
    process.exitCode = code ?? (signal ? 1 : 0);
  });
}
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();
