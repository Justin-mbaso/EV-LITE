import test from "node:test";
import assert from "node:assert/strict";
import { createOpenAIClient } from "./openaiClient.js";

test("serverless OpenAI initialization is bounded without making a provider request", () => {
  const previous = { VERCEL: process.env.VERCEL, OPENAI_API_KEY: process.env.OPENAI_API_KEY };
  try {
    process.env.VERCEL = "1"; process.env.OPENAI_API_KEY = "synthetic-test-only-not-a-provider-credential";
    const client = createOpenAIClient(); assert.equal(client.timeout, 20000); assert.equal(client.maxRetries, 0);
    delete process.env.OPENAI_API_KEY; assert.throws(() => createOpenAIClient(), /OPENAI_API_KEY not set/);
  } finally { for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } }
});
