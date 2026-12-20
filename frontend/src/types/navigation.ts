import type { ChargingStation, LocationData } from "@/types/ev";

export type NavigationRouteSource = "mapbox-directions" | "google-routes" | "demo";

export interface NavigationRouteAlternative {
  distanceMeters: number;
  durationMillis: number;
  path: Array<{ latitude: number; longitude: number }>;
  steps: NavigationRouteStep[];
}

export interface NavigationRouteStep {
  instruction: string;
  distanceMeters: number;
  roadName?: string;
  endLocation?: { latitude: number; longitude: number };
}

export interface NavigationRoutePlan {
  source: NavigationRouteSource;
  origin: LocationData;
  destination: LocationData;
  path: Array<{ latitude: number; longitude: number }>;
  distanceMeters: number;
  durationMillis: number | null;
  trafficAware: boolean;
  steps: NavigationRouteStep[];
  /** Provider-snapped endpoint, kept separate from the supplied station coordinate. */
  snappedDestination?: LocationData;
  alternatives?: NavigationRouteAlternative[];
}

export interface NavigationPlan {
  station: ChargingStation;
  route: NavigationRoutePlan;
}
