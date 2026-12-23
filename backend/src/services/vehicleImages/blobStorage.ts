import { connectToDatabase } from "../../lib/db.js";
import { VehicleImageBlobAsset } from "../../models/VehicleImageBlobAsset.js";
import { VehicleImageStorageBudget } from "../../models/VehicleImageAsset.js";

type OptimisedImage = { bytes: Buffer; width: number; height: number; contentHash: string; contentType: string };
export const vehicleImageBlobClient = {
  async put(path: string, image: OptimisedImage) {
    const { put } = await import("@vercel/blob");
    return put(path, image.bytes, {
      access: "public", addRandomSuffix: false, allowOverwrite: true,
      contentType: image.contentType, cacheControlMaxAge: 31536000,
      abortSignal: AbortSignal.timeout(15000),
      ...(process.env.BLOB_READ_WRITE_TOKEN ? { token: process.env.BLOB_READ_WRITE_TOKEN } : {}),
    }); // SDK reads backend-only OIDC or the connected store's secret token.
  },
};

function validAssetUrl(value: string, path: string) {
  try { const url = new URL(value); return url.protocol === "https:" && url.hostname.endsWith(".public.blob.vercel-storage.com") && url.pathname === "/" + path && !url.username && !url.password && !url.search && !url.hash; }
  catch { return false; }
}

export async function persistBlobVehicleImage(image: OptimisedImage, maximum: number) {
  const storeId = process.env.BLOB_STORE_ID;
  if (!storeId || !/^store_[A-Za-z0-9]+$/.test(storeId) || !Number.isSafeInteger(maximum) || maximum < image.bytes.length || !/^[a-f0-9]{64}$/.test(image.contentHash)) throw new Error("image-storage-not-configured");
  const path = "vehicle-images/" + image.contentHash + ".webp", id = storeId + ":" + image.contentHash;
  if (VehicleImageBlobAsset.db.readyState !== 1) await connectToDatabase();
  const existing = await VehicleImageBlobAsset.findById(id);
  if (existing && validAssetUrl(existing.url, path)) return existing.url;
  const budgetId = "licensed-images:blob:" + storeId;
  const totals = await VehicleImageBlobAsset.aggregate<{ total: number }>([{ $match: { storeId } }, { $group: { _id: null, total: { $sum: "$byteLength" } } }]);
  await VehicleImageStorageBudget.updateOne({ _id: budgetId }, { $setOnInsert: { reservedBytes: totals[0]?.total ?? 0 } }, { upsert: true });
  const reservation = await VehicleImageStorageBudget.findOneAndUpdate({ _id: budgetId, reservedBytes: { $lte: maximum - image.bytes.length } }, { $inc: { reservedBytes: image.bytes.length } }, { new: true });
  if (!reservation) throw new Error("image-storage-budget-exhausted");
  const asset = await vehicleImageBlobClient.put(path, image);
  if (!validAssetUrl(asset.url, path)) throw new Error("invalid-image-storage-response");
  try {
    await VehicleImageBlobAsset.create({ _id: id, storeId, contentHash: image.contentHash, url: asset.url, byteLength: image.bytes.length, width: image.width, height: image.height });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    const winner = await VehicleImageBlobAsset.findById(id);
    if (!winner || !validAssetUrl(winner.url, path)) throw error;
    await VehicleImageStorageBudget.updateOne({ _id: budgetId }, { $inc: { reservedBytes: -image.bytes.length } });
    return winner.url;
  }
  // Failed/ambiguous uploads and metadata writes retain the reservation. Repeating
  // a content-hash upload writes identical bytes; nothing is destructively cleaned.
  return asset.url;
}
