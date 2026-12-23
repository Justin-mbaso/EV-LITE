import {
  chargingStationSchema,
  searchChargingStationsRequestSchema,
  type ChargingStation,
  type SearchChargingStationsRequest,
  type SearchChargingStationsResponse,
} from "../schemas/chargingStations.js";
import { NIGERIAN_STATIONS, canonicalStationId } from "../data/nigerianStations.js";
import { normalizeSessionConnector } from "./chargingIntegrity.js";

/**
 * Demonstration station listings. Locations and attributes are not operator-verified.
 * Keep legacy IDs stable for saved session references and existing API consumers.
 */
const DEMONSTRATION_STATIONS: Omit<ChargingStation, "distance" | "listingStatus">[] = [
  {
    id: "evliter-lagos-victoria-island",
    name: "Victoria Island charging location (demo)",
    address: "Ahmadu Bello Way, Victoria Island, Lagos",
    location: {
      lat: 6.4281,
      lng: 3.4219,
    },
    connectorTypes: ["Type2", "CCS"],
    powerOutput: 50,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Coffee Shop", "Parking"],
    operatingHours: "24/7",
    pricePerKWh: 165,
  },
  {
    id: "evliter-lagos-ikeja",
    name: "Ikeja charging location (demo)",
    address: "Oba Akran Avenue, Ikeja, Lagos",
    location: {
      lat: 6.5244,
      lng: 3.3792,
    },
    connectorTypes: ["Type2", "CCS", "CHAdeMO"],
    powerOutput: 150,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Supermarket", "Parking"],
    operatingHours: "6:00 AM - 11:00 PM",
    pricePerKWh: 180,
  },
  {
    id: "evliter-lagos-lekki",
    name: "Lekki charging location (demo)",
    address: "Lekki-Epe Expressway, Lekki Phase 1, Lagos",
    location: {
      lat: 6.4654,
      lng: 3.4939,
    },
    connectorTypes: ["CCS", "Type2"],
    powerOutput: 75,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Restaurant", "Parking"],
    operatingHours: "24/7",
    pricePerKWh: 170,
  },
  {
    id: "evliter-abuja-wuse",
    name: "Wuse 2 charging location (demo)",
    address: "Ademola Adetokunbo Crescent, Wuse 2, Abuja",
    location: {
      lat: 9.0765,
      lng: 7.3986,
    },
    connectorTypes: ["Type2", "CCS", "CHAdeMO"],
    powerOutput: 120,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Shopping Mall", "Parking"],
    operatingHours: "24/7",
    pricePerKWh: 175,
  },
  {
    id: "evliter-abuja-maitama",
    name: "Maitama charging location (demo)",
    address: "Ibrahim Way, Maitama, Abuja",
    location: {
      lat: 9.0548,
      lng: 7.4907,
    },
    connectorTypes: ["Type2", "CCS"],
    powerOutput: 50,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Parking"],
    operatingHours: "6:00 AM - 10:00 PM",
    pricePerKWh: 165,
  },
  {
    id: "evliter-port-harcourt",
    name: "Port Harcourt charging location (demo)",
    address: "Aba Road, GRA Phase 2, Port Harcourt, Rivers",
    location: {
      lat: 4.8156,
      lng: 7.0498,
    },
    connectorTypes: ["Type2", "CCS"],
    powerOutput: 60,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Parking"],
    operatingHours: "6:00 AM - 11:00 PM",
    pricePerKWh: 160,
  },
  {
    id: "evliter-kano",
    name: "Kano charging location (demo)",
    address: "Murtala Mohammed Way, Kano",
    location: {
      lat: 11.9964,
      lng: 8.5167,
    },
    connectorTypes: ["Type2", "CCS"],
    powerOutput: 45,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Parking"],
    operatingHours: "7:00 AM - 9:00 PM",
    pricePerKWh: 155,
  },
  {
    id: "evliter-ibadan",
    name: "Ibadan charging location (demo)",
    address: "Dugbe Market Road, Ibadan, Oyo",
    location: {
      lat: 7.3775,
      lng: 3.947,
    },
    connectorTypes: ["Type2", "CCS", "CHAdeMO"],
    powerOutput: 55,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Market Access", "Parking"],
    operatingHours: "6:00 AM - 10:00 PM",
    pricePerKWh: 158,
  },
  {
    id: "evliter-enugu",
    name: "Enugu charging location (demo)",
    address: "Ogui Road, Enugu",
    location: {
      lat: 6.4584,
      lng: 7.5464,
    },
    connectorTypes: ["Type2", "CCS"],
    powerOutput: 50,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Parking"],
    operatingHours: "6:00 AM - 10:00 PM",
    pricePerKWh: 162,
  },
  {
    id: "evliter-nsukka",
    name: "Nsukka charging location (demo)",
    address: "University Road, Nsukka, Enugu",
    location: {
      lat: 6.8567,
      lng: 7.3958,
    },
    connectorTypes: ["Type2", "CCS"],
    powerOutput: 40,
    isCompanyStation: false,
    amenities: ["WiFi", "Restroom", "Parking", "Café"],
    operatingHours: "7:00 AM - 9:00 PM",
    pricePerKWh: 150,
  },
];

export function getDemonstrationStationName(stationId: string): string | undefined {
  return DEMONSTRATION_STATIONS.find((station) => station.id === stationId)?.name;
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * Returns distance in kilometers
 */
function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Filter stations based on search criteria
 */
function filterStations(
  stations: ChargingStation[],
  filters: {
    connectorType?: string;
    minPower?: number;
    maxDistance?: number;
  }
): ChargingStation[] {
  let filtered = [...stations];

  // Filter by connector type
  if (filters.connectorType && filters.connectorType !== "All Types") {
    filtered = filtered.filter((station) =>
      station.connectorTypes.some(type => {
        const listed = normalizeSessionConnector(type), requested = normalizeSessionConnector(filters.connectorType!);
        return requested === "ccs" ? listed.startsWith("ccs") : requested === "gbt" ? listed.startsWith("gbt") : listed === requested;
      })
    );
  }

  // Filter by minimum power
  if (filters.minPower !== undefined && filters.minPower > 0) {
    filtered = filtered.filter(
      (station) =>
        station.powerOutput !== undefined &&
        station.powerOutput >= filters.minPower!
    );
  }

  // Filter by maximum distance
  if (filters.maxDistance !== undefined && filters.maxDistance > 0) {
    filtered = filtered.filter((station) => {
      return (
        station.distance !== undefined &&
        station.distance <= filters.maxDistance!
      );
    });
  }

  return filtered;
}

/**
 * Search for charging stations
 */
export async function searchChargingStations(
  request: SearchChargingStationsRequest
): Promise<SearchChargingStationsResponse> {
  const validated = searchChargingStationsRequestSchema.parse(request);

  const searchCoordinates = validated.coordinates;
  let allStations: ChargingStation[] = (await getCompanyStations(validated.scope ?? "real")).map(
    (station) => ({
      ...station,
      ...(searchCoordinates && station.location
        ? {
            distance: calculateDistance(
              searchCoordinates.lat,
              searchCoordinates.lng,
              station.location.lat,
              station.location.lng
            ),
          }
        : {}),
    })
  );

  // Apply filters
  allStations = filterStations(allStations, {
    connectorType: validated.connectorType,
    minPower: validated.minPower,
    maxDistance: validated.maxDistance,
  });

  if (searchCoordinates) {
    allStations.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
  }

  return {
    stations: allStations,
    totalCount: allStations.length,
    companyStationsCount: allStations.filter((station) => station.isCompanyStation).length,
    aiSuggestedCount: 0,
  };
}

/**
 * Get the configured demonstration listings through the legacy endpoint.
 */
export async function getCompanyStations(scope: "real" | "demo" | "all" = "all"): Promise<ChargingStation[]> {
  const demos: ChargingStation[] = DEMONSTRATION_STATIONS.map((station) => ({
    ...station,
    listingStatus: "demonstration",
    distance: undefined,
  }));
  return scope === "demo" ? demos : scope === "real" ? NIGERIAN_STATIONS : [...NIGERIAN_STATIONS, ...demos];
}

export function getDemonstrationStationIds(): string[] {
  return DEMONSTRATION_STATIONS.map(station => station.id);
}

export async function getStationById(id: string): Promise<ChargingStation | undefined> {
  const canonical = canonicalStationId(id);
  return (await getCompanyStations()).find(station => station.id === canonical);
}
