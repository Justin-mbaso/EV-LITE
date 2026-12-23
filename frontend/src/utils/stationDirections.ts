import type { ChargingStation } from "@/types/ev";

export function externalStationDirections(station: ChargingStation): string | null {
  if (station.listingStatus === "demonstration" || !station.address.trim()) return null;
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("destination", `${station.name}, ${station.address}`);
  url.searchParams.set("travelmode", "driving");
  url.searchParams.set("dir_action", "navigate");
  if (station.googlePlaceId) url.searchParams.set("destination_place_id", station.googlePlaceId);
  return url.toString();
}

export function canPreviewStation(station: ChargingStation): boolean {
  return station.listingStatus !== "demonstration" && Boolean(station.geocodingAddress || externalStationDirections(station));
}

export function canRecordAtStation(station: ChargingStation): boolean {
  return station.verification?.access !== "restricted" && (station.manualSessionEligible ?? !(station.verification && station.verification.access !== "reported-public"));
}
