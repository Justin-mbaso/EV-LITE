import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, Check, ChevronLeft, Minus, PlugZap } from "lucide-react";
import { isAxiosError } from "axios";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Feedback, StatusLabel } from "@/components/ui/feedback";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useActiveChargingSession } from "@/services/hooks/chargingSessions";
import { usePrimaryVehicle } from "@/services/hooks/vehicles";
import * as sessions from "@/services/api/modules/chargingSessions";
import { clearSessionIntent, readSessionIntent, saveSessionIntent } from "@/utils/sessionIntent";
import { getErrorMessage } from "@/lib/utils";
import type { ChargingSession } from "@/types/ev";
import { elapsedLabel, sessionMoney } from "@/utils/sessionFormat";
import { stationDisplayName } from "@/utils/stationDisplayName";
import { SessionReportedReadings } from "@/components/sessions/SessionReportedReadings";
export function SessionMeasurements({session}:{session:ChargingSession}) {
  const trusted = session.metricProvenance === "charger-telemetry";
  const measuredEnergy = trusted && session.energyDelivered != null;
  const measuredCost = trusted && session.totalCost != null;
  return <div className="session-measurements"><div><span>{!measuredEnergy && session.reportedEnergyKWh != null ? "Energy · user reported" : "Energy delivered"}</span><strong>{measuredEnergy ? `${session.energyDelivered} kWh` : session.reportedEnergyKWh != null ? `${session.reportedEnergyKWh} kWh` : "Unavailable"}</strong></div><div><span>Average power</span><strong>{trusted && session.averagePower != null ? `${session.averagePower} kW` : "Unavailable"}</strong></div><div><span>{!measuredCost && session.reportedCost != null ? "Cost · user reported" : "Session cost"}</span><strong>{measuredCost ? sessionMoney(session.totalCost, session.currency) : session.reportedCost != null ? sessionMoney(session.reportedCost, session.reportedCurrency) : "Unavailable"}</strong></div></div>;
}

export default function ChargingJourneyPage() {
  const {user}=useAuth(),userId=user?.userId??"";
  const [params,setParams]=useSearchParams(),navigate=useNavigate(),client=useQueryClient();
  const [intent,setIntent]=useState(()=>readSessionIntent(userId));
  const [connector,setConnector]=useState(""),[battery,setBattery]=useState(""),[ack,setAck]=useState(false);
  const [error,setError]=useState(""),[busy,setBusy]=useState(false),[endOpen,setEndOpen]=useState(false),[now,setNow]=useState(Date.now());
  const lock=useRef(false);
  const active=useActiveChargingSession();
  const selectedVehicle=usePrimaryVehicle(userId);
  const stationId=intent?.payload.stationId??params.get("station")??"",sessionId=params.get("session");
  const expectedVehicleId = params.get("vehicle") ?? selectedVehicle.data?.id;
  const detail=useQuery({queryKey:["charging-session",userId,sessionId],queryFn:()=>sessions.getSession(sessionId!),enabled:Boolean(sessionId),retry:false});
  const options=useQuery({queryKey:["session-options",userId,stationId,expectedVehicleId],queryFn:()=>sessions.getSessionStartOptions(stationId,expectedVehicleId),enabled:Boolean(stationId)&&active.isSuccess&&!active.data&&!sessionId&&!intent,retry:false,staleTime:0});
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[]);
  useEffect(()=>{setConnector("");setAck(false);setError("")},[stationId,options.data?.vehicle.id]);
  const refresh=()=>{void client.invalidateQueries({queryKey:["charging-sessions"]});void client.invalidateQueries({queryKey:["charging-stats"]});void client.invalidateQueries({queryKey:["session-history"]});void client.invalidateQueries({queryKey:["charging-dashboard"]})};
  const readingsSaved = (session: ChargingSession) => {
    client.setQueryData(["charging-session", userId, session.id], session);
    if (active.data?.id === session.id) client.setQueryData(["charging-sessions", "active", userId], session);
    refresh();
  };
  const accept=(session:sessions.ChargingSessionResponse)=>{
    clearSessionIntent(userId);setIntent(null);setError("");
    client.setQueryData(["charging-sessions","active",userId],session.status==="active"?session:null);
    client.setQueryData(["charging-session",userId,session.id],session);refresh();
    setParams({session:session.id},{replace:true});
  };
  const create=async()=>{
    if(lock.current)return;lock.current=true;setBusy(true);setError("");
    try{
      let current=intent;
      if(!current){
        if(!options.data||!connector&&!options.data.connectorOptional)throw new Error("Choose a connector");
        const chosen = options.data.connectors.find(item => item.id === connector);
        current={userId,key:crypto.randomUUID(),createdAt:Date.now(),payload:{stationId,connectorId:connector || `${options.data.station.id}-unknown`,...(chosen && !chosen.recordOnly ? {connectorType:chosen.type}:{}),vehicleId:options.data.vehicle.id,...(battery!==""?{batteryLevelStart:Number(battery)}:{}),compatibilityAcknowledged:ack}};
        // If durable recovery cannot be stored, do not issue a write that could lose its key.
        saveSessionIntent(current);setIntent(current);
      }
      accept(await sessions.startChargingSession(current.payload,current.key));
    }catch(e){
      if(isAxiosError(e)&&e.response?.status===400){clearSessionIntent(userId);setIntent(null)}
      setError(getErrorMessage(e));void active.refetch();
    }finally{lock.current=false;setBusy(false)}
  };
  const reconcile=async()=>{
    if(!intent||lock.current)return;lock.current=true;setBusy(true);setError("");
    try{
      const session=await sessions.getSessionOperation(intent.key);
      if(session)accept(session);
      else {const result=await active.refetch();if(result.isError)throw result.error;if(result.data)accept(result.data);else setError("No record is visible for this request yet. Retry the same request to resolve its outcome.");}
    }catch(e){setError(getErrorMessage(e))}finally{lock.current=false;setBusy(false)}
  };
  const session=detail.data??active.data;
  const end=async()=>{
    if(!session||lock.current)return;lock.current=true;setBusy(true);setError("");
    try{accept(await sessions.endChargingSession({sessionId:session.id}));setEndOpen(false)}
    catch(e){
      try{const result=await sessions.getSession(session.id);if(result.status==="completed"){accept(result);setEndOpen(false)}else setError(getErrorMessage(e))}
      catch{setError("The end result is uncertain. Check the session before trying again.")}
    }finally{lock.current=false;setBusy(false)}
  };
  if(sessionId&&detail.isPending)return <Feedback title="Loading session" busy/>;
  if(sessionId&&detail.isError)return <Feedback title="Couldn’t load this session" onRetry={()=>void detail.refetch()}>Your record has not been changed.</Feedback>;
  if(!sessionId&&active.isPending)return <Feedback title="Checking your session" busy/>;
  if(!sessionId&&active.isError)return <Feedback title="Couldn’t check your active session" onRetry={()=>void active.refetch()}>Try again before starting another record.</Feedback>;
  const demo=session?.stationProvenance==="demonstration"||options.data?.station.listingStatus==="demonstration";
  if(session){
    const ended=session.status!=="active";
    return <section className="consumer-page charging-page"><header className="destination-heading"><div><h1>{session.status==="cancelled"?"Session cancelled":ended?"Session ended":"Your session"}</h1></div>{!ended&&<Button variant="secondary" size="icon" aria-label="Minimize session" onClick={()=>navigate("/dashboard/home")}><Minus/></Button>}</header>
      <article className={`session-focus ${ended?"ended":""}`}><div className="session-focus-top"><StatusLabel>{demo?"Demo":session.status==="cancelled"?"Cancelled":ended?"Ended":"Active record"}</StatusLabel>{ended?<Check/>:<PlugZap/>}</div><p>{ended?"Recorded duration":"Elapsed time"}</p><div className="session-timer" role="timer" aria-label="Session duration">{ended&&!session.endTime?(session.duration==null?"Unavailable":`${Math.round(session.duration)} min`):elapsedLabel(session.startTime,session.endTime,now)}</div><h2>{stationDisplayName(session.stationName,session.stationProvenance)}</h2><p>{session.vehicle?`${session.vehicle.year} ${session.vehicle.make} ${session.vehicle.model}`:"Vehicle details were not recorded"}{session.connectorType?` · ${session.connectorType}`:""}</p>{!ended&&session.status==="active"&&<Button className="end-session" disabled={busy} onClick={()=>setEndOpen(true)}>{busy?"Ending session…":"End session"}</Button>}</article>
      <SessionMeasurements session={session}/>
      {session.status!=="cancelled"&&<SessionReportedReadings key={session.id} session={session} onSaved={readingsSaved}/>}<p className="quiet-note">App record only. {demo?"Demo activity stays separate from real usage.":"Stop the physical charger separately."}</p>
      <details className="session-details"><summary>Session details</summary><p className="quiet-note">Live charger measurements are not connected.</p><dl><dt>Started</dt><dd>{new Date(session.startTime).toLocaleString("en-NG",{timeZone:"Africa/Lagos"})}</dd>{session.endTime&&<><dt>Ended</dt><dd>{new Date(session.endTime).toLocaleString("en-NG",{timeZone:"Africa/Lagos"})}</dd></>}<dt>Starting battery · user reported</dt><dd>{session.batteryLevelStart==null?"Not provided":`${session.batteryLevelStart}%`}</dd><dt>Station</dt><dd>{session.station?.address||"Address unavailable"}</dd></dl></details>
      {error&&<p role="alert" className="action-error">{error}</p>}{ended&&<Button asChild><Link to={`/dashboard/activity${demo?"?scope=demo":""}`}>View activity <ArrowDownLeft size={18}/></Link></Button>}
      <Dialog open={endOpen} onOpenChange={value=>{if(!busy)setEndOpen(value)}}><DialogContent><DialogHeader><DialogTitle>End this session?</DialogTitle><DialogDescription>This ends the EV-LITE record. Stop the physical charger separately if needed.</DialogDescription></DialogHeader>{error&&<p role="alert" className="action-error">{error}</p>}<Button disabled={busy} onClick={()=>void end()}>{busy?"Ending session…":"Confirm end"}</Button><Button variant="secondary" disabled={busy} onClick={()=>setEndOpen(false)}>Keep tracking</Button></DialogContent></Dialog>
    </section>;
  }
  if(intent)return <section className="consumer-page charging-page"><p className="eyebrow">Start recovery</p><h1>Check your session</h1><p className="quiet-note">A previous start request is unresolved. Keep its original details while we check the result.</p>{error&&<p role="alert" className="action-error">{error}</p>}<div className="session-recovery-actions"><Button disabled={busy} onClick={()=>void reconcile()}>{busy?"Checking…":"Check start result"}</Button><Button variant="secondary" disabled={busy} onClick={()=>void create()}>Retry same start</Button><Button variant="ghost" onClick={()=>navigate("/dashboard/home")}>Back to Home</Button></div></section>;
  if(!stationId)return <Feedback title="Choose a charging station"><Link to="/dashboard/home">Find a station on Home</Link></Feedback>;
  if(options.isPending)return <Feedback title="Preparing your session" busy/>;
  if(options.isError||!options.data)return <Feedback title="Session setup is unavailable" onRetry={()=>void options.refetch()}>{getErrorMessage(options.error)} <Link to="/dashboard/home">Back to Home</Link></Feedback>;
  const context=options.data,selected=context.connectors.find(c=>c.id===connector);
  return <section className="consumer-page charging-page"><Button variant="ghost" onClick={()=>navigate("/dashboard/home")}><ChevronLeft/>Back to station</Button><h1>Start your session</h1><p className="quiet-note">Tracks your session. Does not control the charger.</p>
    {demo&&<p className="demo-notice">Demo station. This record will be separated from real charging activity.</p>}
    <div className="session-context"><div className="station-glyph"><PlugZap/></div><div><h2>{stationDisplayName(context.station.name,context.station.listingStatus)}</h2><p>{context.station.address}</p><strong>{context.vehicle.year} {context.vehicle.make} {context.vehicle.model}</strong></div></div>
    <div className="session-listed-facts">{context.station.powerOutput!=null&&<p>Station rated output · {context.station.powerOutput} kW</p>}{context.station.pricePerKWh!=null&&<p>Listed tariff · {sessionMoney(context.station.pricePerKWh,"NGN")}/kWh</p>}</div><form className="session-form" onSubmit={event=>{event.preventDefault();void create()}}><fieldset disabled={busy}><legend>{context.connectorOptional ? "Connector (optional)" : "Choose your connector"}</legend><p className="quiet-note">{context.connectorOptional ? "Leave unknown if you have not checked the plug. This creates an app record only." : context.connectors[0]?.source==="user-reported"?"No connector list is verified. Select the plug you checked at the station.":"Listed connector types, not live socket availability."}</p><div className="connector-choices">{context.connectors.map(item=><label key={item.id} className={connector===item.id?"selected":""}><input type="radio" name="connector" value={item.id} checked={connector===item.id} disabled={item.compatibility==="incompatible"} onChange={()=>{setConnector(item.id);setAck(false)}}/><strong>{item.recordOnly ? "Connector unknown" : item.type}</strong><span>{item.recordOnly?"No compatibility claim":item.compatibility==="compatible"?"Matches your vehicle":item.compatibility==="incompatible"?"Doesn’t match":"Compatibility unknown"}</span></label>)}</div></fieldset>
    {selected?.compatibility==="unknown"&&!selected.recordOnly&&<label className="session-checkbox"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/>I checked that this connector fits my vehicle.</label>}
    <details><summary>Add starting battery (optional)</summary><label htmlFor="session-battery">Battery percentage · entered by you<Input id="session-battery" type="number" min={0} max={100} step={1} value={battery} onChange={e=>setBattery(e.target.value)} placeholder="Leave blank if unknown"/></label></details>
    {error&&<p role="alert" className="action-error">{error}</p>}<div className="session-primary-action"><Button type="submit" disabled={busy||!selected&&!context.connectorOptional||selected?.compatibility==="incompatible"||(selected?.compatibility==="unknown"&&!selected.recordOnly&&!ack)}>{busy?"Starting session…":"Start session"}</Button></div></form>
  </section>;
}
