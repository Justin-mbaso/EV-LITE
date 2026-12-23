import test from "node:test";
import assert from "node:assert/strict";
import { validateOpenversePhoto,publicPhotoLicense } from "./openverse.js";
import { evaluateCommonsCandidate } from "./commons.js";
import { discoverLicensedVehicleImages } from "./licensedDiscovery.js";
const row={source:"flickr",title:"2020 Honda e",creator:"Synthetic fixture photographer",license:"by-sa",license_version:"4.0",license_url:"https://creativecommons.org/licenses/by-sa/4.0/",foreign_landing_url:"https://www.flickr.com/photos/synthetic-fixture/12345/",url:"https://live.staticflickr.com/65535/12345_fixture_b.jpg",width:1600,height:1000,mature:false,tags:[{name:"Honda e"}]};
const html='<meta property="og:title" content="2020 Honda e"><meta property="og:url" content="https://www.flickr.com/photos/synthetic-fixture/12345/"><a rel="license" href="https://creativecommons.org/licenses/by-sa/4.0/">Licence</a><p>Synthetic fixture photographer</p>';
test("Openverse results require independent original-photo licence, identity, author and quality evidence",()=>{
  assert.ok(validateOpenversePhoto(row,html));
  assert.equal(validateOpenversePhoto(row,html.replace('rel="license"','rel="other"')),null);
  const unrelated=validateOpenversePhoto(row,html.replace('2020 Honda e','Unrelated photo'));assert.ok(unrelated);assert.equal(evaluateCommonsCandidate({make:"Honda",model:"e",year:2020},{...unrelated,title:unrelated.description,categories:""}).accepted,false);
  assert.equal(validateOpenversePhoto({...row,license_url:"https://creativecommons.org/licenses/by-nc/4.0/"},html),null);
  assert.equal(validateOpenversePhoto({...row,url:"https://live.staticflickr.com/65535/99999_other_b.jpg"},html),null);
  assert.equal(validateOpenversePhoto({...row,width:400},html),null);
  assert.equal(validateOpenversePhoto({...row,creator:"An uncorroborated author"},html),null);
  assert.equal(validateOpenversePhoto({...row,foreign_landing_url:"https://attacker.invalid/photos/synthetic/12345/"},html),null);
  assert.equal(publicPhotoLicense("https://creativecommons.org/licenses/by-nd/4.0/"),null);
});
test("a blocked provider falls back to an independently licensed source and all-provider failure stays explicit",async()=>{
  const identity={make:"Honda",model:"e",year:2020},candidate=validateOpenversePhoto(row,html)!;
  const found=await discoverLicensedVehicleImages(identity,[["commons",async()=>{throw new Error("provider-rate-limited")}],["openverse-flickr",async()=>[candidate]]]);
  assert.equal(found.candidates.length,1);assert.equal(found.incomplete,true);
  await assert.rejects(discoverLicensedVehicleImages(identity,[["commons",async()=>{throw new Error("provider-rate-limited")}],["openverse-flickr",async()=>{throw new Error("provider-unavailable")}]]),/providers-unavailable/);
});
