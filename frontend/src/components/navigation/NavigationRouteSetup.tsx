import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import MapSurface from "@/components/MapSurface";
import { ContextSheet, type SheetPosition } from "@/components/ContextSheet";
import { Button } from "@/components/ui/button";
import RoutePreviewPanel from "./RoutePreviewPanel";
import { useNavigationSession } from "@/hooks/useNavigationSession";
import { chargingStationsApi } from "@/services/api/modules/chargingStations";
import { calculateLiveNavigationRoute } from "@/services/navigation/routeService";
import { requestNavigationLocation } from "@/services/navigation/location";
import { resolveStationDestination, validateStationRouteEndpoint } from "@/services/map/stationDestination";
import { canNavigateToStation } from "@/utils/stationVerification";
import type { LocationData } from "@/types/ev";
import type { NavigationRouteAlternative, NavigationRoutePlan } from "@/types/navigation";

// Get directions enters this existing navigation route. A failed road/address lookup
// stays here; opening a different maps application always requires an explicit choice.
export function NavigationRouteSetup({ stationId }: { stationId: string }) {
  const navigate = useNavigate(), session = useNavigationSession();
  const [operation] = useState(() => crypto.randomUUID());
  const [attempt, setAttempt] = useState(0);
  const [manualOrigin, setManualOrigin] = useState<LocationData | null>(null);
  const [alternative, setAlternative] = useState<NavigationRoutePlan | null>(null);
  const [sheet, setSheet] = useState<SheetPosition>("full");
  const surface = useRef<HTMLElement | null>(null);
  const policy = { retry: false, staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;
  const stationQuery = useQuery({
    queryKey: ["navigation-station", operation, stationId], ...policy,
    queryFn: async () => {
      const response = await chargingStationsApi.getCompany();
      const station = response.uiStations.find(item => item.id === stationId || item.aliases?.includes(stationId));
      if (!station) throw new Error("This station is no longer available. Choose another stop.");
      if (station.listingStatus === "demonstration") throw new Error("Demonstration stations cannot be used for live navigation.");
      return station;
    },
  });
  const destinationQuery = useQuery({
    queryKey: ["navigation-destination", operation, stationId], ...policy, enabled: Boolean(stationQuery.data),
    queryFn: () => resolveStationDestination(stationQuery.data!),
  });
  const routeQuery = useQuery({
    queryKey: ["navigation-road-preview", operation, stationId, attempt, manualOrigin], ...policy, enabled: Boolean(destinationQuery.data),
    queryFn: async () => {
      const station = destinationQuery.data!;
      const origin = manualOrigin ?? await requestNavigationLocation();
      const route = await calculateLiveNavigationRoute(origin, { latitude: station.latitude, longitude: station.longitude });
      validateStationRouteEndpoint(route, station);
      return route;
    },
  });
  const station = destinationQuery.data ?? stationQuery.data;
  const hasStation = Boolean(station);
  useEffect(() => {
    const element = surface.current, panel = element?.querySelector(".context-sheet");
    if (!element || !panel) return;
    const observer = new ResizeObserver(() => element.style.setProperty("--sheet-height", panel.getBoundingClientRect().height + "px"));
    observer.observe(panel);
    return () => observer.disconnect();
  }, [hasStation]);
  const route = alternative ?? routeQuery.data ?? null;
  const retry = () => {
    setAlternative(null);
    if (destinationQuery.isError) { void destinationQuery.refetch(); return; }
    setManualOrigin(null); setAttempt(value => value + 1);
  };
  const selectAlternative = (value: NavigationRouteAlternative) => {
    if (route) setAlternative({ ...route, ...value, alternatives: route.alternatives });
  };
  if (!station) return <section className="consumer-page navigation-recovery" aria-label="In-app navigation">
    <h1>{stationQuery.isError ? "Couldn’t load this stop" : "Preparing directions"}</h1>
    {stationQuery.isError ? <><p role="alert">{stationQuery.error.message}</p><Button onClick={() => void stationQuery.refetch()}>Try again</Button></> : <p role="status">Loading station details…</p>}
    <Button variant="secondary" onClick={() => navigate("/dashboard/home")}>Back to Home</Button>
  </section>;
  const status = destinationQuery.isFetching ? "resolving" : destinationQuery.isError ? "error" : routeQuery.isFetching ? "calculating" : routeQuery.isError ? "error" : route ? "ready" : "locating";
  const error = destinationQuery.error ?? routeQuery.error;
  const destination = canNavigateToStation(station) ? { latitude: station.latitude, longitude: station.longitude } : null;
  return <main ref={surface} className="mobility-home navigation-setup" aria-label="In-app navigation">
    <div className="home-map"><MapSurface center={route?.origin ?? destination} followCenter={false}
      markers={destination ? [{ id: station.id, position: { lat: destination.latitude, lng: destination.longitude }, title: station.name }] : []}
      routePath={route?.path} userLocation={route?.origin ?? null} /></div>
    <ContextSheet position={sheet} onPosition={setSheet}>
      <RoutePreviewPanel station={station} status={status} route={status === "ready" ? route : null} error={error?.message ?? null}
        onClose={() => navigate("/dashboard/home")} onRetryLocation={retry}
        onCalculateManual={(latitude, longitude) => { setAlternative(null); setManualOrigin({ latitude, longitude }); setAttempt(value => value + 1); }}
        onRetryRoute={() => { setAlternative(null); setAttempt(value => value + 1); }}
        onUseDemoRoute={() => undefined} canUseDemoRoute={false} onSelectAlternative={selectAlternative}
        onStartNavigation={() => { if (!route || status !== "ready") return; session.setPlan({ station, route }); navigate("/dashboard/navigation", { replace: true }); }} />
    </ContextSheet>
  </main>;
}
