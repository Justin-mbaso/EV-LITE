// Gates 3–10 retire the consumer Advisor. Server advisor regression tests remain intact.
import {test,expect} from "./browser";
import {installFixture} from "./fixtures";
for(const [label,route] of [["retired advisor","/dashboard/smart-advisor"],["legacy overview","/dashboard/overview"],["legacy stations","/dashboard/charging-stations"]]){
 test(label+" resolves to map-first Home without an assistant API call",async({page})=>{
  await installFixture(page);let calls=0;page.on("request",r=>{if(new URL(r.url()).pathname.includes("/advisor/"))calls++});await page.goto(route);await expect(page).toHaveURL(/dashboard\/home$/);await expect(page.getByRole("heading",{name:"Charging stations",exact:true})).toBeVisible();await expect(page.getByLabel("Ask Smart Advisor")).toHaveCount(0);expect(calls).toBe(0);
 });
}
for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
 test(size+" consumer navigation exposes exactly three destinations",async({page})=>{
  await page.setViewportSize({width,height});await installFixture(page);await page.goto("/dashboard/home");const nav=page.getByRole("navigation",{name:"Primary navigation"}).filter({visible:true});await expect(nav.getByRole("link")).toHaveText(["Home","Vehicle","Activity"]);await expect(page.getByLabel("Open Smart Advisor")).toHaveCount(0);await nav.getByRole("link",{name:"Vehicle",exact:true}).click();await expect(page.getByRole("heading",{name:"Vehicle",exact:true})).toBeVisible();
 });
}
test("retired destinations cannot bypass mandatory vehicle confirmation",async({page})=>{await installFixture(page,null);await page.goto("/dashboard/smart-advisor");await expect(page).toHaveURL(/vehicle-onboarding/)});
test("consumer accounts do not gain admin access through an old dashboard link",async({page})=>{await installFixture(page);await page.goto("/dashboard/admin");await expect(page).toHaveURL(/unauthorized/)});
test("logout removes account-specific state and protects the retired route",async({page})=>{await installFixture(page);await page.goto("/dashboard/account");await page.getByRole("button",{name:"Sign out",exact:true}).click();await expect(page).toHaveURL(/auth/);await page.goto("/dashboard/smart-advisor");await expect(page).toHaveURL(/auth/)});
