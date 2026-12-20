import { NavigationSessionContext, type NavigationSessionContextValue } from "@/context/navigationSessionState";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import type { NavigationPlan } from "@/types/navigation";
import type { ChargingStation } from "@/types/ev";
const key = "evlite:journey";
export function NavigationSessionProvider({ children }: { children: ReactNode }) {
 const { user } = useAuth();
 const [plan,setPlanState] = useState<NavigationPlan | null>(null);
 const [selectedStation,setSelected] = useState<ChargingStation | null>(null);
 const [restoreId,setRestore] = useState<string | null>(() => {
   try {
    const draft=JSON.parse(sessionStorage.getItem(key)||"null");
    if(draft?.version===1 && draft.userId===user?.userId && typeof draft.stationId==="string" && draft.stationId.length<=200 && typeof draft.savedAt==="number" && Date.now()-draft.savedAt<12*3600000 && Date.now()>=draft.savedAt)return draft.stationId;
    sessionStorage.removeItem(key);
   }catch { /* Storage is optional. */ }
   return null;
 });
 const selectStation=useCallback((station: ChargingStation | null)=>{
   setSelected(station);setRestore(null);
   try { if(station)sessionStorage.setItem(key,JSON.stringify({version:1,userId:user?.userId,stationId:station.id,stationSource:station.listingStatus??"unverified",stageHint:"selected",savedAt:Date.now()}));else sessionStorage.removeItem(key) } catch { /* Memory-only browsing remains usable. */ }
 },[user?.userId]);
 const setPlan=useCallback((value: NavigationPlan)=>{
   if(value.station.listingStatus==="demonstration" && value.route.source!=="demo")return;
   selectStation(value.station);setPlanState(value);
 },[selectStation]);
 const value=useMemo<NavigationSessionContextValue>(()=>({plan,selectedStation,restoreId,setPlan,selectStation,clearPlan:()=>setPlanState(null)}),[plan,selectedStation,restoreId,setPlan,selectStation]);
 return <NavigationSessionContext.Provider value={value}>{children}</NavigationSessionContext.Provider>;
}

