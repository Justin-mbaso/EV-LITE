import { useState, useRef, type FormEvent, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { BatteryCharging, ChevronRight, ArrowLeftRight, Zap, Plus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useResolvedPrimaryVehicle } from "@/services/hooks/resolvedVehicle";
import { useUpdateVehicleProfile } from "@/services/hooks/vehicles";
import { VehicleProfileDialog } from "@/components/vehicles/VehicleProfileDialog";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { Button } from "@/components/ui/button";
import { Feedback, StatusLabel } from "@/components/ui/feedback";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/utils";
import { SavedVehiclePicker } from "@/components/vehicles/SavedVehiclePicker";
export default function VehicleDestination() {
 const resolved=useResolvedPrimaryVehicle(), {user}=useAuth();
 const update=useUpdateVehicleProfile(user?.userId??"");
 const [open,setOpen]=useState(false),[editing,setEditing]=useState(false),[error,setError]=useState(""),[switching,setSwitching]=useState(false);
 const switchTrigger=useRef<HTMLButtonElement|null>(null);
 const openSwitcher=(event:MouseEvent<HTMLButtonElement>)=>{switchTrigger.current=event.currentTarget;setSwitching(true)};
 const profile=resolved.profile;
 if(resolved.primaryQuery.isPending)return <Feedback title="Loading your vehicle" busy />;
 if(resolved.primaryQuery.isError)return <Feedback title="Couldn’t load your vehicle" onRetry={()=>void resolved.primaryQuery.refetch()}>Your saved details have not changed.</Feedback>;
 if(!profile)return <Feedback title="Add your vehicle"><Link to="/dashboard/vehicle-onboarding">Continue vehicle setup</Link></Feedback>;
 const capacity=resolved.fields.batteryCapacityUsableKWh.value??resolved.fields.batteryCapacityGrossKWh.value??resolved.fields.batteryCapacityKWh.value;
 const capacityLabel=resolved.fields.batteryCapacityUsableKWh.value!=null?"Usable capacity":resolved.fields.batteryCapacityGrossKWh.value!=null?"Gross capacity":"Capacity · type unspecified";
 const save=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();setError("");const data=new FormData(event.currentTarget);
  try{await update.mutateAsync({vehicleId:profile.id,payload:{confirmed:true,make:String(data.get("make")).trim(),model:String(data.get("model")).trim(),year:Number(data.get("year"))}});setEditing(false)}catch(e){setError(getErrorMessage(e));}
 };
 return <section className="consumer-page vehicle-page">
  <header className="destination-heading"><h1>Vehicle</h1><Button variant="secondary" className="vehicle-switch" onClick={openSwitcher}><ArrowLeftRight size={18}/>Switch vehicle</Button></header>
  <article className="vehicle-showcase"><div className="vehicle-showcase-heading"><StatusLabel>Selected vehicle</StatusLabel><p>{profile.year} · Reviewed by you</p><h2>{profile.make}<br/>{profile.model}</h2>{profile.trim&&<p>{profile.trim}</p>}</div>
  <div className="vehicle-showcase-art"><VehicleImage candidates={resolved.images.front} className="vehicle-stage" imageClassName="vehicle-stage-image" captionPosition="below" captionClassName="vehicle-caption" imageFit="contain" emptyTitle="Your vehicle, at a glance" emptyDescription="A matching image is unavailable. Your saved details are shown here."/></div>
  <div className="vehicle-key-specs"><div><BatteryCharging/><strong>{capacity==null?"Unavailable":`${capacity} kWh`}</strong><span>{capacityLabel}</span></div><div><Zap/><strong>{resolved.fields.maxAcChargingPowerKw.value==null?"Unavailable":`${resolved.fields.maxAcChargingPowerKw.value} kW`}</strong><span>Maximum AC charging</span></div><div><Zap/><strong>{resolved.fields.maxDcChargingPowerKw.value==null?"Unavailable":`${resolved.fields.maxDcChargingPowerKw.value} kW`}</strong><span>Maximum DC charging</span></div></div></article>
  <div className="vehicle-actions"><button onClick={openSwitcher}><span><strong>More cars</strong><small>Choose a saved vehicle or add another</small></span><Plus aria-hidden="true"/></button><button onClick={()=>setOpen(true)}><span><strong>Specifications & configuration</strong><small>Vehicle details and sources</small></span><ChevronRight/></button><Link to="/dashboard/vehicle/recognition"><span><strong>Recognition history</strong><small>Previous vehicle lookups</small></span><ChevronRight/></Link></div>
  <p className="quiet-note">Connectors: {resolved.connectors.map(c=>c.standard).join(" / ")||"Unknown"}. These are specifications, not live battery or charger readings.</p>
  <VehicleProfileDialog vehicle={profile} open={open} onOpenChange={setOpen} resolvedVehicle={resolved} onEditIdentity={()=>{setOpen(false);setError("");setEditing(true)}}/>
  <SavedVehiclePicker open={switching} onOpenChange={setSwitching} returnFocusTo={switchTrigger.current}/>
  <Dialog open={editing} onOpenChange={value=>{if(!update.isPending)setEditing(value)}}><DialogContent className="vehicle-manage-dialog"><DialogHeader><DialogTitle>Correct vehicle identity</DialogTitle><DialogDescription>Review before saving. Changing identity removes its previous catalogue association. Existing sessions keep their original vehicle details.</DialogDescription></DialogHeader><form onSubmit={save} className="session-form"><label htmlFor="edit-make">Make<Input id="edit-make" name="make" defaultValue={profile.make} maxLength={100} required/></label><label htmlFor="edit-model">Model<Input id="edit-model" name="model" defaultValue={profile.model} maxLength={100} required/></label><label htmlFor="edit-year">Year<Input id="edit-year" name="year" type="number" min={1886} max={new Date().getFullYear()+1} step={1} defaultValue={profile.year} required/></label>{error&&<p role="alert" className="action-error">{error}</p>}<Button disabled={update.isPending}>{update.isPending?"Saving…":"Confirm changes"}</Button></form></DialogContent></Dialog>
 </section>;
}
