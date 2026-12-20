export type MapProvider = "mapbox" | "google";

const configuredProvider = import.meta.env.VITE_MAP_PROVIDER?.trim().toLowerCase();

export const mapProvider: MapProvider | null =
  configuredProvider === undefined || configuredProvider === ""
    ? "mapbox"
    : configuredProvider === "mapbox" || configuredProvider === "google"
      ? configuredProvider
      : null;

export const mapboxAccessToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim() ?? "";

export function mapProviderConfigurationError(): string | null {
  if (!mapProvider) return "The configured map provider is not supported. Choose mapbox or google in the local Vite environment.";
  if (mapProvider === "mapbox" && !mapboxAccessToken) {
    return "Mapbox is selected but no public access token is configured. Add a URL-restricted VITE_MAPBOX_ACCESS_TOKEN to .env.local and restart Vite. Station listings remain available.";
  }
  return null;
}
