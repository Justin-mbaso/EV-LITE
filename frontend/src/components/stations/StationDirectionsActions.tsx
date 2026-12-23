import { useState } from "react";
import type { ChargingStation } from "@/types/ev";
import { Button } from "@/components/ui/button";
import { externalStationDirections } from "@/utils/stationDirections";

export function StationDirectionsActions({ station }: { station: ChargingStation }) {
  const [copyStatus, setCopyStatus] = useState("");
  const url = externalStationDirections(station);
  if (!url) return null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(station.address); setCopyStatus("Address copied"); }
    catch { setCopyStatus("Select the address above to copy it."); }
  };
  return <div className="flex flex-wrap items-center gap-2"><Button asChild variant="secondary"><a href={url} target="_blank" rel="noopener noreferrer">Open in Maps</a></Button><Button variant="ghost" onClick={() => void copy()}>Copy address</Button>{copyStatus && <p className="caption w-full" role="status">{copyStatus}</p>}</div>;
}
