import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChargingStation } from "@/types/ev";
import type { NavigationRouteAlternative, NavigationRoutePlan } from "@/types/navigation";
import { formatNavigationDistance, formatNavigationDuration } from "@/utils/navigationFormat";
import { ArrowRight, X } from "lucide-react";
import { useState } from "react";
import { StationDirectionsActions } from "@/components/stations/StationDirectionsActions";
import { canNavigateToStation } from "@/utils/stationVerification";

export type RoutePreviewStatus = "resolving" | "locating" | "manual" | "calculating" | "ready" | "error";

interface RoutePreviewPanelProps {
  station: ChargingStation;
  status: RoutePreviewStatus;
  route: NavigationRoutePlan | null;
  error: string | null;
  locationAccuracyMeters?: number;
  onClose: () => void;
  onRetryLocation: () => void;
  onCalculateManual: (latitude: number, longitude: number) => void;
  onRetryRoute: () => void;
  onUseDemoRoute: () => void;
  canUseDemoRoute: boolean;
  onStartNavigation: () => void;
  onSelectAlternative?: (route: NavigationRouteAlternative) => void;
}

function validLatitude(value: string): number | null {
  const parsed = Number(value);
  return value.trim() && Number.isFinite(parsed) && parsed >= -90 && parsed <= 90
    ? parsed
    : null;
}

function validLongitude(value: string): number | null {
  const parsed = Number(value);
  return value.trim() && Number.isFinite(parsed) && parsed >= -180 && parsed <= 180
    ? parsed
    : null;
}

export default function RoutePreviewPanel({
  station,
  status,
  route,
  error,
  locationAccuracyMeters,
  onClose,
  onRetryLocation,
  onCalculateManual,
  onRetryRoute,
  onUseDemoRoute,
  canUseDemoRoute,
  onStartNavigation,
  onSelectAlternative,
}: RoutePreviewPanelProps) {
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const parsedLatitude = validLatitude(latitude);
  const parsedLongitude = validLongitude(longitude);
  const mayStart = status === "ready" && (route?.path.length ?? 0) >= 2;

  return <aside aria-label="Route preview" className="route-preview-content">
    <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close route preview"><X aria-hidden="true" />Back</Button>
    <h2>{station.name}</h2><p className="text-sm text-muted-foreground">{station.address}</p>
    {(status==="resolving"||status==="locating"||status==="calculating")&&<p className="route-status" role="status">{status==="resolving"?"Finding the destination…":status==="locating"?"Finding your location…":"Finding your route…"}</p>}
    {(station.temporaryDestination || station.locationEvidence?.precision === "site" || station.locationEvidence?.precision === "host") && <p className="caption">{station.geocodingAddress?.destinationContext === "host" ? "Host location" : "Site address"} · charger entrance not verified</p>}
    {error&&<p role="alert" className="action-error">{error}</p>}
    {(status==="manual"||status==="error")&&!route&&canNavigateToStation(station)&&<section className="stack manual-route">
      <h3>Starting location</h3><p className="text-sm text-muted-foreground">Enter coordinates or retry location access.</p>
      <label>Latitude<Input id="navigation-start-latitude" inputMode="decimal" value={latitude} onChange={e=>setLatitude(e.target.value)} aria-invalid={latitude!==""&&parsedLatitude===null} /></label>
      <label>Longitude<Input id="navigation-start-longitude" inputMode="decimal" value={longitude} onChange={e=>setLongitude(e.target.value)} aria-invalid={longitude!==""&&parsedLongitude===null} /></label>
      <Button disabled={parsedLatitude===null||parsedLongitude===null} onClick={()=>parsedLatitude!==null&&parsedLongitude!==null&&onCalculateManual(parsedLatitude,parsedLongitude)}>Preview route<ArrowRight /></Button>
      <Button variant="secondary" onClick={onRetryLocation}>Retry location</Button>
      {canUseDemoRoute&&status==="error"&&<Button variant="ghost" onClick={onUseDemoRoute}>Explore demo route</Button>}
    </section>}
    {status==="error"&&!route&&!canNavigateToStation(station)&&<Button variant="secondary" onClick={onRetryLocation}>Retry address</Button>}
    {route&&status==="ready"&&<>
      <div className="route-numbers"><strong>{formatNavigationDuration(route.durationMillis)}</strong><strong>{formatNavigationDistance(route.distanceMeters)}</strong></div>
      <p className="route-source" role="note">{route.source==="demo"?"Demo route · simulated path and time":route.source==="mapbox-directions"?"Live Mapbox road route · Estimated":"Live Google road route · Estimated"}</p>
      <Button className="w-full" disabled={!mayStart} onClick={onStartNavigation}>Start {route.source==="demo"?"demo ":""}navigation<ArrowRight /></Button>
      {route.source!=="demo"&&<Button variant="ghost" className="w-full" onClick={onRetryRoute}>Refresh route</Button>}
      <details className="route-details"><summary>Route details</summary>
        <p>Traffic conditions and physical access are unverified.</p>
        {route.snappedDestination&&<p>The destination is matched to the nearby road.</p>}
        {locationAccuracyMeters!=null&&locationAccuracyMeters>100&&<p>Location accuracy: about {Math.round(locationAccuracyMeters)} m.</p>}
        {route.alternatives?.map((alternative,index)=><Button key={index} variant="secondary" className="w-full" onClick={()=>onSelectAlternative?.(alternative)}>Alternative {index+1} · {formatNavigationDuration(alternative.durationMillis)}</Button>)}
      </details>
    </>}
    <details className="route-details"><summary>Other options</summary><StationDirectionsActions station={station} /></details>
  </aside>;
}
