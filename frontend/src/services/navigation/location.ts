import type { LocationData } from "@/types/ev";

export interface NavigationPosition extends LocationData {
  accuracyMeters: number;
  timestamp: number;
  headingDegrees: number | null;
}

export interface NavigationGeolocation {
  getCurrentPosition: Geolocation["getCurrentPosition"];
  watchPosition: Geolocation["watchPosition"];
  clearWatch: Geolocation["clearWatch"];
}

function getGeolocation(override?: NavigationGeolocation): NavigationGeolocation {
  const geolocation = override ?? navigator.geolocation;
  if (!geolocation) throw new Error("Location services are not supported by this browser.");
  return geolocation;
}

function toNavigationPosition(position: GeolocationPosition): NavigationPosition {
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracyMeters: position.coords.accuracy,
    timestamp: position.timestamp,
    headingDegrees: Number.isFinite(position.coords.heading)
      ? position.coords.heading
      : null,
  };
}

export function describeLocationError(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) {
    return "Location permission was denied. Enter starting coordinates to preview a route.";
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return "Your current location is unavailable. Try again or enter starting coordinates.";
  }
  if (error.code === error.TIMEOUT) {
    return "The location request timed out. Try again or enter starting coordinates.";
  }
  return "Your current location could not be determined. Try again or enter starting coordinates.";
}

export function requestNavigationLocation(
  geolocationOverride?: NavigationGeolocation
): Promise<NavigationPosition> {
  let geolocation: NavigationGeolocation;
  try {
    geolocation = getGeolocation(geolocationOverride);
  } catch (error) {
    return Promise.reject(error);
  }

  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(
      (position) => resolve(toNavigationPosition(position)),
      (error) => reject(new Error(describeLocationError(error))),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5_000 }
    );
  });
}

export function watchNavigationLocation(
  onPosition: (position: NavigationPosition) => void,
  onError: (message: string) => void,
  geolocationOverride?: NavigationGeolocation
): () => void {
  let geolocation: NavigationGeolocation;
  try {
    geolocation = getGeolocation(geolocationOverride);
  } catch (error) {
    onError(error instanceof Error ? error.message : "Location services are unavailable.");
    return () => {};
  }

  const watchId = geolocation.watchPosition(
    (position) => onPosition(toNavigationPosition(position)),
    (error) => onError(describeLocationError(error)),
    { enableHighAccuracy: true, timeout: 15_000, maximumAge: 2_000 }
  );
  return () => geolocation.clearWatch(watchId);
}
