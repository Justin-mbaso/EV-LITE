import type { LocationData } from "@/types/ev";
import type {
  NavigationRoutePlan,
  NavigationRouteStep,
} from "@/types/navigation";
import { hasValidCoordinates, distanceBetweenPoints } from "@/utils/navigationGeometry";
import { mapboxAccessToken, mapProvider } from "@/config/mapProvider";

type CoordinateValue = number | (() => number) | undefined;

interface GoogleRoutePoint {
  lat?: CoordinateValue;
  lng?: CoordinateValue;
}

interface GoogleRouteStep {
  instructions?: string;
  distanceMeters?: number;
  endLocation?: GoogleRoutePoint;
}

interface GoogleRouteLeg {
  steps?: GoogleRouteStep[];
}

interface GoogleRoute {
  path?: GoogleRoutePoint[];
  distanceMeters?: number;
  durationMillis?: number;
  legs?: GoogleRouteLeg[];
}

export interface GoogleRoutesRequest {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  travelMode: "DRIVING";
  routingPreference: "TRAFFIC_UNAWARE" | "TRAFFIC_AWARE";
  fields: string[];
}

export interface GoogleRoutesClient {
  computeRoutes: (
    request: GoogleRoutesRequest
  ) => Promise<{ routes?: GoogleRoute[] }>;
}

type RoutingMode = "demo" | "live" | "unavailable";

export interface MapboxDirectionsRequest {
  coordinates: [LocationData, LocationData];
  profile: "mapbox/driving" | "mapbox/driving-traffic";
  alternatives: true;
  geometries: "geojson";
  overview: "full";
  steps: true;
}

export interface MapboxDirectionsClient {
  getDirections: (request: MapboxDirectionsRequest, signal?: AbortSignal) => Promise<{
    ok: boolean;
    status: number;
    json: () => Promise<unknown>;
  }>;
}

interface MapboxDirectionsResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: { type?: string; coordinates?: unknown };
    legs?: Array<{ steps?: Array<{ distance?: number; name?: string; maneuver?: { instruction?: string; location?: unknown } }> }>;
  }>;
  waypoints?: Array<{ location?: unknown }>;
}

const DEMO_SPEED_METERS_PER_SECOND = 8.33;

export function getRoutingMode(): RoutingMode {
  if (mapProvider === "mapbox") {

    return mapboxAccessToken ? "live" : "unavailable";
  }
  if (mapProvider === "google" && import.meta.env.VITE_GOOGLE_ROUTES_MODE === "live") return "live";
  return "unavailable";
}

function mapboxPoint(value: unknown): LocationData | undefined {
  if (!Array.isArray(value) || value.length < 2) return undefined;
  const [longitude, latitude] = value;
  return typeof latitude === "number" && typeof longitude === "number" &&
    hasValidCoordinates(latitude, longitude)
    ? { latitude, longitude }
    : undefined;
}

export async function computeMapboxRouteWithClient(
  origin: LocationData,
  destination: LocationData,
  client: MapboxDirectionsClient,
  trafficAware = false,
  signal?: AbortSignal
): Promise<NavigationRoutePlan> {
  if (!hasValidCoordinates(origin.latitude, origin.longitude) || !hasValidCoordinates(destination.latitude, destination.longitude)) {
    throw new Error("A valid starting point and station coordinate are required.");
  }

  const request: MapboxDirectionsRequest = {
    coordinates: [origin, destination],
    profile: trafficAware ? "mapbox/driving-traffic" : "mapbox/driving",
    alternatives: true,
    geometries: "geojson",
    overview: "full",
    steps: true,
  };
  const response = await client.getDirections(request, signal);
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("Mapbox could not authorize the route request. Check token restrictions and enabled services.");
    if (response.status === 429) throw new Error("Mapbox route requests are rate limited. Try again shortly.");
    throw new Error("Mapbox could not calculate a driving route. Check the destination and try again.");
  }

  let data: MapboxDirectionsResponse;
  try {
    data = await response.json() as MapboxDirectionsResponse;
  } catch {
    throw new Error("Mapbox returned an unreadable route response.");
  }
  if (data.code === "NoRoute" || data.code === "NoSegment") throw new Error("Mapbox could not find a drivable route to this station.");
  if (data.code !== "Ok" || !data.routes?.length) throw new Error("Mapbox did not return a driving route.");

  const normalizeRoute = (route: NonNullable<MapboxDirectionsResponse["routes"]>[number]) => {
    const coordinates = route.geometry?.type === "LineString" && Array.isArray(route.geometry.coordinates)
      ? route.geometry.coordinates
      : [];
    const points = coordinates.map(mapboxPoint);
    // Dropping an invalid interior point would draw an invented straight segment.
    if (points.some(point => !point)) return undefined;
    const path = points.filter((point): point is LocationData => Boolean(point));
    const steps: NavigationRouteStep[] = (route.legs ?? []).flatMap((leg) =>
      (leg.steps ?? []).flatMap((step) => {
        if (!step.maneuver?.instruction || !Number.isFinite(step.distance) || (step.distance as number) < 0) return [];
        return [{
          instruction: step.maneuver.instruction,
          distanceMeters: step.distance as number,
          roadName: step.name?.trim() || undefined,
        }];
      })
    );
    return Number.isFinite(route.distance) && (route.distance as number) >= 0 && Number.isFinite(route.duration) && (route.duration as number) >= 0 && path.length > 1 && steps.length > 0
      ? { route, path, steps }
      : undefined;
  };

  const normalized = data.routes.map(normalizeRoute).filter((route) => route !== undefined);
  const selected = normalized[0];
  if (!selected) throw new Error("Mapbox did not return a complete driving route.");
  const snappedDestination = mapboxPoint(data.waypoints?.at(-1)?.location);
  return {
    source: "mapbox-directions",
    origin,
    destination,
    path: selected.path,
    distanceMeters: selected.route.distance as number,
    durationMillis: (selected.route.duration as number) * 1000,
    trafficAware,
    steps: selected.steps,
    snappedDestination,
    alternatives: normalized.slice(1).map((alternative) => ({
      distanceMeters: alternative.route.distance as number,
      durationMillis: (alternative.route.duration as number) * 1000,
      path: alternative.path,
      steps: alternative.steps,
    })),
  };
}

function createMapboxDirectionsClient(accessToken: string): MapboxDirectionsClient {
  return {
    getDirections: async (request, signal) => {
      const [origin, destination] = request.coordinates;
      const coordinates = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
      const url = new URL(`https://api.mapbox.com/directions/v5/${request.profile}/${coordinates}`);
      url.searchParams.set("alternatives", String(request.alternatives));
      url.searchParams.set("geometries", request.geometries);
      url.searchParams.set("overview", request.overview);
      url.searchParams.set("steps", String(request.steps));
      url.searchParams.set("access_token", accessToken);
      return fetch(url, { signal });
    },
  };
}

export async function calculateLiveMapboxRoute(
  origin: LocationData,
  destination: LocationData,
  options: { trafficAware?: boolean; signal?: AbortSignal } = {}
): Promise<NavigationRoutePlan> {
  if (!mapboxAccessToken) throw new Error("Live Mapbox routing is not configured. Add a public access token and restart Vite.");
  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  options.signal?.addEventListener("abort", forwardAbort, { once: true });
  if (options.signal?.aborted) controller.abort();
  const timeout = window.setTimeout(() => controller.abort(), 15_000);
  try {
    return await computeMapboxRouteWithClient(
      origin,
      destination,
      createMapboxDirectionsClient(mapboxAccessToken),
      options.trafficAware ?? import.meta.env.VITE_MAPBOX_TRAFFIC_AWARE !== "false",
      controller.signal
    );
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Mapbox route request timed out or was cancelled. Try again.");
    throw error;
  } finally {
    window.clearTimeout(timeout);
    options.signal?.removeEventListener("abort", forwardAbort);
  }
}

function readCoordinate(value: CoordinateValue): number {
  return typeof value === "function" ? value() : value ?? Number.NaN;
}

function toLocation(point: GoogleRoutePoint | undefined) {
  if (!point) return undefined;
  const latitude = readCoordinate(point.lat);
  const longitude = readCoordinate(point.lng);
  return hasValidCoordinates(latitude, longitude)
    ? { latitude, longitude }
    : undefined;
}

export async function computeGoogleRouteWithClient(
  origin: LocationData,
  destination: LocationData,
  client: GoogleRoutesClient,
  trafficAware = false
): Promise<NavigationRoutePlan> {
  if (
    !hasValidCoordinates(origin.latitude, origin.longitude) ||
    !hasValidCoordinates(destination.latitude, destination.longitude)
  ) {
    throw new Error("A valid starting point and station coordinate are required.");
  }

  const response = await client.computeRoutes({
    origin: { lat: origin.latitude, lng: origin.longitude },
    destination: { lat: destination.latitude, lng: destination.longitude },
    travelMode: "DRIVING",
    routingPreference: trafficAware ? "TRAFFIC_AWARE" : "TRAFFIC_UNAWARE",
    fields: ["path", "distanceMeters", "durationMillis", "legs.steps"],
  });
  const route = response.routes?.[0];
  const path = (route?.path ?? []).flatMap((point) => {
    const location = toLocation(point);
    return location ? [location] : [];
  });

  if (
    !route ||
    path.length < 2 ||
    !Number.isFinite(route.distanceMeters) ||
    !Number.isFinite(route.durationMillis)
  ) {
    throw new Error("Google Routes did not return a complete driving route.");
  }

  const steps: NavigationRouteStep[] = (route.legs ?? []).flatMap((leg) =>
    (leg.steps ?? []).flatMap((step) => {
      const endLocation = toLocation(step.endLocation);
      if (!step.instructions || !Number.isFinite(step.distanceMeters)) return [];
      return [{
        instruction: step.instructions,
        distanceMeters: step.distanceMeters as number,
        endLocation,
      }];
    })
  );

  return {
    source: "google-routes",
    origin,
    destination,
    path,
    distanceMeters: route.distanceMeters as number,
    durationMillis: route.durationMillis as number,
    trafficAware,
    steps,
  };
}

export function createDemoRoute(
  origin: LocationData,
  destination: LocationData
): NavigationRoutePlan {
  if (
    !hasValidCoordinates(origin.latitude, origin.longitude) ||
    !hasValidCoordinates(destination.latitude, destination.longitude)
  ) {
    throw new Error("A valid starting point and station coordinate are required.");
  }

  const distanceMeters = distanceBetweenPoints(origin, destination);
  const durationMillis = Math.max(
    60_000,
    Math.round(distanceMeters / DEMO_SPEED_METERS_PER_SECOND) * 1000
  );
  const path = [
    { latitude: origin.latitude, longitude: origin.longitude },
    { latitude: destination.latitude, longitude: destination.longitude },
  ];
  const stepFractions = [0.35, 0.7, 1];
  const steps = stepFractions.map((fraction, index) => ({
    instruction:
      index === stepFractions.length - 1
        ? "Demo guidance: continue to the destination marker."
        : "Demo guidance: continue along the straight-line segment.",
    distanceMeters: distanceMeters * (fraction - (index === 0 ? 0 : stepFractions[index - 1])),
    endLocation: {
      latitude: origin.latitude + (destination.latitude - origin.latitude) * fraction,
      longitude: origin.longitude + (destination.longitude - origin.longitude) * fraction,
    },
  }));

  return {
    source: "demo",
    origin,
    destination,
    path,
    distanceMeters,
    durationMillis,
    trafficAware: false,
    steps,
  };
}

async function getGoogleRoutesClient(): Promise<GoogleRoutesClient> {
  if (!window.google?.maps) {
    throw new Error("Google Maps must be loaded before requesting a live route.");
  }
  const maps = window.google.maps as typeof window.google.maps & {
    importLibrary?: (library: "routes") => Promise<unknown>;
  };
  if (typeof maps.importLibrary !== "function") {
    throw new Error("The Google Maps Routes library is unavailable.");
  }
  const routesLibrary = (await maps.importLibrary("routes")) as {
    Route?: { computeRoutes: GoogleRoutesClient["computeRoutes"] };
  };
  if (typeof routesLibrary.Route?.computeRoutes !== "function") {
    throw new Error("The Google Routes API is not available for this Maps version.");
  }
  return { computeRoutes: routesLibrary.Route.computeRoutes };
}

function isTrafficAwareEnabled(): boolean {
  return import.meta.env.VITE_GOOGLE_ROUTES_TRAFFIC_AWARE === "true";
}

export async function calculateNavigationRoute(
  origin: LocationData,
  destination: LocationData
): Promise<NavigationRoutePlan> {
  const mode = getRoutingMode();
  if (mode === "demo") return createDemoRoute(origin, destination);
  if (mode === "unavailable") {
    throw new Error("Live routing is not enabled for this deployment.");
  }
  if (mapProvider === "mapbox") return calculateLiveMapboxRoute(origin, destination);
  if (mapProvider !== "google") throw new Error("A supported route provider is not configured.");
  return computeGoogleRouteWithClient(
    origin,
    destination,
    await getGoogleRoutesClient(),
    isTrafficAwareEnabled()
  );
}

export async function calculateLiveNavigationRoute(
  origin: LocationData,
  destination: LocationData,
  options: { signal?: AbortSignal } = {}
): Promise<NavigationRoutePlan> {
  if (mapProvider === "mapbox") return calculateLiveMapboxRoute(origin, destination, { signal: options.signal });
  if (mapProvider !== "google") throw new Error("A supported route provider is not configured.");
  return computeGoogleRouteWithClient(
    origin,
    destination,
    await getGoogleRoutesClient(),
    isTrafficAwareEnabled()
  );
}
