import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { persistBlobVehicleImage, vehicleImageBlobClient } from "./blobStorage.js";
import { VehicleImageBlobAsset } from "../../models/VehicleImageBlobAsset.js";
import { VehicleImageStorageBudget } from "../../models/VehicleImageAsset.js";
import { vehicleImageStorageMode } from "./storage.js";

const image = { bytes: Buffer.from("synthetic optimized fixture"), width: 1200, height: 800, contentHash: "a".repeat(64), contentType: "image/webp" };
const url = "https://synthetic.public.blob.vercel-storage.com/vehicle-images/" + image.contentHash + ".webp";
async function fixture(context: TestContext, scenario: "success" | "full" | "ambiguous", check: (state: { puts: number; creates: number; releases: number }) => Promise<void>) {
  const previous = process.env.BLOB_STORE_ID, connection = VehicleImageBlobAsset.db, descriptor = Object.getOwnPropertyDescriptor(connection, "readyState");
  process.env.BLOB_STORE_ID = "store_synthetic"; Object.defineProperty(connection, "readyState", { configurable: true, get: () => 1 });
  const state = { puts: 0, creates: 0, releases: 0 }; let saved = false;
  context.mock.method(VehicleImageBlobAsset, "findById", async () => saved ? { url } : null);
  context.mock.method(VehicleImageBlobAsset, "aggregate", async () => []);
  context.mock.method(VehicleImageStorageBudget, "updateOne", async (_filter: unknown, update: unknown) => { if (((update as { $inc?: { reservedBytes: number } }).$inc?.reservedBytes ?? 0) < 0) state.releases++; return {}; });
  context.mock.method(VehicleImageStorageBudget, "findOneAndUpdate", async () => scenario === "full" ? null : { reservedBytes: image.bytes.length });
  context.mock.method(vehicleImageBlobClient, "put", async () => { state.puts++; return { url }; });
  context.mock.method(VehicleImageBlobAsset, "create", async () => { state.creates++; if (scenario === "ambiguous") throw new Error("Synthetic ambiguous metadata write"); saved = true; return {}; });
  try { await check(state); }
  finally { if (descriptor) Object.defineProperty(connection, "readyState", descriptor); else Reflect.deleteProperty(connection, "readyState"); if (previous === undefined) delete process.env.BLOB_STORE_ID; else process.env.BLOB_STORE_ID = previous; }
}
test("mocked Blob storage deduplicates and stores metadata without Mongo image bytes", async context => fixture(context, "success", async state => {
  assert.equal(await persistBlobVehicleImage(image, 1024), url); assert.equal(await persistBlobVehicleImage(image, 1024), url);
  assert.deepEqual(state, { puts: 1, creates: 1, releases: 0 });
}));
test("mocked Blob byte cap blocks the upload", async context => fixture(context, "full", async state => {
  await assert.rejects(persistBlobVehicleImage(image, 1024), /budget-exhausted/); assert.equal(state.puts, 0);
}));
test("ambiguous Blob metadata writes retain conservative reservations", async context => fixture(context, "ambiguous", async state => {
  await assert.rejects(persistBlobVehicleImage(image, 1024), /Synthetic ambiguous/); assert.equal(state.puts, 1); assert.equal(state.releases, 0);
}));
test("Blob mode is explicit and does not enable temporary serverless disk", () => {
  const mode = process.env.VEHICLE_IMAGE_STORAGE, runtime = process.env.VERCEL;
  try { process.env.VERCEL = "1"; process.env.VEHICLE_IMAGE_STORAGE = "blob"; assert.equal(vehicleImageStorageMode(), "blob"); process.env.VEHICLE_IMAGE_STORAGE = "filesystem"; assert.equal(vehicleImageStorageMode(), "mongo"); }
  finally { if (mode === undefined) delete process.env.VEHICLE_IMAGE_STORAGE; else process.env.VEHICLE_IMAGE_STORAGE = mode; if (runtime === undefined) delete process.env.VERCEL; else process.env.VERCEL = runtime; }
});
