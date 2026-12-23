import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Clock3, PlugZap } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Feedback, StatusLabel } from "@/components/ui/feedback";
import { getSessionPage, getUserStats } from "@/services/api/modules/chargingSessions";
import { useActiveChargingSession } from "@/services/hooks/chargingSessions";
import { sessionMoney } from "@/utils/sessionFormat";
import { formatDuration } from "@/utils/formatting";
import { stationDisplayName } from "@/utils/stationDisplayName";

export default function ActivityPage(){
 const {user}=useAuth(),[params,setParams]=useSearchParams();
 const [filter,setFilter]=useState<"this-month"|"all-time">("this-month"),[offset,setOffset]=useState(0);
 const scope=params.get("scope")==="demo"?"demo":"real",userId=user?.userId??"";
 const active=useActiveChargingSession();
 const stats=useQuery({queryKey:["charging-stats",userId,filter,scope],queryFn:()=>getUserStats({filter,scope}),retry:false});
 const history=useQuery({queryKey:["session-history",userId,filter,scope,offset],queryFn:()=>getSessionPage({filter,scope,offset,limit:"10"}),retry:false});
 const data=stats.data,rows=history.data?.sessions.filter(s=>s.status!=="active")??[];
 const period=filter==="this-month"?"This month":"All time";
 return <section className="consumer-page activity-page">
  <header className="destination-heading"><div><h1>Activity</h1></div><label className="period-picker" htmlFor="activity-period"><span className="sr-only">Reporting period</span><select id="activity-period" value={filter} onChange={e=>{setFilter(e.target.value as "this-month"|"all-time");setOffset(0)}}><option value="this-month">This month</option><option value="all-time">All time</option></select></label></header>
  <div className="activity-scopes" role="group" aria-label="Activity type"><Button variant={scope==="real"?"default":"secondary"} onClick={()=>{setParams({});setOffset(0)}}>Charging activity</Button><Button variant={scope==="demo"?"default":"secondary"} onClick={()=>{setParams({scope:"demo"});setOffset(0)}}>Demo records</Button></div>
  {active.isError?<div className="activity-inline-error" role="alert">Couldn’t check your active session. <button onClick={()=>void active.refetch()}>Try again</button></div>:active.data?<Link className="journey-return" to="/dashboard/charging">{active.data.stationProvenance==="demonstration"?"Demo session active":"Session active"}<span>Return to session <ArrowUpRight size={18}/></span></Link>:null}
  <section className="activity-overview" aria-label="Charging overview"><div className="activity-overview-title"><span>{scope==="demo"?"Demo overview":"Overview"}</span><StatusLabel neutral>{period}</StatusLabel></div>
   {stats.isPending?<p role="status">Loading your activity…</p>:stats.isError?<div role="alert"><p>Couldn’t load your overview.</p><Button variant="secondary" onClick={()=>void stats.refetch()}>Retry overview</Button></div>:<><div className="activity-primary-metric"><strong>{data?.totalSessions??0}</strong><span>Completed {scope==="demo"?"demo records":"sessions"}</span></div><div className="activity-metrics"><div><span><Clock3 size={17}/>Recorded time</span><strong>{data?.totalDurationMinutes==null?"Unavailable":`${Math.round(data.totalDurationMinutes)} min`}</strong></div><div><span>Measured energy</span><strong>{data?.totalSessions===0?"—":data?.totalEnergyUsed==null?"Unavailable":`${data.totalEnergyUsed} kWh`}</strong></div><div><span>Measured cost</span><strong>{data?.totalSessions===0?"—":sessionMoney(data?.totalSpent,data?.currency)}</strong></div></div><p>{!data?.totalSessions?"Your completed sessions will build this overview.":"Only completed records are included. Unavailable measurements are not counted as zero."}</p></>}
  </section>
  {data?.reportedValues&&(data.reportedValues.energySessions>0||data.reportedValues.costSessions>0)&&<p className="quiet-note">User reported · {data.reportedValues.energyKWh==null?"Energy not entered":`${data.reportedValues.energyKWh} kWh (${data.reportedValues.energySessions} records)`} · {data.reportedValues.costSessions?`${sessionMoney(data.reportedValues.expenditure,data.reportedValues.currency)} (${data.reportedValues.costSessions} records)`:"Expenditure not entered"}</p>}
  {scope==="demo"&&<p className="demo-notice">Demo records are separate from actual charging usage and costs.</p>}
  <section className="activity-history" aria-labelledby="history-title"><div className="section-heading"><h2 id="history-title">Session history</h2><span>{period} · Africa/Lagos</span></div>
   {history.isPending?<Feedback title="Loading session history" busy/>:history.isError?<Feedback title="Couldn’t load session history" onRetry={()=>void history.refetch()}>Your records are still saved. Try again.</Feedback>:rows.length===0?<div className="history-empty"><PlugZap size={32}/><h3>{offset?"No more records":"No sessions yet"}</h3><p>{scope==="demo"?"Try a Demo station to explore session tracking.":"Find a station and track your first charging session."}</p><Button asChild><Link to="/dashboard/home">Find a station <ArrowUpRight size={18}/></Link></Button></div>:<div className="history-list">{rows.map(session=><Link key={session.id} to={`/dashboard/charging?session=${encodeURIComponent(session.id)}`} className="history-row"><span className="station-glyph"><PlugZap/></span><span className="history-row-copy"><strong>{stationDisplayName(session.stationName,session.stationProvenance)}</strong><small>{new Date(session.startTime).toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric",timeZone:"Africa/Lagos"})} · {formatDuration(session.duration)}</small><small>{session.vehicle?`${session.vehicle.year} ${session.vehicle.make} ${session.vehicle.model}`:"Vehicle details not recorded"}</small>{(session.reportedEnergyKWh!=null||session.reportedCost!=null)&&<small>User reported · {session.reportedEnergyKWh!=null?`${session.reportedEnergyKWh} kWh`:"Energy unknown"} · {sessionMoney(session.reportedCost,session.reportedCurrency)}</small>}</span><span className="history-row-end"><StatusLabel neutral={session.status==="cancelled"}>{session.status==="completed"?"Ended":session.status==="cancelled"?"Cancelled":"Active record"}</StatusLabel><ArrowUpRight size={18}/></span></Link>)}</div>}
   {(offset>0||history.data?.hasMore)&&<nav aria-label="History pages" className="history-pagination"><Button variant="secondary" disabled={offset===0||history.isFetching} onClick={()=>setOffset(v=>Math.max(0,v-10))}>Previous</Button><span>Page {offset/10+1}</span><Button variant="secondary" disabled={!history.data?.hasMore||history.isFetching} onClick={()=>setOffset(v=>v+10)}>Next <ArrowDownLeft size={16}/></Button></nav>}
  </section>
 </section>;
}
