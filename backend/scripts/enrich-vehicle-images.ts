import "dotenv/config";
import mongoose from "mongoose";
import { writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { parseArgs } from "node:util";
import { fetchOpenEvRecords } from "../src/services/vehicleCatalog/openEvDataProvider.js";
import { afdcTesla2023Provider } from "../src/services/vehicleCatalog/afdcTesla2023Provider.js";
import { canonicalImageIdentity, imageIdentityKey, compact, imageIdentitySchema, type ImageIdentity } from "../src/services/vehicleImages/identity.js";
import { existingVehicleImage, resolveVehicleImage, IMAGE_POLICY_VERSION, processPendingVehicleImages, migrateVehicleImageAssets } from "../src/services/vehicleImages/resolver.js";
import { configuredImageStorageBudget } from "../src/services/vehicleImages/storage.js";
import { VehicleImageResolution } from "../src/models/VehicleImageResolution.js";
import { Vehicle } from "../src/models/Vehicle.js";
import { publicVehicleFetch } from "../src/services/vehicleImages/publicFetch.js";
import { VehicleImageProviderState } from "../src/models/VehicleImageProviderState.js";

const { values } = parseArgs({ options: { audit: { type: "boolean" }, limit: { type: "string" }, report: { type: "string" }, make: { type: "string" }, model: { type: "string" }, year: { type: "string" }, trim: { type: "string" }, storage: { type: "string" }, "pending-only": { type: "boolean" }, "migrate-assets": { type: "boolean" }, "review-source": { type: "string" }, "confirm-generation": { type: "boolean" }, "retry-temporary": { type: "boolean" } } });
let stage = "configuration";
async function run() {
  if (process.env.MONGODB_DB !== "evliter_dev" || process.env.NODE_ENV !== "development" || !process.env.MONGODB_URI) throw new Error("Isolated configuration required");
  if(values.storage){if(!["mongo","filesystem","blob"].includes(values.storage))throw new Error("Unsupported image storage mode");process.env.VEHICLE_IMAGE_STORAGE=values.storage;}
  if(["mongo","blob"].includes(values.storage??"")&&!configuredImageStorageBudget())throw new Error("Image storage capacity must be explicitly confirmed and configured before uploads");
  stage = "database-connection";
  await mongoose.connect(process.env.MONGODB_URI, { dbName: "evliter_dev", autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 30000 });
  stage = "database-identity-and-ping";
  if (mongoose.connection.db?.databaseName !== "evliter_dev") throw new Error("Actual database identity rejected");
  await mongoose.connection.db.command({ ping: 1 });
  console.log("Verified actual database: evliter_dev");
  if(values["migrate-assets"]){stage="durable-asset-migration";if(!["mongo","blob"].includes(values.storage??""))throw new Error("Asset migration requires explicit durable storage");console.log(JSON.stringify(await migrateVehicleImageAssets()));return;}
  if(values["pending-only"]){stage="pending-image-jobs";console.log(JSON.stringify({results:await processPendingVehicleImages(Number(values.limit??1))}));return;}
  if (values["retry-temporary"] && !values.audit) await VehicleImageResolution.updateMany({ status: "unresolved", reason: "provider-unavailable" }, { $set: { retryAfter: new Date() } });
  if (values["review-source"] || values.make || values.model || values.year) {
    if (values["review-source"] && (!values["confirm-generation"] || values.audit)) throw new Error("Source review requires --confirm-generation and an explicit public identity");
    const identity = imageIdentitySchema.parse({ make: values.make, model: values.model, year: values.year, ...(values.trim ? { trim: values.trim } : {}) });
    if (values.audit) {
      const local = await existingVehicleImage(identity);
      const record = await VehicleImageResolution.findById(imageIdentityKey(identity)).lean();
      console.log(JSON.stringify({ identity, status: local ? "ready" : record?.status ?? "unresolved", image: local ?? (record?.status === "ready" ? record.image : undefined), reason: record?.reason ?? (local ? "existing-verified-asset" : "not-yet-enriched") }));
      return;
    }
    stage = "image-resolution";
    const result = await resolveVehicleImage(identity, { wait: true, ...(values["review-source"] ? { reviewedFile: values["review-source"] } : {}) });
    console.log(JSON.stringify({ reviewed: identity, ...result }));
    if (result.status !== "ready") process.exitCode = 1;
    return;
  }
  stage = "catalogue-inventory";
  const catalogue = await fetchOpenEvRecords(publicVehicleFetch);
  const supplementary = await afdcTesla2023Provider.search({ make: "Tesla", model: "Model 3", year: 2023 });
  const profiles = await Vehicle.find({ confirmationStatus: "user-confirmed" }).select("make vehicleModel year trim -_id").lean();
  const identities = [...catalogue.records, ...supplementary].map(record => canonicalImageIdentity(record.identity));
  identities.push(...profiles.flatMap(profile => { const parsed = imageIdentitySchema.safeParse({ make: profile.make, model: profile.vehicleModel, year: profile.year, ...(profile.trim ? { trim: profile.trim } : {}) }); return parsed.success ? [canonicalImageIdentity(parsed.data)] : []; }));
  const unique = [...new Map(identities.map(identity => [imageIdentityKey(identity), identity])).entries()].sort(([, a], [, b]) => `${a.make}|${a.model}|${a.year}|${a.trim ?? ""}`.localeCompare(`${b.make}|${b.model}|${b.year}|${b.trim ?? ""}`));
  const limit = values.limit === undefined ? Infinity : Number(values.limit);
  if (!(limit > 0)) throw new Error("Limit must be positive");
  let processed = 0;
  stage = "catalogue-image-enrichment";
  if (!values.audit) for (const [, identity] of unique) {
    const previous = await VehicleImageResolution.findById(imageIdentityKey(identity)).lean();
    if (await existingVehicleImage(identity) || previous?.status === "ready" || previous?.status === "unresolved" && previous.policyVersion === IMAGE_POLICY_VERSION && Number(previous.retryAfter) > Date.now() || previous?.status === "pending" && Number(previous.leaseExpiresAt) > Date.now()) continue;
    if (processed >= limit) break;
    const result = await resolveVehicleImage(identity, { wait: true });
    processed++;
    if (processed % 10 === 0) console.log(`Evaluated ${processed}/${unique.length} identities; checkpoint persisted`);
    if (["provider-rate-limited", "provider-unavailable", "providers-unavailable", "image-storage-budget-unconfirmed", "image-storage-budget-exhausted"].includes(result.reason ?? "")) { console.log("Provider/storage unavailable or backoff active. Checkpoints retained; run the same command later to resume."); break; }
  }
  stage = "coverage-audit";
  const stored = new Map((await VehicleImageResolution.find({}).lean()).map(record => [record._id, record]));
  const rows: Array<ImageIdentity & { status: string; reason: string; source?: string; imageMatch?: string; coverage?: "exact-image"|"exact-year-representative"|"compatible-generation"|"unresolved" }> = [];
  for (const [key, identity] of unique) {
    const local = await existingVehicleImage(identity), record = stored.get(key), base = stored.get(imageIdentityKey({ ...identity, trim: undefined }));
    const ready = record?.status === "ready" ? record : base?.status === "ready" && base.image?.modelReference ? base : undefined;
    const image=local??ready?.image;
    const category=!image?"unresolved":image.match==="exact-year"?image.modelReference?"exact-year-representative":"exact-image":"compatible-generation";
    rows.push({ ...identity, status: local || ready ? "ready" : record?.status ?? "unresolved", reason: local ? "existing-verified-asset" : ready ? "validated-source" : record?.status === "unresolved" && record.policyVersion !== IMAGE_POLICY_VERSION ? "policy-recheck-due" : record?.reason ?? "not-yet-enriched", coverage:category, ...(image ? { source: image.sourceUrl,imageMatch:image.match } : {}) });
  }
  const counts = rows.reduce<Record<string, number>>((acc, row) => { acc[row.reason] = (acc[row.reason] ?? 0) + 1; return acc; }, {});
  const coverage = new Map<string, {make:string;model:string;configurations:number;ready:number;reasons:Record<string,number>;sources:string[]}>();
  for (const row of rows) {
    const key=compact(row.make)+":"+compact(row.model);
    const model=coverage.get(key)??{make:row.make,model:row.model,configurations:0,ready:0,reasons:{},sources:[]};
    model.configurations++;if(row.status==="ready")model.ready++;
    model.reasons[row.reason]=(model.reasons[row.reason]??0)+1;
    if(row.source&&!model.sources.includes(row.source))model.sources.push(row.source);
    coverage.set(key,model);
  }
  const models=[...coverage.values()];
  const provider = await VehicleImageProviderState.findById("commons").lean();
  const providers = (await VehicleImageProviderState.find({ _id: { $in: ["commons", "openverse", "flickr"] } }).lean()).map(record => ({ provider: record._id, blockedUntil: record.blockedUntil, lastHttpStatus: record.lastHttpStatus, lastErrorCode: record.lastErrorCode, lastRequestStage: record.lastRequestStage, lastSuccessAt: record.lastSuccessAt, usageDay: record.usageDay, requestsToday: record.requestsToday }));
  const providerState = provider ? { blockedUntil: provider.blockedUntil, lastHttpStatus: provider.lastHttpStatus, lastErrorCode: provider.lastErrorCode, lastRequestStage: provider.lastRequestStage, lastSuccessAt: provider.lastSuccessAt } : null;
  const summary = { checkedAt: new Date().toISOString(), database: "evliter_dev", policyVersion: IMAGE_POLICY_VERSION, datasetVersion: catalogue.version, supportedCatalogueModels: new Set([...catalogue.records, ...supplementary].map(record => compact(record.identity.make) + ":" + compact(record.identity.model))).size, savedProfileCount: profiles.length, totalModels: models.length, modelsWithApprovedImages: models.filter(model=>model.ready>0).length, totalConfigurations: rows.length, evaluatedThisRun: processed, ready: rows.filter(row => row.status === "ready").length, exactImages:rows.filter(row=>row.coverage==="exact-image").length,exactYearRepresentatives:rows.filter(row=>row.coverage==="exact-year-representative").length,compatibleGeneration:rows.filter(row=>row.coverage==="compatible-generation").length,unresolved:rows.filter(row=>row.coverage==="unresolved").length, counts, providerState };
  const path = resolve(values.report ?? "../.local/vehicle-image-coverage.json");
  stage = "report-write";
  await mkdir(dirname(path), { recursive: true }); await writeFile(path, JSON.stringify({ summary, providers, models, rows }, null, 2));
  console.log(JSON.stringify(summary)); console.log(`Report: ${path}`);
}
run().catch(error => {
  const safe = (value:unknown) => typeof value === "number" || typeof value === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(value) ? value : undefined;
  console.error("Image enrichment stopped:", JSON.stringify({stage,errorName:safe(error?.name),errorCode:safe(error?.code),readyState:mongoose.connection.readyState}));process.exitCode=1;
}).finally(() => mongoose.disconnect());
