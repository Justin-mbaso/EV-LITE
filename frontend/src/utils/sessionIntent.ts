import type { StartChargingSessionPayload } from "@/services/api/modules/chargingSessions";

export type SessionIntent={key:string;payload:StartChargingSessionPayload;createdAt:number;userId:string};
const prefix="evlite:session-intent:";
// No credentials or VIN. Keep the original key/body until reconciliation, including after reload.
// Tab-session retention only; the server retains keys with their records, without a TTL.
export function readSessionIntent(userId:string):SessionIntent|null {
  try {
    const value=JSON.parse(sessionStorage.getItem(prefix+userId)??"null") as SessionIntent|null;
    if(value?.userId!==userId || !value?.key || !value.payload?.stationId || !value.payload.connectorId)return null;
    return value;
  } catch{return null;}
}
export function saveSessionIntent(intent:SessionIntent) {
  sessionStorage.setItem(prefix+intent.userId,JSON.stringify(intent));
}
export function clearSessionIntent(userId:string){try{sessionStorage.removeItem(prefix+userId)}catch{/* Optional storage. */}}
export function clearSessionIntents(){try{for(const key of Object.keys(sessionStorage))if(key.startsWith(prefix))sessionStorage.removeItem(key)}catch{/* Optional storage. */}}
