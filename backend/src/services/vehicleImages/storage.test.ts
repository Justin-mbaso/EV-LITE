import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { optimiseVehicleImage, vehicleImageStorageMode, persistVehicleImage } from "./storage.js";
import { VehicleImageAsset, VehicleImageStorageBudget } from "../../models/VehicleImageAsset.js";
test("image optimization preserves aspect ratio, strips metadata and deduplicates identical bytes",async()=>{
  const fixture=await sharp({create:{width:2400,height:1600,channels:3,background:"#10251d"}}).jpeg().toBuffer();
  const first=await optimiseVehicleImage(fixture),second=await optimiseVehicleImage(fixture);
  assert.equal(first.width,1600);assert.ok(Math.abs(first.height-first.width*2/3)<=1,"aspect ratio is preserved to the nearest whole pixel");assert.equal(first.contentHash,second.contentHash);assert.equal(first.contentType,"image/webp");
  const metadata=await sharp(first.bytes).metadata();assert.equal(metadata.exif,undefined);assert.equal(metadata.format,"webp");
  await assert.rejects(optimiseVehicleImage(Buffer.from("not an image")));
  const original=process.env.VERCEL;try{process.env.VERCEL="1";assert.equal(vehicleImageStorageMode(),"mongo");}finally{if(original===undefined)delete process.env.VERCEL;else process.env.VERCEL=original;}
});

async function mockedStore(context: TestContext, scenario: "success" | "full" | "ambiguous", verify: (state: { creates: number; reservations: number; releases: number }, fixture: Buffer) => Promise<void>) {
  const originalMode = process.env.VEHICLE_IMAGE_STORAGE, originalBudget = process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES;
  const connection = VehicleImageAsset.db, descriptor = Object.getOwnPropertyDescriptor(connection, "readyState");
  const state = { creates: 0, reservations: 0, releases: 0 }; let exists = false;
  // All model operations below are replaced. This is a synthetic byte-budget test,
  // not an approved real quota and not a MongoDB connection or binary upload.
  process.env.VEHICLE_IMAGE_STORAGE = "mongo"; process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES = String(8 * 1024 * 1024);
  Object.defineProperty(connection, "readyState", { configurable: true, get: () => 1 });
  context.mock.method(VehicleImageAsset, "exists", async () => exists ? { _id: "synthetic-asset" } : null);
  context.mock.method(VehicleImageAsset, "aggregate", async () => []);
  context.mock.method(VehicleImageStorageBudget, "updateOne", async (_filter: unknown, update: unknown) => { if ((update as { $inc?: { reservedBytes?: number } }).$inc?.reservedBytes && (update as { $inc: { reservedBytes: number } }).$inc.reservedBytes < 0) state.releases++; return {}; });
  context.mock.method(VehicleImageStorageBudget, "findOneAndUpdate", async () => { state.reservations++; return scenario === "full" ? null : { reservedBytes: 1 }; });
  context.mock.method(VehicleImageAsset, "create", async () => { state.creates++; if (scenario === "ambiguous") throw new Error("Synthetic ambiguous write"); exists = true; return {}; });
  try { await verify(state, await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#10251d" } }).jpeg().toBuffer()); }
  finally {
    if (descriptor) Object.defineProperty(connection, "readyState", descriptor); else Reflect.deleteProperty(connection, "readyState");
    if (originalMode === undefined) delete process.env.VEHICLE_IMAGE_STORAGE; else process.env.VEHICLE_IMAGE_STORAGE = originalMode;
    if (originalBudget === undefined) delete process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES; else process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES = originalBudget;
  }
}

test("mocked durable storage deduplicates content and reserves capacity once", async context => mockedStore(context, "success", async (state, fixture) => {
  const first = await persistVehicleImage(fixture), second = await persistVehicleImage(fixture);
  assert.equal(first.url, second.url); assert.equal(first.storage, "mongo"); assert.match(first.url, /^\/vehicle-images\/[a-f0-9]{64}\.webp$/);
  assert.deepEqual(state, { creates: 1, reservations: 1, releases: 0 });
}));

test("mocked exhausted capacity prevents the asset write", async context => mockedStore(context, "full", async (state, fixture) => {
  await assert.rejects(persistVehicleImage(fixture), /budget-exhausted/); assert.equal(state.creates, 0);
}));

test("mocked ambiguous asset writes retain their capacity reservation", async context => mockedStore(context, "ambiguous", async (state, fixture) => {
  await assert.rejects(persistVehicleImage(fixture), /Synthetic ambiguous write/); assert.equal(state.creates, 1); assert.equal(state.releases, 0);
}));
test("unconfirmed durable-storage capacity blocks writes before any database connection",async()=>{
  const mode=process.env.VEHICLE_IMAGE_STORAGE,budget=process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES;
  try{process.env.VEHICLE_IMAGE_STORAGE="mongo";delete process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES;await assert.rejects(persistVehicleImage(Buffer.from("no database or provider access")),/budget-unconfirmed/);}
  finally{if(mode===undefined)delete process.env.VEHICLE_IMAGE_STORAGE;else process.env.VEHICLE_IMAGE_STORAGE=mode;if(budget===undefined)delete process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES;else process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES=budget;}
});
