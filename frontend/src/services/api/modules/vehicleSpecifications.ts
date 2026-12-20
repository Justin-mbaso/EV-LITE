import api from "@/services/apiClient";

export type VehicleSpecificationLookup = {
  make: string;
  model: string;
  year: number;
  trim?: string;
  drivetrain?: string;
  batteryConfiguration?: string;
  market?: string;
};

export type VehicleCatalogConnector = {
  standard: string;
  kind: "ac_only" | "dc_only" | "combo" | "unknown";
  originalLabel: string;
};

export type VehicleModelImage = {
  perspective: "front" | "rear";
  url: string;
  sourceUrl: string;
  license: string;
  alt: string;
};

export type VehicleSpecificationCandidate = {
  id: string;
  provider: string;
  providerVersion?: string;
  datasetUrl: string;
  datasetLicense: string;
  retrievedAt: string;
  dataQuality?: string;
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
  connectors: VehicleCatalogConnector[];
  images?: VehicleModelImage[];
  sources: Array<{
    type?: string;
    title: string;
    publisher?: string;
    url: string;
    accessedAt?: string;
    license?: string;
  }>;
  marketMatch: "matched" | "unknown" | "not-requested";
};

export type VehicleSpecificationLookupResponse = {
  status: "not-found" | "single-candidate" | "ambiguous";
  candidates: VehicleSpecificationCandidate[];
  stale: boolean;
};

export async function lookupVehicleSpecifications(
  query: VehicleSpecificationLookup
): Promise<VehicleSpecificationLookupResponse> {
  const { data } = await api.get<VehicleSpecificationLookupResponse>(
    "/vehicle-specifications/lookup",
    { params: query }
  );
  if (!data || !Array.isArray(data.candidates)) {
    throw new Error("Vehicle specification lookup response was invalid");
  }
  return data;
}

export async function getVehicleSpecification(
  variantId: string
): Promise<VehicleSpecificationCandidate> {
  const { data } = await api.get<{ variant: VehicleSpecificationCandidate }>(
    `/vehicle-specifications/${encodeURIComponent(variantId)}`
  );
  if (!data?.variant || data.variant.id !== variantId) {
    throw new Error("Vehicle specification response was invalid");
  }
  return data.variant;
}
