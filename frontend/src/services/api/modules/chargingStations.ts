import api from "@/services/apiClient";
import type {
  ChargingStation as UiChargingStation,
  ConnectorType,
  StationVerification,
} from "@/types/ev";

// API schemas (lightweight TS equivalents of the user's zod schemas)
export type ChargingStationApi = {
  id: string;
  name: string;
  address: string;
  location: { lat: number; lng: number } | null;
  connectorTypes: string[];
  powerOutput?: number;
  realtimeAvailability?: "Available" | "Occupied" | "Out of Service";
  isCompanyStation: boolean;
  listingStatus?: "verified" | "unverified" | "demonstration";
  navigationEligible?: boolean;
  aliases?: UiChargingStation["aliases"];
  manualSessionEligible?: UiChargingStation["manualSessionEligible"];
  googlePlaceId?: UiChargingStation["googlePlaceId"];
  externalDirectionsUrl?: UiChargingStation["externalDirectionsUrl"];
  researchTier?: UiChargingStation["researchTier"];
  locationEvidence?: UiChargingStation["locationEvidence"];
  geocodingAddress?: UiChargingStation["geocodingAddress"];
  hardware?: UiChargingStation["hardware"];
  verification?: StationVerification;
  distance?: number; // km
  amenities?: string[];
  operatingHours?: string;
  pricePerKWh?: number;
};

export type SearchChargingStationsRequest = {
  location: string;
  scope?: "real" | "demo" | "all";
  connectorType?: "Type2" | "CCS" | "CHAdeMO" | "Type1" | "GB/T" | "All Types";
  minPower?: number;
  maxDistance?: number; // km
  coordinates?: { lat: number; lng: number };
};

export type SearchChargingStationsResponse = {
  stations: ChargingStationApi[];
  totalCount: number;
  companyStationsCount: number;
  aiSuggestedCount: number;
};

const connectorTypeMap: Record<string, ConnectorType> = {
  Type2: "Type 2",
  Type1: "Type 1",
  CCS: "CCS",
  CHAdeMO: "CHAdeMO",
  "GB/T": "GB/T",
  "GB/T AC": "GB/T AC",
  "GB/T DC": "GB/T DC",
  CCS1: "CCS1", CCS2: "CCS2", NACS: "NACS",
  "Tesla Supercharger": "Tesla Supercharger",
};

// Map only values supplied by the API. Missing station facts remain unknown.
function mapApiToUiStation(s: ChargingStationApi): UiChargingStation {
  const connectorTypes = s.connectorTypes ?? [];
  const connectorEntries = connectorTypes.flatMap((type) => {
    const mappedType = connectorTypeMap[type];
    return mappedType
      ? [
          {
            id: type,
            type: mappedType,
            power: s.powerOutput ?? null,
            status: null,
            pricePerKwh: s.pricePerKWh ?? null,
          },
        ]
      : [];
  });

  return {
    id: s.id,
    name: s.name,
    listingStatus: s.listingStatus,
    verification: s.verification,
    navigationEligible: s.navigationEligible,
    aliases: s.aliases,
    manualSessionEligible: s.manualSessionEligible,
    googlePlaceId: s.googlePlaceId,
    externalDirectionsUrl: s.externalDirectionsUrl,
    researchTier: s.researchTier,
    locationEvidence: s.locationEvidence,
    geocodingAddress: s.geocodingAddress,
    hardware: s.hardware,
    address: s.address,
    // Non-finite values stay out of maps/distances; never invent a pin for an address-only listing.
    latitude: s.location?.lat ?? Number.NaN,
    longitude: s.location?.lng ?? Number.NaN,
    connectors: connectorEntries,
    connectorTypes,
    amenities: s.amenities,
    pricing:
      s.pricePerKWh == null
        ? undefined
        : { basePrice: s.pricePerKWh, currency: "NGN" },
    availability: null,
    distance: s.distance == null ? undefined : s.distance,
    operatingHours: s.operatingHours,
    powerOutput: s.powerOutput,
  };
}

export async function searchChargingStations(
  params: SearchChargingStationsRequest
) {
  const { coordinates, ...queryParams } = params;
  const { data } = await api.get<SearchChargingStationsResponse>(
    "/ai/charging-stations",
    {
      params: {
        ...queryParams,
        lat: coordinates?.lat,
        lng: coordinates?.lng,
      },
    }
  );
  return {
    ...data,
    uiStations: data.stations.map(mapApiToUiStation),
  };
}

export async function searchChargingStationsPost(
  body: SearchChargingStationsRequest
) {
  const { data } = await api.post<SearchChargingStationsResponse>(
    "/ai/charging-stations/search",
    body
  );
  return {
    ...data,
    uiStations: data.stations.map(mapApiToUiStation),
  };
}

export async function getCompanyStations(scope: "real" | "demo" | "all" = "real") {
  const { data } = await api.get<{
    stations: ChargingStationApi[];
    count: number;
  }>("/ai/charging-stations/company", { params: { scope } });
  return {
    ...data,
    uiStations: data.stations.map(mapApiToUiStation),
  };
}

export const chargingStationsApi = {
  search: searchChargingStations,
  searchPost: searchChargingStationsPost,
  getCompany: getCompanyStations,
};
