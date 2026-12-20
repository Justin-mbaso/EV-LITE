import {test,expect} from "./browser";
import {installFixture,capture} from "./fixtures";
for(const [size,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844]] as const){
 test(size+" approved consumer routes, controls and unavailable states",async({page})=>{
  test.setTimeout(90000);await page.setViewportSize({width,height});const state=await installFixture(page);const errors:string[]=[];page.on("pageerror",e=>errors.push(e.name));
  for(const [route,heading] of [["home","Charging stations"],["vehicle","Vehicle"],["activity","Activity"],["account","Account"],["vehicle/recognition","Car Recognition"]]){
   await page.goto("/dashboard/"+route);await expect(page.getByRole("heading",{name:heading,exact:true})).toBeVisible();await capture(page,size+"-route-"+route.replace("/","-"),true);
  }
  await page.goto("/dashboard/charging?station=qa-demo");await expect(page.getByRole("heading",{name:"Start your session"})).toBeVisible();await capture(page,size+"-charging-options",true);state.profileFailure=true;await page.goto("/dashboard/vehicle");await expect(page.getByRole("heading",{name:"Couldn’t load your vehicle"})).toBeVisible();await capture(page,size+"-vehicle-unavailable");expect(errors).toEqual([]);
 });
 test(size+" public authentication, registration and recovery",async({page})=>{
  await page.setViewportSize({width,height});await page.goto("/auth/sign-in");await expect(page.getByRole("heading",{name:"Good to see you."})).toBeVisible();await capture(page,size+"-sign-in",true);await page.getByRole("button",{name:"Create account",exact:true}).click();await capture(page,size+"-registration",true);await page.getByRole("button",{name:"Back to sign in",exact:true}).click();await page.getByRole("button",{name:"Forgot password?"}).click();await expect(page.getByRole("heading",{name:"Reset password"})).toBeVisible();await capture(page,size+"-recovery",true);
 });
}
