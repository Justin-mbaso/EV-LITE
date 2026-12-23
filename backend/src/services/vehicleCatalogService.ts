import { normalizeVehicleMake, normalizeVehicleModel } from "./vehicleCatalog/identityOptions.js";
import mongoose from "mongoose";
import { connectToDatabase } from "../lib/db.js";
import { VehicleSpecification, type VehicleSpecificationDocument } from "../models/VehicleSpecification.js";
import type { VehicleSpecificationLookup } from "../schemas/vehicleSpecifications.js";
import {
  openEvDataProvider,
  OPEN_EV_DATASET_VERSION,
} from "./vehicleCatalog/openEvDataProvider.js";
import { afdcTesla2023Provider } from "./vehicleCatalog/afdcTesla2023Provider.js";
import type {
  VehicleSpecificationProvider,
  VehicleSpecificationProviderRecord,
} from "./vehicleCatalog/provider.js";

const CATALOG_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const lookupCoverage = new Map<string, number>();
const vehicleSpecificationProviders: VehicleSpecificationProvider[] = [
  openEvDataProvider,
  afdcTesla2023Provider,
];

export class VehicleCatalogueError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "VehicleCatalogueError";
  }
}

export interface VehicleSpecificationDto {
  id: string;
  provider: string;
  providerVersion?: string;
  datasetUrl: string;
  datasetLicense: string;
  retrievedAt: string;
  dataQuality?: string;
  identity: VehicleSpecificationProviderRecord["identity"];
  specifications: Record<string, unknown>;
  connectors: VehicleSpecificationProviderRecord["connectors"];
  images: VehicleSpecificationProviderRecord["images"];
  sources: Array<{
    type?: string;
    title: string;
    publisher?: string;
    url: string;
    accessedAt?: string;
    license?: string;
  }>;
  marketMatch: "matched" | "unknown" | "not-requested";
}

function toDto(
  entry: VehicleSpecificationDocument,
  query: VehicleSpecificationLookup
): VehicleSpecificationDto {
  const marketMatch = !query.market
    ? "not-requested"
    : entry.identity.markets.length === 0
      ? "unknown"
      : entry.identity.markets.includes(query.market)
        ? "matched"
        : "unknown";
  return {
    id: entry.id,
    provider: entry.provider,
    ...(entry.providerVersion ? { providerVersion: entry.providerVersion } : {}),
    datasetUrl: entry.datasetUrl,
    datasetLicense: entry.datasetLicense,
    retrievedAt: entry.retrievedAt.toISOString(),
    ...(entry.dataQuality ? { dataQuality: entry.dataQuality } : {}),
    identity: entry.identity,
    specifications: entry.specifications ?? {},
    connectors: entry.connectors ?? [],
    images: entry.images ?? [],
    sources: (entry.sources ?? []).map((source) => ({
      ...(source.type ? { type: source.type } : {}),
      title: source.title,
      ...(source.publisher ? { publisher: source.publisher } : {}),
      url: source.url,
      ...(source.accessedAt ? { accessedAt: source.accessedAt.toISOString() } : {}),
      ...(source.license ? { license: source.license } : {}),
    })),
    marketMatch,
  };
}

function databaseFilter(query: VehicleSpecificationLookup) {
  return {
    "identity.makeNormalized": normalizeVehicleMake(query.make),
    "identity.modelNormalized": normalizeVehicleModel(query.make, query.model),
    "identity.year": query.year,
  };
}

function matchesRequestedDetails(entry: VehicleSpecificationDocument, query: VehicleSpecificationLookup): boolean {
  const normalized = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (query.trim && normalized(entry.identity.trim ?? entry.identity.variant ?? "") !== normalized(query.trim)) return false;
  if (query.drivetrain && normalized(entry.identity.drivetrain ?? "") !== normalized(query.drivetrain)) return false;
  if (query.batteryConfiguration && normalized(entry.identity.batteryConfiguration ?? "") !== normalized(query.batteryConfiguration)) return false;
  return !query.market || entry.identity.markets.length === 0 || entry.identity.markets.includes(query.market);
}

function isFresh(entry: VehicleSpecificationDocument): boolean {
  return Date.now() - entry.retrievedAt.getTime() < CATALOG_TTL_MS;
}

async function persistProviderRecords(records: VehicleSpecificationProviderRecord[]): Promise<void> {
  if (records.length === 0) return;
  await VehicleSpecification.bulkWrite(
    records.map((record) => ({
      updateOne: {
        filter: { provider: record.provider, providerRecordId: record.providerRecordId },
        update: { $set: record },
        upsert: true,
      },
    })),
    { ordered: false }
  );
}

export async function searchVehicleSpecifications(
  query: VehicleSpecificationLookup
): Promise<{ status: "not-found" | "single-candidate" | "ambiguous"; candidates: VehicleSpecificationDto[]; stale: boolean }> {
  await connectToDatabase();
  const filter = databaseFilter(query);
  const cached = await VehicleSpecification.find(filter).sort({ canonicalKey: 1 });
  const matchingCache = cached.filter((entry) => matchesRequestedDetails(entry, query));
  const lookupKey = JSON.stringify(query);
  const currentDatasetCached = matchingCache.some(entry => entry.provider === "open-ev-data" && entry.providerVersion === OPEN_EV_DATASET_VERSION);
  if (matchingCache.length > 0 && matchingCache.every(isFresh) && (currentDatasetCached || Date.now() - (lookupCoverage.get(lookupKey) ?? 0) < 3600000)) {
    return {
      status: matchingCache.length === 1 ? "single-candidate" : "ambiguous",
      candidates: matchingCache.map((entry) => toDto(entry, query)),
      stale: false,
    };
  }

  let records: VehicleSpecificationProviderRecord[];
  let providerFailures = 0;
  try {
    const results = await Promise.allSettled(
      vehicleSpecificationProviders.map((provider) => provider.search(query))
    );
    providerFailures = results.filter((result) => result.status === "rejected").length;
    records = results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
    if (providerFailures === results.length) {
      throw new Error("All vehicle specification providers are unavailable");
    }
    await persistProviderRecords(records);
    if (providerFailures === 0) {
      if (lookupCoverage.size >= 500) lookupCoverage.delete(lookupCoverage.keys().next().value!);
      lookupCoverage.set(lookupKey, Date.now());
    }
  } catch {
    if (matchingCache.length === 0) {
      throw new VehicleCatalogueError(
        "Vehicle specification data is temporarily unavailable. Try again later.",
        503
      );
    }
    return {
      status: matchingCache.length === 1 ? "single-candidate" : "ambiguous",
      candidates: matchingCache.map((entry) => toDto(entry, query)),
      stale: true,
    };
  }

  if (records.length === 0) {
    if (providerFailures > 0 && matchingCache.length > 0) {
      return {
        status: matchingCache.length === 1 ? "single-candidate" : "ambiguous",
        candidates: matchingCache.map((entry) => toDto(entry, query)),
        stale: true,
      };
    }
    return { status: "not-found", candidates: [], stale: false };
  }
  const recordFilters = records.map((record) => ({
    provider: record.provider,
    providerRecordId: record.providerRecordId,
  }));
  const persisted = await VehicleSpecification.find({
    $or: recordFilters,
  }).sort({ canonicalKey: 1 });
  const candidates = persisted.map((entry) => toDto(entry, query));
  return {
    status: candidates.length === 1 ? "single-candidate" : "ambiguous",
    candidates,
    stale: providerFailures > 0,
  };
}

export async function getVehicleSpecificationById(
  id: string
): Promise<VehicleSpecificationDto | null> {
  await connectToDatabase();
  if (!mongoose.isValidObjectId(id)) return null;
  const entry = await VehicleSpecification.findById(id);
  if (!entry) return null;
  return toDto(entry, { make: entry.identity.make, model: entry.identity.model, year: entry.identity.year });
}

export async function validateCatalogueVariantForVehicle(
  id: string,
  identity: { make: string; model: string; year: number; trim?: string }
): Promise<boolean> {
  if (!mongoose.isValidObjectId(id)) return false;
  const entry = await VehicleSpecification.findById(id).select("identity");
  if (!entry) return false;
  const normalize = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (
    normalizeVehicleMake(entry.identity.make) !== normalizeVehicleMake(identity.make) ||
    normalizeVehicleModel(entry.identity.make, entry.identity.model) !== normalizeVehicleModel(identity.make, identity.model) ||
    entry.identity.year !== identity.year
  ) return false;
  const catalogTrim = entry.identity.trim ?? entry.identity.variant;
  return !identity.trim || !catalogTrim || normalize(catalogTrim) === normalize(identity.trim);
}
