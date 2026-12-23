import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connectToDatabase } from "../../lib/db.js";
import { VehicleImageResolution, type ImageResolutionRecord, type LicensedVehicleImage } from "../../models/VehicleImageResolution.js";
import { commonsFile, evaluateCommonsCandidate, type CommonsCandidate } from "./commons.js";
import { discoverLicensedVehicleImages } from "./licensedDiscovery.js";
import { canonicalImageIdentity, compact, imageIdentityKey, type ImageIdentity } from "./identity.js";
import { publicVehicleFetch, vehicleImageHosts } from "./publicFetch.js";
import { VehicleSpecification } from "../../models/VehicleSpecification.js";
import { normalizeVehicleMake, normalizeVehicleModel } from "../vehicleCatalog/identityOptions.js";
import { VehicleImageProviderState } from "../../models/VehicleImageProviderState.js";
import staticAssets from "../../data/vehicleImageAssets.json" with { type: "json" };
import { persistVehicleImage, VEHICLE_IMAGE_DIRECTORY, configuredImageStorageBudget, vehicleImageStorageMode } from "./storage.js";
import { VehicleImageAsset } from "../../models/VehicleImageAsset.js";
import { isServerlessRuntime } from "../../lib/runtime.js";

export { VEHICLE_IMAGE_DIRECTORY } from "./storage.js";
export const IMAGE_POLICY_VERSION = 4;
export type ImageResolution = { status: "ready" | "pending" | "unresolved"; image?: LicensedVehicleImage; reason?: string; retryAfter?: string };
const jobs = new Map<string, Promise<ImageResolution>>();
const ensureConnection = async () => { if (VehicleImageResolution.db.readyState !== 1) await connectToDatabase(); };
let queue: Promise<unknown> = Promise.resolve();
const downloads = new Map<string, ReturnType<typeof persistVehicleImage>>();
const durableImage = (image: LicensedVehicleImage | undefined) => image?.storage === "mongo" || image?.storage === "blob" || image?.storage === "static";
export async function existingVehicleImage(identity: ImageIdentity): Promise<LicensedVehicleImage | null> {
  const asset = staticAssets.find(asset => compact(canonicalImageIdentity(asset).make) === compact(identity.make) && compact(canonicalImageIdentity(asset).model) === compact(identity.model) && asset.year === identity.year && (!identity.trim || !asset.depictedTrim || compact(identity.trim) === compact(asset.depictedTrim)));
  if (!asset) return null;
  return { ...asset, source: "evlite", storage: "static", sourceFile: asset.sourceUrl.split("/wiki/")[1]!, alt: `${asset.year} ${asset.make} ${asset.model} · representative model image`, modelReference: !identity.trim || !asset.depictedTrim, match: "exact-year", verification: "source-metadata-validated", evidence: ["Existing reviewed EV-LITE licensed asset; trim is not inferred"], checkedAt: "2026-12-21T00:00:00.000Z" };
}

function response(record: ImageResolutionRecord | null): ImageResolution {
  if (!record) return { status: "pending", reason: "queued" };
  return { status: record.status, ...(record.status === "ready" && record.image ? { image: record.image } : {}), ...(record.reason ? { reason: record.reason } : {}), ...(record.retryAfter ? { retryAfter: new Date(record.retryAfter).toISOString() } : {}) };
}
async function downloadImage(candidate: CommonsCandidate) {
  const remote = new URL(candidate.url);
  if (remote.protocol !== "https:" || !vehicleImageHosts.has(remote.hostname) || remote.username || remote.password) throw new Error("untrusted-image-host");
  const download = await publicVehicleFetch(remote, { signal: AbortSignal.timeout(20000), redirect: "error", headers: { "User-Agent": "EV-LITE/1.0 licensed-vehicle-image-resolver" } });
  if (!download.ok || !download.body) throw new Error("image-download-failed");
  const maximum = 8 * 1024 * 1024;
  if (Number(download.headers.get("content-length")) > maximum) throw new Error("image-too-large");
  const reader = download.body.getReader(), chunks: Uint8Array[] = [];
  let total = 0;
  while (true) { const item = await reader.read(); if (item.done) break; total += item.value.length; if (total > maximum) { await reader.cancel(); throw new Error("image-too-large"); } chunks.push(item.value); }
  const bytes = Buffer.concat(chunks);
  const extension = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? "jpg" : bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "png" : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" ? "webp" : null;
  if (!extension) throw new Error("invalid-image-content");
  return persistVehicleImage(bytes);
}
async function saveImage(candidate: CommonsCandidate) {
  const key = new URL(candidate.url); key.search = "";
  if (!downloads.has(key.href)) { const job = downloadImage(candidate); downloads.set(key.href, job); void job.catch(() => downloads.delete(key.href)); }
  return downloads.get(key.href)!;
}

async function work(identity: ImageIdentity, reviewedFile?: string): Promise<ImageResolution> {
  const key = imageIdentityKey(identity), now = new Date(), token = randomUUID();
  await ensureConnection();
  let claimed: ImageResolutionRecord | null;
  try {
    claimed = await VehicleImageResolution.findOneAndUpdate({ _id: key, $or: [
      { status: { $exists: false } },
      { status: "unresolved", ...(reviewedFile ? {} : { $or: [{ retryAfter: { $lte: now } }, { policyVersion: { $ne: IMAGE_POLICY_VERSION } }] }) },
      { status: "pending", $or: [{ leaseExpiresAt: { $lte: now } }, { leaseExpiresAt: { $exists: false } }] },
    ] }, { $set: { identity, status: "pending", policyVersion: IMAGE_POLICY_VERSION, leaseToken: token, leaseExpiresAt: new Date(Date.now() + 300000) }, $inc: { attempts: 1 } }, { upsert: true, new: true }).lean();
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return response(await VehicleImageResolution.findById(key).lean());
    throw error;
  }
  if (!claimed) return { status: "pending", reason: "another-worker" };
  try {
    let candidates: CommonsCandidate[] = [], incompleteDiscovery = false;
    if (reviewedFile) candidates = [await commonsFile(reviewedFile)].filter((item): item is CommonsCandidate => Boolean(item));
    else {
      const catalogue = await VehicleSpecification.find({ "identity.makeNormalized": normalizeVehicleMake(identity.make), "identity.modelNormalized": normalizeVehicleModel(identity.make, identity.model), "identity.year": identity.year }).select("images -_id").limit(4).lean();
      const sources = [...new Set(catalogue.flatMap(record => record.images.map(image => image.sourceUrl)))].slice(0, 2);
      for (const source of sources) {
        try {
          const url = new URL(source);
          if (url.hostname !== "commons.wikimedia.org" || !url.pathname.startsWith("/wiki/File:")) continue;
          const candidate = await commonsFile(decodeURIComponent(url.pathname.slice(6)).replace(/_/g, " "));
          if (candidate && evaluateCommonsCandidate(identity, candidate).accepted) candidates.push(candidate);
        } catch { /* Unverifiable catalogue image claims are not automatically trusted. */ }
      }
      if (!candidates.length) { const discovery=await discoverLicensedVehicleImages(identity);candidates=discovery.candidates;incompleteDiscovery=discovery.incomplete; }
    }
    const ranked = candidates.map(candidate => ({ candidate, assessment: evaluateCommonsCandidate(identity, candidate, Boolean(reviewedFile)) })).filter(item => item.assessment.accepted).sort((a, b) => b.assessment.score - a.assessment.score || a.candidate.title.localeCompare(b.candidate.title));
    const selected = ranked[0];
    if (!selected) {
      const reason = incompleteDiscovery ? "search-incomplete" : candidates.length ? "year-or-generation-needs-review" : "no-validated-licensed-candidate";
      await VehicleImageResolution.updateOne({ _id: key, leaseToken: token }, { $set: { status: "unresolved", reason, retryAfter: new Date(Date.now() + (incompleteDiscovery?3600000:7 * 86400000)) }, $unset: { leaseToken: 1, leaseExpiresAt: 1 } });
    } else {
      const stored = await saveImage(selected.candidate);
      const photo = selected.candidate;
      const image: LicensedVehicleImage = { ...stored, alt: `${identity.make} ${identity.model} · ${selected.assessment.modelReference ? "representative model image" : "matching vehicle image"}`, source: photo.provider??"commons", sourceFile: photo.title, sourceUrl: photo.sourceUrl, credit: photo.credit, license: photo.license, licenseUrl: photo.licenseUrl, modelReference: selected.assessment.modelReference ?? true, match: selected.assessment.match!, verification: reviewedFile ? "owner-reviewed-identity" : "source-metadata-validated", evidence: [...(selected.assessment.evidence ?? []),...(photo.provider==="openverse-flickr"?["Original Flickr photo page independently corroborates licence, photographer, photo identity and public vehicle label"]:[])], checkedAt: new Date().toISOString() };
      await VehicleImageResolution.updateOne({ _id: key, leaseToken: token }, { $set: { status: "ready", image }, $unset: { reason: 1, retryAfter: 1, leaseToken: 1, leaseExpiresAt: 1 } });
    }
  } catch (error) {
    const diagnostic = error as { code?: string; cause?: { code?: string } };
    const code = diagnostic.code ?? diagnostic.cause?.code;
    if (code && /^[A-Z0-9_-]{1,64}$/.test(code)) await VehicleImageProviderState.updateOne({ _id: "commons" }, { $set: { lastErrorCode: code } }, { upsert: true });
    const known = new Set(["provider-rate-limited", "provider-unavailable", "providers-unavailable", "provider-response-too-large", "untrusted-image-host", "image-download-failed", "image-too-large", "invalid-image-content", "invalid-source-file", "image-storage-budget-unconfirmed", "image-storage-budget-exhausted"]);
    const reason = error instanceof Error && known.has(error.message) ? error.message : "provider-unavailable";
    await VehicleImageResolution.updateOne({ _id: key, leaseToken: token }, { $set: { status: "unresolved", reason, retryAfter: new Date(Date.now() + 3600000) }, $unset: { leaseToken: 1, leaseExpiresAt: 1 } });
  }
  return response(await VehicleImageResolution.findById(key).lean());
}

export async function resolveVehicleImage(input: ImageIdentity, options: { wait?: boolean; reviewedFile?: string } = {}): Promise<ImageResolution> {
  const identity = canonicalImageIdentity(input), key = imageIdentityKey(identity);
  const local = await existingVehicleImage(identity);
  if (local) return { status: "ready", image: local };
  await ensureConnection();
  const cached = await VehicleImageResolution.findById(key).lean();
  if (cached?.status === "ready") {
    if (isServerlessRuntime() && !durableImage(cached.image)) return { status: "unresolved", reason: "durable-image-migration-required" };
    return response(cached);
  }
  if (identity.trim) {
    const base = await VehicleImageResolution.findById(imageIdentityKey({ ...identity, trim: undefined })).lean();
    if (base?.status === "ready" && base.image?.modelReference && (!isServerlessRuntime() || durableImage(base.image))) return response(base);
  }
  if (cached?.status === "unresolved" && cached.policyVersion === IMAGE_POLICY_VERSION && !options.reviewedFile && Number(cached.retryAfter) > Date.now()) return response(cached);
  if (cached?.status === "pending" && Number(cached.leaseExpiresAt) > Date.now() && !jobs.has(key)) return response(cached);
  if (isServerlessRuntime() && !options.wait) {
    if (cached?.status === "pending" && cached.policyVersion === IMAGE_POLICY_VERSION) return response(cached);
    if (!configuredImageStorageBudget()) return { status: "unresolved", reason: "durable-storage-not-configured" };
    try {
      await VehicleImageResolution.updateOne({ _id: key, $or: [{ status: { $exists: false } }, { status: "unresolved", $or: [{ retryAfter: { $lte: new Date() } }, { policyVersion: { $ne: IMAGE_POLICY_VERSION } }] }, { status: "pending", $or: [{ leaseExpiresAt: { $lte: new Date() } }, { leaseExpiresAt: { $exists: false } }] }] }, { $set: { identity, status: "pending", policyVersion: IMAGE_POLICY_VERSION, reason: "queued" }, $setOnInsert: { attempts: 0 } }, { upsert: true });
    } catch (error) { if ((error as { code?: number }).code !== 11000) throw error; }
    return response(await VehicleImageResolution.findById(key).lean());
  }
  if (!jobs.has(key)) {
    if (jobs.size >= 16 && !options.wait) return { status: "pending", reason: "queue-busy" };
    const job = queue.catch(() => undefined).then(() => work(identity, options.reviewedFile));
    jobs.set(key, job);
    queue = job;
    void job.catch(() => undefined).finally(() => jobs.delete(key));
  }
  return options.wait ? jobs.get(key)! : { status: "pending", reason: "queued" };
}

export async function backfillSavedVehicleImages() {
  const { Vehicle } = await import("../../models/Vehicle.js");
  const vehicles = await Vehicle.find({ confirmationStatus: "user-confirmed" }).select("make vehicleModel year trim -_id").lean();
  for (const vehicle of vehicles) {
    try { await resolveVehicleImage({ make: vehicle.make, model: vehicle.vehicleModel, year: vehicle.year, ...(vehicle.trim ? { trim: vehicle.trim } : {}) }, { wait: true }); }
    catch { /* Individual image failures must never prevent a profile or the API from loading. */ }
  }
}

export async function vehicleImageCredits() {
  await ensureConnection();
  const stored = await VehicleImageResolution.find({ status: "ready" }).select("identity image -_id").lean();
  return [...staticAssets.map(asset => ({ title: `${asset.year} ${asset.make} ${asset.model}`, credit: asset.credit, sourceUrl: asset.sourceUrl, license: asset.license, licenseUrl: asset.licenseUrl, changes: asset.changes })), ...stored.flatMap(record => record.image ? [{ title: `${record.identity.year} ${record.identity.make} ${record.identity.model}`, credit: record.image.credit, sourceUrl: record.image.sourceUrl, license: record.image.license, licenseUrl: record.image.licenseUrl, changes: record.image.changes ?? "Original validated photograph; no recorded image transformation" }] : [])];
}

// A bounded worker/CLI uses the same leases; ordinary serverless API requests
// only persist jobs and never depend on work continuing after their response.
export async function processPendingVehicleImages(limit = 1) {
  await ensureConnection();
  const pending = await VehicleImageResolution.find({ status: "pending", $or: [{ leaseExpiresAt: { $lte: new Date() } }, { leaseExpiresAt: { $exists: false } }] }).sort({ updatedAt: 1 }).limit(Math.max(1, Math.min(limit, 25))).lean();
  const results = [];
  for (const record of pending) results.push({ identity: record.identity, ...await resolveVehicleImage(record.identity, { wait: true }) });
  return results;
}

export async function migrateVehicleImageAssets() {
  await ensureConnection();
  const mode = vehicleImageStorageMode();
  if (mode === "filesystem") throw new Error("Durable image storage is required for migration");
  const records = await VehicleImageResolution.find({ status: "ready", "image.storage": { $nin: ["static", mode] } }).lean();
  let migrated = 0, missing = 0;
  for (const record of records) {
    const old = record.image, filename = old?.url.match(/^\/vehicle-images\/([a-f0-9]{64}\.(?:jpe?g|png|webp))$/)?.[1];
    if (!old || !filename) continue;
    let bytes: Buffer;
    try { bytes = await readFile(join(VEHICLE_IMAGE_DIRECTORY, filename)); } catch { missing++; continue; }
    const stored = await persistVehicleImage(bytes);
    if (stored.storage !== "mongo" && stored.storage !== "blob") throw new Error("Durable image storage is required for migration");
    const update = await VehicleImageResolution.updateOne({ _id: record._id, "image.url": old.url }, { $set: { image: { ...old, ...stored } } });
    migrated += update.modifiedCount;
  }
  return { migrated, missing, assets: await VehicleImageAsset.countDocuments() };
}
