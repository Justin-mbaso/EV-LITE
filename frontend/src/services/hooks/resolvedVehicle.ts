import { useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import type { CarRecognitionHistory } from "@/services/api/modules/carRecognition";
import type {
  VehicleSpecificationCandidate,
  VehicleModelImage,
} from "@/services/api/modules/vehicleSpecifications";
import type { VehicleProfile } from "@/services/api/modules/vehicles";
import { useCarRecognitionHistory } from "./carRecognition";
import { usePrimaryVehicle } from "./vehicles";
import { useVehicleSpecification } from "./vehicleSpecifications";
import { normalizeVehicleConnector } from "@/utils/connectors";
import { vehicleCatalogueProviderLabel } from "@/utils/vehicleCatalog";

export type VehicleDataSource = "profile" | "catalogue" | "recognition" | "unavailable";

export type ResolvedVehicleField<T> = {
  value: T | null;
  source: VehicleDataSource;
  confidence?: number;
};

export type ResolvedVehicleConnector = {
  standard: string;
  source: Exclude<VehicleDataSource, "unavailable">;
  confidence?: number;
};

export type ResolvedVehicleImage = {
  url: string;
  alt: string;
  source: "catalogue" | "recognition" | "representative";
  license?: string;
  sourceUrl?: string;
};

export type ResolvedPrimaryVehicle = {
  userId: string;
  profile: VehicleProfile | null;
  catalogue: VehicleSpecificationCandidate | null;
  recognition: CarRecognitionHistory | null;
  primaryQuery: ReturnType<typeof usePrimaryVehicle>;
  specificationQuery: ReturnType<typeof useVehicleSpecification>;
  recognitionQuery: ReturnType<typeof useCarRecognitionHistory>;
  fields: {
    batteryCapacityKWh: ResolvedVehicleField<number>;
    batteryCapacityUsableKWh: ResolvedVehicleField<number>;
    batteryCapacityGrossKWh: ResolvedVehicleField<number>;
    batteryChemistry: ResolvedVehicleField<string>;
    batteryDescription: ResolvedVehicleField<string>;
    drivetrain: ResolvedVehicleField<string>;
    maxAcChargingPowerKw: ResolvedVehicleField<number>;
    maxDcChargingPowerKw: ResolvedVehicleField<number>;
  };
  connectors: ResolvedVehicleConnector[];
  images: {
    front: ResolvedVehicleImage[];
    rear: ResolvedVehicleImage[];
  };
};

function normalizeIdentity(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function recognitionFingerprint(recognition: CarRecognitionHistory): string {
  return JSON.stringify({
    trim: normalizeIdentity(recognition.trim ?? ""),
    drivetrain: normalizeIdentity(recognition.drivetrain ?? ""),
    battery: recognition.battery ?? "",
    connectors: [...(recognition.connectorTypes ?? [])].map(normalizeIdentity).sort(),
    capacity: recognition.charging?.capacityKWh ?? null,
    ac: recognition.charging?.acMaxKw ?? null,
    dc: recognition.charging?.dcMaxKw ?? null,
  });
}

function findMatchingRecognition(
  profile: VehicleProfile | null,
  records: CarRecognitionHistory[]
): CarRecognitionHistory | null {
  if (!profile) return null;

  let matches = records.filter(
    (record) =>
      normalizeIdentity(record.make) === normalizeIdentity(profile.make) &&
      normalizeIdentity(record.model) === normalizeIdentity(profile.model) &&
      record.year === profile.year
  );

  if (profile.vin) {
    const normalizedVin = profile.vin.replace(/[^a-z0-9]/gi, "").toUpperCase();
    matches = matches.filter(
      (record) =>
        record.vin?.replace(/[^a-z0-9]/gi, "").toUpperCase() === normalizedVin
    );
  }

  if (profile.trim) {
    const normalizedTrim = normalizeIdentity(profile.trim);
    matches = matches.filter(
      (record) =>
        !record.trim || normalizeIdentity(record.trim) === normalizedTrim
    );
  }

  if (matches.length === 0) return null;

  const fingerprints = new Set(matches.map(recognitionFingerprint));
  if (!profile.vin && fingerprints.size > 1) return null;

  return [...matches].sort(
    (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)
  )[0];
}

function isKnownValue(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value) && value > 0;
  if (typeof value === "string") return value.trim().length > 0;
  return value !== null && value !== undefined;
}

function resolveField<T>(
  choices: Array<{
    value: T | null | undefined;
    source: Exclude<VehicleDataSource, "unavailable">;
    confidence?: number;
  }>
): ResolvedVehicleField<T> {
  const choice = choices.find((item) => isKnownValue(item.value));
  return choice
    ? { value: choice.value as T, source: choice.source, confidence: choice.confidence }
    : { value: null, source: "unavailable" };
}

function numeric(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function resolveConnectors(
  profile: VehicleProfile | null,
  catalogue: VehicleSpecificationCandidate | null,
  recognition: CarRecognitionHistory | null
): ResolvedVehicleConnector[] {
  const sources: Array<{
    values: string[];
    source: Exclude<VehicleDataSource, "unavailable">;
    confidence?: number;
  }> = [
    {
      values: profile?.supportedConnectorTypes ?? [],
      source: "profile",
    },
    {
      values: catalogue?.connectors.map((connector) => connector.standard) ?? [],
      source: "catalogue",
    },
    {
      values: recognition?.connectorTypes ?? [],
      source: "recognition",
      confidence: recognition?.confidence,
    },
  ];
  const byStandard = new Map<string, ResolvedVehicleConnector>();

  for (const source of sources) {
    for (const rawValue of source.values) {
      const standard = normalizeVehicleConnector(rawValue);
      if (standard && !byStandard.has(standard)) {
        byStandard.set(standard, {
          standard,
          source: source.source,
          ...(source.confidence == null ? {} : { confidence: source.confidence }),
        });
      }
    }
  }

  return [...byStandard.values()];
}

function catalogueImages(
  catalogue: VehicleSpecificationCandidate | null,
  perspective: "front" | "rear"
): ResolvedVehicleImage[] {
  const images = catalogue?.images ?? [];
  const ordered = [
    ...images.filter((image) => image.perspective === perspective),
    ...images.filter((image) => image.perspective !== perspective),
  ];
  return ordered.map((image: VehicleModelImage) => ({
    url: image.url,
    alt: image.alt,
    source: "catalogue",
    license: image.license,
    sourceUrl: image.sourceUrl,
  }));
}

function resolveImages(
  profile: VehicleProfile | null,
  catalogue: VehicleSpecificationCandidate | null,
  recognition: CarRecognitionHistory | null,
  perspective: "front" | "rear"
): ResolvedVehicleImage[] {
  if (!profile) return [];
  const identity = [profile.year, profile.make, profile.model].join(" ");
  const images = catalogueImages(catalogue, perspective);

  const hasTeslaModel3Cutout =
    profile.year === 2023 &&
    normalizeIdentity(profile.make) === "tesla" &&
    normalizeIdentity(profile.model) === "model3";

  if (hasTeslaModel3Cutout && perspective === "front") {
    images.push({
      url: "/vehicles/tesla-model-3-2023-reference-cutout.png",
      alt: "Representative image of a 2023 Tesla Model 3; not trim-specific.",
      source: "representative",
    });
  }

  if (recognition?.imageUrl) {
    images.push({
      url: recognition.imageUrl,
      alt: `Vehicle recognition image for ${identity}`,
      source: "recognition",
    });
  }

  if (hasTeslaModel3Cutout && perspective !== "front") {
    images.push({
      url: "/vehicles/tesla-model-3-2023-reference-cutout.png",
      alt: "Representative image of a 2023 Tesla Model 3; not trim-specific.",
      source: "representative",
    });
  }

  return images.filter(
    (image, index) => images.findIndex((item) => item.url === image.url) === index
  );
}

export function vehicleDataSourceLabel(
  source: VehicleDataSource,
  provider?: string,
  confidence?: number
): string {
  if (source === "profile") return "Saved, user-reviewed profile";
  if (source === "catalogue") {
    return `${provider ? vehicleCatalogueProviderLabel(provider) : "Vehicle"} catalogue`;
  }
  if (source === "recognition") {
    const confidenceLabel =
      confidence == null ? "" : ` · ${Math.round(confidence * 100)}% recognition confidence`;
    return `AI recognition result${confidenceLabel}`;
  }
  return "Not available";
}

export function useResolvedPrimaryVehicle(): ResolvedPrimaryVehicle {
  const { user } = useAuth();
  const userId = user?.userId ?? "";
  const primaryQuery = usePrimaryVehicle(userId);
  const profile = primaryQuery.data ?? null;
  const specificationQuery = useVehicleSpecification(profile?.catalogueVariantId);
  const recognitionQuery = useCarRecognitionHistory(
    userId,
    { limit: 50, offset: 0 },
    Boolean(profile)
  );
  const catalogue = specificationQuery.data ?? null;

  const recognition = useMemo(
    () =>
      findMatchingRecognition(
        profile,
        recognitionQuery.data?.recognitions ?? []
      ),
    [profile, recognitionQuery.data?.recognitions]
  );

  const fields = useMemo(() => {
    const specifications = catalogue?.specifications ?? {};
    return {
      batteryCapacityKWh: resolveField<number>([
        { value: profile?.batteryCapacityKWh, source: "profile" },
        {
          value: numeric(specifications.batteryCapacityKWh),
          source: "catalogue",
        },
        {
          value: numeric(recognition?.charging?.capacityKWh),
          source: "recognition",
          confidence: recognition?.confidence,
        },
      ]),
      batteryCapacityUsableKWh: resolveField<number>([
        { value: profile?.batteryCapacityUsableKWh, source: "profile" },
        {
          value: numeric(specifications.batteryCapacityUsableKWh),
          source: "catalogue",
        },
      ]),
      batteryCapacityGrossKWh: resolveField<number>([
        { value: profile?.batteryCapacityGrossKWh, source: "profile" },
        {
          value: numeric(specifications.batteryCapacityGrossKWh),
          source: "catalogue",
        },
      ]),
      batteryChemistry: resolveField<string>([
        {
          value: text(specifications.batteryChemistry),
          source: "catalogue",
        },
      ]),
      batteryDescription: resolveField<string>([
        {
          value: text(recognition?.battery),
          source: "recognition",
          confidence: recognition?.confidence,
        },
      ]),
      drivetrain: resolveField<string>([
        {
          value: text(catalogue?.identity.drivetrain),
          source: "catalogue",
        },
        {
          value: text(recognition?.drivetrain),
          source: "recognition",
          confidence: recognition?.confidence,
        },
      ]),
      maxAcChargingPowerKw: resolveField<number>([
        { value: profile?.maxAcChargingPowerKw, source: "profile" },
        {
          value: numeric(specifications.maxAcChargingPowerKw),
          source: "catalogue",
        },
        {
          value: numeric(recognition?.charging?.acMaxKw),
          source: "recognition",
          confidence: recognition?.confidence,
        },
      ]),
      maxDcChargingPowerKw: resolveField<number>([
        { value: profile?.maxDcChargingPowerKw, source: "profile" },
        {
          value: numeric(specifications.maxDcChargingPowerKw),
          source: "catalogue",
        },
        {
          value: numeric(recognition?.charging?.dcMaxKw),
          source: "recognition",
          confidence: recognition?.confidence,
        },
      ]),
    };
  }, [catalogue, profile, recognition]);

  const connectors = useMemo(
    () => resolveConnectors(profile, catalogue, recognition),
    [catalogue, profile, recognition]
  );
  const images = useMemo(
    () => ({
      front: resolveImages(profile, catalogue, recognition, "front"),
      rear: resolveImages(profile, catalogue, recognition, "rear"),
    }),
    [catalogue, profile, recognition]
  );

  return {
    userId,
    profile,
    catalogue,
    recognition,
    primaryQuery,
    specificationQuery,
    recognitionQuery,
    fields,
    connectors,
    images,
  };
}
