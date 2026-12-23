import { test } from "node:test";
import assert from "node:assert/strict";
import { allowedOrigins, isServerlessRuntime, productionConfigurationError } from "./runtime.js";

const valid = { NODE_ENV: "production", MONGODB_URI: "mongodb://example.invalid/", MONGODB_DB: "synthetic_configuration", JWT_SECRET: "synthetic-configuration-only-".repeat(3), CORS_ORIGINS: "https://frontend.example.invalid" };
test("production requires explicit secrets, database, TLS and exact HTTPS frontend origins", () => {
  assert.equal(productionConfigurationError(valid), null);
  for (const invalid of [{...valid, MONGODB_DB: ""}, {...valid, JWT_SECRET: "dev-secret"}, {...valid, CORS_ORIGINS: "*"}, {...valid, CORS_ORIGINS: "http://localhost:5175"}, {...valid, CORS_ORIGINS: "https://frontend.example.invalid/path"}, {...valid, NODE_TLS_REJECT_UNAUTHORIZED: "0"}, {...valid, MONGODB_URI: "mongodb://example.invalid/?tlsInsecure=true"}, {...valid, DOTENV_CONFIG_OVERRIDE: "true"}]) assert.ok(productionConfigurationError(invalid));
  assert.equal(productionConfigurationError({NODE_ENV:"development"}), null);
  assert.deepEqual(allowedOrigins(valid), ["https://frontend.example.invalid"]);
  assert.equal(allowedOrigins(valid).includes("https://frontend.example.invalid.attacker.invalid"), false);
  assert.equal(isServerlessRuntime({VERCEL:"1"}), true);
  assert.equal(isServerlessRuntime({NODE_ENV:"development"}), false);
});
