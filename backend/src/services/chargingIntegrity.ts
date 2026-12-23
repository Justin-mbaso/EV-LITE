import { createHash } from "node:crypto";

export class ChargingSessionError extends Error {
  constructor(message: string, public statusCode = 400) { super(message); this.name = "ChargingSessionError"; }
}

export function normalizeSessionConnector(value: string) {
  const key = value.toLowerCase().replace(/[\s_-]/g, "");
  return ({ type2: "type2", type1: "type1", ccscombo2: "ccs2", ccscombo1: "ccs1", chademo: "chademo", "gb/t": "gbt", "gb/tac": "gbtac", "gb/tdc": "gbtdc", gbtac: "gbtac", gbtdc: "gbtdc" } as Record<string,string>)[key] ?? key;
}

export function connectorCompatibility(vehicle: string[], station: string): "compatible" | "incompatible" | "unknown" {
  const values = vehicle.map(normalizeSessionConnector), selected = normalizeSessionConnector(station);
  if (!values.length) return "unknown";
  const known = new Set(["type1", "type2", "ccs", "ccs1", "ccs2", "chademo", "nacs", "gbt", "gbtac", "gbtdc"]);
  if (!known.has(selected) || values.some(v=>!known.has(v))) return "unknown";
  if (values.includes(selected)) return "compatible";
  if (values.some(v => (v.startsWith("ccs") && selected.startsWith("ccs") && (v==="ccs" || selected==="ccs")) || (v.startsWith("gbt") && selected.startsWith("gbt") && (v==="gbt" || selected==="gbt")))) return "unknown";
  return "incompatible";
}

export function resolveStationConnector(station: { id: string; connectorTypes: string[] }, request: { connectorId: string; connectorType?: string }) {
  const type = station.connectorTypes.find((type,index)=>[type,`${station.id}-c${index+1}`,`${station.id}::${type}`].includes(request.connectorId));
  if (!type || (request.connectorType && normalizeSessionConnector(request.connectorType)!==normalizeSessionConnector(type))) throw new ChargingSessionError("Choose a listed connector at this station");
  return type;
}

export function sessionPayloadHash(request: {stationId: string;connectorId: string;connectorType?: string;vehicleId?: string;batteryLevelStart?: number;compatibilityAcknowledged?: boolean}) {
  // Client station names/prices/power/ownership are deliberately excluded.
  return createHash("sha256").update(JSON.stringify({ stationId:request.stationId,connectorId:request.connectorId,connectorType:request.connectorType??null,vehicleId:request.vehicleId??null,batteryLevelStart:request.batteryLevelStart??null,compatibilityAcknowledged:request.compatibilityAcknowledged===true })).digest("hex");
}

export function lagosMonthStart(now=new Date()) {
  const local=new Date(now.getTime()+3600000);
  return new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),1)-3600000);
}

export function lagosMonthEnd(now=new Date()) {
  const local=new Date(now.getTime()+3600000);
  return new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+1,1)-3600000);
}

export function recordedDuration(record: {startTime?: unknown;endTime?: unknown;duration?: unknown;status?: string}, now=Date.now()): number | null {
  const start = record.startTime == null ? NaN : new Date(record.startTime as string).getTime();
  const end = record.status === "active" ? now : record.endTime == null ? NaN : new Date(record.endTime as string).getTime();
  if (Number.isFinite(start) && Number.isFinite(end) && end>=start) return (end-start)/60000;
  // A legacy default zero without timestamps is not evidence of a recorded zero-length session.
  return typeof record.duration==="number" && Number.isFinite(record.duration) && record.duration>0 ? record.duration : null;
}
