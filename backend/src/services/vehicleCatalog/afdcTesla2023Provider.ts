import type { VehicleSpecificationLookup } from "../../schemas/vehicleSpecifications.js";
import type { VehicleSpecificationProvider, VehicleSpecificationProviderRecord } from "./provider.js";

export const AFDC_TESLA_2023_PROVIDER = "us-doe-afdc-2023";
export const AFDC_TESLA_2023_DATASET_URL =
  "https://afdc.energy.gov/vehicles/search/download.pdf?year=2023";
export const AFDC_DATA_DOWNLOAD_TERMS =
  "AFDC data download terms (may be used for any purpose; as-is; no DOE endorsement)";

const accessedAt = new Date("2026-11-05T00:00:00.000Z");

const records: VehicleSpecificationProviderRecord[] = [
  {
    provider: AFDC_TESLA_2023_PROVIDER,
    providerRecordId: "tesla-model-3-2023-awd-us",
    canonicalKey: "tesla|model3|2023|afdc-us|awd",
    datasetUrl: AFDC_TESLA_2023_DATASET_URL,
    identity: {
      make: "Tesla",
      model: "Model 3",
      year: 2023,
      variant: "AWD grouping (trim and battery configuration unspecified)",
      drivetrain: "AWD",
      markets: ["US"],
      makeNormalized: "tesla",
      modelNormalized: "model3",
    },
    specifications: {
      batteryCapacityKWh: 84,
      maxAcChargingPowerKw: 11.5,
      maxDcChargingPowerKw: 250,
    },
    connectors: [],
    images: [],
    sources: [{
      type: "government dataset",
      title: "AFDC 2023 Alternative Fuel and Advanced Technology Vehicles",
      publisher: "U.S. Department of Energy Alternative Fuels Data Center",
      url: AFDC_TESLA_2023_DATASET_URL,
      accessedAt,
      license: AFDC_DATA_DOWNLOAD_TERMS,
    }],
    dataQuality:
      "U.S. model-year drivetrain grouping; Tesla trim and battery configuration are not specified. The reported 84.0 kWh capacity is not identified as gross or usable. The AWD row combines multiple motor and range configurations. No connector standard is listed.",
    datasetLicense: AFDC_DATA_DOWNLOAD_TERMS,
    retrievedAt: accessedAt,
  },
  {
    provider: AFDC_TESLA_2023_PROVIDER,
    providerRecordId: "tesla-model-3-2023-rwd-us",
    canonicalKey: "tesla|model3|2023|afdc-us|rwd",
    datasetUrl: AFDC_TESLA_2023_DATASET_URL,
    identity: {
      make: "Tesla",
      model: "Model 3",
      year: 2023,
      variant: "RWD grouping (trim and battery configuration unspecified)",
      drivetrain: "RWD",
      markets: ["US"],
      makeNormalized: "tesla",
      modelNormalized: "model3",
    },
    specifications: {
      batteryCapacityKWh: 60.9,
      maxDcChargingPowerKw: 250,
    },
    connectors: [],
    images: [],
    sources: [{
      type: "government dataset",
      title: "AFDC 2023 Alternative Fuel and Advanced Technology Vehicles",
      publisher: "U.S. Department of Energy Alternative Fuels Data Center",
      url: AFDC_TESLA_2023_DATASET_URL,
      accessedAt,
      license: AFDC_DATA_DOWNLOAD_TERMS,
    }],
    dataQuality:
      "U.S. model-year drivetrain grouping; Tesla trim and battery configuration are not specified. The reported 60.9 kWh capacity is not identified as gross or usable. The source does not report a Level 2 AC rate or connector standard for this row.",
    datasetLicense: AFDC_DATA_DOWNLOAD_TERMS,
    retrievedAt: accessedAt,
  },
];

const normalize = (value: string) =>
  value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");

export const afdcTesla2023Provider: VehicleSpecificationProvider = {
  id: AFDC_TESLA_2023_PROVIDER,
  async search(query: VehicleSpecificationLookup) {
    if (
      normalize(query.make) !== "tesla" ||
      normalize(query.model) !== "model3" ||
      query.year !== 2023 ||
      (query.market !== undefined && query.market !== "US")
    ) return [];

    return records.filter((record) => {
      const { identity } = record;
      if (query.trim && normalize(identity.variant ?? "") !== normalize(query.trim)) return false;
      if (query.drivetrain && normalize(identity.drivetrain ?? "") !== normalize(query.drivetrain)) return false;
      if (query.batteryConfiguration && normalize(identity.batteryConfiguration ?? "") !== normalize(query.batteryConfiguration)) return false;
      return true;
    });
  },
};
