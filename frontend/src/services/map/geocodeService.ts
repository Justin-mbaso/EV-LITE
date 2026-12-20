import { mapboxAccessToken, mapProvider } from "@/config/mapProvider";
import type { LocationData } from "@/types/ev";
import { hasValidCoordinates } from "@/utils/navigationGeometry";

interface MapboxGeocodingResponse {
  features?: Array<{
    geometry?: { coordinates?: unknown };
  }>;
}

export async function geocodeMapboxLocation(
  query: string,
  accessToken = mapboxAccessToken,
  fetcher: typeof fetch = fetch
): Promise<LocationData> {
  if (!accessToken) throw new Error("Mapbox location search is not configured. Add a public access token and restart Vite.");
  const normalizedQuery = query.trim();
  if (!normalizedQuery) throw new Error("Enter a location to search.");

  const url = new URL("https://api.mapbox.com/search/geocode/v6/forward");
  url.searchParams.set("q", normalizedQuery);
  url.searchParams.set("country", "NG");
  url.searchParams.set("limit", "1");
  url.searchParams.set("access_token", accessToken);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetcher(url, { signal: controller.signal });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error("Mapbox could not authorize location search. Check the token and enabled services.");
      if (response.status === 429) throw new Error("Mapbox location search is rate limited. Try again shortly.");
      throw new Error("Mapbox location search is unavailable. Try again or use a different location.");
    }
    const data = (await response.json()) as MapboxGeocodingResponse;
    const coordinates = data.features?.[0]?.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      throw new Error("The entered location could not be found.");
    }
    const [longitude, latitude] = coordinates;
    if (typeof latitude !== "number" || typeof longitude !== "number" || !hasValidCoordinates(latitude, longitude)) {
      throw new Error("Mapbox returned an invalid location result.");
    }
    return { latitude, longitude };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error("Mapbox location search timed out. Try again.");
    if (error instanceof TypeError) throw new Error("Mapbox location search is unavailable. Try again or use a different location.");
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function geocodeLocation(query: string): Promise<LocationData> {
  if (mapProvider === "mapbox") return geocodeMapboxLocation(query);
  if (mapProvider === "google") {
    if (!window.google?.maps?.Geocoder) throw new Error("Google Maps location search is unavailable.");
    return new Promise((resolve, reject) => {
      new window.google.maps.Geocoder().geocode({ address: query }, (results, status) => {
        const location = results?.[0]?.geometry.location;
        if (status === "OK" && location) resolve({ latitude: location.lat(), longitude: location.lng() });
        else reject(new Error("The entered location could not be found."));
      });
    });
  }
  throw new Error("Location search is unavailable because the map provider is not configured.");
}
