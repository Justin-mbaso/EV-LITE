import api from "@/services/apiClient";
import type {
  ChargingRecommendation,
} from "@/types/ev";

// Request Types
export type ChargingTimeRequest = {
  batteryCapacityKWh: number;
  currentChargePercent: number;
  targetChargePercent: number;
  chargerPowerKw: number;
  chargerType?: "AC" | "DC";
  efficiency?: number; // 0.5-1.0, default 0.9
};

export type ChargingTimeResult = {
  estimatedTimeMinutes: number;
  estimatedTimeHours: number;
  energyNeededKWh: number;
  chargerType: string;
  chargerPowerKw: number;
  explanation: string;
};

export type CostEstimateRequest = {
  energyKWh: number;
  location: string;
  chargerType?: "home" | "public_ac" | "public_dc";
  timeOfDay?: "peak" | "off_peak" | "standard";
};

export type CostEstimateResult = {
  estimatedCostNaira: number;
  pricePerKWhNaira: number;
  location: string;
  chargerType: string;
  timeOfDay: string;
  breakdown: {
    energyCost: number;
    serviceFee?: number;
    tax?: number;
  };
  explanation: string;
};

export type RecommendationRequest = {
  car: {
    make: string;
    model: string;
    year: number;
    batteryCapacityKWh?: number;
    rangeKm?: number;
  };
  location: {
    city: string;
    state?: string;
    coordinates?: {
      lat: number;
      lng: number;
    };
  };
  preferences?: {
    dailyDrivingKm?: number;
    chargingFrequency?: "daily" | "weekly" | "as_needed";
    budget?: {
      min?: number;
      max?: number;
    };
    prioritizeSpeed?: boolean;
    homeCharging?: boolean;
  };
};

export type RecommendationStation = {
  name: string;
  address: string;
  distance: number; // in km
  chargerTypes: string[];
  maxPowerKw: number;
  availability?: string;
  estimatedCostRange?: string;
  amenities?: string[];
  confidence: number;
};

export type RecommendationResult = {
  chargingStations: RecommendationStation[];
  chargingStrategy: {
    recommendedFrequency: string;
    optimalChargeRange: string;
    estimatedMonthlyCost: string;
    tips: string[];
  };
  carInsights: {
    efficiency?: string;
    rangeAnxietyLevel: string;
    suitabilityScore?: number;
    considerations: string[];
  };
  confidence: number;
  sources?: string[];
};

export type PricingInfo = {
  currency: string;
  lastUpdated: string;
  rates: {
    home: {
      peak: number;
      off_peak: number;
      standard: number;
    };
    public_ac: {
      peak: number;
      off_peak: number;
      standard: number;
    };
    public_dc: {
      peak: number;
      off_peak: number;
      standard: number;
    };
  };
  notes: string[];
};

// API Functions
export async function calculateChargingTime(
  payload: ChargingTimeRequest
): Promise<ChargingTimeResult> {
  const { data } = await api.post<ChargingTimeResult>(
    "/ai/advisor/charging-time",
    payload
  );
  return data;
}

export async function calculateCostEstimate(
  payload: CostEstimateRequest
): Promise<CostEstimateResult> {
  const { data } = await api.post<CostEstimateResult>(
    "/ai/advisor/cost-estimate",
    payload
  );
  return data;
}

export async function getRecommendations(
  payload: RecommendationRequest
): Promise<{
  recommendations: ChargingRecommendation[];
  strategy: RecommendationResult["chargingStrategy"];
  insights: RecommendationResult["carInsights"];
  confidence: number;
}> {
  const { data } = await api.post<RecommendationResult>(
    "/ai/advisor/recommendations",
    payload
  );

  return {
    // AI station descriptions have no verified coordinates or live attributes.
    recommendations: [],
    strategy: data.chargingStrategy,
    insights: data.carInsights,
    confidence: data.confidence,
  };
}

export async function getPricingInfo(params?: {
  location?: string;
  charger_type?: "home" | "public_ac" | "public_dc";
}): Promise<PricingInfo> {
  const { data } = await api.get<PricingInfo>("/ai/advisor/pricing", {
    params,
  });
  return data;
}

// Service object for convenience
export const carAdvisorService = {
  calculateChargingTime,
  calculateCostEstimate,
  getRecommendations,
  getPricingInfo,
};
