import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeft, MoreHorizontal, PlugZap } from "lucide-react";
import type { ChargingStation } from "@/types/ev";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StationVerificationDetails } from "./StationVerificationDetails";
import { Input } from "@/components/ui/input";
import { externalStationDirections } from "@/utils/stationDirections";

export function SelectedStationPanel({ station, title, label, status, connectors, distance, compatibility, busy, canDirect, canRecord, onBack, onDirections, onSession, onRetryLocation, extraDetails, onManualOrigin }: {
  station: ChargingStation; title: string; label?: string | null; status?: string;
  connectors: string[]; distance: number | null; compatibility: string; busy: boolean;
  canDirect: boolean; canRecord: boolean; onBack: () => void; onDirections: () => void;
  onSession: () => void; onRetryLocation: () => void;
  extraDetails?: ReactNode;
  onManualOrigin?: (latitude: number, longitude: number) => void;
}) {
  const [reportOpen, setReportOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [latitude, setLatitude] = useState(""), [longitude, setLongitude] = useState("");
  const externalDirections = externalStationDirections(station);
  const copy = async () => {
    try { await navigator.clipboard.writeText(station.address); setCopyStatus("Address copied"); }
    catch { setCopyStatus("Select the address to copy it"); }
  };
  return <section className="station-selection station-selection-compact" aria-label="Selected station">
    <div className="flex items-center justify-between gap-3">
      <Button size="sm" variant="ghost" onClick={onBack}><ArrowLeft aria-hidden="true" />Back</Button>
      <DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label="Station options"><MoreHorizontal aria-hidden="true" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onRetryLocation}>Retry location</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void copy()}>Copy address</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setReportOpen(true)}>Report incorrect information</DropdownMenuItem>
          {externalDirections && <DropdownMenuItem asChild><a href={externalDirections} target="_blank" rel="noopener noreferrer">Open external maps</a></DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <div className="station-heading"><span className="station-glyph"><PlugZap aria-hidden="true" /></span><div>
      {label && <span className="status-label neutral">{label}</span>}<h1>{title}</h1><p className="select-text">{station.address}</p>
    </div></div>
    {(status || copyStatus) && <p className="caption" role="status" aria-live="polite"><span className="status-label neutral">{copyStatus || status}</span></p>}
    <div className="grid grid-cols-2 gap-3 station-selection-actions">
      <Button className="min-h-12 w-full" disabled={!canDirect || busy} onClick={onDirections}>{busy ? "Finding route…" : "Get directions"}</Button>
      <Button className="min-h-12 w-full" variant="secondary" disabled={!canRecord} onClick={onSession}>Start session</Button>
    </div>
    <details className="station-more-details"><summary>Station details</summary>
      <div className="station-essentials">
        {station.powerOutput != null && <div><strong>{station.powerOutput} kW</strong><span>Rated output</span></div>}
        {connectors.length > 0 && <div><strong>{connectors.join(" · ")}</strong><span>Listed connectors</span></div>}
        {distance != null && <div><strong>{distance.toFixed(1)} km</strong><span>Distance</span></div>}
        {station.pricing && <div><strong>{station.pricing.currency} {station.pricing.basePrice}/kWh</strong><span>Listed tariff</span></div>}
      </div>
      {compatibility !== "unknown" && <p>{compatibility === "compatible" ? "Connector match" : "No known connector match"}</p>}
      {station.amenities?.length ? <p>{station.amenities.join(" · ")}</p> : null}
      <StationVerificationDetails station={station} hideReportTrigger reportOpen={reportOpen} onReportOpenChange={setReportOpen} />
      {extraDetails}
      {onManualOrigin && <form className="stack" onSubmit={event => { event.preventDefault(); const lat = Number(latitude), lng = Number(longitude); if (latitude.trim() && longitude.trim() && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0)) onManualOrigin(lat, lng); }}>
        <p>Starting location</p><label>Latitude<Input inputMode="decimal" value={latitude} onChange={event => setLatitude(event.target.value)} required /></label><label>Longitude<Input inputMode="decimal" value={longitude} onChange={event => setLongitude(event.target.value)} required /></label><Button variant="secondary" disabled={busy}>Preview route</Button>
      </form>}
    </details>
  </section>;
}
