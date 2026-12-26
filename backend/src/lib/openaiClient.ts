import { OpenAI } from "openai";
import { isServerlessRuntime } from "./runtime.js";

export function createOpenAIClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY not set");
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY, ...(isServerlessRuntime() ? { timeout: 20000, maxRetries: 0, logLevel: "off" as const } : {}) });
}
