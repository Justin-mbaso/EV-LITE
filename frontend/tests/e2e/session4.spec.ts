import {test,expect} from "./browser";
import {installFixture,capture,secondary,stations} from "./fixtures";

for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844],["narrow",320,740]] as const){
 test(size+" Gate 11 compact fallback, concise Activity and single Demo station label",async({page})=>{
  test.setTimeout(90000);
  await page.setViewportSize({width,height});const state=await installFixture(page,secondary);const errors:string[]=[];page.on("pageerror",e=>errors.push(e.name));
  await page.goto("/dashboard/vehicle");const fallback=page.locator('.vehicle-stage[data-image-state="unavailable"]');await expect(fallback).toBeVisible();expect((await fallback.boundingBox())!.height).toBeLessThan(200);await expect(fallback).toContainText("matching image is unavailable");await capture(page,size+"-gate11-vehicle-fallback",true);
  await page.goto("/dashboard/activity");await expect(page.getByRole("heading",{name:"Activity",exact:true})).toBeVisible();await expect(page.getByText("Your charging, recorded",{exact:true})).toHaveCount(0);await capture(page,size+"-gate11-activity",true);
  await page.route("**/api/ai/charging-stations/company*",r=>r.fulfill({json:{stations:[{...stations[0],name:"Harbour charging (demo)"}],count:1,totalCount:1}}));
  await page.goto("/dashboard/home");const row=page.locator(".home-station-row");await expect(row).toHaveCount(1);await expect(row.locator("strong")).toHaveText("Harbour charging");await expect(row.locator(".status-label")).toHaveText("Demo");await row.click();await expect(page.getByRole("heading",{name:"Harbour charging",exact:true})).toBeVisible();await expect(page.getByRole("button",{name:"Live directions unavailable"})).toBeDisabled();await capture(page,size+"-gate11-demo-station");
  state.active={id:"507f1f77bcf86cd799439077",stationId:stations[0].id,stationName:"Harbour charging (demo)",stationProvenance:"demonstration",status:"active",sessionMode:"app-managed",metricProvenance:"unverified",startTime:new Date(Date.now()-1200000).toISOString(),batteryLevelStart:null,energyDelivered:null,averagePower:null,totalCost:null,currency:"NGN",vehicle:{make:"Nissan",model:"Leaf",year:2023}};
  await page.goto("/dashboard/charging");await expect(page.getByRole("heading",{name:"Harbour charging",exact:true})).toBeVisible();await expect(page.locator(".session-focus .status-label")).toHaveText("Demo");await expect(page.locator(".session-track-note")).toHaveCount(0);await expect(page.locator(".session-measurements")).toContainText("Unavailable");await capture(page,size+"-gate11-active-session",true);expect(errors).toEqual([]);
 });
}
