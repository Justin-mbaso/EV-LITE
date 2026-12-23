import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import mongoose from "mongoose";
import { once } from "node:events";
import { carRecognitionRouter, safeRecognitionError } from "../routes/ai/carRecognition.js";
import { CarRecognition } from "../models/CarRecognition.js";
import { getUserRecognitions, getRecognitionById, getRecognitionByVIN, searchRecognitions } from "./carRecognitionService.js";

test("saved recognition endpoints require authentication before any database read", async () => {
  const app = express(); app.use(express.json()); app.use("/recognition", carRecognitionRouter);
  const server = app.listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address === "object");
  try {
    for (const path of ["/", "/search?make=Tesla", "/507f1f77bcf86cd799439011", "/vin/SYNTHETIC-VIN"]) {
      const response = await fetch(`http://127.0.0.1:${address.port}/recognition${path}`); assert.equal(response.status, 401);
    }
    for (const path of ["/vin", "/model"]) {
      // Empty bodies cannot call a provider even if this guard regresses.
      const response = await fetch(`http://127.0.0.1:${address.port}/recognition${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }); assert.equal(response.status, 401);
    }
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});

test("recognition errors never return raw provider or connection diagnostics", () => {
  assert.equal(safeRecognitionError(new Error("OPENAI_API_KEY not set")), "Vehicle recognition is not configured on the backend. Manual vehicle entry remains available.");
  assert.equal(safeRecognitionError(new Error("SENSITIVE_SYNTHETIC_PROVIDER_DETAIL")), "Vehicle recognition is temporarily unavailable. Try again or enter the vehicle manually.");
});

test("direct recognition history reads reject missing owner and always include authenticated owner", async context => {
  assert.deepEqual(await getUserRecognitions(""), []);
  assert.equal(await getRecognitionById("507f1f77bcf86cd799439011"), null);
  assert.equal(await getRecognitionByVIN("SYNTHETIC-VIN"), null);
  assert.deepEqual(await searchRecognitions({ make: "Tesla" }), []);
  const previous = { NODE_ENV: process.env.NODE_ENV, MONGODB_URI: process.env.MONGODB_URI, MONGODB_DB: process.env.MONGODB_DB };
  process.env.NODE_ENV = "development"; process.env.MONGODB_URI = "mongodb://example.invalid/"; delete process.env.MONGODB_DB;
  const queries: unknown[] = [];
  context.mock.method(mongoose, "connect", async () => mongoose);
  const one = { sort() { return this; }, async lean() { return null; } };
  const many = { sort() { return this; }, skip() { return this; }, limit() { return this; }, async lean() { return []; } };
  context.mock.method(CarRecognition, "findOne", (query: unknown) => { queries.push(query); return one as unknown as ReturnType<typeof CarRecognition.findOne>; });
  context.mock.method(CarRecognition, "find", (query: unknown) => { queries.push(query); return many as unknown as ReturnType<typeof CarRecognition.find>; });
  const owner = "507f1f77bcf86cd799439012";
  try {
    await getRecognitionById("507f1f77bcf86cd799439011", owner); await getRecognitionByVIN("SYNTHETIC-VIN", owner); await searchRecognitions({ userId: owner, make: "Tesla" });
    assert.equal(queries.length, 3); for (const query of queries) assert.equal((query as { userId: string }).userId, owner);
  } finally { for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } }
});
