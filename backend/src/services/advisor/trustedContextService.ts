import mongoose from "mongoose";
import { connectToDatabase } from "../../lib/db.js";
import { User } from "../../models/User.js";
import { Vehicle } from "../../models/Vehicle.js";
import { VehicleSpecification } from "../../models/VehicleSpecification.js";

export interface AdvisorVehicleSpecification {
  value: number | string[];
  source: "owner-reviewed-profile" | "vehicle-catalogue";
  classification?: "unspecified";
}

export interface AdvisorVehicleContext {
  status: "available" | "none" | "unavailable";
  vehicle?: {
    identity: {
      make: string;
      model: string;
      year: number;
      trim?: string;
      confirmation: "owner-confirmed";
    };
    profileSpecifications: {
      batteryCapacityKWh?: AdvisorVehicleSpecification;
      batteryCapacityUsableKWh?: AdvisorVehicleSpecification;
      batteryCapacityGrossKWh?: AdvisorVehicleSpecification;
      maxAcChargingPowerKw?: AdvisorVehicleSpecification;
      maxDcChargingPowerKw?: AdvisorVehicleSpecification;
      connectorTypes?: AdvisorVehicleSpecification;
    };
    catalogueVariant?: {
      identity: {
        trim?: string;
        variant?: string;
        drivetrain?: string;
        batteryConfiguration?: string;
        markets: string[];
      };
      specifications: Record<string, unknown>;
      connectors: Array<{ standard: string; kind: string; originalLabel: string }>;
      sources: Array<{ title: string; publisher?: string; url: string; license?: string }>;
      provider: string;
      dataQuality?: string;
      datasetLicense?: string;
      verification: "catalogue-sourced; not manufacturer-verified";
    };
  };
  note?: string;
}

export type AdvisorProfileSpecifications = NonNullable<
  NonNullable<AdvisorVehicleContext["vehicle"]>["profileSpecifications"]
>;

export interface AdvisorPrimaryVehicleSnapshot {
  make: string;
  model: string;
  year: number;
  trim?: string;
  batteryCapacityKWh?: number;
  batteryCapacityUsableKWh?: number;
  batteryCapacityGrossKWh?: number;
  maxAcChargingPowerKw?: number;
  maxDcChargingPowerKw?: number;
  supportedConnectorTypes?: string[];
  catalogueVariantId?: string;
}

export interface AdvisorCatalogueSnapshot {
  provider: string;
  identity: {
    make: string;
    model: string;
    year: number;
    trim?: string;
    variant?: string;
    drivetrain?: string;
    batteryConfiguration?: string;
    markets: string[];
  };
  specifications: Record<string, unknown>;
  connectors: Array<{ standard: string; kind: string; originalLabel: string }>;
  sources: Array<{ title: string; publisher?: string; url: string; license?: string }>;
  dataQuality?: string;
  datasetLicense?: string;
}

export interface AdvisorVehicleContextRepository {
  findPrimaryVehicle(userId: string): Promise<{
    vehicle: AdvisorPrimaryVehicleSnapshot;
    catalogue?: AdvisorCatalogueSnapshot;
  } | null>;
}

export class MongoAdvisorVehicleContextRepository implements AdvisorVehicleContextRepository {
  async findPrimaryVehicle(userId: string) {
    if (!mongoose.isValidObjectId(userId)) return null;
    await connectToDatabase();

    const user = await User.findById(userId).select("primaryVehicleId").lean();
    if (!user?.primaryVehicleId) return null;

    // Both the primary reference and owner predicate are checked. A stale,
    // foreign-owned, or unconfirmed reference is never supplied as context.
    const vehicle = await Vehicle.findOne({
      _id: user.primaryVehicleId,
      userId: user._id,
      confirmationStatus: "user-confirmed",
    })
      .select("make vehicleModel year trim batteryCapacityKWh batteryCapacityUsableKWh batteryCapacityGrossKWh maxAcChargingPowerKw maxDcChargingPowerKw supportedConnectorTypes catalogueVariantId")
      .lean();
    if (!vehicle) return null;

    let catalogue: AdvisorCatalogueSnapshot | undefined;
    if (vehicle.catalogueVariantId) {
      const normalized = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
      const entry = await VehicleSpecification.findOne({
        _id: vehicle.catalogueVariantId,
        "identity.makeNormalized": normalized(vehicle.make),
        "identity.modelNormalized": normalized(vehicle.vehicleModel),
        "identity.year": vehicle.year,
      })
        .select("provider identity specifications connectors sources dataQuality datasetLicense")
        .lean();
      if (entry) {
        catalogue = {
          provider: entry.provider,
          identity: {
            make: entry.identity.make,
            model: entry.identity.model,
            year: entry.identity.year,
            trim: entry.identity.trim,
            variant: entry.identity.variant,
            drivetrain: entry.identity.drivetrain,
            batteryConfiguration: entry.identity.batteryConfiguration,
            markets: entry.identity.markets ?? [],
          },
          specifications: entry.specifications ?? {},
          connectors: (entry.connectors ?? []).map((connector) => ({
            standard: connector.standard,
            kind: connector.kind,
            originalLabel: connector.originalLabel,
          })),
          sources: (entry.sources ?? []).map((source) => ({
            title: source.title,
            publisher: source.publisher,
            url: source.url,
            license: source.license,
          })),
        dataQuality: entry.dataQuality,
        datasetLicense: entry.datasetLicense,
        };
      }
    }

    return {
      vehicle: {
        make: vehicle.make,
        model: vehicle.vehicleModel,
        year: vehicle.year,
        trim: vehicle.trim,
        batteryCapacityKWh: vehicle.batteryCapacityKWh,
        batteryCapacityUsableKWh: vehicle.batteryCapacityUsableKWh,
        batteryCapacityGrossKWh: vehicle.batteryCapacityGrossKWh,
        maxAcChargingPowerKw: vehicle.maxAcChargingPowerKw,
        maxDcChargingPowerKw: vehicle.maxDcChargingPowerKw,
        supportedConnectorTypes: vehicle.supportedConnectorTypes,
        catalogueVariantId: vehicle.catalogueVariantId?.toString(),
      },
      catalogue,
    };
  }
}

function hasNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function hasStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function safeText(value: unknown, limit: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, limit);
  return cleaned || undefined;
}

function catalogNumber(
  specifications: Record<string, unknown>,
  key: string
): number | undefined {
  const value = specifications[key];
  return hasNumber(value) ? value : undefined;
}

function buildSpecifications(
  vehicle: AdvisorPrimaryVehicleSnapshot,
  catalogue?: AdvisorCatalogueSnapshot
): AdvisorProfileSpecifications {
  const result: AdvisorProfileSpecifications = {};
  const catalogueSpecs = catalogue?.specifications ?? {};

  const numberFact = (
    profileValue: number | undefined,
    catalogueKey: string,
    classification?: "unspecified"
  ): AdvisorVehicleSpecification | undefined => {
    if (hasNumber(profileValue)) {
      return {
        value: profileValue,
        source: "owner-reviewed-profile",
        ...(classification ? { classification } : {}),
      };
    }
    const catalogueValue = catalogNumber(catalogueSpecs, catalogueKey);
    return catalogueValue === undefined
      ? undefined
      : {
          value: catalogueValue,
          source: "vehicle-catalogue",
          ...(classification ? { classification } : {}),
        };
  };

  const genericCapacity = numberFact(vehicle.batteryCapacityKWh, "batteryCapacityKWh", "unspecified");
  const usableCapacity = numberFact(vehicle.batteryCapacityUsableKWh, "batteryCapacityUsableKWh");
  const grossCapacity = numberFact(vehicle.batteryCapacityGrossKWh, "batteryCapacityGrossKWh");
  const acPower = numberFact(vehicle.maxAcChargingPowerKw, "maxAcChargingPowerKw");
  const dcPower = numberFact(vehicle.maxDcChargingPowerKw, "maxDcChargingPowerKw");
  const profileConnectors = vehicle.supportedConnectorTypes?.filter((value) => value.trim());
  const catalogConnectors = (catalogue?.connectors ?? []).map((connector) => connector.originalLabel || connector.standard).filter(Boolean);
  const connectorValues = profileConnectors?.length
    ? { value: profileConnectors, source: "owner-reviewed-profile" as const }
    : catalogConnectors.length
      ? { value: catalogConnectors, source: "vehicle-catalogue" as const }
      : undefined;

  if (genericCapacity) result.batteryCapacityKWh = genericCapacity;
  if (usableCapacity) result.batteryCapacityUsableKWh = usableCapacity;
  if (grossCapacity) result.batteryCapacityGrossKWh = grossCapacity;
  if (acPower) result.maxAcChargingPowerKw = acPower;
  if (dcPower) result.maxDcChargingPowerKw = dcPower;
  if (connectorValues) result.connectorTypes = connectorValues;
  return result;
}

export function buildAdvisorVehicleContext(
  snapshot: Awaited<ReturnType<AdvisorVehicleContextRepository["findPrimaryVehicle"]>>
): AdvisorVehicleContext {
  if (!snapshot) return { status: "none" };
  const catalogue = snapshot.catalogue;
  const safeSpecifications: Record<string, unknown> = {};
  const numericKeys = [
    "batteryCapacityKWh",
    "batteryCapacityUsableKWh",
    "batteryCapacityGrossKWh",
    "maxAcChargingPowerKw",
    "maxDcChargingPowerKw",
    "energyConsumptionWhPerKm",
  ];
  for (const key of numericKeys) {
    const value = catalogue?.specifications[key];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      safeSpecifications[key] = value;
    }
  }
  for (const key of ["batteryChemistry", "bodyStyle", "drivetrain"]) {
    const value = catalogue?.specifications[key];
    if (typeof value === "string" && value.trim().length > 0 && value.length <= 120) {
      safeSpecifications[key] = value.trim();
    }
  }
  const ratedRange = catalogue?.specifications.ratedRange;
  if (Array.isArray(ratedRange)) {
    safeSpecifications.ratedRange = ratedRange.flatMap((entry) => {
      if (entry === null || typeof entry !== "object") return [];
      const value = entry as { km?: unknown; cycle?: unknown };
      return typeof value.km === "number" && Number.isFinite(value.km) &&
        typeof value.cycle === "string" && value.cycle.length <= 40
        ? [{ km: value.km, cycle: value.cycle }]
        : [];
    }).slice(0, 8);
  }
  const safeSources = (catalogue?.sources ?? []).flatMap((source) => {
    const title = safeText(source.title, 180);
    const url = safeText(source.url, 500);
    if (!title || !url) return [];
    try {
      if (new URL(url).protocol !== "https:") return [];
    } catch {
      return [];
    }
    const publisher = safeText(source.publisher, 120);
    const license = safeText(source.license, 240);
    return [{ title, url, ...(publisher ? { publisher } : {}), ...(license ? { license } : {}) }];
  }).slice(0, 8);
  const safeCatalogue = catalogue
    ? {
        identity: {
          trim: safeText(catalogue.identity.trim, 100),
          variant: safeText(catalogue.identity.variant, 160),
          drivetrain: safeText(catalogue.identity.drivetrain, 80),
          batteryConfiguration: safeText(catalogue.identity.batteryConfiguration, 120),
          markets: catalogue.identity.markets.filter((market) => /^[A-Z]{2}$/.test(market)).slice(0, 8),
        },
        specifications: safeSpecifications,
        connectors: catalogue.connectors.flatMap((connector) => {
          const standard = safeText(connector.standard, 80);
          const originalLabel = safeText(connector.originalLabel, 80);
          const kind = ["ac_only", "dc_only", "combo", "unknown"].includes(connector.kind)
            ? connector.kind
            : "unknown";
          return standard && originalLabel ? [{ standard, kind, originalLabel }] : [];
        }).slice(0, 16),
        sources: safeSources,
        provider: safeText(catalogue.provider, 100) ?? "unknown-source",
        ...(safeText(catalogue.dataQuality, 400) ? { dataQuality: safeText(catalogue.dataQuality, 400) } : {}),
        ...(safeText(catalogue.datasetLicense, 240) ? { datasetLicense: safeText(catalogue.datasetLicense, 240) } : {}),
        verification: "catalogue-sourced; not manufacturer-verified" as const,
      }
    : undefined;

  return {
    status: "available",
    vehicle: {
      identity: {
        make: safeText(snapshot.vehicle.make, 100) ?? "",
        model: safeText(snapshot.vehicle.model, 100) ?? "",
        year: snapshot.vehicle.year,
        ...(safeText(snapshot.vehicle.trim, 100) ? { trim: safeText(snapshot.vehicle.trim, 100) } : {}),
        confirmation: "owner-confirmed",
      },
      profileSpecifications: buildSpecifications(snapshot.vehicle, catalogue),
      ...(safeCatalogue ? { catalogueVariant: safeCatalogue } : {}),
    },
  };
}

export class AdvisorVehicleContextService {
  constructor(
    private readonly repository: AdvisorVehicleContextRepository = new MongoAdvisorVehicleContextRepository()
  ) {}

  async resolve(userId: string): Promise<AdvisorVehicleContext> {
    return buildAdvisorVehicleContext(await this.repository.findPrimaryVehicle(userId));
  }
}
