import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalImageIdentity, imageIdentityKey, imageIdentitySchema, publicSearchName } from "./identity.js";
import { evaluateCommonsCandidate, parseCommonsPage, providerBackoffUntil } from "./commons.js";
import { publicVehicleFetch } from "./publicFetch.js";

const identity = { make: "FangChengBao", model: "Bao 5", year: 2024 };
const file = (overrides: Record<string, unknown> = {}) => ({ title: "File:Fangchengbao Bao 5 front01.jpg", imageinfo: [{ url: "https://upload.wikimedia.org/wikipedia/commons/e/e8/Fangchengbao_Bao_5_front01.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Fangchengbao_Bao_5_front01.jpg", width: 1050, height: 845, mime: "image/jpeg", extmetadata: { Artist: { value: "Photographer" }, LicenseUrl: { value: "https://creativecommons.org/publicdomain/zero/1.0/deed.en" }, LicenseShortName: { value: "CC0" }, ImageDescription: { value: "Fangchengbao Bao 5" }, Categories: { value: "Fangchengbao Bao 5|Black SUVs" } }, ...overrides }] });
test("public aliases share one cache identity and private/protected parameters are rejected", () => {
  assert.equal(imageIdentityKey(identity), imageIdentityKey({ ...identity, make: "方程豹", model: "豹5" }));
  assert.equal(imageIdentityKey({make:"Geely",model:"EX2",year:2025}),imageIdentityKey({make:"Geely",model:"Xingyuan",year:2025}));
  assert.equal(publicSearchName(canonicalImageIdentity({make:"MG",model:"MG4",year:2024})),"MG4");
  assert.equal(imageIdentitySchema.safeParse({...identity,vin:"INVALID"}).success,false);
  assert.equal(imageIdentitySchema.safeParse({...identity,model:"person@example.invalid"}).success,false);
  assert.equal(imageIdentitySchema.safeParse({...identity,model:"Model ABCDEFGH123456789"}).success,false);
  assert.notEqual(imageIdentityKey(identity),imageIdentityKey({...identity,trim:"Specific trim"}));
});
test("Commons requires a reusable licence, author, trusted file/source, exterior and sufficient quality", () => {
  assert.ok(parseCommonsPage(file()));
  const bySa=file();bySa.imageinfo[0]!.extmetadata.LicenseUrl.value="https://creativecommons.org/licenses/by-sa/4.0";bySa.imageinfo[0]!.extmetadata.LicenseShortName.value="CC BY-SA 4.0";
  assert.ok(parseCommonsPage(bySa),"canonical licence URLs without a trailing slash are valid");
  const thumbnail=parseCommonsPage(file({width:3000,height:2400,thumburl:"https://thumb.wikimedia.org/wikipedia/commons/thumb/example.jpg/1600px-example.jpg",thumbwidth:1600,thumbheight:1280}));
  assert.equal(thumbnail?.width,1600);assert.equal(thumbnail?.height,1280);assert.ok(thumbnail?.url.startsWith("https://thumb.wikimedia.org/"));
  assert.equal(parseCommonsPage(file({width:200})),null);
  assert.equal(parseCommonsPage(file({mime:"image/svg+xml"})),null);
  assert.equal(parseCommonsPage(file({url:"https://untrusted.invalid/car.jpg"})),null);
  assert.equal(parseCommonsPage(file({descriptionurl:"javascript:alert(1)"})),null);
  assert.equal(parseCommonsPage({...file(),title:"File:Fangchengbao Bao 5 interior.jpg"}),null);
  const privateLicence=file();privateLicence.imageinfo[0]!.extmetadata.LicenseUrl.value="https://example.invalid/all-rights-reserved";
  assert.equal(parseCommonsPage(privateLicence),null);
  const noAuthor=file();noAuthor.imageinfo[0]!.extmetadata.Artist.value="";assert.equal(parseCommonsPage(noAuthor),null);
  const rendering=file();rendering.imageinfo[0]!.extmetadata.ImageDescription.value="AI-generated Fangchengbao Bao 5";assert.equal(parseCommonsPage(rendering),null);
});
test("capture dates do not establish model year; owner-reviewed references remain representative", () => {
  const candidate=parseCommonsPage(file())!;
  assert.equal(evaluateCommonsCandidate(identity,{...candidate,description:candidate.description+" Taken on 2024-01-02"}).accepted,false);
  const reviewed=evaluateCommonsCandidate(identity,candidate,true);
  assert.equal(reviewed.accepted,true);assert.equal(reviewed.match,"owner-reviewed-generation");assert.equal(reviewed.modelReference,true);
  assert.equal(evaluateCommonsCandidate({...identity,make:"Toyota",model:"bZ4X"},candidate,true).accepted,false);
});
test("year and explicit generation evidence are ranked, never accepted by search order alone", () => {
  const candidate=parseCommonsPage(file())!;
  const exact={...candidate,title:"File:2024 Fangchengbao Bao 5 front.jpg"};
  assert.equal(evaluateCommonsCandidate(identity,exact).match,"exact-year");
  assert.equal(evaluateCommonsCandidate(identity,{...candidate,categories:"Fangchengbao Bao 5 (2023–2025)"}).match,"model-generation");
  assert.equal(evaluateCommonsCandidate({...identity,year:2026},{...candidate,categories:"Fangchengbao Bao 5 (2023–2025)"}).accepted,false);
  assert.ok(evaluateCommonsCandidate(identity,exact).score>evaluateCommonsCandidate(identity,{...candidate,categories:"Fangchengbao Bao 5 (2023–2025)"}).score);
});
test("body variants and unrelated names cannot be silently assigned",()=>{
  const candidate=parseCommonsPage(file())!;
  assert.equal(evaluateCommonsCandidate({make:"NIO",model:"ET5",year:2023},{...candidate,title:"File:2023 NIO ET5 Touring front.jpg",description:"NIO ET5 Touring",categories:"NIO ET5 Touring"}).accepted,false);
  assert.equal(evaluateCommonsCandidate({make:"Audi",model:"A6 e-tron",year:2024,trim:"Sportback"},{...candidate,title:"File:2024 Audi A6 e-tron Avant front.jpg",description:"Audi A6 e-tron Avant",categories:"Audi A6 e-tron"}).accepted,false);
  assert.equal(evaluateCommonsCandidate(identity,{...candidate,title:"File:2024 Toyota front.jpg",description:"Toyota",categories:"Toyota"}).accepted,false);
});
test("public fetch rejects arbitrary hosts, credentials and insecure URLs without a network call",async()=>{
  for(const url of ["http://commons.wikimedia.org/test","https://example.invalid/test","https://user:pass@upload.wikimedia.org/test"])await assert.rejects(()=>publicVehicleFetch(url),/Unapproved/);
});
test("provider backoff respects numeric and HTTP-date Retry-After without a retry storm",()=>{
  const now=Date.parse("2026-12-22T00:00:00Z");
  assert.equal(providerBackoffUntil("120",now),now+120000);
  assert.equal(providerBackoffUntil("Tue, 22 Dec 2026 00:05:00 GMT",now),now+300000);
  assert.equal(providerBackoffUntil(null,now),now+60000);
  assert.equal(providerBackoffUntil("invalid",now),now+60000);
});
