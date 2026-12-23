import { test as base, chromium } from "@playwright/test";
// Reuse only the explicitly supplied dedicated QA browser, never a personal profile.
// Existing installed-browser configuration remains the default when CDP is not supplied.
export const test=base.extend({
  browser:[async({browserName},use)=>{
    if(browserName!=="chromium")throw new Error("Shared-shell QA requires the configured Chromium browser");
    const endpoint=process.env.EVLITE_QA_CDP_URL;
    const channel=process.env.EVLITE_QA_BROWSER_CHANNEL??"msedge";
    if(!["msedge","chrome"].includes(channel))throw new Error("Use an already installed Edge or Chrome browser for QA");
    const browser=endpoint?await chromium.connectOverCDP(endpoint):await chromium.launch({channel,headless:true});
    await use(browser);
    if(!endpoint)await browser.close();
  },{scope:"worker",timeout:90000}],
});
export {expect} from "@playwright/test";
export type {Page, Browser, BrowserContext, Route, TestInfo} from "@playwright/test";
