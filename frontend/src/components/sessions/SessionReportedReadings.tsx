import { useState, type FormEvent } from "react";
import type { ChargingSession } from "@/types/ev";
import { saveReportedSessionValues } from "@/services/api/modules/chargingSessions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/utils";

export function SessionReportedReadings({ session, onSaved }: { session: ChargingSession; onSaved: (session: ChargingSession) => void }) {
  const [energy, setEnergy] = useState(session.reportedEnergyKWh?.toString() ?? "");
  const [cost, setCost] = useState(session.reportedCost?.toString() ?? "");
  const [currency, setCurrency] = useState(session.reportedCurrency ?? "NGN");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [saved, setSaved] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(""); setSaved(false);
    try {
      onSaved(await saveReportedSessionValues(session.id, { reportedEnergyKWh: energy === "" ? null : Number(energy), reportedCost: cost === "" ? null : Number(cost), ...(cost !== "" ? { reportedCurrency: currency } : {}) }));
      setSaved(true);
    } catch (error) { setError(getErrorMessage(error)); }
    finally { setBusy(false); }
  };
  return <details className="session-details reported-readings"><summary>Your readings and expenditure</summary>
    <p className="quiet-note">Enter charger or receipt values yourself. These stay separate from verified measurements.</p>
    <form className="stack" onSubmit={event => void submit(event)}>
      <label>Energy · user reported (kWh)<Input type="number" min={0} max={1000000} step="any" value={energy} onChange={event => setEnergy(event.target.value)} placeholder="Unknown" /></label>
      <label>Expenditure · user reported<Input type="number" min={0} max={1000000000000} step="any" value={cost} onChange={event => setCost(event.target.value)} placeholder="Unknown" /></label>
      <label>Currency<Input value={currency} pattern="[A-Z]{3}" maxLength={3} minLength={3} required={cost !== ""} onChange={event => setCurrency(event.target.value.toUpperCase())} /></label>
      <Button disabled={busy}>{busy ? "Saving readings…" : "Save readings"}</Button>
      {error && <p role="alert" className="action-error">{error}</p>}{saved && <p role="status">Your reported values are saved.</p>}
    </form>
  </details>;
}
