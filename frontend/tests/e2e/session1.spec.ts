import { test as base, expect as baseExpect, type Browser, type Page } from "./browser";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
const expect=baseExpect.configure({timeout:15000});

const test = process.env.EVLITE_QA_CDP_URL ? base.extend<object,{browser:Browser}>({
 browser:[async ({playwright},use) => {
   const browser=await playwright.chromium.connectOverCDP(process.env.EVLITE_QA_CDP_URL!,{timeout:30000});
   await use(browser);
   await browser.close();
 },{scope:"worker"}],
}) : base;
test.setTimeout(90_000);
test.use({trace:"off"});
test.beforeEach(async({page},info)=>{
 const diagnostics:{pageErrors:string[];consoleErrors:string[];failedRequests:Array<{kind:string;path:string}>;httpErrors:Array<{kind:string;path:string;status:number}>}={pageErrors:[],consoleErrors:[],failedRequests:[],httpErrors:[]};
 const redact=(value:string)=>value.replace(/https?:\/\/\S+/g,"[url]");
 const requestPath=(url:string)=>{const u=new URL(url);return {kind:["localhost","127.0.0.1"].includes(u.hostname)?"local":"external",path:u.pathname}};
 page.on("pageerror",e=>diagnostics.pageErrors.push(redact(e.message)));
 page.on("console",message=>{if(message.type()==="error")diagnostics.consoleErrors.push(redact(message.text()))});
 page.on("requestfailed",r=>diagnostics.failedRequests.push(requestPath(r.url())));
 page.on("response",r=>{if(r.status()>=400)diagnostics.httpErrors.push({...requestPath(r.url()),status:r.status()})});
 await info.attach("diagnostic-scope",{body:"Application API requests are intercepted. Mapbox failures are intentional except in opt-in live-tile checks. Paths exclude query strings and credentials.",contentType:"text/plain"});
 diagnosticRecords.set(info.testId,diagnostics);
});
const diagnosticRecords=new Map<string,unknown>();
test.afterEach(async({page},info)=>{
 const directory=path.join(process.env.EVLITE_QA_EVIDENCE_DIR!,"diagnostics");
 await mkdir(directory,{recursive:true});
 await writeFile(path.join(directory,info.title.replace(/[^a-z0-9]+/gi,"-").toLowerCase()+".json"),JSON.stringify({pageClosed:page.isClosed(),events:diagnosticRecords.get(info.testId)},null,2));
 diagnosticRecords.delete(info.testId);
});

const vehicle = { id:"qa-primary", make:"Tesla", model:"Model 3", year:2023, confirmationStatus:"user-confirmed", confirmedAt:"2026-12-16T00:00:00Z", supportedConnectorTypes:["CCS","Type2"] };
const stations = [
 {id:"qa-demo",name:"QA demo station",address:"Test fixture only",location:{lat:6.52,lng:3.37},connectorTypes:["CCS","Type2"],powerOutput:50,listingStatus:"demonstration",isCompanyStation:true},
 {id:"qa-live",name:"QA route fixture",address:"Fictional integration fixture",location:{lat:6.54,lng:3.39},connectorTypes:["Type2"],powerOutput:22,listingStatus:"unverified",isCompanyStation:false},
 {id:"qa-unmapped",name:"QA missing coordinate",address:"Fixture",location:{lat:999,lng:3.39},connectorTypes:[],listingStatus:"unverified",isCompanyStation:false}
];
const token=()=> "test."+Buffer.from(JSON.stringify({sub:"session1-qa",role:"user",exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".fixture";
async function fixture(page:Page, primary: unknown=vehicle) {
 await page.addInitScript(value=>{localStorage.setItem("gp_access_token",value)},token());
 await page.route(/^https?:\/\/[^/]+\/api\//,route=>{
  const u=new URL(route.request().url()),p=u.pathname;
  const body=p.endsWith("/auth/me")?{id:"session1-qa",role:"user",name:"QA Driver",email:"qa@example.invalid"}
   :p.endsWith("/vehicles/primary")?{vehicle:primary}
   :p.endsWith("/vehicles/creation-state")?{vehicle:primary,creationState:primary?"completed":"none"}
   :p.endsWith("/session-options")?{station:stations.find(s=>p.includes(s.id))??stations[1],vehicle,connectors:[{id:"qa-live-c1",type:"Type2",compatibility:"compatible"}]}
   :p.endsWith("/charging-stations/company")?{stations,count:stations.length}
   :p.includes("/charging-stations")?{stations:stations.filter(s=>!u.searchParams.get("minPower")||(s.powerOutput??0)>=Number(u.searchParams.get("minPower"))),totalCount:3}
   :p.includes("car-recognition")?{recognitions:[],total:0}
   :p.endsWith("/sessions/active")?{session:null}
   :p.endsWith("/charging/dashboard")?{sessions:[],activeSession:null,stats:{totalSessions:0,totalEnergyUsed:null,totalSpent:null,averageSessionDuration:0,monthlyUsage:[]}}
   :p.endsWith("/charging/sessions")?{sessions:[]}
   :p.endsWith("/auth/logout")?{success:true}:{};
  return route.fulfill({json:body});
 });
 await page.route(/https:\/\/(api|events)\.mapbox\.com\//,r=>r.abort());
}
async function shot(page:Page,name:string) {
 const dir=process.env.EVLITE_QA_EVIDENCE_DIR!;
 await mkdir(path.join(dir,"screenshots"),{recursive:true});
 await page.screenshot({path:path.join(dir,"screenshots",name+".png")});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
 test(size+" production shell and mobility",async({page})=>{
  await page.setViewportSize({width,height});await fixture(page);
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/dashboard/home",{waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"Charging stations",exact:true})).toBeVisible();
  await expect(page.getByRole("navigation",{name:"Primary navigation"}).filter({visible:true}).getByRole("link")).toHaveCount(3);
  await expect(page.getByText("QA missing coordinate",{exact:true})).toBeAttached();
  await shot(page,size+"-home");
  if(size==="mobile"){
   await page.getByRole("button",{name:"Expand station sheet"}).press("ArrowDown");await expect(page.locator(".sheet-collapsed")).toBeVisible();await shot(page,"mobile-home-collapsed");
   await page.getByRole("button",{name:"Expand station sheet"}).press("Home");await shot(page,"mobile-home-expanded");
  }
  await page.getByRole("button",{name:/QA demo station/}).click();
  await expect(page.getByRole("button",{name:"Get directions",exact:true})).toBeDisabled();await shot(page,size+"-station");
  await page.getByRole("button",{name:"Back",exact:true}).click();await page.getByRole("button",{name:"Filters",exact:true}).click();
  await expect(page.getByLabel("Connector type",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Clear",exact:true}).click();
  await page.getByRole("button",{name:/QA route fixture/}).click();await page.getByRole("button",{name:"Get directions",exact:true}).click();
  await expect(page).toHaveURL(/dashboard\/navigation\?station=/);
  await shot(page,size+"-route-recovery");
  await page.getByRole("button",{name:"Close route preview"}).click();await page.getByRole("button",{name:"Start session",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Start your session",exact:true})).toBeVisible();await expect(page.locator(".session-context")).toContainText("QA route fixture");
  await shot(page,size+"-handoff");
  expect(errors).toEqual([]);
 });
}
test("mandatory profile gate, retry, deep links and logout",async({page})=>{
 await fixture(page,null);await page.goto("/dashboard/home",{waitUntil:"domcontentloaded"});await expect(page).toHaveURL(/vehicle-onboarding/);
 await page.goto("/dashboard/navigation");await expect(page).toHaveURL(/vehicle-onboarding/);
 await page.route("**/api/vehicles/primary",r=>r.fulfill({status:503,json:{error:"Temporarily unavailable"}}));
 await page.goto("/dashboard/home",{waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"Couldn’t load your vehicle"})).toBeVisible({timeout:15000});
 await expect(page).toHaveURL(/home/);
 await page.route("**/api/vehicles/primary",r=>r.fulfill({json:{vehicle}}));await page.getByRole("button",{name:"Try again"}).click();
 await expect(page.getByRole("heading",{name:"Charging stations",exact:true})).toBeVisible();
 await page.goto("/dashboard/overview");await expect(page).toHaveURL(/home/);
 await page.goto("/dashboard/admin");await expect(page).toHaveURL(/unauthorized/);
 await page.goto("/dashboard/account");await page.getByRole("button",{name:"Sign out",exact:true}).click();
 await expect(page).toHaveURL(/auth\/sign-in/);expect(await page.evaluate(()=>localStorage.getItem("gp_access_token"))).toBeNull();
 expect(await page.evaluate(()=>sessionStorage.getItem("evlite:journey"))).toBeNull();
});
test("production authentication forms, validation and actual API contract fixtures",async({page})=>{
 const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));let logins=0;
 await page.route(/^https?:\/\/[^/]+\/api\//,r=>{
 const p=new URL(r.request().url()).pathname;
 if(p.endsWith("/auth/login")){logins++;return r.fulfill({status:401,json:{error:"Invalid credentials"}})}
 return r.fulfill({json:{}});
 });
 await page.goto("/auth/sign-in",{waitUntil:"domcontentloaded"});
 for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
 await page.setViewportSize({width,height});await shot(page,size+"-auth");
 }
 await page.getByLabel("Email address",{exact:true}).fill("qa@example.invalid");await page.getByLabel("Password",{exact:true}).fill("fixture-only-password");
 await page.getByRole("button",{name:"Show password"}).click();await expect(page.getByLabel("Password",{exact:true})).toHaveAttribute("type","text");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByRole("alert").filter({hasText:"Invalid credentials"})).toHaveCount(1);expect(logins).toBe(1);
 await page.getByRole("button",{name:"Create account",exact:true}).click();await expect(page.getByRole("heading",{name:"Create an account"})).toBeVisible();
 await shot(page,"mobile-register");expect(errors).toEqual([]);
});
test("registration contract enters mandatory setup without saving a vehicle",async({page})=>{
 await fixture(page,null);
 await page.addInitScript(()=>{localStorage.removeItem("gp_access_token");localStorage.removeItem("gp_refresh_token")});
 let registrations=0,vehicleWrites=0;
 await page.route("**/api/auth/register",r=>{registrations++;return r.fulfill({json:{user:{id:"session1-qa",role:"user"},accessToken:token(),refreshToken:"fixture-refresh-only",expiresIn:900}})});
 page.on("request",r=>{if(r.method()==="POST"&&new URL(r.url()).pathname==="/api/vehicles")vehicleWrites++});
 await page.goto("/auth/sign-in",{waitUntil:"domcontentloaded"});
 await page.getByRole("button",{name:"Create account",exact:true}).click();
 await page.getByLabel("Name",{exact:true}).fill("QA Fixture");
 await page.getByLabel("Email address",{exact:true}).fill("qa@example.invalid");
 await page.getByLabel("Password",{exact:true}).fill("synthetic-fixture-only");
 await page.getByRole("checkbox").check();
 await page.getByRole("button",{name:"Create account",exact:true}).click();
 await expect(page).toHaveURL(/vehicle-onboarding/);
 expect(registrations).toBe(1);expect(vehicleWrites).toBe(0);
});
test("genuine route parser fixture and no implicit demo fallback",async({page})=>{
 await page.goto("/auth/sign-in",{waitUntil:"domcontentloaded"});
 const result=await page.evaluate(async()=>{
  const module=await import("/src/services/navigation/routeService.ts");
  const origin={latitude:6.52,longitude:3.37},destination={latitude:6.54,longitude:3.39};
  const parsed=await module.computeMapboxRouteWithClient(origin,destination,{getDirections:async()=>({ok:true,status:200,json:async()=>({code:"Ok",routes:[{distance:4000,duration:600,geometry:{type:"LineString",coordinates:[[3.37,6.52],[3.38,6.52],[3.39,6.54]]},legs:[{steps:[{distance:4000,name:"Test Road",maneuver:{instruction:"Continue on Test Road",location:[3.37,6.52]}}]}]}]})})});
  let rejects=false;try{await module.computeMapboxRouteWithClient(origin,destination,{getDirections:async()=>({ok:false,status:503,json:async()=>({})})})}catch{rejects=true}
  return {source:parsed.source,points:parsed.path.length,road:parsed.steps[0]?.roadName,rejects};
 });
 expect(result).toEqual({source:"mapbox-directions",points:3,road:"Test Road",rejects:true});
 await writeFile(path.join(process.env.EVLITE_QA_EVIDENCE_DIR!,"route-parser.json"),JSON.stringify(result,null,2));
});

test("navigation progression, minimization, restoration and arrival handoff",async({page,context})=>{
 await fixture(page);
 if(process.env.EVLITE_NAV_TILE_CHECK==="1") await page.unroute(/https:\/\/(api|events)\.mapbox\.com\//);
 await context.grantPermissions(["geolocation"]);
 await context.setGeolocation({latitude:6.52,longitude:3.37,accuracy:5});
 let routeRequests=0;
 await page.route("**/directions/v5/**",r=>{routeRequests++;return r.fulfill({json:{code:"Ok",routes:[{distance:4000,duration:600,geometry:{type:"LineString",coordinates:[[3.37,6.52],[3.38,6.52],[3.39,6.54]]},legs:[{steps:[{distance:1000,name:"Fixture Road",maneuver:{instruction:"Continue on Fixture Road",location:[3.37,6.52]}},{distance:3000,name:"Fixture Avenue",maneuver:{instruction:"Turn right onto Fixture Avenue",location:[3.38,6.52]}}]}]}],waypoints:[{location:[3.37,6.52]},{location:[3.39,6.54]}]}})});
 await page.goto("/dashboard/home",{waitUntil:"domcontentloaded"});
 await page.getByRole("button",{name:/QA route fixture/}).click();
 await page.getByRole("button",{name:"Get directions",exact:true}).click();
 await expect(page).toHaveURL(/dashboard\/navigation\?station=/);
 await expect(page.getByRole("button",{name:"Start navigation",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Start navigation",exact:true}).click();
 await expect(page.getByRole("main",{name:"In-app navigation"})).toBeVisible();
 await expect(page.locator(".consumer-rail,.consumer-bottom")).toHaveCount(0);
 if(process.env.EVLITE_NAV_TILE_CHECK==="1"){
  const map=page.getByLabel("Interactive Mapbox map",{exact:true});
  await expect(map).toHaveAttribute("data-map-idle","true",{timeout:30000});
  console.log("Mock route on real tiles",await map.getAttribute("data-source-route-points"),await map.getAttribute("data-rendered-route-features"));
  await expect.poll(async()=>Number(await map.getAttribute("data-rendered-route-features"))).toBeGreaterThan(0);
 }
 for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
  await page.setViewportSize({width,height});await shot(page,size+"-navigation");
 }
 await context.setGeolocation({latitude:6.53,longitude:3.40,accuracy:5});
 await page.waitForTimeout(300);
 await context.setGeolocation({latitude:6.531,longitude:3.401,accuracy:5});
 await expect.poll(()=>routeRequests,{timeout:10000}).toBeGreaterThan(1);
 await context.setGeolocation({latitude:6.52,longitude:3.37,accuracy:200});
 await expect(page.locator(".location-message").filter({hasText:"Location accuracy is low"})).toBeVisible();
 await page.getByRole("button",{name:"Pause navigation",exact:true}).click();
 await expect(page.locator(".location-message").filter({hasText:"Navigation paused"})).toBeVisible();
 await page.getByRole("button",{name:"Resume navigation",exact:true}).click();
 await context.setGeolocation({latitude:6.52,longitude:3.37,accuracy:5});
 await page.getByRole("button",{name:"Minimize navigation"}).click();await page.getByRole("link",{name:"Resume journey"}).click();await expect(page).toHaveURL(/dashboard\/navigation/);
 await page.reload({waitUntil:"domcontentloaded"});await expect(page.getByRole("heading",{name:"Resume your journey?"})).toBeVisible();
 const draft=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("evlite:journey")!));
 expect(Object.keys(draft).sort()).toEqual(["savedAt","stageHint","stationId","stationSource","userId","version"]);
 await page.getByRole("button",{name:"Update route",exact:true}).click();
 await page.getByRole("button",{name:"Start navigation",exact:true}).click();
 await context.setGeolocation({latitude:6.54,longitude:3.39,accuracy:5});
 await expect(page.getByRole("heading",{name:"Near your stop",exact:true})).toBeVisible();
 for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
  await page.setViewportSize({width,height});await shot(page,size+"-arrival");
 }
 await page.getByRole("button",{name:"Start session",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Start your session",exact:true})).toBeVisible();
 await expect(page.locator(".session-context")).toContainText("QA route fixture");
});

test("successful auth contracts, expiry refresh and session retry",async({page})=>{
 await fixture(page);
 await page.route("**/api/auth/me",r=>{
  const auth=r.request().headers().authorization;
  return auth?.includes("expired-fixture")?r.fulfill({status:401,json:{error:"Expired"}}):r.fulfill({json:{id:"session1-qa",role:"user",name:"QA"}})
 });
 let refreshes=0;
 await page.route("**/api/auth/refresh",r=>{refreshes++;return r.fulfill({json:{accessToken:token(),expiresIn:900}})});
 await page.addInitScript(()=>{localStorage.setItem("gp_access_token","expired-fixture");localStorage.setItem("gp_refresh_token","fixture-refresh-only")});
 await page.goto("/dashboard/home",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Charging stations",exact:true})).toBeVisible();expect(refreshes).toBeGreaterThan(0);
 await page.goto("/dashboard/account");
 await page.getByRole("button",{name:"Sign out",exact:true}).click();
 const response={user:{id:"session1-qa",role:"user",email:"qa@example.invalid"},accessToken:token(),refreshToken:"fixture-refresh-only",expiresIn:900};
 await page.route("**/api/auth/login",r=>r.fulfill({json:response}));
 await page.getByLabel("Email address",{exact:true}).fill("qa@example.invalid");await page.getByLabel("Password",{exact:true}).fill("synthetic-fixture-only");await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page).toHaveURL(/dashboard\/home/);
 await expect(page.getByRole("heading",{name:"Charging stations",exact:true})).toBeVisible();
});
test("opt-in real Mapbox tiles and synchronized fixture markers",async({page,context})=>{
 test.skip(process.env.EVLITE_RUN_LIVE_MAP!=="1","Bounded live map check is opt-in.");
 test.setTimeout(120000);
 await fixture(page);
 await page.unroute(/https:\/\/(api|events)\.mapbox\.com\//);
 await context.grantPermissions(["geolocation"]);await context.setGeolocation({latitude:6.52,longitude:3.37,accuracy:5});
 const mapResponses:Array<{path:string,status:number}>=[];
 page.on("response",r=>{const u=new URL(r.url());if(u.hostname==="api.mapbox.com")mapResponses.push({path:u.pathname,status:r.status()})});
 await page.goto("/dashboard/home",{waitUntil:"domcontentloaded"});
 const map=page.getByLabel("Interactive Mapbox map",{exact:true});
 await expect(map).toHaveAttribute("data-map-idle","true",{timeout:45000});
 await expect(map).toHaveAttribute("data-mappable-stations","2");
 await expect(map.locator("canvas")).toHaveCount(1);
 for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
  await page.setViewportSize({width,height});
  await expect(map.locator("canvas")).toBeVisible();await page.waitForTimeout(700);await shot(page,size+"-home-live-map");
 }
 await page.setViewportSize({width:1536,height:1024});await page.getByRole("button",{name:/QA demo station/}).click();
 await expect(map.locator("canvas")).toHaveCount(1);await shot(page,"desktop-selected-live-map");
 await page.getByRole("button",{name:"Back",exact:true}).click();
 for(let i=0;i<6;i++){
  const previousZoom=Number(await map.getAttribute("data-map-zoom"));
  await map.getByRole("button",{name:"Zoom out",exact:true}).click();
  await expect.poll(async()=>Number(await map.getAttribute("data-map-zoom"))).toBeLessThanOrEqual(previousZoom-0.75);
 }
 await expect.poll(async()=>Number(await map.getAttribute("data-visible-clusters")),{timeout:10000}).toBeGreaterThan(0);
 await writeFile(path.join(process.env.EVLITE_QA_EVIDENCE_DIR!,"map-live.json"),JSON.stringify({mode:"Real tiles, browser fixture station records",responses:mapResponses,clusters:Number(await map.getAttribute("data-visible-clusters"))},null,2));
});

test("search, staged filters, unknown compatibility and station recovery",async({page,context})=>{
 await fixture(page,{...vehicle,supportedConnectorTypes:[]});
 await page.goto("/dashboard/home",{waitUntil:"domcontentloaded"});
 const rows=page.locator(".home-station-row"),search=page.getByRole("textbox",{name:"Search location",exact:true});
 await expect(rows).toHaveCount(3);
 await search.fill("missing coordinate");await search.press("Enter");
 await expect(rows).toHaveCount(1);await expect(rows.first()).toContainText("QA missing coordinate");
 await expect(rows.first()).toContainText("Connectors unavailable");
 await expect(rows.first()).not.toContainText(/\b\d+(?:\.\d+)? km\b/);
 await search.fill("");await search.press("Enter");await expect(rows).toHaveCount(3);
 await page.getByRole("button",{name:"Filters",exact:true}).click();
 await expect(page.getByRole("checkbox",{name:"Compatible with my vehicle"})).toBeDisabled();
 await expect(page.getByText("Your vehicle’s connectors are unknown.", {exact:true})).toBeVisible();
 await page.getByRole("combobox",{name:"Minimum power",exact:true}).click();
 await page.getByRole("option",{name:"50+ kW",exact:true}).click();
 await expect(rows).toHaveCount(3);
 await page.getByRole("button",{name:"Apply filters",exact:true}).click();await expect(rows).toHaveCount(1);
 await expect(rows.first()).toContainText("QA demo station");
 await page.getByRole("button",{name:"Filters",exact:true}).click();
 await page.getByRole("combobox",{name:"Connector type",exact:true}).click();
 await page.getByRole("option",{name:"CHAdeMO",exact:true}).click();
 await page.getByRole("button",{name:"Apply filters",exact:true}).click();
 await expect(page.getByText("No stations found",{exact:true})).toBeVisible();await shot(page,"desktop-empty-stations");
 await page.getByRole("button",{name:"Clear filters",exact:true}).click();await expect(rows).toHaveCount(3);
 await context.grantPermissions(["geolocation"]);await context.setGeolocation({latitude:6.52,longitude:3.37,accuracy:5});
 await page.getByRole("button",{name:"Recenter map",exact:true}).click();
 await search.fill("QA route");
 await page.getByRole("button",{name:"Filters",exact:true}).click();
 await page.getByRole("combobox",{name:"Maximum distance",exact:true}).click();
 await page.getByRole("option",{name:"5 km",exact:true}).click();
 await page.getByRole("button",{name:"Apply filters",exact:true}).click();
 await expect(rows).toHaveCount(1);await expect(rows.first()).toContainText("QA route fixture");
 await expect(page.getByRole("alert").filter({hasText:"Allow location access"})).toHaveCount(0);
 await page.route("**/api/ai/charging-stations/company*",r=>r.fulfill({status:503,json:{error:"Fixture outage"}}));
 await page.reload({waitUntil:"domcontentloaded"});
 await expect(page.getByRole("alert").filter({hasText:"Station listings could not be loaded"})).toBeVisible();
 await shot(page,"desktop-station-error");
 await page.route("**/api/ai/charging-stations/company*",r=>r.fulfill({json:{stations,count:3}}));
 await page.getByRole("button",{name:"Retry",exact:true}).click();await expect(rows).toHaveCount(3);
});

test("temporary authentication failure, account bridge and recovery presentation",async({page})=>{
 await fixture(page);
 await page.route("**/api/auth/me",r=>r.fulfill({status:503,json:{error:"Fixture network failure"}}));
 await page.goto("/dashboard/home",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Couldn’t restore your session"})).toBeVisible();
 await expect(page).toHaveURL(/dashboard\/home/);await shot(page,"desktop-session-retry");
 await page.route("**/api/auth/me",r=>r.fulfill({json:{id:"session1-qa",role:"user",name:"QA",email:"qa@example.invalid"}}));
 await page.getByRole("button",{name:"Try again",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Charging stations",exact:true})).toBeVisible();
 await page.goto("/dashboard/account");
 for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
  await page.setViewportSize({width,height});await shot(page,size+"-account");
 }
 await page.getByRole("button",{name:"Sign out",exact:true}).click();
 await page.getByRole("button",{name:"Create account",exact:true}).click();
 for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
  await page.setViewportSize({width,height});await shot(page,size+"-register");
 }
 await page.getByRole("button",{name:"Back to sign in",exact:true}).click();
 await page.getByRole("button",{name:"Forgot password?",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Reset password"})).toBeVisible();
 await shot(page,"mobile-recovery");
});
