import { normalizeVehicleMake, normalizeVehicleModel } from "./identityOptions.js";
import { createHash } from "node:crypto";
import { logger } from "../../lib/logger.js";
import type { VehicleSpecificationLookup } from "../../schemas/vehicleSpecifications.js";
import type {
  CatalogConnector,
  VehicleSpecificationDocument,
} from "../../models/VehicleSpecification.js";
import type {
  VehicleSpecificationProvider,
  VehicleSpecificationProviderRecord,
} from "./provider.js";

export const OPEN_EV_DATA_PROVIDER = "open-ev-data";
export const OPEN_EV_DATASET_VERSION = "v1.24.0";
export const OPEN_EV_DATASET_URL =
  `https://github.com/open-ev-data/open-ev-data-dataset/releases/download/${OPEN_EV_DATASET_VERSION}/open-ev-data-${OPEN_EV_DATASET_VERSION}.json`;
export const OPEN_EV_DATASET_LICENSE = "CDLA-Permissive-2.0";

export interface CatalogSource {
  type?: string;
  title: string;
  publisher?: string;
  url: string;
  accessedAt?: Date;
  license?: string;
}

export type OpenEvCatalogRecord = VehicleSpecificationProviderRecord;

export interface OpenEvDataset {
  version?: string;
  generated_at?: string;
  vehicles: unknown[];
}

const normaliseKey = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
const isRecord = (value: unknown): value is Record<string, any> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const finiteNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;
const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

function nameValue(value: unknown): string | undefined {
  if (typeof value === "string") return text(value);
  if (isRecord(value)) return text(value.name);
  return undefined;
}

function connectorKind(value: unknown): CatalogConnector["kind"] {
  if (value === "ac_only" || value === "dc_only" || value === "combo") return value;
  return "unknown";
}

function connectorStandard(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function mapConnectors(raw: Record<string, any>): CatalogConnector[] {
  const ports = Array.isArray(raw.charge_ports) ? raw.charge_ports : [];
  const connectorValues = ports.flatMap((port: unknown) => {
    if (!isRecord(port)) return [];
    const label = text(port.connector);
    if (!label) return [];
    return [{
      standard: connectorStandard(label),
      kind: connectorKind(port.kind),
      originalLabel: label,
    }];
  });

  if (connectorValues.length > 0) return connectorValues;
  const legacyConnectors = Array.isArray(raw.connectors) ? raw.connectors : [];
  return legacyConnectors.flatMap((value: unknown) => {
    const label = text(value);
    return label
      ? [{ standard: connectorStandard(label), kind: "unknown" as const, originalLabel: label }]
      : [];
  });
}

function mapSources(raw: Record<string, any>): CatalogSource[] {
  if (!Array.isArray(raw.sources)) return [];
  return raw.sources.flatMap((source: unknown) => {
    if (!isRecord(source)) return [];
    const url = text(source.url);
    const title = text(source.title) ?? text(source.name);
    if (!url || !title) return [];
    const type = text(source.type);
    return [{
      ...(type ? { type } : {}),
      title,
      ...(text(source.publisher) ? { publisher: text(source.publisher) } : {}),
      url,
      ...(text(source.accessed_at) && !Number.isNaN(Date.parse(source.accessed_at))
        ? { accessedAt: new Date(source.accessed_at) }
        : {}),
      ...(text(source.license) ? { license: text(source.license) } : {}),
    }];
  });
}

function mapLicensedImages(raw: Record<string, any>): VehicleSpecificationDocument["images"] {
  if (!Array.isArray(raw.images)) return [];
  return raw.images.flatMap((image: unknown) => {
    if (!isRecord(image)) return [];
    const perspective = image.perspective;
    const url = text(image.url);
    const sourceUrl = text(image.source_url);
    const license = text(image.license);
    const alt = text(image.alt);
    if (
      (perspective !== "front" && perspective !== "rear") ||
      !url || !sourceUrl || !license || !alt ||
      !url.startsWith("https://") || !sourceUrl.startsWith("https://")
    ) return [];
    return [{ perspective, url, sourceUrl, license, alt }];
  });
}

function mapSpecifications(raw: Record<string, any>): Record<string, unknown> {
  const battery = isRecord(raw.battery) ? raw.battery : {};
  const powertrain = isRecord(raw.powertrain) ? raw.powertrain : {};
  const modernCharging = isRecord(raw.charging) ? raw.charging : {};
  const ac = isRecord(modernCharging.ac) ? modernCharging.ac : {};
  const dc = isRecord(modernCharging.dc) ? modernCharging.dc : {};
  const specifications: Record<string, unknown> = {};

  const gross = finiteNumber(battery.pack_capacity_kwh_gross);
  const usable = finiteNumber(battery.pack_capacity_kwh_net);
  const generic = finiteNumber(battery.capacity_kwh);
  const chemistry = text(battery.chemistry);
  const nominalVoltage = finiteNumber(battery.pack_voltage_nominal_v);
  if (gross !== undefined) specifications.batteryCapacityGrossKWh = gross;
  if (usable !== undefined) specifications.batteryCapacityUsableKWh = usable;
  // The older flat export labels this value only as capacity; it remains unclassified.
  if (generic !== undefined) specifications.batteryCapacityKWh = generic;
  if (chemistry) specifications.batteryChemistry = chemistry;
  if (nominalVoltage !== undefined) specifications.batteryNominalVoltageV = nominalVoltage;

  const drivetrain = text(powertrain.drivetrain) ?? text(raw.drive_type);
  if (drivetrain) specifications.drivetrain = drivetrain;
  const body = isRecord(raw.body) ? raw.body : {};
  const bodyStyle = text(body.style) ?? text(raw.body_style);
  if (bodyStyle) specifications.bodyStyle = bodyStyle;

  const acMax = finiteNumber(ac.max_power_kw);
  const dcMax = finiteNumber(dc.max_power_kw);
  if (acMax !== undefined) specifications.maxAcChargingPowerKw = acMax;
  if (dcMax !== undefined) specifications.maxDcChargingPowerKw = dcMax;

  const ratedRange = Array.isArray(raw.range?.rated) ? raw.range.rated : [];
  const normalizedRanges = ratedRange.flatMap((entry: unknown) => {
    if (!isRecord(entry)) return [];
    const km = finiteNumber(entry.range_km);
    const cycle = text(entry.cycle);
    return km !== undefined && cycle ? [{ km, cycle }] : [];
  });
  const legacyRange = isRecord(raw.range) ? raw.range : {};
  if (normalizedRanges.length === 0) {
    for (const cycle of ["epa", "wltp", "nedc", "cltc", "jc08"]) {
      const measurement = isRecord(legacyRange[cycle]) ? legacyRange[cycle] : {};
      const km = finiteNumber(measurement.km);
      if (km !== undefined) normalizedRanges.push({ km, cycle });
    }
  }
  if (normalizedRanges.length > 0) specifications.ratedRange = normalizedRanges;

  const efficiency = isRecord(raw.efficiency) ? raw.efficiency : {};
  const consumption = finiteNumber(efficiency.energy_consumption_wh_per_km);
  if (consumption !== undefined) specifications.energyConsumptionWhPerKm = consumption;
  return specifications;
}

function buildCanonicalKey(identity: OpenEvCatalogRecord["identity"]): string {
  return [
    identity.makeNormalized,
    identity.modelNormalized,
    identity.year,
    normaliseKey(identity.trim ?? ""),
    normaliseKey(identity.variant ?? ""),
    normaliseKey(identity.drivetrain ?? ""),
    normaliseKey(identity.batteryConfiguration ?? ""),
    [...identity.markets].sort().join(","),
  ].join("|");
}

export function normaliseOpenEvVehicle(
  value: unknown,
  metadata: { version?: string; datasetUrl?: string; retrievedAt?: Date } = {}
): OpenEvCatalogRecord | null {
  if (!isRecord(value)) return null;
  const make = nameValue(value.make) ?? nameValue(value.brand);
  const model = nameValue(value.model);
  const year = finiteNumber(value.year);
  if (!make || !model || !year || !Number.isInteger(year)) return null;

  const trim = nameValue(value.trim);
  const variant = nameValue(value.variant);
  const powertrain = isRecord(value.powertrain) ? value.powertrain : {};
  const battery = isRecord(value.battery) ? value.battery : {};
  const markets = Array.isArray(value.markets)
    ? value.markets.filter((market: unknown): market is string => typeof market === "string" && /^[A-Z]{2}$/.test(market))
    : text(value.country) && /^[A-Z]{2}$/.test(value.country)
      ? [value.country]
      : [];
  const identity = {
    make,
    model,
    year,
    ...(trim ? { trim } : {}),
    ...(variant ? { variant } : {}),
    ...(text(powertrain.drivetrain) ?? text(value.drive_type)
      ? { drivetrain: text(powertrain.drivetrain) ?? text(value.drive_type) }
      : {}),
    ...(text(battery.configuration) ? { batteryConfiguration: text(battery.configuration) } : {}),
    markets,
    makeNormalized: normalizeVehicleMake(make),
    modelNormalized: normaliseKey(model),
  };
  const canonicalKey = buildCanonicalKey(identity);
  const providerRecordId =
    text(value.unique_code) ?? text(value.id) ?? createHash("sha256").update(canonicalKey).digest("hex");
  const sourceUrl = text(value.source_url);
  const legacySource = sourceUrl
    ? [{
        title: text(value.source_name) ?? "OpenEV Data record source",
        ...(text(value.country) ? { publisher: text(value.country) } : {}),
        url: sourceUrl,
      }]
    : [];
  const sources = mapSources(value).length > 0 ? mapSources(value) : legacySource;

  return {
    provider: OPEN_EV_DATA_PROVIDER,
    providerRecordId,
    canonicalKey,
    ...(metadata.version ? { providerVersion: metadata.version } : {}),
    datasetUrl: metadata.datasetUrl ?? OPEN_EV_DATASET_URL,
    identity,
    specifications: mapSpecifications(value),
    connectors: mapConnectors(value),
    images: mapLicensedImages(value),
    sources,
    ...(text(value.metadata?.data_quality) ? { dataQuality: text(value.metadata.data_quality) } : {}),
    datasetLicense: OPEN_EV_DATASET_LICENSE,
    retrievedAt: metadata.retrievedAt ?? new Date(),
  };
}

export function parseOpenEvDataset(
  value: unknown,
  metadata: { datasetUrl?: string; retrievedAt?: Date } = {}
): { version?: string; records: OpenEvCatalogRecord[] } {
  if (!isRecord(value) || !Array.isArray(value.vehicles)) {
    throw new Error("OpenEV Data response has an unsupported structure");
  }
  const version = text(value.version);
  const datasetUrl = metadata.datasetUrl ?? OPEN_EV_DATASET_URL;
  const retrievedAt = metadata.retrievedAt ?? new Date();
  const records = value.vehicles.flatMap((vehicle: unknown) => {
    const record = normaliseOpenEvVehicle(vehicle, { version, datasetUrl, retrievedAt });
    return record ? [record] : [];
  });
  return { ...(version ? { version } : {}), records };
}

function matchesQuery(record: OpenEvCatalogRecord, query: VehicleSpecificationLookup): boolean {
  if (
    normalizeVehicleMake(record.identity.make) !== normalizeVehicleMake(query.make) ||
    normalizeVehicleModel(record.identity.make, record.identity.model) !== normalizeVehicleModel(query.make, query.model) ||
    record.identity.year !== query.year
  ) return false;
  if (query.trim && normaliseKey(record.identity.trim ?? record.identity.variant ?? "") !== normaliseKey(query.trim)) return false;
  if (query.drivetrain && normaliseKey(record.identity.drivetrain ?? "") !== normaliseKey(query.drivetrain)) return false;
  if (query.batteryConfiguration && normaliseKey(record.identity.batteryConfiguration ?? "") !== normaliseKey(query.batteryConfiguration)) return false;
  if (query.market && record.identity.markets.length > 0 && !record.identity.markets.includes(query.market)) return false;
  return true;
}

export function findOpenEvCandidates(
  records: OpenEvCatalogRecord[],
  query: VehicleSpecificationLookup
): OpenEvCatalogRecord[] {
  return records.filter((record) => matchesQuery(record, query));
}

let datasetCache: { expiresAt: number; value: ReturnType<typeof parseOpenEvDataset> } | undefined;
let datasetRequest: Promise<ReturnType<typeof parseOpenEvDataset>> | undefined;
const DATASET_CACHE_MS = 60 * 60 * 1000;
const MAX_DATASET_BYTES = 5 * 1024 * 1024;

export async function fetchOpenEvRecords(fetchImpl: typeof fetch = fetch): Promise<ReturnType<typeof parseOpenEvDataset>> {
  if (datasetCache && datasetCache.expiresAt > Date.now()) return datasetCache.value;
  if (datasetRequest) return datasetRequest;
  const startedAt = Date.now();
  datasetRequest = (async () => {
    const response = await fetchImpl(OPEN_EV_DATASET_URL, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(25_000),
    });
    if (!response.ok) throw new Error("OpenEV Data could not be retrieved");
    const contentLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_DATASET_BYTES) {
      throw new Error("OpenEV Data response exceeded the size limit");
    }
    const body = await response.text();
    if (Buffer.byteLength(body, "utf8") > MAX_DATASET_BYTES) {
      throw new Error("OpenEV Data response exceeded the size limit");
    }
    const raw = JSON.parse(body);
    const parsed = parseOpenEvDataset({ ...raw, version: raw.version ?? OPEN_EV_DATASET_VERSION });
    datasetCache = { expiresAt: Date.now() + DATASET_CACHE_MS, value: parsed };
    return parsed;
  })();
  try {
    return await datasetRequest;
  } catch (error) {
    const detail = error && typeof error === "object" ? error as { name?: unknown; cause?: { code?: unknown } } : {};
    logger.warn("[vehicle.catalogue] download failed", {
      provider: OPEN_EV_DATA_PROVIDER, elapsedMs: Date.now() - startedAt,
      errorName: typeof detail.name === "string" && /^[A-Za-z]+$/.test(detail.name) ? detail.name : "UnknownError",
      errorCode: typeof detail.cause?.code === "string" && /^[A-Z0-9_]+$/.test(detail.cause.code) ? detail.cause.code : undefined,
    });
    throw error;
  } finally {
    datasetRequest = undefined;
  }
}

export const openEvDataProvider: VehicleSpecificationProvider = {
  id: OPEN_EV_DATA_PROVIDER,
  async search(query) {
    const dataset = await fetchOpenEvRecords();
    return findOpenEvCandidates(dataset.records, query);
  },
};
