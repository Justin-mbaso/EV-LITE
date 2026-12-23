import { useState } from "react";
import type { ChargingStation } from "@/types/ev";
import api from "@/services/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function StationVerificationDetails({ station, hideReportTrigger = false, reportOpen, onReportOpenChange }: { station: ChargingStation; hideReportTrigger?: boolean; reportOpen?: boolean; onReportOpenChange?: (open: boolean) => void }) {
  const [message, setMessage] = useState(""), [sourceUrl, setSourceUrl] = useState("");
  const [busy, setBusy] = useState(false), [result, setResult] = useState(""), [error, setError] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(""); setResult("");
    try {
      await api.post(`/ai/charging-stations/${encodeURIComponent(station.id)}/corrections`, { message: message.trim(), ...(sourceUrl.trim() ? { sourceUrl: sourceUrl.trim() } : {}) });
      setResult("Submitted for review. The listing has not been changed."); setMessage(""); setSourceUrl("");
    } catch { setError("Your correction could not be submitted. Please try again."); }
    finally { setBusy(false); }
  };
  return <>
    {typeof station.operatingHours === "string" && <p>{station.operatingHours}</p>}
    {station.hardware?.map((hardware, index) => <p key={index}>{hardware.kind} · {hardware.ratedPowerKw} kW{hardware.publishedPriceNgnPerKWh != null ? ` · NGN ${hardware.publishedPriceNgnPerKWh}/kWh published` : ""} · {hardware.checkedOn}{hardware.unclassifiedConnectors.length > 0 ? ` · ${hardware.unclassifiedConnectors.join(", ")}` : ""}</p>)}
    {station.verification && <><p>Access: {station.verification.access === "reported-public" ? "Reported open to EV drivers" : station.verification.access === "restricted" ? "Restricted" : "Not confirmed"}</p>
      <p>{station.verification.entranceVerified ? "Entrance checked" : station.locationEvidence?.precision === "host" ? "Directions to host; charger entrance unverified" : "Charger entrance unverified"} · Source review {station.verification.reviewedAt}</p>
      <ul>{station.verification.sources.map(source => <li key={source.url}><a className="underline" href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}</ul></>}
    <Dialog open={reportOpen} onOpenChange={onReportOpenChange}>{!hideReportTrigger && <DialogTrigger asChild><Button variant="ghost" size="sm">Report a correction</Button></DialogTrigger>}
      <DialogContent className="w-[min(420px,calc(100vw-32px))]"><DialogHeader><DialogTitle>Report incorrect information</DialogTitle></DialogHeader><form className="stack" onSubmit={event => void submit(event)}>
        <label>What needs correcting?<textarea required minLength={10} maxLength={1200} value={message} onChange={event => setMessage(event.target.value)} className="min-h-24 rounded-lg border p-3" /></label>
        <label>Public source link (optional)<Input type="url" maxLength={1000} value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} /></label>
        {error && <p role="alert">{error}</p>}{result && <p role="status">{result}</p>}
        <Button disabled={busy || message.trim().length < 10}>{busy ? "Submitting…" : "Submit correction"}</Button>
      </form></DialogContent>
    </Dialog>
  </>;
}
