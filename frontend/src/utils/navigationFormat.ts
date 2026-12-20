export function formatNavigationDistance(distanceMeters: number | null | undefined): string {
  if (distanceMeters == null || !Number.isFinite(distanceMeters)) return "Unavailable";
  if (distanceMeters < 1000) return `${Math.max(0, Math.round(distanceMeters))} m`;
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export function formatNavigationDuration(durationMillis: number | null | undefined): string {
  if (durationMillis == null || !Number.isFinite(durationMillis)) return "Unavailable";
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours} hr ${minutes} min` : `${totalMinutes} min`;
}

export function formatArrivalTime(durationMillis: number | null | undefined): string {
  if (durationMillis == null || !Number.isFinite(durationMillis)) return "Unavailable";
  return new Date(Date.now() + durationMillis).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}
