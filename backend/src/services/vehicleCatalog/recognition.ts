import { carRecognitionResultSchema, type CarSpec } from "../../schemas/carRecognition.js";
import type { VehicleSpecificationProviderRecord } from "./provider.js";

export function catalogueRecognition(records: VehicleSpecificationProviderRecord[], identity: CarSpec) {
  const first = records[0];
  if (!first) return null;
  // A model/year match is not a trim match. Review presents all candidates separately.
  const exact = records.length === 1 ? first : null;
  const number = (key: string) => typeof exact?.specifications[key] === "number" ? exact.specifications[key] as number : null;
  return carRecognitionResultSchema.parse({
    identificationSource: "catalogue",
    make: first.identity.make, model: first.identity.model, year: identity.year,
    trim: exact?.identity.trim ?? identity.trim ?? null,
    drivetrain: exact?.identity.drivetrain ?? null,
    connectorTypes: exact?.connectors.map(connector => connector.standard) ?? [],
    charging: { capacityKWh: number("batteryCapacityKWh"), acMaxKw: number("maxAcChargingPowerKw"), dcMaxKw: number("maxDcChargingPowerKw") },
    confidence: 1,
    sources: [...new Set(records.flatMap(record => [record.datasetUrl, ...record.sources.map(source => source.url)]))],
  });
}

export async function decodeVpicVIN(vin: string, fetchImpl: typeof fetch = fetch) {
  const response = await fetchImpl(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`, {
    headers: { accept: "application/json" }, signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("VIN registry is unavailable");
  const body = await response.text();
  if (Buffer.byteLength(body) > 512_000) throw new Error("VIN registry response exceeded its limit");
  const entry = JSON.parse(body)?.Results?.[0];
  // Incomplete/error decodes must not manufacture a current year or an identity.
  if (!entry || entry.ErrorCode !== "0" || !entry.Make || !entry.Model || !/^\d{4}$/.test(entry.ModelYear ?? "")) return null;
  return carRecognitionResultSchema.parse({
    identificationSource: "nhtsa-vpic",
    vin, make: entry.Make, model: entry.Model, year: Number(entry.ModelYear),
    trim: entry.Trim || null, bodyStyle: entry.BodyClass || null,
    connectorTypes: [], confidence: 1,
    sources: ["https://vpic.nhtsa.dot.gov/"],
  });
}
