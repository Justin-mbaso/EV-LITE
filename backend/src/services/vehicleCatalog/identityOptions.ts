import type { VehicleSpecificationProviderRecord } from "./provider.js";

export const normalizeVehicleIdentity = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
export const normalizeVehicleMake = (value: string) => ({ mg: "mgmotor", vw: "volkswagen" } as Record<string, string>)[normalizeVehicleIdentity(value)] ?? normalizeVehicleIdentity(value);

// Manufacturer identifies EX2 as Xingyuan in China; this is a model alias, never trim equivalence.
export const normalizeVehicleModel = (make: string, model: string) => normalizeVehicleIdentity(make) === "geely" && ["ex2", "xingyuan", "星愿"].includes(model.normalize("NFKC").toLowerCase().trim()) ? "ex2" : normalizeVehicleIdentity(model);

export interface VehicleIdentityQuery { make?: string; model?: string; year?: number }

// Suggestions describe dataset coverage, not all years/markets in which a car was sold.
export function vehicleIdentityOptions(records: VehicleSpecificationProviderRecord[], query: VehicleIdentityQuery) {
  const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));
  const makes = unique(records.map(record => record.identity.make));
  const byMake = query.make ? records.filter(record => normalizeVehicleMake(record.identity.make) === normalizeVehicleMake(query.make!)) : [];
  const byModel = query.model ? byMake.filter(record => normalizeVehicleModel(record.identity.make, record.identity.model) === normalizeVehicleModel(query.make ?? "", query.model!)) : [];
  const byYear = query.year ? byModel.filter(record => record.identity.year === query.year) : [];
  return {
    makes,
    models: unique(byMake.map(record => record.identity.model)),
    years: [...new Set(byModel.map(record => record.identity.year))].sort((a, b) => b - a),
    trims: unique(byYear.flatMap(record => record.identity.trim ? [record.identity.trim] : [])),
    configurations: byYear.map(record => ({
      key: `${record.provider}:${record.providerRecordId}`,
      ...record.identity,
    })),
  };
}
