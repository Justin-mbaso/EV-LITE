// EV Car Recognition Types
export interface CarInfo {
  id: string;
  make: string;
  model: string;
  year: number;
  vin?: string;
  batteryCapacity: number; // kWh
  chargingConnector: ConnectorType;
  maxChargingPower: number; // kW
  estimatedRange: number; // miles
  imageUrl?: string;
}

export type ConnectorType =
  | "CCS"
  | "CHAdeMO"
  | "Tesla Supercharger"
  | "Type 2"
  | "Type 1"
  | "GB/T"
  | "GB/T AC"
  | "GB/T DC"
  | "CCS1"
  | "CCS2"
  | "NACS";

export type StationVerification = {
  operator: string; status: "operator-listed" | "independently-reported" | "field-verified" | "under-review";
  reviewedAt: string; access: "reported-public" | "restricted" | "unknown"; entranceVerified: boolean;
  sources: Array<{ title: string; url: string }>;
};

// Charging Station Types
export interface ChargingStation {
  id: string;
  name: string;
  listingStatus?: "verified" | "unverified" | "demonstration";
  navigationEligible?: boolean;
  aliases?: string[];
  manualSessionEligible?: boolean;
  googlePlaceId?: string;
  externalDirectionsUrl?: string;
  researchTier?: "map_matched_charger" | "operator_plus_code" | "matched_host" | "published_address";
  locationEvidence?: { source: string; sourceUrl: string; precision: "charger" | "site" | "host" | "unresolved"; plusCode?: string };
  geocodingAddress?: { addressLine1: string; place: string; region: string; country: "NG"; destinationContext: "site" | "host" };
  hardware?: Array<{ kind: "AC" | "DC"; ratedPowerKw: number; chargerUnits?: number; connectorTypes: string[]; unclassifiedConnectors: string[]; publishedPriceNgnPerKWh?: number; sourceUrl: string; checkedOn: string }>;
  // Interaction-only destination. Never serialized into a session or stored draft.
  temporaryDestination?: { precision: "address" | "street"; source: "mapbox-temporary" };
  verification?: StationVerification;
  address: string;
  latitude: number;
  longitude: number;
  connectors: ChargingConnector[];
  connectorTypes?: string[];
  amenities?: string[];
  pricing?: PricingInfo;
  availability?: AvailabilityStatus | null;
  distance?: number; // kilometres from user
  rating?: number;
  imageUrl?: string;
  operatingHours?: OperatingHours | string;
  powerOutput?: number;
}

export interface ChargingConnector {
  id: string;
  type: ConnectorType;
  power?: number | null; // station-rated output; not live session power
  status?: "available" | "occupied" | "out_of_order" | null;
  pricePerKwh?: number | null; // listed station rate, when supplied
}

export interface PricingInfo {
  basePrice: number; // listed per kWh
  peakPrice?: number; // per kWh during peak hours
  sessionFee?: number; // flat fee per session
  currency: string;
}

export interface AvailabilityStatus {
  availableConnectors?: number | null;
  totalConnectors?: number | null;
  lastUpdated?: string;
}

export interface OperatingHours {
  monday: DayHours;
  tuesday: DayHours;
  wednesday: DayHours;
  thursday: DayHours;
  friday: DayHours;
  saturday: DayHours;
  sunday: DayHours;
}

export interface DayHours {
  open: string; // HH:MM format
  close: string; // HH:MM format
  is24Hours?: boolean;
}

// Smart Advisor Types
export interface ChargingRecommendation {
  stationId: string;
  station: ChargingStation;
  reason: string;
  estimatedCost: number;
  estimatedTime: number; // minutes
  priority: "high" | "medium" | "low";
  factors: RecommendationFactor[];
}

export interface RecommendationFactor {
  type: "cost" | "time" | "distance" | "availability" | "amenities";
  impact: "positive" | "negative" | "neutral";
  description: string;
  weight: number; // 0-1
}

// User Dashboard Types
export interface ChargingSession {
  connectorEvidence?: "station-listed" | "user-reported";
  reportedEnergyKWh?: number | null;
  reportedCost?: number | null;
  reportedCurrency?: string | null;
  reportedAt?: string;
  vehicleId?: string;
  vehicle?: { make: string; model: string; year: number; trim?: string };
  connectorType?: string;
  stationProvenance?: "verified" | "unverified" | "demonstration" | "unknown";
  currency?: string;
  id: string;
  userId: string;
  stationId: string;
  stationName: string;
  connectorId: string;
  startTime: string;
  endTime?: string;
  duration: number | null; // minutes
  energyDelivered: number | null; // kWh; only verified charger telemetry is exposed
  totalCost: number | null;
  averagePower: number | null; // kW
  batteryLevel: number | null; // percentage, identified by batteryLevelSource
  batteryLevelStart?: number | null; // percentage, with batteryLevelStartSource
  batteryLevelStartSource?: "unknown" | "user-reported";
  sessionMode?: "app-managed" | "charger-integrated";
  metricProvenance?: "unverified" | "charger-telemetry";
  batteryLevelSource?: "unknown" | "user-reported" | "charger-telemetry";
  status: "active" | "completed" | "cancelled";
  stationRating?: number;
  station?: {
    id: string;
    name: string;
    address?: string;
    amenities?: string[];
    connectorTypes?: string[];
    distance?: number;
    isCompanyStation?: boolean;
    location?: { lat: number; lng: number };
    operatingHours?: string;
    powerOutput?: number;
    pricePerKWh?: number;
    realtimeAvailability?: string;
  };
}

export interface UserStats {
  reportedValues?: { energyKWh: number | null; expenditure: number | null; currency: string | null; energySessions: number; costSessions: number };
  totalDurationMinutes?: number | null;
  currency?: string | null;
  currencies?: string[];
  measuredEnergySessions?: number;
  measuredCostSessions?: number;
  totalSessions: number;
  totalEnergyUsed: number | null; // kWh; null if any included session is unverified
  totalSpent: number | null;
  averageSessionDuration: number | null; // minutes
  favoriteStation?: string;
  monthlyUsage: MonthlyUsage[];
}

export interface MonthlyUsage {
  month: string;
  sessions: number;
  energyUsed: number | null; // kWh; null if any included session is unverified
  totalSpent: number | null; // Naira
  // Legacy fields for backward compatibility
  energy?: number | null;
  cost?: number | null;
}

// Admin Dashboard Types
export interface AdminAnalytics {
  totalStations: number;
  activeStations: number;
  totalUsers: number;
  totalSessions: number;
  revenue: number;
  energyDelivered: number;
  stationUtilization: StationUtilization[];
  userGrowth: UserGrowth[];
  revenueByMonth: RevenueData[];
}

export interface StationUtilization {
  stationId: string;
  stationName: string;
  utilizationRate: number; // percentage
  totalSessions: number;
  revenue: number;
}

export interface UserGrowth {
  month: string;
  newUsers: number;
  totalUsers: number;
}

export interface RevenueData {
  month: string;
  revenue: number;
  sessions: number;
}

// API Response Types
export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Search and Filter Types
export interface StationSearchFilters {
  scope?: "real" | "demo";
  connectorType?: string[];
  minPower?: number;
  maxDistance?: number;
  amenities?: string[];
  priceRange?: {
    min: number;
    max: number;
  };
  availability?: boolean;
}

export interface LocationData {
  latitude: number;
  longitude: number;
  address?: string;
}
