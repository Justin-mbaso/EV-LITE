import MapSurface from "@/components/MapSurface";
import { Button } from "@/components/ui/button";
import { useNavigationSession } from "@/hooks/useNavigationSession";
import {
  calculateLiveNavigationRoute,
  createDemoRoute,
} from "@/services/navigation/routeService";
import { watchNavigationLocation, type NavigationPosition } from "@/services/navigation/location";
import type { LocationData } from "@/types/ev";
import type { NavigationRoutePlan } from "@/types/navigation";
import type { MapViewport } from "@/types/map";
import {
  distanceBetweenPoints,
  measureRouteProgress,
  pointAlongRoute,
} from "@/utils/navigationGeometry";
import {
  formatArrivalTime,
  formatNavigationDistance,
  formatNavigationDuration,
} from "@/utils/navigationFormat";
import {
  ArrowUpRight,
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  Minus,
  LocateFixed,


  Pause,
  Play,


} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { StatusLabel } from "@/components/ui/feedback";
import { chargingStationsApi } from "@/services/api/modules/chargingStations";
import { requestNavigationLocation } from "@/services/navigation/location";
import { useResolvedPrimaryVehicle } from "@/services/hooks/resolvedVehicle";

const DEVIATION_THRESHOLD_METERS = 85;
const ARRIVAL_THRESHOLD_METERS = 40;
const REROUTE_COOLDOWN_MS = 45_000;
const LOCATION_ACCURACY_LIMIT_METERS = 100;

type LocationStatus = "demo" | "acquiring" | "tracking" | "low-accuracy" | "lost" | "paused";

function calculateStepState(route: NavigationRoutePlan, progressMeters: number) {
  let distanceBeforeStep = 0;
  for (const [index, step] of route.steps.entries()) {
    const distanceAfterStep = distanceBeforeStep + step.distanceMeters;
    if (progressMeters < distanceAfterStep) {
      const upcomingStep = route.steps[index + 1];
      return {
        instruction: upcomingStep?.instruction ?? step.instruction,
        currentRoad: step.roadName,
        nextTurnMeters: upcomingStep ? Math.max(0, distanceAfterStep - progressMeters) : null,
      };
    }
    distanceBeforeStep = distanceAfterStep;
  }
  return {
    instruction: route.steps.at(-1)?.instruction ?? "Follow the route line to the destination marker.",
    currentRoad: undefined,
    nextTurnMeters: null,
  };
}

function makeDemoDeviation(location: LocationData): LocationData {
  return { latitude: location.latitude + 0.006, longitude: location.longitude };
}

export default function NavigationPage() {
  const navigate = useNavigate();
  const { plan, clearPlan, restoreId, selectStation, setPlan } = useNavigationSession();
  const resolved = useResolvedPrimaryVehicle();
  const [restoring,setRestoring] = useState(false);
  const [restoreError,setRestoreError] = useState("");
  const restoreJourney = async () => {
    if (!restoreId || restoring) return;
    setRestoring(true);setRestoreError("");
    try {
      const response = await chargingStationsApi.getCompany();
      const station = response.uiStations.find(s=>s.id===restoreId);
      if (!station) throw new Error("That stop is no longer available.");
      selectStation(station);
      if(station.listingStatus==="demonstration") { navigate("/dashboard/home", {replace:true}); return; }
      const position = await requestNavigationLocation();
      const route = await calculateLiveNavigationRoute(position,{latitude:station.latitude,longitude:station.longitude});
      // Fresh preview requires another deliberate Start action. Never resume guidance automatically.
      setPlan({station,route});
      navigate("/dashboard/home", {replace:true,state:{showRoutePreview:true}});
    } catch(e){setRestoreError(e instanceof Error?e.message:"Couldn’t restore your journey.");}
    finally {setRestoring(false);}
  };
  const [route, setRoute] = useState<NavigationRoutePlan | null>(plan?.route ?? null);
  const [position, setPosition] = useState<NavigationPosition | LocationData | null>(null);
  const [progressFraction, setProgressFraction] = useState(0);
  const [progressMeters, setProgressMeters] = useState(0);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>(plan?.route.source === "demo" ? "demo" : "acquiring");
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isRerouting, setIsRerouting] = useState(false);
  const [routeMessage, setRouteMessage] = useState<string | null>(null);
  const [hasArrived, setHasArrived] = useState(false);
  const [followUser, setFollowUser] = useState(true);
  const [manualMapCenter, setManualMapCenter] = useState<LocationData | null>(null);
  const [locationRetryCount, setLocationRetryCount] = useState(0);
  const [map, setMap] = useState<MapViewport | null>(null);
  const deviationFixCount = useRef(0);
  const lastRerouteAt = useRef(0);
  const rerouteInFlight = useRef(false);
  const rerouteController = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!plan) return;
    rerouteController.current?.abort();
    rerouteController.current = null;
    rerouteInFlight.current = false;
    setRoute(plan.route);
    setPosition(plan.route.source === "demo" ? plan.route.origin : null);
    setProgressFraction(0);
    setProgressMeters(0);
    deviationFixCount.current = 0;
    setHasArrived(false);
    setLocationError(null);
    setLocationStatus(plan.route.source === "demo" ? "demo" : "acquiring");
  }, [plan]);

  useEffect(() => {
    if (!plan || !route || route.source === "demo" || isPaused || hasArrived) {
      if (isPaused && route && route.source !== "demo") setLocationStatus("paused");
      return;
    }

    setLocationStatus("acquiring");
    const controller = rerouteController;
    const stop = watchNavigationLocation((nextPosition) => {
      if (Date.now()-nextPosition.timestamp>20000) { setLocationStatus("lost"); return; }
      setPosition(nextPosition);
      if (nextPosition.accuracyMeters > LOCATION_ACCURACY_LIMIT_METERS) {
        setLocationStatus("low-accuracy");
        return;
      }

      setLocationStatus("tracking");
      setLocationError(null);
      const progress = measureRouteProgress(route.path, nextPosition);
      setProgressFraction(progress.progressFraction);
      setProgressMeters(progress.progressFraction * route.distanceMeters);

      if (nextPosition.accuracyMeters <= ARRIVAL_THRESHOLD_METERS &&
          distanceBetweenPoints(nextPosition, route.snappedDestination ?? route.destination) <= ARRIVAL_THRESHOLD_METERS) {
        setHasArrived(true);
        setProgressFraction(1);
        setProgressMeters(route.distanceMeters);
        return;
      }

      if (progress.distanceFromRouteMeters > DEVIATION_THRESHOLD_METERS) {
        deviationFixCount.current += 1;
      } else {
        deviationFixCount.current = 0;
      }

      if (
        deviationFixCount.current >= 2 &&
        !rerouteInFlight.current &&
        Date.now() - lastRerouteAt.current >= REROUTE_COOLDOWN_MS
      ) {
        rerouteInFlight.current = true;
        lastRerouteAt.current = Date.now();
        deviationFixCount.current = 0;
        const controller = new AbortController();
        rerouteController.current = controller;
        setIsRerouting(true);
        setRouteMessage("Updating route…");
        void calculateLiveNavigationRoute(nextPosition, route.destination, { signal: controller.signal })
          .then((updatedRoute) => {
            if (controller.signal.aborted) return;
            setRoute(updatedRoute);
            setProgressFraction(0);
            setProgressMeters(0);
            setRouteMessage("Route updated");
          })
          .catch((error: unknown) => {
            if (!controller.signal.aborted) setRouteMessage(error instanceof Error ? error.message : "The route could not be updated. Continue using the current route with care.");
          })
          .finally(() => {
            if (rerouteController.current === controller) {
              rerouteController.current = null;
              rerouteInFlight.current = false;
              setIsRerouting(false);
            }
          });
      }
    }, (message) => {
      setLocationStatus("lost");
      setLocationError(message);
    });
    return () => { stop(); controller.current?.abort(); };
  }, [hasArrived, isPaused, locationRetryCount, plan, route]);

  useEffect(() => () => rerouteController.current?.abort(), []);

  const stepState = useMemo(
    () => route ? calculateStepState(route, progressMeters) : null,
    [progressMeters, route]
  );
  const remainingRatio = Math.max(0, 1 - progressFraction);
  const remainingMeters = route ? route.distanceMeters * remainingRatio : null;
  const remainingDuration = route?.durationMillis == null
    ? null
    : route.durationMillis * remainingRatio;
  const mapCenter = followUser && position
    ? { latitude: position.latitude, longitude: position.longitude }
    : manualMapCenter ?? route?.origin ?? null;
  const destinationMarker = plan && Number.isFinite(plan.station.latitude) && Number.isFinite(plan.station.longitude)
    ? [{
        id: plan.station.id,
        position: { lat: plan.station.latitude, lng: plan.station.longitude },
        title: plan.station.name,
      }]
    : [];

  const endNavigation = () => {
    clearPlan();
    navigate("/dashboard/home", { replace: true });
  };

  const recenter = () => {
    if (!map || !position) return;
    setFollowUser(true);
    setManualMapCenter(null);
    map.panTo({ latitude: position.latitude, longitude: position.longitude });
    map.setZoom(16);
  };

  const retryLocationTracking = () => {
    setLocationError(null);
    setLocationStatus("acquiring");
    setLocationRetryCount((count) => count + 1);
  };

  const stopFollowingMap = () => {
    const center = map?.getCenter();
    if (center) setManualMapCenter(center);
    setFollowUser(false);
  };

  const rememberManualMapCenter = () => {
    const center = map?.getCenter();
    if (center) setManualMapCenter(center);
  };

  const advanceDemo = () => {
    if (!route || route.source !== "demo" || isPaused || hasArrived) return;
    const nextFraction = Math.min(1, progressFraction + 0.25);
    const nextPosition = pointAlongRoute(route.path, nextFraction);
    setPosition(nextPosition);
    setProgressFraction(nextFraction);
    setProgressMeters(route.distanceMeters * nextFraction);
    if (nextFraction >= 1) setHasArrived(true);
  };

  const simulateDemoReroute = () => {
    if (!route || route.source !== "demo" || isPaused) return;
    const currentPosition = position ?? route.origin;
    const offRoutePosition = makeDemoDeviation(currentPosition);
    setPosition(offRoutePosition);
    setRoute(createDemoRoute(offRoutePosition, route.destination));
    setProgressFraction(0);
    setProgressMeters(0);
    setHasArrived(false);
    setRouteMessage("Demo reroute complete. The simulated path now starts from the off-route point.");
  };

  if (!plan || !route) return <section className="consumer-page navigation-recovery"><h1>{restoreId?"Resume your journey?":"Choose a station"}</h1>
    <p>{restoreId?"Update your route from your current location.":"Find a stop on Home to preview a route."}</p>
    {restoreError&&<p role="alert" className="action-error">{restoreError}</p>}
    {restoreId&&<Button disabled={restoring} onClick={()=>void restoreJourney()}>{restoring?"Updating route…":"Update route"}</Button>}
    <Button variant="secondary" onClick={()=>navigate("/dashboard/home",{replace:true})}>Back to Home</Button></section>;

  const demo = route.source === "demo";
  const instruction = stepState?.instruction ?? "";
  const Maneuver = /left/i.test(instruction) ? CornerUpLeft : /right/i.test(instruction) ? CornerUpRight : /straight|continue/i.test(instruction) ? ArrowUp : ArrowUpRight;
  const stale = !demo && ["lost","low-accuracy","acquiring","paused"].includes(locationStatus);
  return <main className="guidance-page" aria-label="In-app navigation">
    <div className="guidance-map"><MapSurface center={mapCenter} markers={destinationMarker} routePath={route.path}
      userLocation={stale?null:position} onMapLoad={setMap} onMapDragStart={stopFollowingMap} onMapDragEnd={rememberManualMapCenter}
      onMapInteractionStart={stopFollowingMap} followCenter={followUser} mapStyle="navigation" /></div>
    <section className="maneuver-banner" aria-label="Next maneuver">
      <Maneuver aria-hidden="true" /><div><span>{hasArrived?"Arrival":stepState?.nextTurnMeters!=null?"In "+formatNavigationDistance(stepState.nextTurnMeters):"Continue"}</span>
      <h1>{hasArrived?"Near your stop":stepState?.currentRoad||"Follow the route"}</h1><p>{hasArrived?plan.station.name:stepState?.instruction}</p></div>
      {demo&&<StatusLabel>Demo</StatusLabel>}
    </section>
    <Button className="guidance-minimize" size="icon" variant="secondary" aria-label="Minimize navigation" onClick={()=>{if(route)setPlan({station:plan.station,route});navigate("/dashboard/home")}}><Minus /></Button>
    <Button className="guidance-recenter" size="icon" variant="secondary" onClick={recenter} disabled={!position||stale} aria-label="Recenter map"><LocateFixed /></Button>
    <section className="guidance-summary" aria-label="Journey details">
      {stale&&<div className="location-message" role="status">{isPaused?"Navigation paused":locationStatus==="lost"?"Location signal lost":locationStatus==="low-accuracy"?"Location accuracy is low":"Finding your location…"}
        {locationError&&<p>{locationError}</p>}
        <Button variant="ghost" size="sm" onClick={retryLocationTracking}>Retry location</Button></div>}
      {routeMessage&&<p role="status" className="text-sm">{routeMessage}</p>}
      {isRerouting&&<p role="status">Updating route…</p>}
      <div className="guidance-stats"><div><strong>{hasArrived?"At your stop":formatNavigationDuration(remainingDuration)}</strong><p>{hasArrived?"Arrival estimate":formatNavigationDistance(remainingMeters)+" · "+(demo?"Demo estimate":"ETA "+formatArrivalTime(remainingDuration))}</p></div><Button variant="secondary" onClick={endNavigation}>End navigation</Button></div>
      {hasArrived?<><p className="arrival-note">Check the entrance and charger in person.</p><p className="text-sm">{resolved.profile?.year} {resolved.profile?.make} {resolved.profile?.model}</p>
        <Button className="w-full" onClick={()=>{clearPlan();navigate(`/dashboard/charging?station=${encodeURIComponent(plan.station.id)}`)}}>Start session</Button></>
      :demo?<details><summary>Demo controls</summary><div className="flex flex-wrap gap-2"><Button size="sm" onClick={advanceDemo} disabled={isPaused}>Advance demo</Button><Button size="sm" variant="secondary" onClick={simulateDemoReroute}>Simulate deviation</Button><Button size="sm" variant="ghost" onClick={()=>setIsPaused(v=>!v)}>{isPaused?"Resume demo":"Pause demo"}</Button></div><p>Simulated path and movement. Not live road guidance.</p></details>
      :<Button variant="ghost" className="w-full" onClick={()=>{setIsPaused(v=>!v);setLocationError(null)}}>{isPaused?<Play />:<Pause />}{isPaused?"Resume navigation":"Pause navigation"}</Button>}
    </section>
  </main>;
}
