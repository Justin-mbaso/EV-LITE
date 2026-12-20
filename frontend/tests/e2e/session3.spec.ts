import {test,expect} from "./browser";
import {installFixture,capture,primary,secondary} from "./fixtures";

test("recovery form keeps its own email binding after switching modes and retries a failed request",async({page})=>{
 const requests:unknown[]=[];let unavailable=true;
 await page.route("**/api/auth/forgot-password",route=>{requests.push(route.request().postDataJSON());return route.fulfill(unavailable?{status:503,json:{error:"Recovery temporarily unavailable"}}:{json:{success:true}})});
 await page.goto("/auth/sign-in");await page.getByLabel("Email address").fill("signin-only@example.invalid");await page.getByRole("button",{name:"Forgot password?"}).click();
 await page.getByLabel("Email address").fill("recovery@example.invalid");await expect(page.getByLabel("Email address")).toHaveValue("recovery@example.invalid");await page.getByRole("button",{name:"Request recovery",exact:true}).click();await expect(page.getByRole("alert")).toContainText("Recovery temporarily unavailable");
 unavailable=false;await page.getByRole("button",{name:"Request recovery",exact:true}).click();await expect(page.getByRole("status").filter({hasText:"Email delivery is currently unavailable"})).toBeVisible();await expect(page.getByRole("alert")).toHaveCount(0);expect(requests).toEqual([{email:"recovery@example.invalid"},{email:"recovery@example.invalid"}]);
 await page.getByRole("button",{name:"Back to sign in"}).click();await expect(page.getByLabel("Password",{exact:true})).toBeVisible();await expect(page.getByLabel("Email address")).toHaveValue("signin-only@example.invalid");
});

for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844],["narrow",320,740]] as const){
 test(size+" selected vehicle, garage, additional confirmation and responsive actions",async({page})=>{
  test.setTimeout(90000);await page.setViewportSize({width,height});const state=await installFixture(page);
  await page.goto("/dashboard/vehicle");await expect(page.getByRole("heading",{name:"Vehicle",exact:true})).toBeVisible();await capture(page,size+"-vehicle-final",true);
  await page.getByRole("button",{name:"Switch vehicle",exact:true}).click();await expect(page.getByRole("dialog")).toContainText("Nissan Leaf");await capture(page,size+"-vehicle-switch");
  await page.getByRole("button",{name:"Select Nissan Leaf",exact:true}).click();await expect(page.locator(".vehicle-showcase h2")).toContainText("Nissan");expect(state.selections[0]).toEqual({expectedSelectedVehicleId:primary.id});
  await page.reload();await expect(page.locator(".vehicle-showcase h2")).toContainText("Nissan");
  await page.getByRole("button",{name:"Switch vehicle",exact:true}).click();await page.getByRole("button",{name:"Add vehicle",exact:true}).click();await expect(page.getByRole("heading",{name:"Add another vehicle"})).toBeVisible();await capture(page,size+"-add-vehicle",true);
  await page.getByRole("tab",{name:"Make and model"}).click();await page.getByLabel("Make",{exact:true}).fill("Hyundai");await page.getByLabel("Model",{exact:true}).fill("IONIQ 5");await page.getByLabel("Year",{exact:true}).fill("2023");await page.getByRole("button",{name:"Review entered details"}).click();
  await expect(page.getByRole("button",{name:"Save and use vehicle"})).toBeDisabled();await capture(page,size+"-additional-review",true);expect(state.creates).toHaveLength(0);
  await page.getByLabel(/I reviewed these details/).check();await page.getByRole("button",{name:"Save and use vehicle"}).click();await expect(page).toHaveURL(/dashboard\/vehicle$/);await expect(page.locator(".vehicle-showcase h2")).toContainText("Hyundai");expect(state.creates).toHaveLength(1);expect(state.creates[0].body).toEqual({make:"Hyundai",model:"IONIQ 5",year:2023,confirmed:true});expect(state.creates[0].key.length).toBeGreaterThan(15);
 });
 test(size+" compact Home, Activity, Account and long dynamic content",async({page})=>{
  test.setTimeout(90000);await page.setViewportSize({width,height});const state=await installFixture(page);state.selected={...primary,model:"Model 3 Long Range All-Wheel Drive Configuration With A Long Name"};state.vehicles=[state.selected,secondary];
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.name));
  for(const [route,heading] of [["home","Charging stations"],["vehicle","Vehicle"],["activity","Activity"],["account","Account"]]){
   await page.goto("/dashboard/"+route);await expect(page.getByRole("heading",{name:heading,exact:true})).toBeVisible();await capture(page,size+"-"+route+"-long",true);
  }
  await page.goto("/dashboard/vehicle");await page.getByRole("button",{name:"Switch vehicle"}).click();await capture(page,size+"-garage-long-name");await page.keyboard.press("Escape");await expect(page.getByRole("button",{name:"Switch vehicle"})).toBeFocused();expect(errors).toEqual([]);
 });
}
test("failed selection retains current vehicle and can recover without another save",async({page})=>{
 const state=await installFixture(page);state.selectionFailure=true;await page.goto("/dashboard/vehicle");await page.getByRole("button",{name:"Switch vehicle"}).click();await page.getByRole("button",{name:"Select Nissan Leaf"}).click();await expect(page.getByRole("alert")).toContainText("Selection not confirmed");expect(state.selected?.id).toBe(primary.id);await capture(page,"vehicle-selection-error");state.selectionFailure=false;await page.getByRole("button",{name:"Select Nissan Leaf"}).click();await expect(page.locator(".vehicle-showcase h2")).toContainText("Nissan");expect(state.creates).toHaveLength(0);
});
test("additional save reload checks owned vehicles before offering a new logical entry",async({page})=>{
 await installFixture(page);await page.addInitScript(()=>sessionStorage.setItem("evlite:vehicle-add-pending:session3-qa","1"));await page.goto("/dashboard/vehicle-onboarding?add=1");await expect(page.getByRole("heading",{name:/Check your saved vehicles/})).toBeVisible();await expect(page.getByLabel(/I checked/)).not.toBeChecked();await capture(page,"additional-save-recovery",true);
});
test("recognition can complete after thirty seconds without resubmitting or saving an unconfirmed vehicle",async({page})=>{
 test.setTimeout(60000);const state=await installFixture(page,null);let requests=0;
 await page.route("**/api/ai/car-recognition/model",async route=>{requests++;await new Promise(resolve=>setTimeout(resolve,31500));await route.fulfill({json:{make:"Tesla",model:"Model 3",year:2023,charging:{capacityKWh:82},confidence:0.9,connectorTypes:[]}})});
 await page.goto("/dashboard/vehicle-onboarding");await page.getByRole("tab",{name:"Make and model"}).click();await page.getByLabel("Make",{exact:true}).fill("Tesla");await page.getByLabel("Model",{exact:true}).fill("Model 3");await page.getByLabel("Year",{exact:true}).fill("2023");await page.getByRole("button",{name:"Look up by model"}).click();
 await expect(page.getByRole("heading",{name:"Confirm your vehicle details"})).toBeVisible({timeout:45000});expect(requests).toBe(1);expect(state.creates).toHaveLength(0);await expect(page.getByRole("button",{name:"Save vehicle",exact:true})).toBeDisabled();await page.getByLabel(/I reviewed these details/).check();await page.locator("#profile-model").fill("Model 3 reviewed");await expect(page.getByRole("button",{name:"Save vehicle",exact:true})).toBeDisabled();
});
test("VIN lookup normalizes its request and requires explicit review before saving",async({page})=>{
 const state=await installFixture(page,null);let calls=0,body:unknown;
 await page.route("**/api/ai/car-recognition/vin",route=>{calls++;body=route.request().postDataJSON();return route.fulfill({json:{vin:"5YJ3E1EA7PF000001",make:"Tesla",model:"Model 3",year:2023,charging:{capacityKWh:82},confidence:0.8,connectorTypes:[]}})});
 await page.goto("/dashboard/vehicle-onboarding");await page.getByLabel("Vehicle identification number").fill("5yj3e1ea7pf000001");await page.getByRole("button",{name:"Look up by VIN",exact:true}).click();await expect(page.getByRole("heading",{name:"Confirm your vehicle details"})).toBeVisible();expect(body).toEqual({vin:"5YJ3E1EA7PF000001"});expect(calls).toBe(1);expect(state.creates).toHaveLength(0);await expect(page.getByRole("button",{name:"Save vehicle",exact:true})).toBeDisabled();
});
