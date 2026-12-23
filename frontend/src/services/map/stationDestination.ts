import { mapboxAccessToken, mapProvider } from "@/config/mapProvider";
import type { ChargingStation, LocationData } from "@/types/ev";
import { canNavigateToStation } from "@/utils/stationVerification";
import { distanceBetweenPoints } from "@/utils/navigationGeometry";
import type { NavigationRoutePlan } from "@/types/navigation";

type GeocodeFeature = { geometry?: { coordinates?: unknown }; properties?: { feature_type?: string; name?: string; match_code?: Record<string, string>; context?: { country?: { country_code?: string }; region?: { name?: string }; place?: { name?: string } } } };
const normalized = (value: unknown) => typeof value === "string" ? value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() : "";

export function acceptedStationAddress(feature: GeocodeFeature, station: ChargingStation): (LocationData & { precision: "address" | "street" }) | null {
  const properties = feature.properties, coordinates = feature.geometry?.coordinates;
  if (!properties || !["address", "street"].includes(properties.feature_type ?? "") || !Array.isArray(coordinates)) return null;
  const [longitude, latitude] = coordinates;
  if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < 4 || latitude > 14 || longitude < 2.5 || longitude > 15) return null;
  const countryCode = properties.context?.country?.country_code;
  if (typeof countryCode !== "string" || countryCode.toLowerCase() !== "ng") return null;
  const match = properties.match_code;
  if (match?.confidence === "low" || ["address_number", "street", "place", "region", "country"].some(part => match?.[part] === "unmatched")) return null;
  const requested = station.geocodingAddress;
  if (!requested) return null;
  const region = normalized(properties.context?.region?.name ?? "");
  const place = normalized(properties.context?.place?.name ?? "");
  const expectedRegion = normalized(requested.region);
  const localityMatches = region.includes(expectedRegion) || expectedRegion.includes(region) && Boolean(region) || place === normalized(requested.place) || expectedRegion === "fct" && /abuja|federal capital/.test(region);
  if (!localityMatches) return null;
  const streetTokens = normalized(requested.addressLine1).split(" ").filter(token => token.length >= 4 && !["street", "road", "hotel", "lagos", "abuja", "plot", "block", "main", "park"].includes(token));
  const name = normalized(properties.name ?? "");
  if (!streetTokens.some(token => name.includes(token)) && match?.street !== "matched") return null;
  return { latitude, longitude, precision: properties.feature_type as "address" | "street" };
}

// Called only from an explicit user action. No file, storage, persistent cache or backend write.
export async function resolveStationDestination(station: ChargingStation, signal?: AbortSignal, fetcher: typeof fetch = fetch, token = mapboxAccessToken): Promise<ChargingStation> {
  if (canNavigateToStation(station)) return station;
  const address = station.geocodingAddress;
  if (mapProvider !== "mapbox" || !token || !address) throw new Error("An in-app destination is not available for this station yet.");
  const url = new URL("https://api.mapbox.com/search/geocode/v6/forward");
  url.searchParams.set("address_line1", address.addressLine1);
  url.searchParams.set("place", address.place); url.searchParams.set("region", address.region);
  url.searchParams.set("country", "NG"); url.searchParams.set("types", "address,street");
  url.searchParams.set("autocomplete", "false"); url.searchParams.set("permanent", "false");
  url.searchParams.set("limit", "3"); url.searchParams.set("access_token", token);
  const controller = new AbortController(), timeout = window.setTimeout(() => controller.abort(), 12000);
  const abort = () => controller.abort(); signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) controller.abort();
  try {
    const response = await fetcher(url, { signal: controller.signal });
    if (!response.ok) throw new Error(response.status === 429 ? "Address lookup is busy. Try again later." : "Address lookup is unavailable. Try again.");
    const body = await response.text();
    if (body.length > 512000) throw new Error("Address response was too large.");
    const data = JSON.parse(body) as { features?: GeocodeFeature[] };
    const destination = data.features?.map(feature => acceptedStationAddress(feature, station)).find(point => point !== null);
    if (!destination) throw new Error("The station address could not be matched confidently. In-app guidance has not started.");
    return { ...station, latitude: destination.latitude, longitude: destination.longitude, temporaryDestination: { source: "mapbox-temporary", precision: destination.precision } };
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Address lookup timed out or was cancelled. Try again.");
    if (error instanceof TypeError) throw new Error("Address lookup is unavailable. Try again.");
    throw error;
  } finally { window.clearTimeout(timeout); signal?.removeEventListener("abort", abort); }
}

export function validateStationRouteEndpoint(route: NavigationRoutePlan, station: ChargingStation) {
  const endpoint = route.path.at(-1), destination = { latitude: station.latitude, longitude: station.longitude };
  if (!endpoint || distanceBetweenPoints(endpoint, destination) > 150 || route.snappedDestination && distanceBetweenPoints(route.snappedDestination, destination) > 150) throw new Error("The driving route does not reach this station closely enough. In-app guidance has not started.");
}
