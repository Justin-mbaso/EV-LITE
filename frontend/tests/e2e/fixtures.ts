import { expect, type Page } from "./browser";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { VehicleProfile } from "../../src/services/api/modules/vehicles";

export const primary:VehicleProfile={id:"507f1f77bcf86cd799439011",make:"Tesla",model:"Model 3",year:2023,batteryCapacityKWh:82,supportedConnectorTypes:["Type2","CCS"],confirmationStatus:"user-confirmed",confirmedAt:"2026-12-20T10:00:00Z",createdAt:"2026-12-20T10:00:00Z",updatedAt:"2026-12-20T10:00:00Z"};
export const secondary:VehicleProfile={...primary,id:"507f1f77bcf86cd799439012",make:"Nissan",model:"Leaf",supportedConnectorTypes:["CHAdeMO"]};
export const stations=[{id:"qa-demo",name:"QA Demo Charging",address:"Synthetic listing · Lagos",location:{lat:6.5,lng:3.4},connectorTypes:["Type2"],powerOutput:22,listingStatus:"demonstration",isCompanyStation:true},{id:"qa-road",name:"QA Road Stop",address:"Synthetic location for routing tests",location:{lat:6.52,lng:3.42},connectorTypes:["CHAdeMO"],powerOutput:50,listingStatus:"unverified",isCompanyStation:false}];
export const qaToken=(userId="session3-qa")=>"test."+Buffer.from(JSON.stringify({sub:userId,role:"user",exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".fixture";
export async function installFixture(page:Page,vehicle:VehicleProfile|null=primary){
 const state={selected:vehicle,vehicles:vehicle?[vehicle,secondary]:[],profileFailure:false,selectionFailure:false,recognitionFailure:false,recognitions:[] as object[],selections:[] as object[],creates:[] as {key:string;body:Record<string,unknown>}[],active:null as Record<string,unknown>|null};
 await page.addInitScript(value=>{if(!sessionStorage.getItem("qa-fixture-seeded")){localStorage.setItem("gp_access_token",value);sessionStorage.setItem("qa-fixture-seeded","1")}},qaToken());
 await page.route(/^https?:\/\/[^/]+\/api\//,async route=>{
  const req=route.request(),url=new URL(req.url()),p=url.pathname,method=req.method();let body:unknown={};
  if(p.endsWith("/auth/me"))body={id:"session3-qa",role:"user",name:"QA Driver",email:"synthetic@example.invalid"};
  else if(p.endsWith("/auth/logout"))body={success:true};
  else if(p.endsWith("/vehicles/primary")){if(state.profileFailure)return route.fulfill({status:503,json:{error:"Profile temporarily unavailable"}});body={vehicle:state.selected};}
  else if(p.endsWith("/vehicles/creation-state"))body={vehicle:state.selected,creationState:state.selected?"completed":"none"};
  else if(p==="/api/vehicles"&&method==="GET")body={vehicles:state.vehicles,selectedVehicleId:state.selected?.id??null};
  else if(p.endsWith("/select")){
   const target=state.vehicles.find(v=>p.includes(v.id));state.selections.push(req.postDataJSON());
   if(state.selectionFailure)return route.fulfill({status:503,json:{error:"Selection not confirmed"}});
   if(!target)return route.fulfill({status:404,json:{error:"Vehicle not found"}});state.selected=target;body={vehicle:target};
  }else if((p==="/api/vehicles"||p.endsWith("/vehicles/additional"))&&method==="POST"){
   const payload=req.postDataJSON(),key=req.headers()["idempotency-key"];state.creates.push({key,body:payload});
   const vehicle={...primary,...payload,id:"507f1f77bcf86cd799439099"};state.vehicles.push(vehicle);if(p==="/api/vehicles")state.selected=vehicle;body={vehicle};
  }else if(p.startsWith("/api/vehicles/")&&method==="PATCH"){
   const payload=req.postDataJSON();state.selected={...state.selected!,...payload};body={vehicle:state.selected};
  }else if(p.endsWith("/vehicle-specifications/lookup"))body={status:"not-found",candidates:[],stale:false};
  else if(p.includes("car-recognition")&&method==="POST"){
   if(state.recognitionFailure)return route.fulfill({status:503,json:{error:"Recognition unavailable",message:"Provider temporarily unavailable"}});
   const result={make:"Tesla",model:"Model 3",year:2023,charging:{capacityKWh:82},connectorTypes:["Type2","unsupported-fixture"],confidence:0.8,imageUrl:"/vehicles/tesla-model-3-2023-reference.png"};state.recognitions.push({...result,id:"fixture-recognition-"+(state.recognitions.length+1),createdAt:new Date().toISOString()});body=result;
  }else if(p.includes("car-recognition"))body={recognitions:state.recognitions,total:state.recognitions.length};
  else if(p.endsWith("/charging-stations/company")||p.includes("/charging-stations/search"))body={stations,count:stations.length,totalCount:stations.length};
  else if(p.endsWith("/sessions/active"))body={session:state.active};
  else if(p.endsWith("/session-options")){const station=stations.find(s=>p.includes(s.id))??stations[0];body={station,vehicle:state.selected,connectors:station.connectorTypes.map((type,i)=>({id:station.id+"-c"+(i+1),type,compatibility:state.selected?.supportedConnectorTypes?.some(value=>value===type)?"compatible":"incompatible"}))};}
  else if(p.endsWith("/charging/stats"))body={totalSessions:0,totalDurationMinutes:0,totalEnergyUsed:null,totalSpent:null,currency:"NGN",averageSessionDuration:null,monthlyUsage:[]};
  else if(p.endsWith("/charging/sessions"))body={sessions:[],hasMore:false};
  return route.fulfill({json:body});
 });
 await page.route(/https:\/\/(api|events)\.mapbox\.com\//,r=>r.abort());
 return state;
}
export async function capture(page:Page,name:string,fullPage=false){
 const root=path.join(process.env.EVLITE_QA_EVIDENCE_DIR!,"screenshots");await mkdir(root,{recursive:true});
 await page.screenshot({path:path.join(root,name+".png"),animations:"disabled"});
 if(fullPage&&await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight+5))await page.screenshot({path:path.join(root,name+"-full.png"),animations:"disabled",fullPage:true});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))console.log("Overflow elements",await page.evaluate(()=>Array.from(document.querySelectorAll("body *")).filter(el=>el.getBoundingClientRect().right>innerWidth+1).slice(0,10).map(el=>({tag:el.tagName,class:typeof el.className==="string"?el.className:"",width:el.getBoundingClientRect().width,text:el.textContent?.slice(0,60)}))));
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+" horizontal overflow").toBe(true);
 const bad=await page.locator('[data-slot="button"],[role="tab"]').evaluateAll(nodes=>nodes.flatMap(node=>{
  const el=node as HTMLElement,box=el.getBoundingClientRect();if(!box.width||!box.height)return [];
  const texts:Array<DOMRect>=[];const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let text:Node|null;
  while((text=walk.nextNode()))if(text.textContent?.trim()){const range=document.createRange();range.selectNodeContents(text);texts.push(...Array.from(range.getClientRects()));}
  const rows=new Set(texts.filter(r=>r.width>0).map(r=>Math.round(r.top/4)*4));
  return rows.size>1||texts.some(r=>r.left<box.left-2||r.right>box.right+2)?[el.textContent?.trim()]:[];
 }));expect(bad,name+" action labels stay on one line and fit").toEqual([]);
}
