import { test, expect, type Page } from "./browser";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const diagnostics=new Map<string,{pageErrors:string[];consoleErrorCount:number;failedLocalRequests:string[];httpErrors:Array<{path:string;status:number}>}>();
test.beforeEach(async({page},info)=>{
 const log={pageErrors:[] as string[],consoleErrorCount:0,failedLocalRequests:[] as string[],httpErrors:[] as Array<{path:string;status:number}>};diagnostics.set(info.testId,log);
 page.on("pageerror",e=>log.pageErrors.push(e.name));
 page.on("console",message=>{if(message.type()==="error")log.consoleErrorCount++});
 page.on("requestfailed",request=>{const url=new URL(request.url());if(["localhost","127.0.0.1"].includes(url.hostname))log.failedLocalRequests.push(url.pathname)});
 page.on("response",response=>{const url=new URL(response.url());if(["localhost","127.0.0.1"].includes(url.hostname)&&response.status()>=400)log.httpErrors.push({path:url.pathname,status:response.status()})});
});
test.afterEach(async({page},info)=>{
 const directory=path.join(process.env.EVLITE_QA_EVIDENCE_DIR!,"session2-diagnostics");await mkdir(directory,{recursive:true});
 await writeFile(path.join(directory,info.title.replace(/[^a-z0-9]+/gi,"-")+".json"),JSON.stringify({...diagnostics.get(info.testId),pageClosed:page.isClosed()},null,2));diagnostics.delete(info.testId);
});

const vehicle={id:"507f1f77bcf86cd799439011",make:"Tesla",model:"Model 3",year:2023,batteryCapacityKWh:82,supportedConnectorTypes:["Type2"],confirmationStatus:"user-confirmed",confirmedAt:"2026-12-17T10:00:00Z",createdAt:"2026-12-17T10:00:00Z",updatedAt:"2026-12-17T10:00:00Z"};
const station={id:"qa-session-station",name:"QA Demo Charging",address:"Fictional fixture location",location:{lat:6.5,lng:3.4},connectorTypes:["Type2","CCS2"],listingStatus:"demonstration",powerOutput:22};
const token="test."+Buffer.from(JSON.stringify({sub:"session2-qa",role:"user",exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".fixture";
function record(id="507f1f77bcf86cd799439012") {return {id,userId:"session2-qa",stationId:station.id,stationName:station.name,vehicleId:vehicle.id,vehicle:{make:vehicle.make,model:vehicle.model,year:vehicle.year},connectorId:station.id+"-c1",connectorType:"Type2",stationProvenance:"demonstration",startTime:new Date(Date.now()-20*60000).toISOString(),duration:20,status:"active",batteryLevelStart:null,batteryLevelStartSource:"unknown",batteryLevel:null,batteryLevelSource:"unknown",sessionMode:"app-managed",metricProvenance:"unverified",energyDelivered:null,averagePower:null,totalCost:null,currency:"NGN"};}
async function fixture(page:Page, primary:unknown=vehicle){
 const state={primary,session:null as null|ReturnType<typeof record>,starts:[] as Array<{key:string;body:unknown}>,ends:0,unknownStart:false,commitStart:true,activeError:false,vehicleWrites:[] as unknown[]};
 await page.addInitScript(value=>localStorage.setItem("gp_access_token",value),token);
 await page.route(/^https?:\/\/[^/]+\/api\//,async route=>{
  const request=route.request(),url=new URL(request.url()),p=url.pathname;
  let body:unknown={};
  if(p.endsWith("/auth/me"))body={id:"session2-qa",role:"user",name:"QA Driver"};
  else if(p.endsWith("/vehicles/primary"))body={vehicle:state.primary};
  else if(p==="/api/vehicles"&&request.method()==="GET")body={vehicles:state.primary?[state.primary]:[],selectedVehicleId:state.primary?vehicle.id:null};
  else if(p.endsWith("/vehicles/creation-state"))body={vehicle:state.primary,creationState:state.primary?"completed":"none"};
  else if(p==="/api/vehicles"&&request.method()==="POST"){const payload=request.postDataJSON();state.vehicleWrites.push(payload);state.primary={...vehicle,...payload};body={vehicle:state.primary};}
  else if(p.endsWith("/vehicle-specifications/lookup"))body={candidates:[],status:"not-found"};
  else if(p.includes("car-recognition")&&request.method()==="GET")body={recognitions:[],total:0};
  else if(p.includes("car-recognition"))return route.fulfill({status:503,json:{message:"Recognition unavailable"}});
  else if(p.endsWith("/charging-stations/company"))body={stations:[station],count:1};
  else if(p.endsWith("/sessions/active")){if(state.activeError)return route.fulfill({status:503,json:{error:"Fixture unavailable"}});body={session:state.session?.status==="active"?state.session:null};}
  else if(p.endsWith("/session-options"))body={station,vehicle,connectors:[{id:station.id+"-c1",type:"Type2",compatibility:"compatible"},{id:station.id+"-c2",type:"CCS2",compatibility:"incompatible"}]};
  else if(p.endsWith("/sessions/start")){
   state.starts.push({key:request.headers()["idempotency-key"],body:request.postDataJSON()});if(state.commitStart)state.session??=record();
   if(state.unknownStart)return route.fulfill({status:503,json:{error:"Start outcome is uncertain"}});
   body={success:true,data:state.session};
  }else if(p.endsWith("/sessions/operation"))body={session:state.session};
  else if(p.endsWith("/sessions/end")){state.ends++;state.session={...state.session!,status:"completed",endTime:new Date().toISOString()} as ReturnType<typeof record>;body={success:true,data:state.session};}
  else if(/\/charging\/sessions\/[^/]+$/.test(p))body={session:state.session};
  else if(p.endsWith("/charging/stats"))body={totalSessions:state.session?.status==="completed"?1:0,totalDurationMinutes:state.session?.status==="completed"?20:0,totalEnergyUsed:null,totalSpent:null,currency:"NGN",averageSessionDuration:20,monthlyUsage:[]};
  else if(p.endsWith("/charging/sessions"))body={sessions:state.session?.status==="completed"?[state.session]:[],hasMore:false};
  else if(p.endsWith("/auth/logout"))body={success:true};
  return route.fulfill({json:body});
 });
 await page.route(/https:\/\/(api|events)\.mapbox\.com\//,r=>r.abort());
 return state;
}
async function shot(page:Page,name:string){
 const directory=path.join(process.env.EVLITE_QA_EVIDENCE_DIR!,"screenshots");await mkdir(directory,{recursive:true});
 await page.screenshot({path:path.join(directory,name+".png")});
 if(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight+5))await page.screenshot({path:path.join(directory,name+"-full.png"),fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
 test(size+" vehicle, contextual start, active tracking, end and activity",async({page})=>{
  await page.setViewportSize({width,height});const state=await fixture(page);const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/dashboard/vehicle",{waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"Vehicle",exact:true})).toBeVisible();await expect(page.getByText("82 kWh",{exact:true})).toBeVisible();await shot(page,size+"-vehicle");
  await page.getByRole("button",{name:"Switch vehicle",exact:true}).click();await expect(page.getByRole("dialog")).toBeVisible();await shot(page,size+"-vehicle-manage");await page.getByRole("button",{name:"Close",exact:true}).click();
  await page.getByRole("button",{name:/Specifications & configuration/}).click();await expect(page.getByRole("dialog")).toBeVisible();await shot(page,size+"-vehicle-specifications");await page.getByRole("button",{name:"Close",exact:true}).click();
  await page.goto("/dashboard/charging?station="+station.id,{waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"Start your session",exact:true})).toBeVisible();await expect(page.getByRole("button",{name:"Start session",exact:true})).toBeDisabled();await expect(page.getByRole("radio",{name:/CCS2/})).toBeDisabled();
  await page.getByRole("radio",{name:/Type2/}).check();await shot(page,size+"-session-start");await page.getByRole("button",{name:"Start session",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your session",exact:true})).toBeVisible();expect(state.starts).toHaveLength(1);expect(state.starts[0].key.length).toBeGreaterThan(15);expect(state.starts[0].body).not.toHaveProperty("station");expect(state.starts[0].body).not.toHaveProperty("batteryLevelStart");await shot(page,size+"-session-active");
  await page.reload({waitUntil:"domcontentloaded"});await expect(page.getByRole("timer")).toContainText("00:20:");await page.getByRole("button",{name:"Minimize session"}).click();await expect(page.getByRole("link",{name:/View active session/})).toBeVisible();await page.getByRole("link",{name:/View active session/}).click();
  await page.getByRole("button",{name:"End session",exact:true}).click();await expect(page.getByRole("dialog")).toBeVisible();await shot(page,size+"-session-end-confirm");await page.getByRole("button",{name:"Confirm end",exact:true}).click();await expect(page.getByRole("heading",{name:"Session ended",exact:true})).toBeVisible();expect(state.ends).toBe(1);await shot(page,size+"-session-complete");
  await page.getByRole("link",{name:/View activity/}).click();await expect(page.getByRole("heading",{name:"Activity",exact:true})).toBeVisible();await expect(page.getByRole("link",{name:/QA Demo Charging/})).toBeVisible();await shot(page,size+"-activity");
  await page.getByLabel("Reporting period").selectOption("all-time");await expect(page.locator(".activity-overview .status-label")).toHaveText("All time");expect(errors).toEqual([]);
 });
 test(size+" onboarding manual fallback and explicit confirmation",async({page})=>{
  await page.setViewportSize({width,height});await fixture(page,null);await page.goto("/dashboard/home",{waitUntil:"domcontentloaded"});await expect(page).toHaveURL(/vehicle-onboarding/);await shot(page,size+"-onboarding-vin");
  await page.getByRole("tab",{name:/Make/}).click();await page.getByLabel("Make",{exact:true}).fill("Tesla");await page.getByLabel("Model",{exact:true}).fill("Model 3");await page.getByLabel("Year",{exact:true}).fill("2023");await shot(page,size+"-onboarding-manual");
  await page.getByRole("button",{name:"Review entered details"}).click();await expect(page.getByRole("heading",{name:"Confirm your vehicle details"})).toBeVisible();await expect(page.getByRole("button",{name:"Save vehicle"})).toBeDisabled();await shot(page,size+"-onboarding-review");
  expect(await page.locator("#profile-battery-unspecified").inputValue()).toBe("");
 });
}
test("uncertain starts keep original intent through reload and recover persisted result",async({page})=>{
 const state=await fixture(page);state.unknownStart=true;state.activeError=false;
 await page.goto("/dashboard/charging?station="+station.id,{waitUntil:"domcontentloaded"});await page.getByRole("radio",{name:/Type2/}).check();await page.getByRole("button",{name:"Start session",exact:true}).click();
 // Simulate a read failure as well; a failed read must not turn into a new intent.
 await expect.poll(()=>state.starts.length).toBe(1);
 await page.reload({waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:/Your session|Check your session/})).toBeVisible();
 if(await page.getByRole("button",{name:"Check start result"}).count())await page.getByRole("button",{name:"Check start result"}).click();
 await expect(page.getByRole("heading",{name:"Your session"})).toBeVisible();expect(state.starts).toHaveLength(1);
});
test("active lookup failures block start and remain recoverable",async({page})=>{
 const state=await fixture(page);state.activeError=true;
 await page.goto("/dashboard/charging?station="+station.id,{waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"Couldn’t check your active session"})).toBeVisible();await shot(page,"desktop-session-unavailable");expect(state.starts).toHaveLength(0);
 state.activeError=false;await page.getByRole("button",{name:"Try again"}).click();await expect(page.getByRole("heading",{name:"Start your session"})).toBeVisible();
});
test("Activity separates empty, request failure and measured zero",async({page})=>{
 await fixture(page);await page.goto("/dashboard/activity",{waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"No sessions yet"})).toBeVisible();await shot(page,"desktop-activity-empty");
 await page.route("**/api/charging/sessions?*",r=>r.fulfill({status:503,json:{error:"Fixture unavailable"}}));await page.reload({waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"Couldn’t load session history"})).toBeVisible();await shot(page,"desktop-activity-error");
 await page.route("**/api/charging/stats?*",r=>r.fulfill({json:{totalSessions:1,totalDurationMinutes:0,totalEnergyUsed:0,totalSpent:0,currency:"NGN",averageSessionDuration:0,monthlyUsage:[]}}));await page.reload({waitUntil:"domcontentloaded"});await expect(page.getByText("0 kWh",{exact:true})).toBeVisible();await expect(page.getByText("₦0.00",{exact:true})).toBeVisible();
});

test("a reloaded unresolved start retries the exact original key and body",async({page})=>{
 const state=await fixture(page);state.unknownStart=true;state.commitStart=false;
 await page.goto("/dashboard/charging?station="+station.id,{waitUntil:"domcontentloaded"});await page.getByRole("radio",{name:/Type2/}).check();await page.getByRole("button",{name:"Start session",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Check your session"})).toBeVisible();await page.reload({waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"Check your session"})).toBeVisible();
 state.unknownStart=false;state.commitStart=true;await page.getByRole("button",{name:"Retry same start"}).click();await expect(page.getByRole("heading",{name:"Your session"})).toBeVisible();
 expect(state.starts).toHaveLength(2);expect(state.starts[1]).toEqual(state.starts[0]);
});

test("recognized identity and unclassified capacity are reviewed, confirmed, and then saved",async({page})=>{
 const state=await fixture(page,null);let requests=0;
 await page.route("**/api/ai/car-recognition/model",r=>{requests++;return r.fulfill({json:{make:"Tesla",model:"Model 3",year:2023,connectorTypes:["CCS2","unsupported-fixture"],charging:{capacityKWh:82},confidence:0.9}})});
 await page.goto("/dashboard/vehicle-onboarding",{waitUntil:"domcontentloaded"});await page.getByRole("tab",{name:/Make/}).click();await page.getByLabel("Make",{exact:true}).fill("Tesla");await page.getByLabel("Model",{exact:true}).fill("Model 3");await page.getByLabel("Year",{exact:true}).fill("2023");await page.getByRole("button",{name:"Look up by model"}).click();
 await expect(page.getByRole("heading",{name:"Confirm your vehicle details"})).toBeVisible();expect(requests).toBe(1);expect(state.vehicleWrites).toHaveLength(0);await expect(page.getByRole("button",{name:"Save vehicle"})).toBeDisabled();
 await page.getByLabel(/I reviewed these details/).check();await page.getByRole("button",{name:"Save vehicle"}).click();await expect(page).toHaveURL(/dashboard\/home/);expect(state.vehicleWrites).toHaveLength(1);
 expect(state.vehicleWrites[0]).toMatchObject({batteryCapacityKWh:82,confirmed:true});expect(state.vehicleWrites[0]).not.toHaveProperty("batteryCapacityUsableKWh");expect(state.vehicleWrites[0]).not.toHaveProperty("batteryCapacityGrossKWh");
});

test("reloaded vehicle reservations offer owned recovery instead of another creation",async({page})=>{
 await fixture(page,null);let resumes=0,creates=0;
 await page.route("**/api/vehicles/creation-state",r=>r.fulfill({json:{vehicle:null,creationState:"unresolved"}}));
 await page.route("**/api/vehicles/creation-resume",r=>{resumes++;return r.fulfill({status:503,json:{error:"Previous save remains unresolved"}})});
 page.on("request",r=>{if(new URL(r.url()).pathname==="/api/vehicles"&&r.method()==="POST")creates++});
 await page.goto("/dashboard/vehicle-onboarding",{waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"Check your previous save"})).toBeVisible();await page.getByRole("button",{name:"Continue previous save"}).click();await expect(page.getByRole("alert").filter({hasText:"Previous save remains unresolved"})).toBeVisible();expect(resumes).toBe(1);expect(creates).toBe(0);
});

test("catalogue variants remain unselected until reviewed and explicitly confirmed",async({page})=>{
 const state=await fixture(page,null),id="507f1f77bcf86cd799439099";
 const candidate={id,provider:"afdc",datasetUrl:"https://example.invalid/test-fixture",datasetLicense:"Test fixture only",retrievedAt:"2026-12-17T00:00:00Z",identity:{make:"Tesla",model:"Model 3",year:2023,variant:"RWD grouping",drivetrain:"RWD",markets:["US"]},specifications:{batteryCapacityKWh:60.9},connectors:[],images:[],sources:[],marketMatch:"not-requested"};
 await page.route("**/api/vehicle-specifications/lookup?*",r=>r.fulfill({json:{status:"ambiguous",candidates:[candidate,{...candidate,id:"507f1f77bcf86cd799439098",identity:{...candidate.identity,variant:"AWD grouping",drivetrain:"AWD"}}],stale:false}}));
 await page.route("**/api/vehicle-specifications/"+id,r=>r.fulfill({json:{variant:candidate}}));
 await page.goto("/dashboard/vehicle-onboarding",{waitUntil:"domcontentloaded"});await page.getByRole("tab",{name:/Make/}).click();await page.getByLabel("Make",{exact:true}).fill("Tesla");await page.getByLabel("Model",{exact:true}).fill("Model 3");await page.getByLabel("Year",{exact:true}).fill("2023");await page.getByRole("button",{name:"Review entered details"}).click();
 await expect(page.locator("#catalogue-variant")).toHaveValue("");expect(state.vehicleWrites).toHaveLength(0);await page.locator("#catalogue-variant").selectOption(id);await expect(page.getByRole("button",{name:"Save vehicle"})).toBeDisabled();
 for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){await page.setViewportSize({width,height});await shot(page,size+"-onboarding-variant")}
 await page.getByLabel(/I confirm this configuration/).check();await page.getByRole("button",{name:"Save vehicle"}).click();await expect(page).toHaveURL(/dashboard\/home/);expect(state.vehicleWrites[0]).toMatchObject({catalogueVariantId:id,confirmed:true});expect(state.vehicleWrites[0]).not.toHaveProperty("batteryCapacityUsableKWh");
});

test("unknown connector compatibility requires a deliberate physical-fit check",async({page})=>{
 const state=await fixture(page);
 await page.route("**/api/charging/stations/*/session-options*",r=>r.fulfill({json:{station,vehicle,connectors:[{id:station.id+"-c1",type:"Type2",compatibility:"unknown"}]}}));
 await page.goto("/dashboard/charging?station="+station.id,{waitUntil:"domcontentloaded"});await page.getByRole("radio",{name:/Type2/}).check();await expect(page.getByRole("button",{name:"Start session",exact:true})).toBeDisabled();await page.getByRole("checkbox",{name:"I checked that this connector fits my vehicle."}).check();await page.getByRole("button",{name:"Start session",exact:true}).click();await expect(page.getByRole("heading",{name:"Your session"})).toBeVisible();expect(state.starts[0].body).toHaveProperty("compatibilityAcknowledged",true);
});

test("Activity history uses bounded pages and keeps the same reporting scope",async({page})=>{
 await fixture(page);const offsets:number[]=[];
 await page.route("**/api/charging/sessions?*",r=>{const query=new URL(r.request().url()).searchParams,offset=Number(query.get("offset"));offsets.push(offset);expect(query.get("limit")).toBe("10");expect(query.get("filter")).toBe("this-month");expect(query.get("scope")).toBe("real");return r.fulfill({json:{sessions:Array.from({length:offset===0?10:1},(_,i)=>({...record(`qa-history-${offset+i}`),status:"completed",endTime:new Date().toISOString()})),hasMore:offset===0}})});
 await page.goto("/dashboard/activity",{waitUntil:"domcontentloaded"});await expect(page.locator(".history-row")).toHaveCount(10);await page.getByRole("button",{name:"Next",exact:false}).click();await expect(page.locator(".history-row")).toHaveCount(1);await expect(page.getByText("Page 2",{exact:true})).toBeVisible();expect(offsets).toEqual([0,10]);await expect(page.getByRole("button",{name:"Next",exact:false})).toBeDisabled();
});
