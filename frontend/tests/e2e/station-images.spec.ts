import { test, expect } from "./browser";
import { capture, installFixture, primary } from "./fixtures";

test.setTimeout(90000);

for (const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const) {
  test(`${size} fixture: compact station actions, overflow and unavailable specifications`,async({page})=>{
    await page.setViewportSize({width,height}); await installFixture(page);
    await page.route("**/api/ai/charging-stations/company*",route=>route.fulfill({json:{stations:[{id:"qa-address",name:"QA Address Station · Long public station name",address:"A public street address, off a longer road name, Wuse II, Abuja",location:{lat:null,lng:null},connectorTypes:[],listingStatus:"unverified"}],count:1}}));
    await page.addInitScript(()=>{Object.assign(window,{__openedDirections:""});window.open=(url)=>{Object.assign(window,{__openedDirections:String(url)});return null;};});
    const errors:string[]=[];page.on("pageerror",error=>errors.push(error.name));
    await page.goto("/dashboard/home", { waitUntil: "domcontentloaded" });await page.locator(".home-station-row").click();
    const panel=page.getByRole("region",{name:"Selected station"});
    await expect(panel.getByRole("heading",{name:/QA Address Station/})).toBeVisible();
    await expect(panel.getByRole("button",{name:"Get directions",exact:true})).toBeEnabled();
    await expect(panel.getByRole("button",{name:"Start session",exact:true})).toBeEnabled();
    const actions=await panel.locator(".station-selection-actions").boundingBox();
    const contentBottom=await page.locator(".context-content").evaluate(element=>element.getBoundingClientRect().bottom);
    expect(actions).not.toBeNull();expect(actions!.y+actions!.height).toBeLessThanOrEqual(contentBottom);
    expect(await panel.locator("details").getAttribute("open")).toBeNull();
    await capture(page,`${size}-compact-station-panel`);
    await panel.getByRole("button",{name:"Station options"}).click();
    await expect(page.getByRole("menuitem",{name:"Retry location"})).toBeVisible();
    await expect(page.getByRole("menuitem",{name:"Copy address"})).toBeVisible();
    await page.getByRole("menuitem",{name:"Report incorrect information"}).click();
    await expect(page.getByRole("dialog")).toBeVisible();await expect(page.getByRole("dialog").getByRole("heading",{name:"Report incorrect information"})).toBeVisible();
    await page.keyboard.press("Escape");await expect(page.getByRole("dialog")).toHaveCount(0);
    await panel.getByText("Station details",{exact:true}).click();
    await expect(panel.getByText("Rated output",{exact:true})).toHaveCount(0);await expect(panel.getByText("Listed tariff",{exact:true})).toHaveCount(0);
    await panel.getByRole("button",{name:"Get directions",exact:true}).click();
    await expect(page).toHaveURL(/dashboard\/navigation\?station=qa-address/);
    await expect(page.getByRole("alert").filter({hasText:"in-app destination"})).toBeVisible();
    expect(await page.evaluate(()=>(window as Window & {__openedDirections:string}).__openedDirections)).toBe("");
    await expect(page.getByRole("button",{name:"Start navigation",exact:true})).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test("fixture: shared image lookup deduplicates, polls pending, isolates identities and omits private fields",async({page})=>{
  const bao={...primary,make:"FangChengBao",model:"Bao 5",year:2024};
  const state=await installFixture(page,bao);state.vehicles=[bao,{...bao,id:"507f1f77bcf86cd799439040",make:"NIO",model:"ET5"}];
  const calls:URL[]=[];let attempts=0;
  await page.route("**/api/vehicle-images/resolve*",route=>{
    const url=new URL(route.request().url());calls.push(url);attempts++;
    if(url.searchParams.get("make")==="NIO")return route.fulfill({json:{status:"unresolved",reason:"year-or-generation-needs-review"}});
    return route.fulfill({status:attempts===1?202:200,json:attempts===1?{status:"pending"}:{status:"ready",image:{url:"/vehicle-images/qa-licensed.png",alt:"Bao 5 fixture image",sourceUrl:"https://commons.wikimedia.org/wiki/File:Fangchengbao_Bao_5_front01.jpg",credit:"Fixture author",license:"CC0",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/",modelReference:true,match:"owner-reviewed-generation",verification:"owner-reviewed-identity"}}});
  });
  // A pixel tests loading only, never substitutes a photograph in the application.
  await page.route("**/vehicle-images/qa-licensed.png",route=>route.fulfill({contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1kAAAAASUVORK5CYII=","base64")}));
  await page.goto("/dashboard/vehicle", { waitUntil: "domcontentloaded" });await expect(page.locator('.vehicle-showcase img[src*="qa-licensed"]')).toBeVisible();
  await expect(page.getByText(/not an exact-trim verification/)).toBeVisible();
  await page.getByRole("button",{name:"Switch vehicle",exact:true}).click();await expect(page.locator('.saved-vehicle-thumb img[src*="qa-licensed"]')).toHaveCount(1);
  await page.getByRole("button",{name:"Select NIO ET5",exact:true}).click();
  await expect(page.locator('.vehicle-showcase img[src*="qa-licensed"]')).toHaveCount(0);
  expect(calls.filter(url=>url.searchParams.get("make")==="FangChengBao").length).toBeLessThanOrEqual(3);
  for(const url of calls)expect([...url.searchParams.keys()].every(key=>["make","model","year","trim"].includes(key))).toBe(true);
  expect(state.creates).toHaveLength(0);
});
