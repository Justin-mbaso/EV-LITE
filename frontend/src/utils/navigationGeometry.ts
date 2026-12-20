import type { LocationData } from "@/types/ev";

export interface RouteProgress {
  distanceFromRouteMeters: number;
  progressMeters: number;
  progressFraction: number;
}

const EARTH_RADIUS_METERS = 6_371_000;

export function hasValidCoordinates(latitude: number, longitude: number): boolean {
  return Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 && latitude <= 90 &&
    longitude >= -180 && longitude <= 180;
}

export function distanceBetweenPoints(a: LocationData, b: LocationData): number {
  const toRadians = (degrees: number) => degrees * (Math.PI / 180);
  const dLat = toRadians(b.latitude - a.latitude);
  const dLng = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const term = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
}

export function measureRouteProgress(
  route: Array<{ latitude: number; longitude: number }>,
  position: LocationData
): RouteProgress {
  if (route.length < 2 || !hasValidCoordinates(position.latitude, position.longitude)) {
    return { distanceFromRouteMeters: Number.POSITIVE_INFINITY, progressMeters: 0, progressFraction: 0 };
  }

  const radians = Math.PI / 180;
  const metersPerDegreeLat = 111_132;
  const metersPerDegreeLng = 111_320 * Math.cos(position.latitude * radians);
  const px = position.longitude * metersPerDegreeLng;
  const py = position.latitude * metersPerDegreeLat;
  let totalMeters = 0;
  const segments = route.slice(1).map((end, index) => {
    const start = route[index];
    const ax = start.longitude * metersPerDegreeLng;
    const ay = start.latitude * metersPerDegreeLat;
    const bx = end.longitude * metersPerDegreeLng;
    const by = end.latitude * metersPerDegreeLat;
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy);
    totalMeters += length;
    return { ax, ay, dx, dy, length };
  });

  let nearestDistance = Number.POSITIVE_INFINITY;
  let nearestProgress = 0;
  let traversedMeters = 0;
  for (const segment of segments) {
    const lengthSquared = segment.dx ** 2 + segment.dy ** 2;
    const ratio = lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1,
          ((px - segment.ax) * segment.dx + (py - segment.ay) * segment.dy) / lengthSquared
        ));
    const projectedX = segment.ax + ratio * segment.dx;
    const projectedY = segment.ay + ratio * segment.dy;
    const distance = Math.hypot(px - projectedX, py - projectedY);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestProgress = traversedMeters + segment.length * ratio;
    }
    traversedMeters += segment.length;
  }

  return {
    distanceFromRouteMeters: nearestDistance,
    progressMeters: nearestProgress,
    progressFraction: totalMeters > 0 ? Math.min(1, nearestProgress / totalMeters) : 0,
  };
}

export function pointAlongRoute(
  route: Array<{ latitude: number; longitude: number }>,
  progressFraction: number
): LocationData {
  if (route.length === 0) throw new Error("A route path is required.");
  if (route.length === 1) return route[0];
  const ratio = Math.max(0, Math.min(1, progressFraction));
  const lengths = route.slice(1).map((point, index) => distanceBetweenPoints(route[index], point));
  const totalLength = lengths.reduce((sum, length) => sum + length, 0);
  if (totalLength === 0) return route[route.length - 1];

  let remaining = ratio * totalLength;
  for (let index = 0; index < lengths.length; index += 1) {
    const segmentLength = lengths[index];
    if (remaining <= segmentLength || index === lengths.length - 1) {
      const fraction = segmentLength === 0 ? 0 : remaining / segmentLength;
      const start = route[index];
      const end = route[index + 1];
      return {
        latitude: start.latitude + (end.latitude - start.latitude) * fraction,
        longitude: start.longitude + (end.longitude - start.longitude) * fraction,
      };
    }
    remaining -= segmentLength;
  }
  return route[route.length - 1];
}
