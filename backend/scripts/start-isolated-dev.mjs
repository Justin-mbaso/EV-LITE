import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import dns from "node:dns";
import dotenv from "dotenv";
import OpenAI from "openai";

const backendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Optional explicit external files allow local verification without duplicating secrets.
// Their values still pass the same fail-closed database validation below.
const developmentEnvPath = resolve(backendDirectory, process.env.EVLITE_DEV_ENV_FILE || ".env.development.local");
const standardEnvPath = resolve(backendDirectory, process.env.EVLITE_OPENAI_ENV_FILE || ".env");
const developmentDatabase = "evliter_dev";
const openAIEnvironmentNames = ["OPENAI_API_KEY", "OPENAI_MODEL"];

function validateDevelopmentConfig(values) {
  const uri = typeof values.MONGODB_URI === "string" ? values.MONGODB_URI.trim() : "";
  if (!uri) {
    throw new Error(
      "MONGODB_URI is missing from .env.development.local. The backend was not started."
    );
  }
  if (!/^mongodb(?:\+srv)?:\/\/\S+$/i.test(uri)) {
    throw new Error(
      "MONGODB_URI in .env.development.local must use mongodb:// or mongodb+srv://. The backend was not started."
    );
  }
  if (values.MONGODB_DB !== developmentDatabase) {
    throw new Error(
      "MONGODB_DB in .env.development.local must be evliter_dev. The backend was not started."
    );
  }
  if (values.NODE_ENV !== "development") {
    throw new Error(
      "NODE_ENV in .env.development.local must be development. The backend was not started."
    );
  }

  const reviewPort = process.env.EVLITE_DEV_PORT;
  if (reviewPort && (!/^\d+$/.test(reviewPort) || Number(reviewPort) < 1024 || Number(reviewPort) > 65535)) {
    throw new Error("EVLITE_DEV_PORT must be an unprivileged TCP port. Backend not started.");
  }

  return {
    ...values,
    MONGODB_URI: uri,
    MONGODB_DB: developmentDatabase,
    NODE_ENV: "development",
    ...(reviewPort ? { PORT: reviewPort } : {}),
  };
}

function loadDevelopmentConfig(path) {
  if (!existsSync(path)) {
    throw new Error(
      ".env.development.local is missing. Create it before starting the isolated backend."
    );
  }

  return validateDevelopmentConfig(dotenv.parse(readFileSync(path)));
}

function selectOpenAIConfiguration(developmentValues, standardValues) {
  const selected = {};
  for (const name of openAIEnvironmentNames) {
    const developmentValue = developmentValues[name];
    const standardValue = standardValues[name];
    const value =
      typeof developmentValue === "string" && developmentValue.trim()
        ? developmentValue
        : typeof standardValue === "string" && standardValue.trim()
        ? standardValue
        : undefined;

    if (value !== undefined) {
      selected[name] = value;
    }
  }

  if (!selected.OPENAI_API_KEY) {
    throw new Error(
      "OPENAI_API_KEY is missing from the local environment files. The isolated backend was not started."
    );
  }

  return selected;
}

function loadOpenAIConfiguration(developmentValues) {
  // Only these explicitly approved provider settings may fall back to the standard .env.
  const standardValues = existsSync(standardEnvPath)
    ? dotenv.parse(readFileSync(standardEnvPath))
    : {};
  return selectOpenAIConfiguration(developmentValues, standardValues);
}

function initializeOpenAIClient(configuration) {
  try {
    return new OpenAI({ apiKey: configuration.OPENAI_API_KEY });
  } catch {
    throw new Error(
      "The OpenAI client could not be initialized from the local environment. The isolated backend was not started."
    );
  }
}

function createChildEnvironment(config, openAIConfiguration, path, inheritedEnvironment) {
  const environment = {
    ...inheritedEnvironment,
    ...config,
    ...openAIConfiguration,
    MONGODB_URI: config.MONGODB_URI,
    MONGODB_DB: developmentDatabase,
    NODE_ENV: "development",
    DOTENV_CONFIG_PATH: path,
  };

  if (!Object.hasOwn(openAIConfiguration, "OPENAI_MODEL")) {
    delete environment.OPENAI_MODEL;
  }

  // dotenv's override setting is boolean-coerced; remove inherited values so its default is false.
  delete environment.DOTENV_CONFIG_OVERRIDE;
  return environment;
}

function runSelfTest() {
  const synthetic = dotenv.parse(
    Buffer.from(
      [
        "MONGODB_URI= mongodb+srv://synthetic-user:synthetic-pass@example.invalid/ ",
        "MONGODB_DB=evliter_dev",
        "NODE_ENV=development",
      ].join("\n")
    )
  );
  const config = validateDevelopmentConfig(synthetic);
  const syntheticStandardValues = {
    MONGODB_URI: "mongodb://original-admin.invalid/evliter",
    MONGODB_DB: "evliter",
    JWT_SECRET: "synthetic-unrelated-setting",
    OPENAI_API_KEY: "synthetic-openai-key-for-local-constructor-test",
    OPENAI_MODEL: "synthetic-model",
  };
  const openAIConfiguration = selectOpenAIConfiguration(config, syntheticStandardValues);
  initializeOpenAIClient(openAIConfiguration);
  const isolatedEnvironment = createChildEnvironment(
    config,
    openAIConfiguration,
    "/synthetic/.env.development.local",
    {
      MONGODB_URI: "mongodb://inherited.invalid/evliter",
      MONGODB_DB: "evliter",
      NODE_ENV: "production",
      OPENAI_API_KEY: "synthetic-inherited-key",
      OPENAI_MODEL: "synthetic-inherited-model",
      DOTENV_CONFIG_PATH: "/synthetic/.env",
      DOTENV_CONFIG_OVERRIDE: "true",
    }
  );

  if (isolatedEnvironment.MONGODB_URI !== config.MONGODB_URI) {
    throw new Error("Self-test failed: isolated URI did not take precedence.");
  }
  if (isolatedEnvironment.MONGODB_DB !== developmentDatabase) {
    throw new Error("Self-test failed: isolated database was not enforced.");
  }
  if (isolatedEnvironment.NODE_ENV !== "development") {
    throw new Error("Self-test failed: development mode was not enforced.");
  }
  if (isolatedEnvironment.DOTENV_CONFIG_PATH !== "/synthetic/.env.development.local") {
    throw new Error("Self-test failed: isolated dotenv file was not selected.");
  }
  if (Object.hasOwn(isolatedEnvironment, "DOTENV_CONFIG_OVERRIDE")) {
    throw new Error("Self-test failed: inherited dotenv override was not removed.");
  }
  if (isolatedEnvironment.OPENAI_API_KEY !== openAIConfiguration.OPENAI_API_KEY) {
    throw new Error("Self-test failed: whitelisted OpenAI configuration was not selected.");
  }
  if (isolatedEnvironment.OPENAI_MODEL !== openAIConfiguration.OPENAI_MODEL) {
    throw new Error("Self-test failed: OpenAI model configuration was not selected.");
  }
  if (isolatedEnvironment.MONGODB_DB === "evliter") {
    throw new Error("Self-test failed: standard database selection entered the isolated environment.");
  }
  if (Object.hasOwn(isolatedEnvironment, "JWT_SECRET")) {
    throw new Error("Self-test failed: unrelated standard environment values were copied.");
  }

  const environmentWithoutConfiguredModel = createChildEnvironment(
    config,
    { OPENAI_API_KEY: "synthetic-openai-key-for-local-constructor-test" },
    "/synthetic/.env.development.local",
    { OPENAI_MODEL: "synthetic-inherited-model" }
  );
  if (Object.hasOwn(environmentWithoutConfiguredModel, "OPENAI_MODEL")) {
    throw new Error("Self-test failed: an inherited model overrode file configuration.");
  }

  let missingKeyRejected = false;
  try {
    selectOpenAIConfiguration({}, {});
  } catch (error) {
    missingKeyRejected =
      error instanceof Error &&
      error.message.startsWith("OPENAI_API_KEY is missing from the local environment files.");
  }
  if (!missingKeyRejected) {
    throw new Error("Self-test failed: missing file-based OpenAI configuration was accepted.");
  }

  try {
    loadDevelopmentConfig(
      resolve(backendDirectory, ".missing-dev-config-" + process.pid + "-" + Date.now())
    );
    throw new Error("Self-test failed: missing configuration was accepted.");
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !error.message.startsWith(".env.development.local is missing.")
    ) {
      throw error;
    }
  }

  for (const invalidValues of [
    { ...synthetic, MONGODB_DB: "evliter" },
    { ...synthetic, NODE_ENV: "production" },
    { ...synthetic, MONGODB_URI: "" },
    { ...synthetic, MONGODB_URI: "https://example.invalid" },
  ]) {
    let rejected = false;
    try {
      validateDevelopmentConfig(invalidValues);
    } catch {
      rejected = true;
    }
    if (!rejected) {
      throw new Error("Self-test failed: invalid isolated configuration was accepted.");
    }
  }

  console.log("PASS: dotenv parsing, required fields, and URI edge-whitespace handling.");
  console.log("PASS: inherited MongoDB settings cannot override isolated settings.");
  console.log("PASS: evliter_dev, development mode, and dotenv path are enforced.");
  console.log("PASS: missing or invalid development configuration fails closed.");
  console.log("PASS: only whitelisted OpenAI settings fall back from the standard .env.");
  console.log("PASS: synthetic OpenAI client initialization requires no network request.");
}

const arguments_ = process.argv.slice(2);
if (arguments_.length === 1 && arguments_[0] === "--self-test") {
  runSelfTest();
  process.exit(0);
}

if (arguments_.length === 1 && arguments_[0] === "--check") {
  try {
    const developmentConfig = loadDevelopmentConfig(developmentEnvPath);
    const openAIConfiguration = loadOpenAIConfiguration(developmentConfig);
    initializeOpenAIClient(openAIConfiguration);
    console.log(
      "Isolated development configuration is valid for evliter_dev; OpenAI client initialized without a network request. Backend not started."
    );
    process.exit(0);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Development configuration is invalid.");
    process.exit(1);
  }
}

if (arguments_.length > 0) {
  console.error("Supported options: --check, --self-test. Backend not started.");
  process.exit(1);
}

let config;
let openAIConfiguration;
try {
  config = loadDevelopmentConfig(developmentEnvPath);
  openAIConfiguration = loadOpenAIConfiguration(config);
  initializeOpenAIClient(openAIConfiguration);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Development configuration is invalid.");
  process.exit(1);
}

const childEnvironment = createChildEnvironment(
  config,
  openAIConfiguration,
  developmentEnvPath,
  process.env
);
delete childEnvironment.EVLITE_ISOLATED_DNS_SERVERS;
// Do not let an intermittent system SRV resolver silently stall an otherwise reachable cluster.
// The URI, database, credentials and certificate validation are unchanged.
if(new URL(config.MONGODB_URI).protocol==="mongodb+srv:"){
  const lookup="_mongodb._tcp."+new URL(config.MONGODB_URI).hostname;
  let timer;
  try {
    const records=await Promise.race([dns.promises.resolveSrv(lookup),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("SRV deadline")),5000)})]);
    if(!records?.length)throw new Error("Empty SRV result");
  }catch{
    const resolver=new dns.promises.Resolver({timeout:2500,tries:1});
    resolver.setServers(["1.1.1.1","8.8.8.8"]);
    try {
      const records=await resolver.resolveSrv(lookup);
      if(!records.length)throw new Error("Empty SRV result");
      childEnvironment.EVLITE_ISOLATED_DNS_SERVERS="1.1.1.1,8.8.8.8";
      const preload=pathToFileURL(resolve(backendDirectory,"scripts/isolated-dns.mjs")).href;
      childEnvironment.NODE_OPTIONS=[childEnvironment.NODE_OPTIONS,`--import=${preload}`].filter(Boolean).join(" ");
      console.log("System SRV lookup failed; using verified fallback DNS inside isolated child processes. TLS validation remains enabled.");
    }catch{
      console.error("MongoDB SRV resolution is unavailable. Isolated startup stopped before connecting.");
      process.exit(1);
    }
  }finally{clearTimeout(timer)}
}
// Launch npm's JavaScript entry point directly. No command shell or argument concatenation.
const npmCliPath = process.env.npm_execpath;
if (!npmCliPath || !existsSync(npmCliPath)) {
  console.error("Could not locate npm's CLI. Start with npm run dev:isolated.");
  process.exit(1);
}
const child = spawn(process.execPath, [npmCliPath, "run", "dev:watch"], {
  cwd: backendDirectory,
  env: childEnvironment,
  stdio: "inherit",
  shell: false,
  windowsHide: true,
});

child.on("error", () => {
  console.error("Could not start npm. The isolated backend was not started.");
  process.exitCode = 1;
});

child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
