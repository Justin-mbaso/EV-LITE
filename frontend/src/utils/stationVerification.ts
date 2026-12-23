import type { ChargingStation } from "@/types/ev";
import { hasValidCoordinates } from "@/utils/navigationGeometry";

export function stationVerificationLabel(station: ChargingStation) {
  if (station.listingStatus === "demonstration") return "Demo";
  const status = station.verification?.status;
  if (station.verification?.access === "unknown") return "Check access";
  if (status === "field-verified") return "Field checked";
  return null;
}
export function canNavigateToStation(station: ChargingStation) {
  return station.listingStatus !== "demonstration" && (station.navigationEligible !== false || Boolean(station.temporaryDestination)) && hasValidCoordinates(station.latitude, station.longitude) && !(station.latitude === 0 && station.longitude === 0);
}
