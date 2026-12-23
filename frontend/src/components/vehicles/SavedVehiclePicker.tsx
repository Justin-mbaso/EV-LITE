import { VehicleThumbnail } from "./VehicleThumbnail";
import { imageBackendUrl } from "@/services/api/modules/vehicleImages";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useSavedVehicles, useSelectVehicle } from "@/services/hooks/vehicles";
import { useActiveChargingSession } from "@/services/hooks/chargingSessions";
import { getErrorMessage } from "@/lib/utils";
import { clearVehicleSavePending } from "@/utils/vehicleSaveHint";

export function SavedVehiclePicker({open,onOpenChange,onSelected,returnFocusTo}:{open:boolean;onOpenChange:(value:boolean)=>void;onSelected?:()=>void;returnFocusTo?:HTMLElement|null}){
  const {user}=useAuth(),userId=user?.userId??"",navigate=useNavigate();
  const vehicles=useSavedVehicles(userId,open),select=useSelectVehicle(userId),active=useActiveChargingSession();
  const [error,setError]=useState("");
  return <Dialog open={open} onOpenChange={value=>{if(!select.isPending){setError("");onOpenChange(value)}}}><DialogContent className="vehicle-picker" onCloseAutoFocus={event=>{if(returnFocusTo?.isConnected){event.preventDefault();returnFocusTo.focus()}}}><DialogHeader><DialogTitle>Switch vehicle</DialogTitle><DialogDescription>Choose the vehicle to use for station matching and your next session.</DialogDescription></DialogHeader>
    {active.data&&<p className="compact-notice">Your active session stays linked to {active.data.vehicle?`${active.data.vehicle.make} ${active.data.vehicle.model}`:"its original vehicle"}.</p>}
    {vehicles.isPending?<p role="status">Loading saved vehicles…</p>:vehicles.isError?<div role="alert"><p>Couldn’t load your saved vehicles.</p><Button variant="secondary" onClick={()=>void vehicles.refetch()}>Try again</Button></div>:<div className="saved-vehicle-list">{vehicles.data.vehicles.map(vehicle=>{
      const selected=vehicles.data.selectedVehicleId===vehicle.id;
      return <article key={vehicle.id} className="saved-vehicle-option" data-selected={selected}>
        <span className="saved-vehicle-thumb"><VehicleThumbnail identity={vehicle}/></span><span className="saved-vehicle-copy"><strong>{vehicle.make} {vehicle.model}</strong><small>{vehicle.year}{vehicle.trim?` · ${vehicle.trim}`:""}</small>{selected&&<small className="selected-vehicle-label">Selected</small>}</span>{selected&&<Check aria-hidden="true"/>}
        <Button variant={selected?"secondary":"default"} disabled={select.isPending} aria-label={selected?`${vehicle.make} ${vehicle.model} selected`:`Select ${vehicle.make} ${vehicle.model}`} onClick={()=>{if(selected){clearVehicleSavePending(userId);onOpenChange(false);onSelected?.();return}setError("");void select.mutateAsync({vehicleId:vehicle.id,expectedSelectedVehicleId:vehicles.data.selectedVehicleId}).then(()=>{clearVehicleSavePending(userId);onOpenChange(false);onSelected?.()}).catch(e=>setError(getErrorMessage(e)))}}>{selected?"Selected":"Select"}</Button>
      </article>;
    })}{!vehicles.data.vehicles.length&&<p>No saved vehicles yet.</p>}</div>}
    {select.isPending&&<p role="status">Switching vehicle…</p>}{error&&<p role="alert" className="action-error">{error}</p>}
    <a className="text-xs underline" href={imageBackendUrl("/vehicle-image-credits")} target="_blank" rel="noreferrer">Model image credits</a>
    <Button variant="secondary" disabled={select.isPending} onClick={()=>{onOpenChange(false);navigate("/dashboard/vehicle-onboarding?add=1")}}><Plus aria-hidden="true"/>Add vehicle</Button>
  </DialogContent></Dialog>;
}
