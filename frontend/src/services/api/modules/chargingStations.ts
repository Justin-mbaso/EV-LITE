import api from "@/services/apiClient";
import type {
  ChargingStation as UiChargingStation,
  ConnectorType,
} from "@/types/ev";

// API schemas (lightweight TS equivalents of the user's zod schemas)
export type ChargingStationApi = {
  id: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
  connectorTypes: string[];
  powerOutput?: number;
  realtimeAvailability?: "Available" | "Occupied" | "Out of Service";
  isCompanyStation: boolean;
  listingStatus?: "verified" | "unverified" | "demonstration";
  distance?: number; // km
  amenities?: string[];
  operatingHours?: string;
  pricePerKWh?: number;
};

export type SearchChargingStationsRequest = {
  location: string;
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
    address: s.address,
    latitude: s.location.lat,
    longitude: s.location.lng,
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

export async function getCompanyStations() {
  const { data } = await api.get<{
    stations: ChargingStationApi[];
    count: number;
  }>("/ai/charging-stations/company");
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
