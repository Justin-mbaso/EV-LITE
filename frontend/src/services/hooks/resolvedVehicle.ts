import { vehicleImageIdentity, vehicleReferenceImage } from "@/utils/vehicleImages";
import { useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import type { CarRecognitionHistory } from "@/services/api/modules/carRecognition";
import type {
  VehicleSpecificationCandidate,
} from "@/services/api/modules/vehicleSpecifications";
import type { VehicleProfile } from "@/services/api/modules/vehicles";
import { useCarRecognitionHistory } from "./carRecognition";
import { usePrimaryVehicle } from "./vehicles";
import { useVehicleSpecification } from "./vehicleSpecifications";
import { normalizeVehicleConnector } from "@/utils/connectors";
import { vehicleCatalogueProviderLabel } from "@/utils/vehicleCatalog";
import { useVehicleImage } from "./vehicleImages";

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
  source: "catalogue" | "recognition" | "representative" | "licensed";
  license?: string;
  sourceUrl?: string;
  credit?: string;
  licenseUrl?: string;
  modelReference?: boolean;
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

export function resolveVehicleImages(
  profile: VehicleProfile | null,
  catalogue: VehicleSpecificationCandidate | null,
  perspective: "front" | "rear"
): ResolvedVehicleImage[] {
  if (!profile) return [];
  const matchingCatalogue = catalogue && vehicleImageIdentity(catalogue.identity) === vehicleImageIdentity(profile) ? catalogue : null;
  // Catalogue image claims are resolved/validated by the shared backend, not trusted from a URL alone.
  const images: ResolvedVehicleImage[] = [];
  void matchingCatalogue; void perspective;
  const reference = vehicleReferenceImage(profile);
  if (reference) images.push({ ...reference, source: "representative" });
  // Old generated images have no verified image identity. Keep them in recognition history,
  // never use them as an automatic fallback for a saved vehicle's showcase.
  return images.filter((image, index) => images.findIndex(item => item.url === image.url) === index);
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
    return `Recognition history${confidenceLabel}`;
  }
  return "Not available";
}

export function useResolvedPrimaryVehicle(): ResolvedPrimaryVehicle {
  const { user } = useAuth();
  const userId = user?.userId ?? "";
  const primaryQuery = usePrimaryVehicle(userId);
  const profile = primaryQuery.data ?? null;
  const imageQuery = useVehicleImage(profile);
  const specificationQuery = useVehicleSpecification(profile?.catalogueVariantId);
  const recognitionQuery = useCarRecognitionHistory(
    userId,
    { limit: 50, offset: 0 },
    Boolean(profile)
  );
  const candidate = specificationQuery.data;
  const catalogue = candidate && profile && vehicleImageIdentity(candidate.identity) === vehicleImageIdentity(profile) ? candidate : null;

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
      front: [...resolveVehicleImages(profile, catalogue, "front"), ...(imageQuery.data?.image ? [{ ...imageQuery.data.image, source: "licensed" as const }] : [])],
      rear: [...resolveVehicleImages(profile, catalogue, "rear"), ...(imageQuery.data?.image ? [{ ...imageQuery.data.image, source: "licensed" as const }] : [])],
    }),
    [catalogue, profile, imageQuery.data]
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
