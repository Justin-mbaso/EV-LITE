import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { VehicleImageAsset, VehicleImageStorageBudget } from "../../models/VehicleImageAsset.js";
import { connectToDatabase } from "../../lib/db.js";
import { isProductionRuntime, isServerlessRuntime } from "../../lib/runtime.js";
import { persistBlobVehicleImage } from "./blobStorage.js";

export const VEHICLE_IMAGE_DIRECTORY = fileURLToPath(new URL("../../../.local/vehicle-images/", import.meta.url));
export const MAX_STORED_IMAGE_BYTES = 3 * 1024 * 1024;
export function configuredImageStorageBudget(): number | null {
  const value = Number(process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES);
  return Number.isSafeInteger(value) && value >= MAX_STORED_IMAGE_BYTES ? value : null;
}
export function vehicleImageStorageMode(): "mongo" | "filesystem" | "blob" {
  if (process.env.VEHICLE_IMAGE_STORAGE === "blob") return "blob";
  if (isProductionRuntime() || isServerlessRuntime()) return "mongo";
  return process.env.VEHICLE_IMAGE_STORAGE === "mongo" ? "mongo" : "filesystem";
}
export async function optimiseVehicleImage(input: Buffer) {
  if (input.length > 8 * 1024 * 1024) throw new Error("image-too-large");
  const { default: sharp } = await import("sharp");
  const metadata = await sharp(input, { limitInputPixels: 32_000_000 }).metadata();
  if (!["jpeg", "png", "webp"].includes(metadata.format ?? "") || !metadata.width || !metadata.height || (metadata.pages ?? 1) > 1 || metadata.width < 640 || metadata.height < 360 || metadata.width / metadata.height < 1.05 || metadata.width / metadata.height > 2.8) throw new Error("invalid-image-content");
  // Fit inside preserves the whole photograph: no crop, invented background or
  // vehicle alteration. Sharp removes EXIF/GPS metadata by default.
  const { data, info } = await sharp(input, { limitInputPixels: 32_000_000 }).rotate().resize({ width: 1600, height: 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: 84, effort: 4 }).toBuffer({ resolveWithObject: true });
  if (data.length > MAX_STORED_IMAGE_BYTES) throw new Error("image-too-large");
  if (info.width / info.height < 1.05 || info.width / info.height > 2.8) throw new Error("invalid-image-content");
  return { bytes: data, width: info.width, height: info.height, contentType: "image/webp", contentHash: createHash("sha256").update(data).digest("hex"), changes: "Resized within 1600×1200 without cropping; WebP quality 84; EXIF/GPS metadata removed; no vehicle content altered" };
}

export async function persistVehicleImage(input: Buffer) {
  const approvedMaximum = configuredImageStorageBudget();
  const mode = vehicleImageStorageMode();
  if (mode !== "filesystem" && approvedMaximum === null) throw new Error("image-storage-budget-unconfirmed");
  const image = await optimiseVehicleImage(input), filename = image.contentHash + ".webp";
  let url = "/vehicle-images/" + filename;
  if (mode === "filesystem") {
    await mkdir(VEHICLE_IMAGE_DIRECTORY, { recursive: true });
    try { await writeFile(join(VEHICLE_IMAGE_DIRECTORY, filename), image.bytes, { flag: "wx" }); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error; }
  } else if (mode === "blob") {
    url = await persistBlobVehicleImage(image, approvedMaximum!);
  } else {
    if (VehicleImageAsset.db.readyState !== 1) await connectToDatabase();
    if (!await VehicleImageAsset.exists({ _id: image.contentHash })) {
      const maximum = approvedMaximum!;
      const existing = await VehicleImageAsset.aggregate<{ total: number }>([{ $group: { _id: null, total: { $sum: "$byteLength" } } }]);
      await VehicleImageStorageBudget.updateOne({ _id: "licensed-images" }, { $setOnInsert: { reservedBytes: existing[0]?.total ?? 0 } }, { upsert: true });
      const reservation = await VehicleImageStorageBudget.findOneAndUpdate({ _id: "licensed-images", reservedBytes: { $lte: maximum - image.bytes.length } }, { $inc: { reservedBytes: image.bytes.length } }, { new: true });
      if (!reservation) throw new Error("image-storage-budget-exhausted");
      try { await VehicleImageAsset.create({ _id: image.contentHash, bytes: image.bytes, byteLength: image.bytes.length, contentType: image.contentType, width: image.width, height: image.height }); }
      catch (error) {
        if ((error as { code?: number }).code === 11000) await VehicleImageStorageBudget.updateOne({ _id: "licensed-images" }, { $inc: { reservedBytes: -image.bytes.length } });
        else throw error; // An ambiguous write keeps its reservation: never release uncertain storage.
      }
    }
  }
  return { url, contentHash: image.contentHash, width: image.width, height: image.height, storage: mode, changes: image.changes };
}

export async function readVehicleImageAsset(filename: string) {
  if (!/^[a-f0-9]{64}\.webp$/.test(filename)) return null;
  if (VehicleImageAsset.db.readyState !== 1) await connectToDatabase();
  return VehicleImageAsset.findById(filename.slice(0, -5)).select("+bytes");
}
